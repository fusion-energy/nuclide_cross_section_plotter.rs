import { test } from 'node:test';
import assert from 'node:assert/strict';
import { seriesToJson, seriesToCsv } from '../download.js';
import { citationsFor, termsFor } from '../citations.js';

const series = [
  {
    nuclide: 'Fe56', library: 'jendl-5.0', particle: 'neutron', mt: 16, reaction: '(n,2n)',
    temperature: '294K', units: 'barn', energy: Float64Array.of(1e7, 2e7), xs: Float64Array.of(0.1, 0.2),
  },
  {
    nuclide: 'Pb', library: 'endf-b8.1', particle: 'photon', mt: 502, reaction: '(gamma,coherent)',
    temperature: null, units: 'barn', energy: Float64Array.of(1e3), xs: Float64Array.of(5),
  },
];

test('each JSON series carries its library citations and terms', () => {
  const out = JSON.parse(seriesToJson(series));
  assert.equal(out.length, 2);
  assert.deepEqual(out[0].citations, citationsFor('jendl-5.0'));
  assert.equal(out[0].citations[0].doi, '10.1080/00223131.2022.2141903');
  assert.equal(out[0].terms, termsFor('jendl-5.0'));
  assert.match(out[0].terms, /CC BY 4\.0/);
  assert.deepEqual(out[1].citations.map((c) => c.doi), ['10.1016/j.nds.2026.04.001', '10.11578/endf/2571019']);
  assert.equal(out[1].temperature_K, null);
  assert.deepEqual(out[0].energy_eV, [1e7, 2e7]);
});

test('every CSV row ends with the DOI links of its library', () => {
  const lines = seriesToCsv(series).trimEnd().split('\n');
  assert.equal(lines[0], 'nuclide,library,particle,mt,reaction,temperature_K,units,energy_eV,xs,interpolation_law,cite');
  assert.equal(lines.length, 4);
  assert.equal(lines[1], 'Fe56,jendl-5.0,neutron,16,"(n,2n)",294,barn,10000000,0.1,,https://doi.org/10.1080/00223131.2022.2141903');
  assert.equal(lines[3], 'Pb,endf-b8.1,photon,502,"(gamma,coherent)",,barn,1000,5,,https://doi.org/10.1016/j.nds.2026.04.001 https://doi.org/10.11578/endf/2571019');
});
