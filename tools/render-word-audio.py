"""Render the pronunciation bank from annotated pinyin, without an external TTS API."""
import argparse
import hashlib
import json
import re
import subprocess
import unicodedata
import wave
from collections import Counter
from functools import lru_cache
from pathlib import Path

import lameenc
import numpy as np
import onnxruntime as ort
from pypinyin import Style, pinyin

ROOT = Path(__file__).resolve().parents[1]
MODEL_SHA = 'bf30582eb1b012250a35b1a4a80e7dfbcf8485e7bb9de0d95efbbeef0e4ad86d'
MARKS = dict(zip('\u0304\u0301\u030c\u0300', '1234'))
PER_BANK = 400


def bare(s):
    # Retain the distinction between u and ü when stripping tone marks.
    return ''.join(c for c in unicodedata.normalize('NFD', re.sub('[üǖǘǚǜ]', 'v', s))
                   if c.isalpha())


@lru_cache(maxsize=None)
def readings(char):
    return sorted({bare(p) for p in pinyin(char, style=Style.NORMAL, heteronym=True)[0]},
                  key=lambda s: (-len(s), s))


def split(text, reading):
    """Use dictionary candidates for syllable boundaries only. Preserve supplied tones."""
    if not text:
        return [] if not reading else None
    if text == '儿' and reading == 'r':
        return ['r']
    for candidate in readings(text[0]):
        if bare(reading).startswith(candidate):
            suffix = split(text[1:], reading[len(candidate):])
            if suffix is not None:
                return [reading[:len(candidate)], *suffix]
    return None


def phoneme(syllable):
    tone = next((MARKS[c] for c in unicodedata.normalize('NFD', syllable) if c in MARKS), '5')
    base = bare(syllable)
    if base == 'r':
        return 'EE', 'er', tone
    if base[0] in 'aeo':
        return base[0].upper() * 2, base, tone
    length = 2 if base[1] == 'h' else 1
    initial, final = base[:length], base[length:]
    if final == 'i' and initial in ('z', 'c', 's'):
        final = 'i0'
    if final == 'i' and initial in ('zh', 'ch', 'sh', 'r'):
        final = 'ir'
    if initial in ('j', 'q', 'x', 'y') and final.startswith('u'):
        final = 'v' + final[1:]
    return initial, final, tone


def pronunciation(text, reading):
    syllables = split(text, reading)
    if not syllables:
        raise ValueError(f'Check pinyin for {text} ({reading})')
    phones = [phoneme(s) for s in syllables]
    tones = [s[2] for s in phones]
    # Basic tone sandhi within a word. Written dictionary readings remain unchanged.
    for i, char in enumerate(text[:-1]):
        if tones[i:i + 2] == ['3', '3']:
            tones[i] = '2'
        if char == '不' and tones[i:i + 2] == ['4', '4']:
            tones[i] = '2'
        if char == '一' and tones[i] == '1' and (not i or text[i - 1] != '第'):
            if tones[i + 1] == '4':
                tones[i] = '2'
            elif tones[i + 1] in '123':
                tones[i] = '4'
    return tuple(c for ph in phones for c in ph[:2]) + tuple(c for t in tones for c in (t, t))


def source():
    data = json.loads(subprocess.check_output(['node', 'tools/word-audio-inputs.mjs'], cwd=ROOT))
    codes, ids, alternatives = {}, [], {}
    counts = Counter(text for text, _ in data['entries'])
    for text, reading in data['entries']:
        key = pronunciation(text, reading)
        ids.append(codes.setdefault(key, len(codes)))
        if counts[text] > 1:
            # eSpeak's Mandarin dictionary accepts numbered syllables (e.g. huan2).
            parts = split(text, reading)
            alternatives[str(ids[-1])] = ''.join(
                ('er' if part == 'r' else bare(part)) + key[2*len(parts) + i*2]
                for i, part in enumerate(parts))
    return list(codes), {'sourceSha256': data['sha256'], 'ids': ids,
                         'alternatives': alternatives, 'banks': []}


def voice(directory):
    model = directory / 'model.onnx'
    if hashlib.sha256(model.read_bytes()).hexdigest() != MODEL_SHA:
        raise ValueError('Use the specified Chinese MeloTTS model export')
    tokens = dict(line.split() for line in (directory / 'tokens.txt').read_text().splitlines())
    options = ort.SessionOptions()
    options.intra_op_num_threads = 1
    session = ort.InferenceSession(str(model), options, providers=['CPUExecutionProvider'])
    return session, tokens


def blanks(values):
    result = np.zeros((1, len(values) * 2 + 1), dtype=np.int64)
    result[0, 1::2] = values
    return result


