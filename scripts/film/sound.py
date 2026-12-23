"""Makes the sound of the demo video from nothing but noise and sine waves: paper, clicks and a short tune.

    python scripts/film/sound.py <folder with cues.json>
"""
import json
import sys
import wave

import numpy as np

RATE = 48000
folder = sys.argv[1]
cues = json.load(open(f"{folder}/cues.json"))
length = int((cues["end"] + 0.1) * RATE)
music = np.zeros((length, 2))
paper = np.zeros((length, 2))
rng = np.random.default_rng(7)


def put(track, sound, at, gain=1.0, pan=0.0):
    start = max(0, int(at * RATE))
    sound = sound[: max(0, length - start)]
    track[start : start + len(sound), 0] += sound * gain * np.cos((pan + 1) * np.pi / 4)
    track[start : start + len(sound), 1] += sound * gain * np.sin((pan + 1) * np.pi / 4)


def band(noise, low, high):
    spectrum = np.fft.rfft(noise)
    hz = np.fft.rfftfreq(len(noise), 1 / RATE)
    spectrum *= 1 / (1 + (low / np.maximum(hz, 1)) ** 4) / (1 + (hz / high) ** 4)
    made = np.fft.irfft(spectrum, len(noise))
    return made / (np.abs(made).max() + 1e-9)


def rustle(seconds, grain=90, low=1400, high=9000):
    """Paper is a crowd of tiny cracks, so loud and quiet moments are scattered at random."""
    n = int(seconds * RATE)
    cracks = np.zeros(n)
    for at in rng.integers(0, n, int(grain * seconds)):
        size = int(rng.uniform(0.002, 0.02) * RATE)
        piece = np.exp(-np.linspace(0, 6, size)) * rng.uniform(0.15, 1) ** 2
        cracks[at : at + size] += piece[: n - at]
    shape = np.sin(np.linspace(0, np.pi, n)) ** 0.6
    return band(rng.normal(size=n) * (cracks + 0.06), low, high) * shape


def whoosh(seconds, low=250, high=2600):
    n = int(seconds * RATE)
    t = np.linspace(0, 1, n)
    a, b = band(rng.normal(size=n), low, high * 0.4), band(rng.normal(size=n), low * 2, high)
    swell = np.sin(np.pi * t**0.8) ** 2
    return (a * (1 - swell) + b * swell) * swell


def thud(low=95, seconds=0.22):
    t = np.arange(int(seconds * RATE)) / RATE
    return np.sin(2 * np.pi * (low * t + 9 * np.exp(-t * 30))) * np.exp(-t * 22) + 0.25 * band(rng.normal(size=len(t)), 600, 4000) * np.exp(-t * 60)


def tick(hz=2300, seconds=0.03):
    t = np.arange(int(seconds * RATE)) / RATE
    return (0.5 * np.sin(2 * np.pi * hz * t) + band(rng.normal(size=len(t)), 1500, 8000)) * np.exp(-t * 230)


def pluck(note, seconds=1.1, bright=1.0):
    """A wooden bar: one clear tone and a short knock four times higher."""
    hz = 440 * 2 ** ((note - 69) / 12)
    t = np.arange(int(seconds * RATE)) / RATE
    return np.sin(2 * np.pi * hz * t) * np.exp(-t * 5.5) + 0.32 * bright * np.sin(2 * np.pi * hz * 3.99 * t) * np.exp(-t * 26) + 0.1 * bright * np.sin(2 * np.pi * hz * 9.2 * t) * np.exp(-t * 60)


def bass(note, seconds):
    hz = 440 * 2 ** ((note - 69) / 12)
    t = np.arange(int(seconds * RATE)) / RATE
    return (np.sin(2 * np.pi * hz * t) + 0.3 * np.sin(4 * np.pi * hz * t)) * np.minimum(1, t * 90) * np.exp(-t * 2.4)


