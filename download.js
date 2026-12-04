// Downloading what is drawn, as JSON or CSV.
//
// One object (or one block of rows) per series, each carrying its own units
// and provenance, rather than parallel arrays: a file that names the library
// and temperature of every column is one that can be read a year later.
//
// A series published as evaluated points with ENDF interpolation laws
// (photonuclear) is downloaded as those points, not as the drawn line: the JSON
// gives its `interpolation` regions as ENDF does (`breakpoints`, 1-based last
// point of each region, and `laws`), the CSV the law of the interval each
// point starts. For the other particles both are absent or empty.
//
// Every series also carries what to cite for its library and the terms the
// library is redistributed under (see citations.js), so the credit its
// evaluators ask for travels with the data: in the JSON as `citations` and
// `terms`, the fields yamc gives a run's `data_releases`, and in the CSV as a
// `cite` column of DOI links.

import { citationsFor, termsFor, citeLinks } from './citations.js';
import { lawOf } from './photonuclear.js';

/// `series`: array of {nuclide, library, particle, mt, reaction, temperature,
/// units, energy, xs, breakpoints?, interpolation?} where energy and xs are
/// typed arrays.
export function seriesToJson(series) {
  const out = series.map((s) => ({
    nuclide: s.nuclide,
    library: s.library,
    particle: s.particle,
    mt: s.mt,
    reaction: s.reaction,
    temperature_K: s.temperature ? Number(s.temperature.replace(/K$/, '')) : null,
    units: s.units,
    energy_eV: Array.from(s.energy),
    xs: Array.from(s.xs),
    ...(s.interpolation ? { interpolation: { breakpoints: [...s.breakpoints], laws: [...s.interpolation] } } : {}),
    citations: citationsFor(s.library),
    terms: termsFor(s.library),
  }));
  return JSON.stringify(out, null, 1);
}

/// Long-form CSV: one row per point, with the series columns repeated and the
/// library's DOIs, space separated, in the last column. `interpolation_law` is
/// the ENDF law from that point to the next (1 histogram, 2 lin-lin, 3 lin-log,
/// 4 log-lin, 5 log-log), empty on a series that has none and on its last point.
export function seriesToCsv(series) {
  const lines = ['nuclide,library,particle,mt,reaction,temperature_K,units,energy_eV,xs,interpolation_law,cite'];
  for (const s of series) {
    const t = s.temperature ? s.temperature.replace(/K$/, '') : '';
    const head = `${s.nuclide},${s.library},${s.particle},${s.mt},"${s.reaction}",${t},${s.units},`;
    const cite = citeLinks(s.library);
    const last = s.energy.length - 1;
    for (let i = 0; i < s.energy.length; i++) {
      const law = s.interpolation && i < last ? lawOf(s.breakpoints, s.interpolation, i) : '';
      lines.push(`${head}${s.energy[i]},${s.xs[i]},${law},${cite}`);
    }
  }
  return lines.join('\n') + '\n';
}

/// Save text as a file through a temporary link (browser only).
export function downloadText(filename, text, mime) {
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 100);
}
