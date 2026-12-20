"""Generates the game's own engine loop, drift (tyre squeal) loop and failure sting.
Run:  python tools/make_sounds.py      (needs: pip install numpy)
Every loop contains a whole number of cycles of every component, so it repeats with no click or gap."""
import wave, numpy as np, os
SR = 44100
OUT = os.path.join(os.path.dirname(__file__), '..', 'assets', 'audio', 'sfx')
os.makedirs(OUT, exist_ok=True)
rng = np.random.default_rng(7)

def save(name, x, peak=0.8):
    x = x / (np.max(np.abs(x)) + 1e-9) * peak
    with wave.open(os.path.join(OUT, name), 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((x * 32767).astype('<i2').tobytes())

def periodic_noise(n, shape):
    """Noise built in the frequency domain with random phases: exactly periodic over n samples."""
    f = np.fft.rfftfreq(n, 1 / SR)
    spec = shape(f) * np.exp(1j * rng.uniform(0, 2 * np.pi, f.size)); spec[0] = 0
    return np.fft.irfft(spec, n)

# ---- engine: 2 s loop, 70 Hz firing frequency (140 cycles), lumpy idle at 14 Hz ----
L = 2.0; n = int(SR * L); t = np.arange(n) / SR; f0 = 70
eng = sum((1 / (k ** 0.8)) * np.sin(2 * np.pi * f0 * k * t + k * 0.7) for k in range(1, 25))
eng *= 1 + 0.28 * np.sin(2 * np.pi * 14 * t)                      # cylinder pulses
eng *= 1 + 0.10 * np.sin(2 * np.pi * 3 * t + 1.1)                 # slow wander
nz = periodic_noise(n, lambda f: np.exp(-((f - 400) / 500) ** 2)); eng += 0.12 * eng.std() * nz / nz.std()   # airy intake noise
eng = np.tanh(eng * 0.9)                                          # soft saturation = a warmer, gritty tone
save('engine-loop.wav', eng, 0.75)

# ---- drift: 2 s loop, band-limited screech with wobble ----
squeal = np.sin(2 * np.pi * (1700 * t + 40 * np.sin(2 * np.pi * 3 * t))) * 0.5 + np.sin(2 * np.pi * (2650 * t + 60 * np.sin(2 * np.pi * 2 * t + 0.6))) * 0.35
hiss = periodic_noise(n, lambda f: np.exp(-((f - 3000) / 1800) ** 2))
hiss = hiss / np.max(np.abs(hiss))
drift = squeal * (0.6 + 0.4 * np.sin(2 * np.pi * 5 * t + 0.3) ** 2) + 0.9 * hiss
save('drift-loop.wav', drift, 0.7)

# ---- failure: falling tone + thump, 1.1 s one-shot ----
d = 1.1; m = int(SR * d); u = np.arange(m) / SR
fq = 420 * np.exp(-u * 2.2) + 70
tone = np.sin(2 * np.pi * np.cumsum(fq) / SR) * np.exp(-u * 2.4)
thump = np.sin(2 * np.pi * 55 * u) * np.exp(-u * 9) * 1.2
grit = (rng.standard_normal(m)) * np.exp(-u * 14) * 0.25
save('failure.wav', tone + thump + grit, 0.8)
print('wrote engine-loop.wav, drift-loop.wav, failure.wav to', os.path.abspath(OUT))
