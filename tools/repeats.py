"""Run after node tools/listen.ts. Needs Python 3 and NumPy."""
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


with wave.open(str(Path('captures/swim.wav')), 'rb') as audio:
    rate = audio.getframerate()
    assert rate == 48000 and audio.getnchannels() == 2 and audio.getsampwidth() == 2
    pcm = np.frombuffer(audio.readframes(audio.getnframes()), dtype='<i2').reshape(-1, 2)
    assert len(pcm) == 420 * rate
    end = np.flatnonzero(np.any(pcm, axis=1))[-1] + 1
    print(f'{len(pcm)/rate:g} s. Last {(len(pcm)-end)/rate:.3f} s silent.')
    x = pcm.astype('f') / 32768
    print(f'Peak {20*np.log10(abs(x).max()):.2f} dBFS. RMS {10*np.log10(np.mean(x*x)):.2f} dBFS.')
    active = x[:end//rate*rate]
    check(spectra(active, rate))
    periodicity(active, rate)
