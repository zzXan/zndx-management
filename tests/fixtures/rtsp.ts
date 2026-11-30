import { spawn, type ChildProcess } from 'node:child_process';
import dgram from 'node:dgram';
import { once } from 'node:events';
import net, { type Socket } from 'node:net';

// Loopback-only camera fixture: FFmpeg encodes actual H.264/RTP; RTSP negotiates TCP interleaving.
export async function openRtspFixture(sample: string, ffmpeg: string) {
  const udp = dgram.createSocket('udp4');
  const sockets = new Set<Socket>();
  const playing = new Map<Socket, number>();
  let encoder: ChildProcess | undefined;
  let egress = true;
  let playCount = 0;
  udp.on('message', packet => {
    if (!egress || packet.length > 0xffff) return;
    for (const [socket, channel] of playing) {
      if (socket.destroyed || socket.writableLength > 256 * 1024) continue;
      const header = Buffer.from([0x24, channel, packet.length >> 8, packet.length & 0xff]);
      socket.write(Buffer.concat([header, packet]));
    }
  });
  udp.bind(0, '127.0.0.1');
  await once(udp, 'listening');
  const server = net.createServer(socket => {
    sockets.add(socket);
    socket.on('error', () => socket.destroy());
    socket.on('close', () => { playing.delete(socket); sockets.delete(socket); });
    if (!egress) { socket.destroy(); return; }
    let buffered = Buffer.alloc(0);
    let rtpChannel = 0;
    socket.on('data', chunk => {
      buffered = Buffer.concat([buffered, typeof chunk === 'string' ? Buffer.from(chunk) : chunk]);
      if (buffered.length > 32 * 1024) { socket.destroy(); return; }
      while (buffered.length) {
        if (buffered[0] === 0x24) {
          if (buffered.length < 4) return;
          const size = buffered.readUInt16BE(2) + 4;
          if (buffered.length < size) return;
          buffered = buffered.subarray(size);
          continue;
        }
        const end = buffered.indexOf('\r\n\r\n');
        if (end < 0) return;
        const request = buffered.subarray(0, end).toString('ascii');
        const length = Number(/^content-length: (\d+)/im.exec(request)?.[1] ?? '0');
        if (buffered.length < end + 4 + length) return;
        buffered = buffered.subarray(end + 4 + length);
        const method = request.split(' ', 1)[0];
        const cseq = /^cseq: (\d+)/im.exec(request)?.[1] ?? '0';
        const session = 'Session: 12345678';
        function reply(headers: string[], body = '', code = '200 OK') {
          socket.write([`RTSP/1.0 ${code}`, `CSeq: ${cseq}`, ...headers,
            ...(body ? [`Content-Length: ${Buffer.byteLength(body)}`] : []), '', body].join('\r\n'));
        }
        if (method === 'OPTIONS') reply(['Public: OPTIONS, DESCRIBE, SETUP, PLAY, GET_PARAMETER, TEARDOWN']);
        else if (method === 'DESCRIBE') reply(['Content-Type: application/sdp', `Content-Base: ${url}/`], [
          'v=0', 'o=- 0 0 IN IP4 127.0.0.1', 's=Loopback H264 test stream', 't=0 0', 'a=control:*',
          'm=video 0 RTP/AVP 96', 'c=IN IP4 127.0.0.1', 'a=rtpmap:96 H264/90000',
          'a=fmtp:96 packetization-mode=1', 'a=control:trackID=0', '',
        ].join('\r\n'));
        else if (method === 'SETUP') {
          const transport = /interleaved=(\d+)-(\d+)/i.exec(request);
          if (!transport) { reply([], '', '461 Unsupported Transport'); continue; }
          rtpChannel = Number(transport[1]);
          reply([session, `Transport: RTP/AVP/TCP;unicast;interleaved=${transport[1]}-${transport[2]}`]);
        } else if (method === 'PLAY') {
          reply([session, 'Range: npt=0.000-']);
          playCount++;
          playing.set(socket, rtpChannel);
        } else if (method === 'TEARDOWN') { reply([session]); socket.end(); }
        else if (method === 'GET_PARAMETER') reply([session]);
        else reply([], '', '405 Method Not Allowed');
      }
    });
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Missing fixture listener');
  const url = `rtsp://127.0.0.1:${address.port}/camera`;
  const port = udp.address().port;
  encoder = spawn(ffmpeg, ['-nostdin', '-hide_banner', '-loglevel', 'error', '-re', '-stream_loop', '-1', '-i', sample,
    '-an', '-vf', "drawbox=x=2:y=2:w=12:h=12:color=white:t=fill:enable='lt(mod(t,2),1)'",
    '-c:v', 'libx264', '-threads', '2', '-pix_fmt', 'yuv420p', '-preset', 'ultrafast', '-tune', 'zerolatency', '-g', '5',
    '-x264-params', 'repeat-headers=1', '-f', 'rtp', '-payload_type', '96', `rtp://127.0.0.1:${port}?pkt_size=1200`],
    { stdio: ['ignore', 'ignore', 'pipe'] });
  const activeEncoder = encoder;
  let stderr = '';
  activeEncoder.stderr?.on('data', chunk => { stderr = (stderr + chunk.toString()).slice(-2000); });
  const stopped = new Promise<void>((resolve, reject) => {
    activeEncoder.once('error', reject);
    activeEncoder.once('close', (code, signal) => code === 0 || signal === 'SIGTERM' || code === 255
      ? resolve() : reject(new Error(`FFmpeg fixture exited (${code ?? signal}): ${stderr}`)));
  });
  void stopped.catch(() => { for (const socket of sockets) socket.destroy(); });
  return {
    url,
    get connections() { return playCount; },
    disconnect() { egress = false; for (const socket of sockets) socket.destroy(); },
    resume() { egress = true; },
    async close() {
      for (const socket of sockets) socket.destroy();
      await Promise.all([new Promise<void>(resolve => server.close(() => resolve())), new Promise<void>(resolve => udp.close(resolve))]);
      activeEncoder.kill('SIGTERM');
      await stopped;
    },
  };
}