# The tune: 112 beats a minute, four chords, busier as the film goes on. It starts when the ball opens.
beat = 60 / 112
start = cues["crumple"][0] + 0.55
chords = [(45, [57, 60, 64, 67]), (41, [57, 60, 65, 69]), (48, [55, 60, 64, 67]), (43, [55, 59, 62, 69])]
pattern = [0, 2, 1, 3, 2, 1, 3, 2]
step = 0
at = start
while at < cues["logo"] - 0.05:
    root, notes = chords[(step // 8) % 4]
    into = (at - start) / (cues["logo"] - start)
    lift = 12 if step % 16 >= 8 or into > 0.55 else 0
    put(music, pluck(notes[pattern[step % 8]] + lift), at, 0.16 + 0.04 * (step % 4 == 0), 0.35 * np.sin(step * 1.3))
    if step % 8 in (0, 3, 6):
        put(music, bass(root - 12 if root > 44 else root, beat * 1.4), at, 0.26)
    if into > 0.18 and step % 4 == 2:
        put(music, band(rng.normal(size=int(0.09 * RATE)), 1200, 7000) * np.exp(-np.linspace(0, 7, int(0.09 * RATE))), at, 0.1)
    if into > 0.12 and step % 4 == 0:
        put(music, thud(62, 0.25), at, 0.34)
    if into > 0.4:
        put(music, tick(6000, 0.02), at, 0.045, 0.3)
    step += 1
    at = start + step * beat / 2
for i, note in enumerate([45, 57, 60, 64, 69, 72, 76]):
    put(music, pluck(note, 3.2) if i else bass(33, 3.2), cues["logo"] + i * 0.05, 0.24, (i - 3) * 0.15)
for i, note in enumerate([64, 67, 72, 76]):
    put(music, pluck(note + 12, 2.4), cues["logo"] + 0.62 + i * 0.13, 0.12, 0.3 - i * 0.2)

for i, at in enumerate(cues["drops"]):
    put(paper, thud(120 - i * 3), at, 0.5 if i == len(cues["drops"]) - 1 else 0.2, np.sin(i * 2))
    put(paper, rustle(0.22, 160), at, 0.2, np.sin(i * 2))
for i, at in enumerate(cues["pops"]):
    for n in range(6):
        put(paper, tick(900 + 130 * n, 0.04), at + n * 0.07, 0.13, -0.5 + n * 0.2)
    put(paper, whoosh(0.4), at - 0.1, 0.1)
for at in cues["clicks"]:
    put(paper, thud(210, 0.09), at, 0.3)
    put(paper, tick(1700), at, 0.3)
for i, at in enumerate(cues["keys"]):
    put(paper, tick(2600 + 500 * np.sin(i * 7.7), 0.02), at, 0.085, 0.2)
put(paper, rustle(1.5, 260), cues["crumple"][0], 0.62)
put(paper, whoosh(1.0), cues["crumple"][0] - 0.2, 0.3)
for at in cues["accordion"]:
    for n in range(10):
        put(paper, rustle(0.1, 200, 900), at + 0.05 + n * 0.055, 0.34, -0.6 + n * 0.13)
    put(paper, whoosh(0.9), at, 0.24)
for at in cues["blinds"]:
    for n in range(12):
        put(paper, whoosh(0.3, 500, 5000), at + 0.1 + n * 0.055, 0.2, 0.6 - n * 0.1)
        put(paper, thud(170 + n * 9, 0.07), at + 0.66 + n * 0.05, 0.14)
for at in cues["curl"]:
    put(paper, whoosh(1.3, 200, 2000), at, 0.42)
    put(paper, rustle(1.1, 120), at, 0.3)
for at in cues["pull"]:
    put(paper, rustle(0.45, 420, 1800, 11000), at + 0.03, 0.5, 0.3)
    put(paper, whoosh(0.9), at + 0.15, 0.24, 0.5)
for at in cues["folds"]:
    put(paper, rustle(0.4, 240), at, 0.42)
    put(paper, thud(150, 0.1), at + 0.32, 0.24)
for at in cues["fly"]:
    put(paper, whoosh(1.5, 220, 3200), at, 0.55, -0.2)
    for n in range(7):
        put(paper, whoosh(0.8, 300, 3500), at + 0.55 + n * 0.36, 0.2, np.sin(n * 2.1))

both = music * 0.9 + paper
# A little room around it.
for delay, gain in ((0.031, 0.16), (0.047, 0.12), (0.083, 0.08), (0.127, 0.05)):
    shift = int(delay * RATE)
    both[shift:] += both[:-shift, ::-1] * gain
fade = int(1.6 * RATE)
both[-fade:] *= np.linspace(1, 0, fade)[:, None] ** 1.5
both = np.tanh(both / np.abs(both).max() * 1.5) * 0.82
with wave.open(f"{folder}/sound.wav", "wb") as file:
    file.setnchannels(2)
    file.setsampwidth(2)
    file.setframerate(RATE)
    file.writeframes((both * 32767).astype("<i2").tobytes())
