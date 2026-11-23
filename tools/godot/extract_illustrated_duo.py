"""Extract registered cel-shaded sprite atlases from authorized Seedance clips.

Run in the Higgsfield media sandbox (ffmpeg, numpy, Pillow), or equivalent local
toolchain. Input: sources/{actor}-{action}.mp4. No model/API calls or rescaling
per frame. The old pixel assets and the battle manifest are never overwritten.
"""
from pathlib import Path
import argparse
import json
import subprocess
import math
import hashlib
import numpy as np
from PIL import Image, ImageDraw

try:
    import imageio_ffmpeg
    FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
except ImportError:
    FFMPEG = 'ffmpeg'

ACTIONS = ('idle', 'attack', 'domain', 'hit', 'defeat', 'run', 'success', 'failure')
ACTORS = ('ugo', 'cesarini')
TEXTURE_PREFIX = 'res://assets/illustrated-duo/'
LOOP_ACTIONS = ('idle', 'run', 'walk')
GUARD_ACTIONS = ('attack', 'domain', 'hit', 'success', 'failure', 'advance', 'retreat')
SIZE, ROOT, HEIGHT, COUNT = 320, (160, 300), 256, 24


def key_magenta(image):
    rgb = np.asarray(image.convert('RGB')).astype(np.float32)
    difference = np.minimum(rgb[:, :, 0], rgb[:, :, 2]) - rgb[:, :, 1]
    strength = np.clip((difference - 25) / 70, 0, 1)
    strength *= (np.minimum(rgb[:, :, 0], rgb[:, :, 2]) > 65)
    alpha = np.uint8(np.rint((1 - strength) * 255))
    # Unmix the magenta matte only on partially transparent contour pixels.
    weight = alpha.astype(np.float32) / 255
    edge = (weight > 0) & (weight < 1)
    matte = np.array([255, 0, 255], dtype=np.float32)
    rgb[edge] = np.clip((rgb[edge] - (1-weight[edge, None])*matte) / weight[edge, None], 0, 255)
    rgba = np.dstack((rgb.astype(np.uint8), alpha))
    rgba[alpha == 0, :3] = 0
    return Image.fromarray(rgba)


def sample_clip(path, target):
    target.mkdir(parents=True, exist_ok=True)
    if 'imageio_ffmpeg' in globals():
        reader = imageio_ffmpeg.read_frames(str(path))
        metadata = next(reader)
        total = round(metadata['duration'] * metadata['fps'])
        reader.close()
    else:
        metadata = json.loads(subprocess.check_output([
            'ffprobe', '-v', 'error', '-select_streams', 'v:0',
            '-show_entries', 'stream=nb_frames,width,height', '-of', 'json', str(path)]))['streams'][0]
        total = int(metadata['nb_frames'])
    indexes = sorted(set(round(i*(total-1)/(COUNT-1)) for i in range(COUNT)))
    select = '+'.join(f'eq(n\\,{n})' for n in indexes)
    subprocess.run([FFMPEG, '-v', 'error', '-i', str(path), '-vf', f'select={select}',
                    '-fps_mode', 'vfr', '-frames:v', str(COUNT), '-y', str(target/'%02d.png')], check=True)
    frames = [key_magenta(Image.open(file)) for file in sorted(target.glob('*.png'))]
    assert len(frames) == COUNT, (path, len(frames))
    if path.stem.endswith(('-run', '-walk')):
        # Find a full stride inside the moving window; discard entry/exit guard.
        thumbnails = [np.asarray(f.resize((48,48)), dtype=float) for f in frames]
        candidates = []
        min_gap = max(6,math.ceil((COUNT-1)**2/(total-1)))
        for start in range(3,10):
            for end in range(start+min_gap,min(start+14,21)):
                closure = np.abs(thumbnails[start]-thumbnails[end]).mean()
                motion = max(np.abs(thumbnails[start]-f).mean() for f in thumbnails[start:end])
                if motion > 5:
                    candidates.append((closure,start,end))
        assert candidates, f'No moving stride found: {path}'
        _, start, end = min(candidates)
        first, last = indexes[start], indexes[end]
        stride_indexes = [round(first+i*(last-first)/(COUNT-1)) for i in range(COUNT)]
        select = '+'.join(f'eq(n\\,{n})' for n in stride_indexes)
        subprocess.run([FFMPEG, '-v', 'error', '-i', str(path), '-vf', f'select={select}',
            '-fps_mode', 'vfr', '-frames:v', str(COUNT), '-y', str(target/'%02d.png')], check=True)
        frames = [key_magenta(Image.open(file)) for file in sorted(target.glob('*.png'))]
        assert len(set(stride_indexes)) == COUNT and len(frames) == COUNT
    return frames


