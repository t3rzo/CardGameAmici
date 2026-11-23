"""Synthetic checks for fixed duo locomotion calibration and cached clips."""
import json
from pathlib import Path
import subprocess
import tempfile
import unittest

from PIL import Image, ImageDraw

import prepare_duo_locomotion as prepare


class DuoLocomotionTests(unittest.TestCase):
    def test_fixed_calibration_matches_idle_feet_using_canvas_center(self):
        composite = Image.new('RGB', (96, 64), 'magenta')
        ImageDraw.Draw(composite).rectangle((12, 24, 27, 55), fill='red')
        idle = Image.new('RGB', (64, 64), 'magenta')
        ImageDraw.Draw(idle).rectangle((20, 8, 39, 55), fill='red')
        calibration = prepare.calibrate(composite, idle, 0)
        self.assertEqual(calibration['crop'], [0, 0, 48, 64])
        self.assertEqual(calibration['scale'], 1.5)
        self.assertEqual(calibration['scaled_size'], [72, 96])
        self.assertEqual(calibration['offset'], [-4, -28])
        self.assertEqual(calibration['target_size'], [64, 64])

    def test_six_normalized_clips_and_content_validated_cache(self):
        with tempfile.TemporaryDirectory(dir=Path(__file__).parent) as temporary:
            work = Path(temporary)
            (work / 'sources').mkdir()
            source_frame = Image.new('RGB', (96, 64), 'magenta')
            draw = ImageDraw.Draw(source_frame)
            draw.rectangle((12, 24, 27, 55), fill='red')
            draw.rectangle((64, 24, 79, 55), fill='blue')
            source_frame.save(work / 'composite.png')
            idle = Image.new('RGB', (64, 64), 'magenta')
            ImageDraw.Draw(idle).rectangle((20, 8, 39, 55), fill='red')
            idle.save(work / 'idle.png')
            gestures = (
                "drawbox=x=12:y=24:w=16:h=32:color=yellow:t=fill:enable='gte(t,4)*lt(t,8)',"
                "drawbox=x=12:y=24:w=16:h=32:color=cyan:t=fill:enable='gte(t,8)',"
                "drawbox=x=64:y=24:w=16:h=32:color=green:t=fill:enable='gte(t,4)*lt(t,8)',"
                "drawbox=x=64:y=24:w=16:h=32:color=white:t=fill:enable='gte(t,8)'")
            self.video(work / 'composite.png', work / 'composite.mp4', 12, gestures)
            for actor in ('ugo', 'cesarini'):
                self.video(work / 'idle.png', work / 'sources' / f'{actor}-idle.mp4', 1)
            prepare.prepare(work / 'composite.mp4', work)
            record = json.loads((work / 'locomotion-calibration.json').read_text())
            self.assertEqual(record['source']['size'], [96, 64])
            self.assertEqual(record['source']['fps'], 24)
            clips = sorted((work / 'sources').glob('*-*.mp4'))
            outputs = [path for path in clips if not path.stem.endswith('-idle')]
            self.assertEqual(len(outputs), 6)
            expected_pixels = {'ugo-walk': (255, 0, 0), 'ugo-advance': (255, 255, 0),
                               'ugo-retreat': (0, 255, 255), 'cesarini-walk': (0, 0, 255),
                               'cesarini-advance': (0, 128, 0), 'cesarini-retreat': (255, 255, 255)}
            for path in outputs:
                first, metadata = prepare.first_frame(path)
                self.assertEqual(first.size, (64, 64))
                self.assertEqual(metadata['fps'], 24)
                self.assertAlmostEqual(metadata['duration'], 4, delta=0.05)
                actual = first.getpixel((30, 30))
                for channel, expected in zip(actual, expected_pixels[path.stem]):
                    self.assertAlmostEqual(channel, expected, delta=15,
                                           msg=f'{path.stem}: {actual}, expected {expected_pixels[path.stem]}')
            modified = {path: path.stat().st_mtime_ns for path in outputs}
            prepare.prepare(work / 'composite.mp4', work)
            self.assertEqual(modified, {path: path.stat().st_mtime_ns for path in outputs})
            broken = work / 'sources' / 'ugo-walk.mp4'
            original_hash = prepare.sha256(broken)
            broken.write_bytes(b'broken cached output')
            prepare.prepare(work / 'composite.mp4', work)
            self.assertEqual(prepare.sha256(broken), original_hash)
            for path in outputs:
                if path != broken:
                    self.assertEqual(path.stat().st_mtime_ns, modified[path])

    @staticmethod
    def video(frame, output, duration, filters=None):
        command = [prepare.FFMPEG, '-v', 'error', '-loop', '1', '-framerate', '24', '-i', str(frame)]
        if filters:
            command += ['-vf', filters]
        command += ['-t', str(duration), '-r', '24', '-pix_fmt', 'yuv420p', '-y', str(output)]
        subprocess.run(command, check=True)


if __name__ == '__main__':
    unittest.main()
