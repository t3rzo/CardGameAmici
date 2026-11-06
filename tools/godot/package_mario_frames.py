"""Copy Mario's accepted raster atlas and register his presentation metadata."""
from pathlib import Path
import json
import shutil

ROOT = Path(__file__).resolve().parents[2]
ART = ROOT / 'art/mario-postongino/frames24/runtime'
DEST = ROOT / 'godot/assets/battle'


def package():
    info = json.loads((ART / 'fighter.json').read_text())
    assert info['base_height'] == 128 and info['frame_count'] == 24
    for action, animation in info['animations'].items():
        assert len(animation['frames']) == 24
        animation['fps'] = 10 if action == 'idle' else 16
    shutil.copyfile(ART / info['texture'], DEST / info['texture'])
    info['texture'] = 'res://assets/battle/' + info['texture']
    manifest_path = DEST / 'manifest.json'
    manifest = json.loads(manifest_path.read_text())
    manifest['fighters']['mario'] = info
    manifest_path.write_text(json.dumps(manifest, indent=2) + '\n')
    print('Mario:120frames,128px body,root100/170,idle10fps,defeat16fps')


if __name__ == '__main__':
    package()
