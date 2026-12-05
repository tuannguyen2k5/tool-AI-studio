import { describe, expect, it } from 'vitest';
import {
  encodeWav,
  mixMasterAudio,
  normalizeBgmPreset,
  synthesizeBgmSamples,
} from '../shared/audio/proceduralAudio.js';

describe('Procedural Audio Synthesizer & Mixer', () => {
  it('synthesizes non-silent BGM and encodes valid RIFF/WAVE bytes', () => {
    const bgm = synthesizeBgmSamples('gentle_folk', 2.0, 44100);
    expect(bgm.length).toBe(88200);
    const maxAmp = bgm.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
    expect(maxAmp).toBeGreaterThan(0.01);

    const wav = encodeWav(bgm, 44100);
    const header = String.fromCharCode(wav[0], wav[1], wav[2], wav[3]);
    expect(header).toBe('RIFF');
    expect(wav.byteLength).toBe(44 + bgm.length * 2);
  });

  it('ducks BGM volume smoothly during active dialogue', () => {
    const speech = new Float32Array(44100).fill(0); // silent speech buffer to measure pure ducked BGM
    const unDucked = mixMasterAudio(2.0, 'gentle_folk', 0.8, [], [], 44100);
    const ducked = mixMasterAudio(
      2.0,
      'gentle_folk',
      0.8,
      [{ startSec: 0.5, samples: speech }],
      [],
      44100
    );

    // Measure RMS in [0.8s, 1.3s]
    let rmsUn = 0;
    let rmsDu = 0;
    for (let i = Math.floor(0.8 * 44100); i < Math.floor(1.3 * 44100); i++) {
      rmsUn += unDucked[i] * unDucked[i];
      rmsDu += ducked[i] * ducked[i];
    }
    expect(rmsDu).toBeLessThan(rmsUn * 0.2);
  });

  it('normalizes invalid AI-generated BGM preset names safely without crashing', () => {
    expect(normalizeBgmPreset('epic_orchestral')).toBe('epic_history');
    expect(normalizeBgmPreset('unknown_xyz', 'lofi_study')).toBe('lofi_study');
    const fallbackSamples = synthesizeBgmSamples('epic_orchestral' as any, 1.0, 44100);
    expect(fallbackSamples.length).toBe(44100);
    const peak = fallbackSamples.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
    expect(peak).toBeGreaterThan(0.01);
  });
});
