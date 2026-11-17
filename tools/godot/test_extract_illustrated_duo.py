"""Focused regression checks for registered illustrated cast extraction."""
import importlib.util
import json
from pathlib import Path
import subprocess
import tempfile
import unittest
from unittest.mock import patch

import numpy as np
from PIL import Image, ImageDraw

spec = importlib.util.spec_from_file_location('extract_illustrated_duo', Path(__file__).with_name('extract_illustrated_duo.py'))
extract = importlib.util.module_from_spec(spec)
spec.loader.exec_module(extract)


class IllustratedCastExtractionTests(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory(dir=Path(__file__).parent)
        self.addCleanup(self.temporary.cleanup)
        self.work = Path(self.temporary.name)
        (self.work / 'sources').mkdir()
        self.idle = Image.new('RGBA', (64, 64))
        ImageDraw.Draw(self.idle).rectangle((20, 8, 39, 55), fill='red')
        ImageDraw.Draw(self.idle).rectangle((20, 8, 23, 55), fill='blue')
        self.moving = Image.new('RGBA', (64, 64))
        ImageDraw.Draw(self.moving).rectangle((24, 20, 39, 55), fill='red')

    def source(self, actor, action):
        (self.work / 'sources' / f'{actor}-{action}.mp4').write_bytes(b'synthetic-clip')

    def frames(self, path, target):
        frame = self.idle if path.stem.endswith('-idle') else self.moving
        return [frame.copy() for _ in range(24)]

    def manifest(self):
        return json.loads((self.work / 'runtime' / 'manifest.json').read_text())

    def test_left_facing_sources_mirror_before_fixed_idle_registration(self):
        for action in ('idle', 'advance', 'retreat', 'walk'):
            self.source('mario', action)
        with patch.object(extract, 'sample_clip', side_effect=self.frames):
            extract.build(self.work, actors=('mario',), actions=('idle', 'advance', 'retreat', 'walk'), flip=True,
                          texture_prefix='res://assets/illustrated-cast')
        manifest = self.manifest()['fighters']['mario']
        self.assertEqual(manifest['texture'], 'res://assets/illustrated-cast/mario-idle.png')
        self.assertFalse(manifest['animations']['advance']['loop'])
        self.assertFalse(manifest['animations']['retreat']['loop'])
        self.assertTrue(manifest['animations']['walk']['loop'])
        self.assertEqual(manifest['animations']['walk']['stride'], 200)
        atlas = Image.open(self.work / 'runtime' / 'mario-idle.png')
        left = np.asarray(atlas.crop((130, 60, 140, 200)))
        right = np.asarray(atlas.crop((206, 60, 214, 200)))
        self.assertGreater(left[:, :, 0].mean(), 240)
        self.assertGreater(right[:, :, 2].mean(), 240)
        qa = json.loads((self.work / 'qa.json').read_text())['actors']['mario']
        self.assertEqual(qa['source_root'], [32.0, 56])
        # A crouched action keeps idle's scale/root: its top drops to y=108,
        # instead of being enlarged to the full 256 px target height.
        movement = Image.open(self.work / 'runtime' / 'mario-advance.png').crop((320, 0, 640, 320))
        opaque_rows = np.where(np.asarray(movement)[:, :, 3] >= 128)[0]
        self.assertEqual(int(opaque_rows.min()), 108)
        self.assertEqual(int(opaque_rows.max()), 298)

    def test_changed_flip_and_texture_namespace_invalidate_cached_animation(self):
        self.source('ugo', 'idle')
        with patch.object(extract, 'sample_clip', side_effect=self.frames):
            extract.build(self.work)
            first = (self.work / 'runtime' / 'ugo-idle.png').read_bytes()
            extract.build(self.work, texture_prefix='res://assets/new/')
            second = (self.work / 'runtime' / 'ugo-idle.png').read_bytes()
            self.assertEqual(self.manifest()['fighters']['ugo']['animations']['idle']['texture'],
                             'res://assets/new/ugo-idle.png')
            extract.build(self.work, texture_prefix='res://assets/new/', flip=True)
            third = (self.work / 'runtime' / 'ugo-idle.png').read_bytes()
        self.assertEqual(first, second)
        self.assertNotEqual(second, third)

    def test_advance_and_retreat_decode_whole_clip_without_stride_detection(self):
        still = Image.new('RGB', (64, 64), 'magenta')
        ImageDraw.Draw(still).rectangle((20, 8, 39, 55), fill='red')
        still.save(self.work / 'source.png')
        original = self.work / 'source.mp4'
        subprocess.run([extract.FFMPEG, '-v', 'error', '-loop', '1', '-i', str(self.work / 'source.png'),
                        '-t', '2', '-r', '24', '-pix_fmt', 'yuv420p', '-y', str(original)], check=True)
        for action in ('advance', 'retreat'):
            with self.subTest(action=action):
                path = self.work / f'mario-{action}.mp4'
                path.write_bytes(original.read_bytes())
                frames = extract.sample_clip(path, self.work / action)
                self.assertEqual(len(frames), 24)
                self.assertIsNotNone(frames[-1].getbbox())

    def test_legacy_default_atlas_keeps_original_registration(self):
        self.source('ugo', 'idle')
        with patch.object(extract, 'sample_clip', side_effect=self.frames):
            extract.build(self.work)
        atlas = Image.open(self.work / 'runtime' / 'ugo-idle.png')
        frame = atlas.crop((0, 0, 320, 320))
        expected = Image.new('RGBA', (320, 320))
        resized = self.idle.resize((341, 341), Image.Resampling.LANCZOS)
        expected.alpha_composite(resized, (-11, 1))
        self.assertEqual(frame.tobytes(), expected.tobytes())
        self.assertEqual(self.manifest()['fighters']['ugo']['animations']['idle']['texture'],
                         'res://assets/illustrated-duo/ugo-idle.png')


if __name__ == '__main__':
    unittest.main()