def build(work, actors=ACTORS, actions=ACTIONS, texture_prefix=TEXTURE_PREFIX, flip=False):
    texture_prefix = texture_prefix.rstrip('/') + '/'
    config = {'actors': list(actors), 'actions': list(actions),
              'texture_prefix': texture_prefix, 'flip': flip}
    legacy_config = {'actors': list(ACTORS), 'actions': list(ACTIONS),
                     'texture_prefix': TEXTURE_PREFIX, 'flip': False}
    output = work/'runtime'
    output.mkdir(exist_ok=True)
    old_manifest = json.loads((output/'manifest.json').read_text()) if (output/'manifest.json').exists() else {'fighters': {}}
    old_qa = json.loads((work/'qa.json').read_text()) if (work/'qa.json').exists() else {'actors': {}}
    same_config = old_manifest.get('extraction_config', legacy_config) == config
    manifest = {'pipeline_version': 3, 'style': 'illustrated', 'source_route': 'higgsfield-seedance_2_5',
                'extraction_config': config, 'fighters': {}}
    qa = {'status': 'needs-user-visual-review', 'actors': {}}
    for actor in actors:
        paths = {a: work/'sources'/f'{actor}-{a}.mp4' for a in actions}
        idle_path = work/'sources'/f'{actor}-idle.mp4'
        if not idle_path.exists():
            continue
        idle = sample_clip(idle_path, work/'decoded'/actor/'idle')
        if flip:
            idle = [frame.transpose(Image.Transpose.FLIP_LEFT_RIGHT) for frame in idle]
        idle_signature = hashlib.sha256(idle_path.read_bytes()).hexdigest()
        same_registration = old_manifest['fighters'].get(actor, {}).get('idle_signature') == idle_signature
        bounds = idle[0].getbbox()
        scale = HEIGHT/(bounds[3]-bounds[1])
        # Center of the original canvas is stable even for a wide lunge.
        source_root = (idle[0].width/2, bounds[3])
        guard = Image.new('RGBA',(SIZE,SIZE))
        resized_guard = idle[0].resize(tuple(round(v*scale) for v in idle[0].size),Image.Resampling.LANCZOS)
        guard.alpha_composite(resized_guard,(round(ROOT[0]-source_root[0]*scale),round(ROOT[1]-source_root[1]*scale)))
        info = {'base_height': HEIGHT, 'frame_count': COUNT, 'source_route': 'higgsfield-seedance_2_5',
                'idle_signature': idle_signature,
                'texture': f'{texture_prefix}{actor}-idle.png', 'animations': {}}
        actor_qa = {'scale': scale, 'source_root': source_root, 'actions': {}}
        for action, source in paths.items():
            if not source.exists():
                actor_qa['actions'][action] = {'status': 'missing'}
                continue
            destination = output/f'{actor}-{action}.png'
            previous = old_manifest['fighters'].get(actor, {}).get('animations', {}).get(action)
            previous_qa = old_qa.get('actors', {}).get(actor, {}).get('actions', {}).get(action)
            if previous and previous_qa and same_config and same_registration and old_manifest.get('pipeline_version') == 3 and destination.exists() and destination.stat().st_mtime >= source.stat().st_mtime:
                info['animations'][action] = previous
                actor_qa['actions'][action] = previous_qa
                continue
            frames = idle if action == 'idle' else sample_clip(source, work/'decoded'/actor/action)
            if flip and action != 'idle':
                frames = [frame.transpose(Image.Transpose.FLIP_LEFT_RIGHT) for frame in frames]
            atlas = Image.new('RGBA', (SIZE*6, SIZE*4))
            rendered, edges, empty = [], 0, 0
            for index, frame in enumerate(frames):
                assert frame.size == idle[0].size, f'Unexpected source size: {source}'
                resized = frame.resize(tuple(round(v*scale) for v in frame.size), Image.Resampling.LANCZOS)
                canvas = Image.new('RGBA', (SIZE, SIZE))
                canvas.alpha_composite(resized, (round(ROOT[0]-source_root[0]*scale), round(ROOT[1]-source_root[1]*scale)))
                if action in GUARD_ACTIONS and index in (0,COUNT-1):
                    canvas = guard.copy()
                box = canvas.getbbox()
                empty += box is None
                edges += box is not None and (box[0] == 0 or box[1] == 0 or box[2] == SIZE or box[3] == SIZE)
                rendered.append(canvas)
                atlas.paste(canvas, ((index%6)*SIZE, (index//6)*SIZE))
            assert empty == 0 and edges == 0, (actor, action, empty, edges)
            atlas.save(output/f'{actor}-{action}.png', optimize=True)
            fps = 12 if action in LOOP_ACTIONS else (16 if action == 'defeat' else 24)
            info['animations'][action] = {'texture': f'{texture_prefix}{actor}-{action}.png',
                'fps': fps, 'loop': action in LOOP_ACTIONS,
                'frames': [{'region': [(i%6)*SIZE, (i//6)*SIZE, SIZE, SIZE], 'offset': [-ROOT[0], -ROOT[1]]} for i in range(COUNT)]}
            if action in ('run', 'walk'):
                info['animations'][action]['stride'] = 200
            actor_qa['actions'][action] = {'status': 'extracted', 'frames': COUNT, 'empty': empty,
                'edge_contacts': edges, 'unique_frames': len(set(f.tobytes() for f in rendered)),
                'guard_boundaries': action in GUARD_ACTIONS,
                'guard_difference': float(np.abs(np.asarray(rendered[0], dtype=float)-np.asarray(rendered[-1], dtype=float)).mean())}
            board = Image.new('RGB', (SIZE*6, SIZE+30), '#101b2a')
            draw = ImageDraw.Draw(board)
            draw.text((12, 8), f'{actor.upper()} / {action}', fill='#f5d9a1')
            for column, index in enumerate((0, 4, 9, 14, 19, 23)):
                board.paste(rendered[index], (column*SIZE, 30), rendered[index])
            board.resize((960, 175)).save(work/f'{actor}-{action}-contact.jpg', quality=88)
        manifest['fighters'][actor] = info
        qa['actors'][actor] = actor_qa
    (output/'manifest.json').write_text(json.dumps(manifest, indent=2)+'\n')
    (work/'qa.json').write_text(json.dumps(qa, indent=2)+'\n')
    print(json.dumps({actor: list(info['animations']) for actor, info in manifest['fighters'].items()}))


def comma_list(value):
    values = tuple(part.strip() for part in value.split(','))
    if not all(values):
        raise argparse.ArgumentTypeError('Expected a nonempty comma-separated list')
    return tuple(dict.fromkeys(values))


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('work', type=Path)
    parser.add_argument('--actors', type=comma_list, default=ACTORS)
    parser.add_argument('--actions', type=comma_list, default=ACTIONS)
    parser.add_argument('--texture-prefix', default=TEXTURE_PREFIX)
    parser.add_argument('--flip', action='store_true', help='Mirror left-facing source clips to canonical right-facing sprites')
    args = parser.parse_args()
    build(args.work, actors=args.actors, actions=args.actions, texture_prefix=args.texture_prefix, flip=args.flip)