def render(voice_model, key):
    session, tokens = voice_model
    n = len(key) // 4
    for attempt in range(20):
        prefix = ['_']
        if attempt in (1, 3, 5) or (not attempt and key[0] in ('b', 'd', 'g', 'p', 't', 'k')):
            prefix.append('SP')
        suffix = ['.' if attempt < 3 else '!', '_']
        # Rare very quiet outputs benefit from different pause boundaries.
        if attempt >= 7:
            prefix = ['_', ','] if attempt % 2 else ['_', 'SP']
            suffix = [['.', '_'], ['!', '_'], ['_'], ['?', '_']][attempt % 4]
        if attempt >= 16:
            prefix = ['_', ',', ',']
            suffix = [',', '_'] if attempt < 18 else ['.', '_']
        x = blanks([tokens[c] for c in [*prefix, *key[:2*n], *suffix]])
        tones = blanks([0]*len(prefix) + list(key[2*n:]) + [0]*len(suffix))
        length = (1.15 if n == 1 else 1.03 if n == 2 else 1.0) + .1 * min(3, attempt)
        noise = .37 if attempt < 7 else .58
        if attempt >= 16:
            noise, length = .72, 1.12
        samples = session.run(['y'], {
            'x': x, 'x_lengths': np.array([x.shape[1]], np.int64), 'tones': tones,
            'sid': np.array([1], np.int64), 'noise_scale': np.array([noise], np.float32),
            'length_scale': np.array([length], np.float32), 'noise_scale_w': np.array([.25 if attempt < 7 else .45], np.float32),
        })[0].ravel()
        samples -= np.mean(samples)
        peak = float(np.max(abs(samples)))
        voiced = np.flatnonzero(abs(samples) > peak * .017)
        if peak < .01 or len(voiced) < 3175*n or voiced[-1]-voiced[0] < 6500*n:
            continue
        samples = samples[max(0, voiced[0]-4100):voiced[-1]+3600]
        samples *= min(.87/peak, .126/np.sqrt(np.mean(samples*samples)))
        return (samples * 32767).astype('<i2').tobytes()
    raise ValueError(f'No usable speech for {key}')


def encode(path):
    with wave.open(str(path), 'rb') as f:
        if (f.getframerate(), f.getnchannels(), f.getsampwidth()) != (44100, 1, 2):
            raise ValueError(f'Expected 44.1 kHz mono PCM for {path}')
        pcm = f.readframes(f.getnframes())
    x = np.frombuffer(pcm, '<i2').astype(float) / 32768
    if len(x) < 9000 or np.max(abs(x)) < .12 or np.sqrt(np.mean(x*x)) < .015:
        raise ValueError(f'Weak or truncated sample in {path}')
    encoder = lameenc.Encoder()
    encoder.set_channels(1)
    encoder.set_in_sample_rate(44100)
    encoder.set_out_sample_rate(24000)
    encoder.set_bit_rate(48)
    encoder.set_quality(2)
    return encoder.encode(pcm) + encoder.flush()


def pack(paths, output, number):
    # Independent encoders per clip. No MP3 frame relies on data from a preceding word.
    clips = [encode(p) for p in paths]
    if any(len(clip) % 144 for clip in clips):
        raise ValueError('Expected whole 48 kbps MPEG-2 Layer III frames')
    binary = b''.join(clips)
    (output / f'bank-{number:02}.mp3').write_bytes(binary)
    return {'sha256': hashlib.sha256(binary).hexdigest(), 'frames': [len(c)//144 for c in clips]}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('model', type=Path)
    parser.add_argument('cache', type=Path, help='Directory for content-addressed WAVs')
    args = parser.parse_args()
    keys, manifest = source()
    output = ROOT / 'content/word-audio'
    output.mkdir(exist_ok=True)
    args.cache.mkdir(parents=True, exist_ok=True)
    engine = None
    for start in range(0, len(keys), PER_BANK):
        paths = []
        for key in keys[start:start+PER_BANK]:
            path = args.cache / (hashlib.sha256(' '.join(key).encode()).hexdigest() + '.wav')
            if not path.exists():
                if engine is None:
                    engine = voice(args.model)
                pcm = render(engine, key)
                with wave.open(str(path), 'wb') as f:
                    f.setframerate(44100)
                    f.setnchannels(1)
                    f.setsampwidth(2)
                    f.writeframes(pcm)
            paths.append(path)
        manifest['banks'].append(pack(paths, output, start//PER_BANK))
    (output / 'index.json').write_text(json.dumps(manifest, separators=(',', ':')) + '\n')
    print(f"Packed {len(keys)} MP3s for {len(manifest['ids'])} written forms and readings.")


if __name__ == '__main__':
    main()
