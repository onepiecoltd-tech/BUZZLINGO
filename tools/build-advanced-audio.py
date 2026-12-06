"""Render Mandarin workshop MP3s with a local MeloTTS model and FFmpeg."""
import argparse
import hashlib
import json
from collections import Counter
from pathlib import Path
import subprocess
import tempfile
import wave

import sherpa_onnx


ROOT = Path(__file__).resolve().parent.parent


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('model_dir', type=Path, help='Extracted vits-melo-tts-zh_en directory')
    model_dir = parser.parse_args().model_dir.resolve()
    model = sherpa_onnx.OfflineTtsVitsModelConfig(
        model=str(model_dir / 'model.onnx'),
        lexicon=str(model_dir / 'lexicon.txt'),
        tokens=str(model_dir / 'tokens.txt'),
        dict_dir=str(model_dir / 'dict'),
    )
    rules = ','.join(str(model_dir / f'{name}.fst') for name in ('date', 'number', 'phone', 'new_heteronym'))
    tts = sherpa_onnx.OfflineTts(sherpa_onnx.OfflineTtsConfig(
        model=sherpa_onnx.OfflineTtsModelConfig(vits=model, num_threads=2),
        rule_fsts=rules,
        max_num_sentences=1,
        silence_scale=0.55,
    ))
    workshops = json.loads((ROOT / 'content/curriculum/advanced-workshops.json').read_text(encoding='utf-8'))
    output = ROOT / 'dist/assets/audio/workshops'
    output.mkdir(parents=True, exist_ok=True)
    manifest = {}
    lessons_per_level = Counter()
    with tempfile.TemporaryDirectory() as folder:
        wav_path = Path(folder) / 'speech.wav'
        for workshop in workshops:
            level = workshop['level']
            lessons_per_level[level] += 1
            lesson_id = f'h{level}-workshop-{lessons_per_level[level]}'
            passage = workshop['listen'][0]
            rendered = tts.generate(passage, sid=0, speed=0.94)
            if not sherpa_onnx.write_wave(str(wav_path), rendered.samples, rendered.sample_rate):
                raise RuntimeError(f'Unable to save {lesson_id}')
            with wave.open(str(wav_path)) as wav:
                duration = wav.getnframes() / wav.getframerate()
            if duration < 8:
                raise RuntimeError(f'Audio too short for {lesson_id}: {duration:.1f}s')
            name = f'{lesson_id}.mp3'
            subprocess.run([
                'ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-i', str(wav_path),
                '-map_metadata', '-1', '-ac', '1', '-ar', '24000', '-c:a', 'libmp3lame', '-b:a', '48k',
                str(output / name),
            ], check=True)
            manifest[lesson_id] = {'textSha256': hashlib.sha256(passage.encode()).hexdigest(), 'file': name}
            print(f'{name}: {duration:.1f}s', flush=True)
    (ROOT / 'content/curriculum/advanced-audio.json').write_text(
        json.dumps(manifest, indent=2) + '\n', encoding='utf-8')


if __name__ == '__main__':
    main()
