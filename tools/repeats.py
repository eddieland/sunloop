"""Run after node tools/listen.ts. Needs Python 3 and NumPy."""
import re
import subprocess
import sys
import wave
from pathlib import Path

import numpy as np


def spectra(samples, rate):
    # A Hann window every 100 ms. Sum stereo powers before taking logs so
    # opposing pans cannot cancel out. Keep low partials separately.
    length = rate // 10
    frames = samples.reshape(-1, length, 2)
    bands = np.unique(np.rint(np.geomspace(2, 1600, 49)).astype(int))
    window = np.hanning(length)[None, :, None]
    chunks = []
    for start in range(0, len(frames), 100):
        fft = np.fft.rfft(frames[start:start + 100] * window, axis=1)
        power = np.square(abs(fft)).sum(axis=2) / length**2
        chunks.append(np.add.reduceat(power, bands, axis=1)[:, :-1])
    log = 10 * np.log10(np.maximum(np.concatenate(chunks), 1e-11))
    # Differentiate away the shared colour of the sea. Compare the changes
    # in each band, including changes in loudness and rhythmic accents.
    change = np.diff(log, axis=0)
    return change / np.maximum(change.std(axis=0), 1e-6)


def check(change):
    # Every pair of disjoint three-second passages at 100 ms resolution.
    # Prefix sums of products along each diagonal give the cosine similarity.
    width = 30
    energy = np.r_[0, np.cumsum(np.sum(change**2, axis=1))]
    norm = np.sqrt(energy[width:] - energy[:-width])
    dots = change @ change.T
    best = (-1., 0, 0)
    above = pairs = 0
    for lag in range(width, len(norm)):
        totals = np.r_[0, np.cumsum(dots.diagonal(lag))]
        scale = norm[lag:] * norm[:-lag]
        values = (totals[width:] - totals[:-width]) / np.maximum(scale, 1e-12)
        i = int(values.argmax())
        best = max(best, (float(values[i]), i, i + lag))
        above += int(np.count_nonzero(values > .85))
        pairs += len(values)
    print(f'{pairs:,} pairs. {above} above 0.85. Highest {best[0]:.4f} at {best[1]/10:g} and {best[2]/10:g} s.')
    for lag in (70, 154):
        a, b = change[:-lag], change[lag:]
        corr = (a*b).sum() / np.sqrt((a*a).sum() * (b*b).sum())
        print(f'{lag/10:g} s spectral change correlation {corr:.5f}')


def periodicity(samples, rate):
    # Include the old 2.74 Hz bubble clock. Look for periodic energy
    # modulation at 10 ms resolution in 5 octave groups.
    size = rate // 100
    frames = samples.reshape(-1, size, 2)
    blocks = []
    for i in range(0, len(frames), 1000):
        fft = np.fft.rfft(frames[i:i+1000]*np.hanning(size)[None,:,None], axis=1)
        power = np.square(abs(fft)).sum(axis=2)
        blocks.append(np.add.reduceat(power, [0, 2, 6, 21, 60], axis=1))
    envelope = np.log(np.maximum(np.vstack(blocks), 1e-9))
    delta = np.diff(envelope, axis=0)
    lag = 100 / 2.74
    i = int(lag)
    a = delta[:-i-1]
    b = (1-(lag-i))*delta[i:-1] + (lag-i)*delta[i+1:]
    print('2.74 Hz envelope change correlation by band', np.round(
        (a*b).sum(axis=0)/np.sqrt((a*a).sum(axis=0)*(b*b).sum(axis=0)), 5))
    scan(envelope)


def scan(envelope):
    # Remove slow changes of scene with a centred 3 second running mean.
    # Unlike the differences above, a smooth repeated swell will show up here.
    padded = np.pad(envelope, ((150, 150), (0, 0)), mode='edge')
    sums = np.vstack((np.zeros(envelope.shape[1]), padded.cumsum(axis=0)))
    residual = envelope - (sums[301:] - sums[:-301]) / 301
    n = len(residual)
    fft = np.fft.rfft(residual, n=2*n, axis=0)
    ac = np.fft.irfft(abs(fft)**2, n=2*n, axis=0)[:n]
    ac /= np.maximum(ac[0], 1e-12)
    for i, band in enumerate(('0–200', '200–600', '600–2100', '2100–6000', '6000+')):
        col = ac[:, i]
        maxima = np.flatnonzero((col[1:-1] > col[:-2]) & (col[1:-1] >= col[2:])) + 1
        lags = maxima[(maxima >= 35) & (maxima <= 6000)]
        if len(lags):
            lag = lags[col[lags].argmax()]
            print(f'{band:>10} Hz: strongest recurrence {col[lag]:.3f} at {lag/100:g} s')


def levels(path):
    # FFmpeg's EBU R128 meter uses oversampled true peaks. Read the actual
    # delivery file. The phone is a deliberately band-limited mono proxy.
    for name, chain in (
        ('stereo', ''),
        ('left', 'pan=mono|c0=c0,'),
        ('right', 'pan=mono|c0=c1,'),
        ('mono', 'pan=mono|c0=0.5*c0+0.5*c1,'),
        ('phone', 'pan=mono|c0=0.5*c0+0.5*c1,highpass=f=350,highpass=f=350,lowpass=f=6500,'),
    ):
        log = subprocess.run([
            'ffmpeg', '-nostats', '-hide_banner', '-i', str(path), '-af',
            chain + 'ebur128=peak=true', '-f', 'null', '-',
        ], check=True, capture_output=True, text=True).stderr
        summary = log.split('Summary:')[-1]
        integrated, spread, peak = (float(re.search(rf'{key}:\s*([-\d.]+)', summary)[1])
                                    for key in ('I', 'LRA', 'Peak'))
        windows = re.findall(r' t:\s*([.\d]+).*? M:\s*([-\d.]+)\s+S:\s*([-\d.]+)', log)
        moment, short = (max((float(row[i]), float(row[0])) for row in windows) for i in (1, 2))
        print(f'{name}: {integrated} LUFS, {spread} LU range, {peak} dBTP, '
              f'max 400 ms {moment[0]} at {moment[1]:.1f} s, 3 s {short[0]} at {short[1]:.1f} s')
        if name == 'stereo' and (peak > -3 or integrated > -20 or short[0] > -16):
            raise ValueError('Check mix headroom, integrated or short-term level')


path = Path('captures/swim.wav')
with wave.open(str(path), 'rb') as audio:
    rate = audio.getframerate()
    assert rate == 48000 and audio.getnchannels() == 2 and audio.getsampwidth() == 2
    pcm = np.frombuffer(audio.readframes(audio.getnframes()), dtype='<i2').reshape(-1, 2)
    assert len(pcm) == 420 * rate
    end = np.flatnonzero(np.any(pcm, axis=1))[-1] + 1
    print(f'{len(pcm)/rate:g} s. Last {(len(pcm)-end)/rate:.3f} s silent.')
    x = pcm.astype('f') / 32768
    print(f'Peak {20*np.log10(abs(x).max()):.2f} dBFS. RMS {10*np.log10(np.mean(x*x)):.2f} dBFS.')
    check(spectra(x, rate))
    periodicity(x[:end//rate*rate], rate)

if '--levels' in sys.argv:
    levels(path)
