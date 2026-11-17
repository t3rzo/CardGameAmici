"""Normalize a two-body Seedance locomotion composite to the approved idle canvases.

The first composite frame fixes each body's scale and feet alignment for all
three four-second segments. No per-frame bounds or transforms are applied.
"""
import argparse
import hashlib
import json
from pathlib import Path
import subprocess

import imageio_ffmpeg
from PIL import Image

from extract_illustrated_duo import FFMPEG, key_magenta

ACTORS = ('ugo', 'cesarini')
ACTIONS = ('walk', 'advance', 'retreat')
SEGMENT_SECONDS = 4
PIPELINE_VERSION = 1


def sha256(path):
    digest = hashlib.sha256()
    with path.open('rb') as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b''):
            digest.update(chunk)
    return digest.hexdigest()


def first_frame(path):
    reader = imageio_ffmpeg.read_frames(str(path), pix_fmt='rgb24')
    try:
        metadata = next(reader)
        frame = Image.frombytes('RGB', tuple(metadata['size']), next(reader))
    finally:
        reader.close()
    return frame, {'size': list(metadata['size']), 'fps': metadata['fps'],
                   'duration': metadata['duration']}


def calibrate(composite, idle, half_index):
    if composite.width % 2:
        raise ValueError('The composite must have two equal-width halves')
    half_width = composite.width // 2
    crop = [half_width * half_index, 0, half_width, composite.height]
    body = composite.crop((crop[0], 0, crop[0] + half_width, composite.height))
    body_bounds = key_magenta(body).getbbox()
    idle_bounds = key_magenta(idle).getbbox()
    if body_bounds is None or idle_bounds is None:
        raise ValueError('A keyed first frame is empty; cannot calibrate body height/feet')
    if idle.width % 2 or idle.height % 2:
        raise ValueError('Idle dimensions must be even for yuv420p output')
    scale = (idle_bounds[3] - idle_bounds[1]) / (body_bounds[3] - body_bounds[1])
    return {'crop': crop, 'source_bounds': list(body_bounds), 'idle_bounds': list(idle_bounds),
            'source_root': [half_width / 2, body_bounds[3]],
            'idle_root': [idle.width / 2, idle_bounds[3]],
            'scale': scale,
            'scaled_size': [max(1, round(half_width * scale)), max(1, round(composite.height * scale))],
            'offset': [round(idle.width / 2 - half_width / 2 * scale),
                       round(idle_bounds[3] - body_bounds[3] * scale)],
            'target_size': list(idle.size)}


def render_segment(source, output, calibration, fps, start):
    x, y, width, height = calibration['crop']
    scaled_width, scaled_height = calibration['scaled_size']
    offset_x, offset_y = calibration['offset']
    target_width, target_height = calibration['target_size']
    # Overlay accepts negative offsets, so bodies taller than their half-canvas
    # are clipped against the original idle canvas rather than rescaled again.
    filters = (
        f'[0:v]trim=start={start}:end={start + SEGMENT_SECONDS},setpts=PTS-STARTPTS,'
        f'crop={width}:{height}:{x}:{y}:exact=1,'
        f'scale={scaled_width}:{scaled_height}:flags=lanczos,format=rgba[body];'
        f'color=c=magenta:s={target_width}x{target_height}:r={fps}:d={SEGMENT_SECONDS},'
        f'format=rgba[canvas];'
        f'[canvas][body]overlay=x={offset_x}:y={offset_y}:shortest=1:format=rgb,'
        f'format=yuv420p[out]')
    temporary = output.with_name(output.stem + '.pending.mp4')
    try:
        subprocess.run([FFMPEG, '-v', 'error', '-i', str(source), '-filter_complex', filters,
                        '-map', '[out]', '-an', '-r', str(fps), '-t', str(SEGMENT_SECONDS),
                        '-c:v', 'libx264', '-crf', '12', '-preset', 'medium',
                        '-movflags', '+faststart', '-y', str(temporary)], check=True)
        temporary.replace(output)
    finally:
        if temporary.exists():
            temporary.unlink()


def prepare(source, work):
    source, work = Path(source).resolve(), Path(work).resolve()
    composite, metadata = first_frame(source)
    if metadata['duration'] + 0.05 < SEGMENT_SECONDS * len(ACTIONS):
        raise ValueError('Expected at least 12 seconds: walk 0-4, advance 4-8, retreat 8-12')
    if metadata['fps'] <= 0:
        raise ValueError('Source FPS must be positive')
    source_hash = sha256(source)
    record_path = work / 'locomotion-calibration.json'
    previous = json.loads(record_path.read_text()) if record_path.exists() else {}
    record = {'pipeline_version': PIPELINE_VERSION,
              'source': {'path': str(source), 'sha256': source_hash, **metadata},
              'segment_seconds': SEGMENT_SECONDS, 'actors': {}}
    # Calibrate both bodies before changing any output.
    for half_index, actor in enumerate(ACTORS):
        idle_path = work / 'sources' / f'{actor}-idle.mp4'
        idle, _ = first_frame(idle_path)
        record['actors'][actor] = {'idle_sha256': sha256(idle_path),
                                   'calibration': calibrate(composite, idle, half_index), 'outputs': {}}
    for actor, actor_record in record['actors'].items():
        old_actor = previous.get('actors', {}).get(actor, {})
        compatible = (previous.get('pipeline_version') == PIPELINE_VERSION
                      and previous.get('source', {}).get('sha256') == source_hash
                      and previous.get('source', {}).get('fps') == metadata['fps']
                      and previous.get('segment_seconds') == SEGMENT_SECONDS
                      and old_actor.get('idle_sha256') == actor_record['idle_sha256']
                      and old_actor.get('calibration') == actor_record['calibration'])
        for index, action in enumerate(ACTIONS):
            output = work / 'sources' / f'{actor}-{action}.mp4'
            old_output = old_actor.get('outputs', {}).get(action, {})
            cached = compatible and output.exists() and old_output.get('sha256') == sha256(output)
            if not cached:
                render_segment(source, output, actor_record['calibration'], metadata['fps'], index * SEGMENT_SECONDS)
            actor_record['outputs'][action] = {'path': str(output), 'sha256': sha256(output),
                                               'start': index * SEGMENT_SECONDS, 'duration': SEGMENT_SECONDS}
            print(f'{actor}-{action}: {"cached" if cached else "prepared"}')
    record_path.write_text(json.dumps(record, indent=2) + '\n')
    return record


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path, help='12-second composite: Ugo left, Cesarini right')
    parser.add_argument('--work', type=Path, default=Path('art/higgsfield-duo'))
    args = parser.parse_args()
    prepare(args.source, args.work)
