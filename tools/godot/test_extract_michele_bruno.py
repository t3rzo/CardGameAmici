from pathlib import Path
import tempfile
import unittest

from PIL import Image

from extract_michele_bruno_frames import HEIGHTS, build_profile, key_frame


class ExtractMicheleBrunoTest(unittest.TestCase):
    def test_key_preserves_blue_black_feathers_and_removes_magenta(self):
        with tempfile.TemporaryDirectory() as temporary:
            source = Path(temporary) / "sprite.png"
            image = Image.new("RGB", (2, 1), (255, 0, 255))
            image.putpixel((1, 0), (24, 36, 60))
            image.save(source)
            keyed = key_frame(source)
            self.assertEqual(keyed.getpixel((0, 0)), (0, 0, 0, 0))
            self.assertEqual(keyed.getpixel((1, 0)), (24, 36, 60, 255))

    def test_two_bodies_share_a_baseline_without_enlarging_bruno(self):
        with tempfile.TemporaryDirectory() as temporary:
            output = Path(temporary)
            neutral = Image.new("RGBA", (120, 120))
            neutral.paste((24, 36, 60, 255), (42, 10, 78, 110))
            poses = {action: [neutral, neutral, neutral] for action in ("idle", "attack", "advance", "hit", "defeat")}
            shifted = Image.new("RGBA", neutral.size)
            shifted.alpha_composite(neutral, (12, 0))
            poses["advance"] = [neutral, shifted]
            for actor, height in HEIGHTS.items():
                settings = {"root": [60, 110], "attack_contact": 1, "attack_point": [77, 52]}
                profile = build_profile(actor, settings, poses, output)
                self.assertEqual(profile["base_height"], 128)
                self.assertEqual(profile["texture_scale"], 0.5)
                self.assertEqual(profile["animations"]["attack"]["contact_frame"], 1)
                self.assertEqual(profile["animations"]["attack"]["hand"], [round(17 * height / 200, 2), round(-58 * height / 200, 2)])
                self.assertTrue(profile["animations"]["idle"]["loop"])
                self.assertFalse(profile["animations"]["defeat"]["loop"])
                with Image.open(output / f"{actor}-idle.png") as atlas:
                    bounds = atlas.crop((0, 0, 320, 320)).getbbox()
                self.assertEqual(bounds[3], 300)
                self.assertEqual(bounds[3] - bounds[1], height)
                with Image.open(output / f"{actor}-advance.png") as atlas:
                    self.assertEqual(atlas.crop((0, 0, 320, 320)).getbbox(),
                                     atlas.crop((320, 0, 640, 320)).getbbox())


if __name__ == "__main__":
    unittest.main()
