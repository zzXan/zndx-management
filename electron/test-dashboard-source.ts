const timeoutMs = 5000;
const maxResponseBytes = 256 * 1024;

export async function readTestDashboard(port: string): Promise<unknown> {
  if (!/^[1-9]\d{0,4}$/.test(port) || Number(port) > 65535) {
    throw new Error('Invalid test server port');
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(`http://127.0.0.1:${port}/dashboard`, {
      method: 'GET', headers: { Accept: 'application/json' },
      redirect: 'error', signal: controller.signal,
    });
    if (!response.ok || !response.body ||
        response.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
      throw new Error('Unexpected test server response');
    }
    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let bytes = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > maxResponseBytes) throw new Error('Test response too large');
      chunks.push(value);
    }
    const text = new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks, bytes));
    const payload: unknown = JSON.parse(text);
    // Demo-only transport: never forward a payload that claims a production source.
    if (payload && typeof payload === 'object' && 'source' in payload && payload.source !== 'demo') {
      throw new Error('Unexpected test data source');
    }
    return payload;
  } finally {
    clearTimeout(timer);
    controller.abort();
  }
}
