"""Run with python3 -B -m unittest discover -s tests -p '*_region_test.py'."""
import importlib.util
from pathlib import Path
import unittest

spec = importlib.util.spec_from_file_location('replay', Path(__file__).resolve().parents[1] / 'resources/peoplecounter/replay.py')
replay = importlib.util.module_from_spec(spec)
spec.loader.exec_module(replay)


class RegionTest(unittest.TestCase):
    def test_only_bottom_center_in_region_reaches_counter(self):
        class Frame:
            shape = (100, 200, 3)
        detections = [
            ((62, 10, 82, 60), 'inside', 1),
            ((30, 10, 50, 90), 'outside even though box overlaps', 1),
            ((30, 10, 70, 30), 'on boundary', 1),
        ]
        class Engine:
            def detect(self, frame):
                return detections
        class Counter:
            def update(self, observations, timestamp, day):
                return list(observations), timestamp, day
        process_frame = replay.with_count_region((.25, .3, .8, .7))
        self.assertEqual(process_frame(Engine(), Counter(), Frame(), 12, 'day'), ([detections[0], detections[2]], 12, 'day'))
        detections.remove(detections[0]); detections.pop()
        self.assertEqual(process_frame(Engine(), Counter(), Frame(), 13, 'day'), ([], 13, 'day'))
