// Photonuclear data: per-nuclide gamma evaluations (TENDL's `g-*.tendl`),
// published as `photonuclear/<Nuclide>.arrow/photonuclear.arrow`. Each row is
// one MT on its own energy grid, with the evaluation's ENDF interpolation laws
// rather than a shared, linearized grid, and there is no temperature.
//
// Not to be confused with photon.js: those are photoatomic interactions per
// element (coherent, incoherent, photoelectric, pair production).

import { MT_NAMES } from './mt_names.js';

/// The name of a photonuclear reaction, by ENDF-6's rules for an incident
/// particle other than a neutron. Most MTs mean what they mean for a neutron
/// with the projectile changed, `(n,2n)` becoming `(gamma,2n)`; these do not:
/// MT 4 is (z,n), one neutron out with the residual in any state; MT 50 to 91
/// are that neutron leaving the residual in level 0 to 40 or the continuum,
/// where for a neutron they would be inelastic levels; MT 5 is everything the
/// evaluation does not split out; MT 102 is radiative capture, (z,gamma).
export function photonuclearReactionName(mt) {
  mt = Number(mt);
  if (mt === 4) return '(gamma,n)';
  if (mt === 5) return '(gamma,X)';
  if (mt >= 50 && mt <= 90) return `(gamma,n${mt - 50})`;
  if (mt === 91) return '(gamma,nc)';
  if (mt === 102) return '(gamma,gamma)';
  const neutron = MT_NAMES[mt];
  return neutron?.startsWith('(n,') ? `(gamma,${neutron.slice(3)}` : `MT ${mt}`;
}

/// Points per interval when an interval is drawn along its interpolation law.
export const POINTS_PER_INTERVAL = 24;

/// The value at `x` between (x0, y0) and (x1, y1) under ENDF interpolation law
/// `law`: 1 histogram, 2 linear-linear, 3 linear in ln x, 4 ln y linear in x,
/// 5 log-log. Where a law's logarithm is undefined at an end (a zero cross
/// section, a zero energy), that axis alone is taken as linear: log-log with a
/// zero cross section at one end becomes linear in ln x.
export function interpolate(law, x0, y0, x1, y1, x) {
  if (law === 1) return y0;
  if (x1 === x0) return y0;
  const logX = (law === 3 || law === 5) && x0 > 0 && x1 > 0 && x > 0;
  const logY = (law === 4 || law === 5) && y0 > 0 && y1 > 0;
  const t = logX ? Math.log(x / x0) / Math.log(x1 / x0) : (x - x0) / (x1 - x0);
  return logY ? y0 * Math.pow(y1 / y0, t) : y0 + t * (y1 - y0);
}

/// The law of the interval from point k to point k + 1 (0-based): that of the
/// first region whose last point, a 1-based breakpoint, is k + 2 or beyond.
export function lawOf(breakpoints, laws, k) {
  for (let j = 0; j < breakpoints.length; j++) if (breakpoints[j] >= k + 2) return laws[j];
  return laws[laws.length - 1] ?? 2;
}

/// The tabulation as a line to draw: every evaluated point, and between each
/// pair the curve its interpolation law describes, so a coarse grid draws
/// correctly on log or linear axes alike. A histogram interval is a step.
/// Points are spaced logarithmically in energy where the interval allows.
export function drawnCurve(energy, xs, breakpoints, laws, perInterval = POINTS_PER_INTERVAL) {
  const n = energy.length;
  if (n < 2) return { energy: Float64Array.from(energy), xs: Float64Array.from(xs) };
  const outE = [energy[0]];
  const outY = [xs[0]];
  for (let k = 0; k < n - 1; k++) {
    const x0 = energy[k], x1 = energy[k + 1], y0 = xs[k], y1 = xs[k + 1];
    const law = lawOf(breakpoints, laws, k);
    if (law === 1) {
      outE.push(x1);
      outY.push(y0);
    } else if (x1 > x0) {
      const logSpaced = x0 > 0;
      for (let i = 1; i < perInterval; i++) {
        const f = i / perInterval;
        const x = logSpaced ? x0 * Math.pow(x1 / x0, f) : x0 + f * (x1 - x0);
        outE.push(x);
        outY.push(interpolate(law, x0, y0, x1, y1, x));
      }
    }
    outE.push(x1);
    outY.push(y1);
  }
  return { energy: Float64Array.from(outE), xs: Float64Array.from(outY) };
}

/// Decode a `photonuclear.arrow` file (one record batch per MT) into series by
/// MT: `{mt, energy, xs, breakpoints, interpolation}`, energies in eV and cross
/// sections in barn as evaluated.
export function decodePhotonuclear(decoder, bytes, name) {
  const byMt = new Map();
  for (const batch of decoder.readBatches(bytes)) {
    const rowName = decoder.scalar(batch, 'name');
    if (rowName !== name) throw new Error(`${name}: photonuclear.arrow holds ${rowName}`);
    const mt = decoder.scalar(batch, 'mt');
    const energy = decoder.f64List(batch, 'energy');
    const xs = decoder.f64List(batch, 'xs');
    const breakpoints = decoder.scalarList(batch, 'breakpoints');
    const interpolation = decoder.scalarList(batch, 'interpolation');
    if (energy.length !== xs.length || breakpoints.length !== interpolation.length
        || breakpoints[breakpoints.length - 1] !== energy.length) {
      throw new Error(`${name} MT ${mt}: the tabulation and its interpolation regions disagree`);
    }
    byMt.set(mt, { mt, energy, xs, breakpoints, interpolation });
  }
  return byMt;
}
