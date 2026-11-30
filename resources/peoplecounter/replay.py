"""Adapter for the unmodified PeopleCounter video worker."""
import base64
from contextlib import closing
import json
import os
from pathlib import Path
import queue
import sqlite3
import sys
import threading


def read_day(db_path, day):
    # Both queries read the same committed state, including the worker's WAL.
    with closing(sqlite3.connect(db_path.as_uri() + '?mode=ro', uri=True, timeout=2)) as db:
        db.execute('PRAGMA query_only=ON')
        db.execute('PRAGMA trusted_schema=OFF')
        db.execute('BEGIN')
        total, = db.execute('SELECT total FROM totals WHERE day=?', (day,)).fetchone()
        hours = [None] * 24
        for hour, count in db.execute('SELECT hour,total FROM hourly WHERE day=?', (day,)):
            hours[hour] = count
        return total, hours


def main(root, video, workdir):
    live = video == ''
    source = video
    if live:
        # Ingest credentials through the supervisor's private pipe, not argv.
        line = sys.stdin.buffer.readline(16 * 1024 + 1)
        if not line.endswith(b'\n') or len(line) > 16 * 1024 + 1:
            return 2
        source = line[:-1].decode('utf-8')
        if not source.lower().startswith(('rtsp://', 'rtsps://')):
            return 2
    root = Path(root)
    workdir = Path(workdir)
    # Only camera jobs may have a staged direction file; never use the operational data directory.
    os.environ['LOCALAPPDATA'] = str(workdir)
    sys.path.insert(0, str(root))
    from peoplecounter.worker import run_worker

    db_path = workdir / 'replay.sqlite3'
    settings = dict(provider='auto', confidence=.45, device_id=0, min_hits=3, threshold=.78, fps=5.)
    output = queue.Queue(maxsize=4)
    stop = threading.Event()

    def wait_for_stop():
        try:
            sys.stdin.buffer.read(1)  # EOF also stops the job when the parent goes away.
        finally:
            stop.set()

    threading.Thread(target=wait_for_stop, daemon=True).start()
    # Keep the worker in this subprocess so no inference child outlives it.
    worker = threading.Thread(target=run_worker, args=(source, str(root / 'models'), str(db_path), settings, output, stop))
    worker.start()
    emitted = False
    reached_end = False
    try:
        while True:
            try:
                event = output.get(timeout=.3)
            except queue.Empty:
                if worker.is_alive():
                    continue
                break
            status = event.get('status', '')
            if event.get('error'):
                return 2
            if status.startswith(('视频打开失败', '监控断流')):
                if not live:
                    return 2
                print('{"signal":"disconnected"}')
                continue
            if event.get('status') == '录像播放结束':
                reached_end = True
            if event.get('finished'):
                break
            frame = event.get('jpeg')
            if not frame or len(frame) > 512 * 1024:
                continue
            day = event['state']['day']
            total, hours = read_day(db_path, day)
            print(json.dumps(dict(date=day, total=total, hours=hours,
                                  jpeg=base64.b64encode(frame).decode('ascii')), separators=(',', ':')))
            emitted = True
        return 0 if (emitted and reached_end) or stop.is_set() else 2
    finally:
        stop.set()
        worker.join()


if __name__ == '__main__':
    result = main(*sys.argv[1:])
    # IPC output is unbuffered, and main has already joined the inference worker.
    # The upstream decoder thread is daemonized; do not race native teardown at EOF.
    os._exit(result)
