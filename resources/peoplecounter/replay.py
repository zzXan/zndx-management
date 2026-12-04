"""Adapter for the unmodified PeopleCounter video worker."""
import base64
from importlib import import_module
from contextlib import closing
from math import isfinite
import json
import os
from pathlib import Path
import queue
import sqlite3
import sys
import threading
import time
from datetime import datetime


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


def read_count_region(workdir):
    try:
        with (workdir / 'PeopleCounter' / 'count-region.json').open(encoding='utf-8') as config:
            region = json.loads(config.read(2049))
    except FileNotFoundError:
        return None
    keys = ('left', 'top', 'right', 'bottom')
    if not isinstance(region, dict) or set(region) != set(keys):
        raise ValueError('Invalid count region')
    values = tuple(region[key] for key in keys)
    if not all(type(v) in (int, float) and 0 <= v <= 1 and isfinite(v) for v in values):
        raise ValueError('Invalid count region')
    left, top, right, bottom = values
    if right - left < .01 or bottom - top < .01:
        raise ValueError('Invalid count region')
    return values


def with_count_region(region):
    left, top, right, bottom = region

    def process_frame(engine, counter, frame, timestamp, day):
        height, width = frame.shape[:2]
        # Filter before identity matching and persistence, not just the number in the UI.
        observations = [observation for observation in engine.detect(frame)
                        if left <= (observation[0][0] + observation[0][2]) / (2 * width) <= right
                        and top <= observation[0][3] / height <= bottom]
        return counter.update(observations, timestamp, day)

    return process_frame


def run_recording(root, video, workdir):
    cv2 = import_module('cv2')
    engine_module = import_module('peoplecounter.engine')
    core = import_module('peoplecounter.core')
    direction = import_module('peoplecounter.direction')
    region = read_count_region(workdir)
    lines = direction.load_lines(workdir / 'PeopleCounter' / 'direction-lines.json', video)
    capture = cv2.VideoCapture(video, cv2.CAP_FFMPEG)
    counter = None
    changes = threading.Condition()
    commands = queue.Queue(maxsize=32)
    stopped = threading.Event()

    def receive():
        try:
            while raw := sys.stdin.buffer.readline(256):
                command = json.loads(raw)
                if type(command['paused']) is not bool or command['rate'] not in (.5, 1, 1.5, 2):
                    break
                with changes:
                    commands.put_nowait(command)
                    changes.notify()
        finally:
            stopped.set()
            with changes:
                changes.notify()

    threading.Thread(target=receive, daemon=True).start()
    try:
        if not capture.isOpened():
            return 2
        fps = capture.get(cv2.CAP_PROP_FPS)
        fps = fps if 1 <= fps <= 240 else 25.
        stride = max(1, round(fps / 5))
        engine = engine_module.VisionEngine(root / 'models', provider='auto', confidence=.45, device_id=0)
        db_path = workdir / 'replay.sqlite3'
        counter = core.DailyCounter(db_path, min_hits=3, threshold=.78)
        directions = direction.DirectionCounter(counter.db, lines, video)
        process = with_count_region(region) if region else import_module('peoplecounter.worker').process_frame
        anchor = datetime.now().replace(hour=0, minute=0, second=0, microsecond=0)
        day = anchor.date().isoformat()
        rate, paused, index = 1., False, 0
        remaining, tick = 0., time.monotonic()
        while not stopped.is_set():
            with changes:
                while not stopped.is_set():
                    now = time.monotonic()
                    if not paused:
                        remaining -= (now - tick) * rate
                    tick = now
                    while not commands.empty():
                        command = commands.get_nowait()
                        paused, rate = command['paused'], command['rate']
                        print(json.dumps({'playback': command}, separators=(',', ':')))
                    if not paused and remaining <= 0:
                        break
                    changes.wait(None if paused else remaining / rate)
            if stopped.is_set():
                break
            if index:
                for _ in range(stride - 1):
                    if not capture.grab():
                        return 0
            ok, frame = capture.read()
            if not ok:
                return 0 if index else 2
            position = index / fps
            timestamp = anchor.timestamp() + position
            state = process(engine, counter, frame, timestamp, day)
            height, width = frame.shape[:2]
            crossings = directions.update(state['tracks'], width, height, timestamp, day)
            for track in state['tracks']:
                x1, y1, x2, y2 = map(int, track['box'])
                cv2.rectangle(frame, (x1, y1), (x2, y2), (80, 200, 70), 2)
            if region:
                left, top, right, bottom = region
                cv2.rectangle(frame, (round(left*width), round(top*height)), (round(right*width), round(bottom*height)), (255, 210, 60), 2)
            for line in lines:
                a = (round(line.a[0]*width), round(line.a[1]*height))
                b = (round(line.b[0]*width), round(line.b[1]*height))
                cv2.line(frame, a, b, (70, 200, 255), 2)
            if width > 1000:
                frame = cv2.resize(frame, (1000, max(1, round(height*1000/width))))
            ok, jpeg = cv2.imencode('.jpg', frame, [cv2.IMWRITE_JPEG_QUALITY, 75])
            if not ok or len(jpeg) > 512 * 1024:
                return 2
            total, hours = read_day(db_path, day)
            print(json.dumps(dict(date=day, total=total, hours=hours, position=position,
                                  jpeg=base64.b64encode(jpeg).decode('ascii'),
                                  **({'crossings': sum(crossings.values())} if lines else {})), separators=(',', ':')))
            index += stride
            remaining = stride / fps
        return 0
    finally:
        capture.release()
        if counter is not None:
            counter.close()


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
    if not live:
        return run_recording(root, video, workdir)
    video_worker = import_module('peoplecounter.worker')
    try:
        region = read_count_region(workdir) if live else None
    except (OSError, ValueError):
        return 2
    # This isolated subprocess owns one worker; keep the upstream installation unchanged.
    if region is not None:
        if not callable(getattr(video_worker, 'process_frame', None)):
            return 2
        setattr(video_worker, 'process_frame', with_count_region(region))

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
    worker = threading.Thread(target=video_worker.run_worker, args=(source, str(root / 'models'), str(db_path), settings, output, stop))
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
