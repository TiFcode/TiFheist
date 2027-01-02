#!/usr/bin/env python3
"""Pre-render TiFheist quiz speech with Piper ro_RO-mihai-medium, normal pitch and natural speed, pack into one AAC file.
Outputs: voice/voice.mp3, voice/voice_index.json, voice/voice_data.js (embedded by build.cjs)."""
import json, re, subprocess, wave, io, base64, os
import numpy as np
from piper_tts import PiperVoice, SynthesisConfig

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
SR = 22050
BITRATE = '20k'

qs = open(os.path.join(ROOT, 'questions.js'), encoding='utf8').read()
QUESTIONS = json.loads(qs[qs.index('['):qs.rindex(']') + 1])
assert len(QUESTIONS) == 60

def norm(t):
    t = t.replace('×', ' ori ')
    t = re.sub(r'(\d)\s*:\s*(\d)', r'\1 împărțit la \2', t)
    t = t.replace('−', ' minus ')
    t = re.sub(r'°\s*C', ' grade Celsius', t)
    return re.sub(r'\s+', ' ', t).strip()

voice = PiperVoice.load(os.path.join(HERE, 'ro_RO-mihai-medium.onnx'))
cfg = SynthesisConfig(length_scale=1.0, noise_scale=0.5, noise_w_scale=0.333, normalize_audio=False)

def synth(text):
    buf = io.BytesIO()
    with wave.open(buf, 'wb') as w:
        voice.synthesize_wav(text, w, syn_config=cfg)
    buf.seek(0)
    with wave.open(buf, 'rb') as w:
        assert w.getframerate() == SR and w.getnchannels() == 1
        x = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32768
    return x

def process(x):
    raw = (np.clip(x, -1, 1) * 32767).astype(np.int16).tobytes()
    p = subprocess.run(['ffmpeg', '-v', 'error', '-f', 's16le', '-ar', str(SR), '-ac', '1', '-i', '-',
                        '-af', 'loudnorm', '-f', 'f32le', '-ar', str(SR), '-'], input=raw, capture_output=True, check=True)
    y = np.frombuffer(p.stdout, dtype=np.float32).copy()
    # trim leading/trailing near-silence, keep small margins
    env = np.abs(y)
    thr = max(0.01, env.max() * 0.02)
    idx = np.where(env > thr)[0]
    if len(idx):
        a = max(0, idx[0] - int(0.03 * SR))
        b = min(len(y), idx[-1] + int(0.06 * SR))
        y = y[a:b]
    # short fades
    f = int(0.008 * SR)
    if len(y) > 2 * f:
        y[:f] *= np.linspace(0, 1, f)
        y[-f:] *= np.linspace(1, 0, f)
    return y

clips = []  # (id, text)
clips.append(('intro', 'Răspunde corect și te las să pleci.'))
for i, e in enumerate(QUESTIONS):
    clips.append((f'q{i}', norm(e[1])))
for n in (1, 2, 3):
    clips.append((f'v{n}', f'Varianta {n}:'))
answers = []
for e in QUESTIONS:
    for a in e[2:5]:
        if a not in answers:
            answers.append(a)
for j, a in enumerate(answers):
    t = norm(a)
    if not re.search(r'[.!?]$', t):
        t += '.'
    clips.append((f'a{j}', t))
clips.append(('ok', 'Corect!'))
clips.append(('ok2', 'Bine, de data asta scapi.'))
clips.append(('bad', 'Greșit! Răspunsul corect era:'))

GAP = np.zeros(int(0.6 * SR), dtype=np.float32)
parts = [np.zeros(int(0.3 * SR), dtype=np.float32)]
pos = len(parts[0])
index = {}
texts = {}
os.makedirs(os.path.join(HERE, 'clips'), exist_ok=True)
for cid, text in clips:
    y = process(synth(text))
    index[cid] = [pos, len(y)]
    texts[cid] = text
    parts.append(y)
    parts.append(GAP)
    pos += len(y) + len(GAP)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-',
                    os.path.join(HERE, 'clips', cid + '.wav')], input=y.astype(np.float32).tobytes(), check=True)

full = np.concatenate(parts)
pcm = os.path.join(HERE, 'voice_full.wav')
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', pcm],
               input=full.astype(np.float32).tobytes(), check=True)
mp3 = os.path.join(HERE, 'voice.aac')
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', pcm, '-ac', '1', '-ar', str(SR), '-c:a', 'aac',
                '-b:a', BITRATE, '-map_metadata', '-1', '-f', 'adts', mp3], check=True)

# Decode the AAC and measure encoder delay so runtime offsets line up.
dec = subprocess.run(['ffmpeg', '-v', 'error', '-i', mp3, '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'],
                     capture_output=True, check=True).stdout
d = np.frombuffer(dec, dtype=np.float32)
# FFT cross-correlation
nfft = 1 << (len(full) + len(d) - 1).bit_length()
corr = np.fft.irfft(np.fft.rfft(d, nfft) * np.conj(np.fft.rfft(full, nfft)), nfft)
best = max(((lag, float(corr[lag])) for lag in range(-3000, 3001)), key=lambda t: t[1])
delay = best[0]
print('clips', len(clips), 'answers', len(answers), 'duration %.1f s' % (len(full) / SR),
      'mp3 bytes', os.path.getsize(mp3), 'decoder offset', delay)
for cid in index:
    index[cid][0] += delay
meta = {'sr': SR, 'clips': index, 'answers': {a: f'a{j}' for j, a in enumerate(answers)}, 'texts': texts}
json.dump(meta, open(os.path.join(HERE, 'voice_index.json'), 'w', encoding='utf8'), ensure_ascii=False)
b64 = base64.b64encode(open(mp3, 'rb').read()).decode()
runtime = {'sr': SR, 'clips': index, 'answers': meta['answers']}
with open(os.path.join(HERE, 'voice_data.js'), 'w', encoding='utf8') as f:
    wrapped = '\\n'.join(b64[i:i+4000] for i in range(0, len(b64), 4000))
    f.write('export const VOICE_MP3_B64 = "' + wrapped + '";\n')
    f.write('export const VOICE_INDEX = ' + json.dumps(runtime, ensure_ascii=False, separators=(',', ':')) + ';\n')
print('voice_data.js bytes', os.path.getsize(os.path.join(HERE, 'voice_data.js')))
