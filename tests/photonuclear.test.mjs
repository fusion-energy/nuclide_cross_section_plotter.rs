import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as arrow from 'apache-arrow';
import lz4 from 'lz4js';
import { createArrowDecoder } from '../arrow.js';
import { createEngine } from '../engine.js';
import {
  photonuclearReactionName, interpolate, drawnCurve, lawOf, decodePhotonuclear, POINTS_PER_INTERVAL,
} from '../photonuclear.js';
import {
  expandNeutronIndex, expandPhotonuclearIndex, mergeStores, KIND_NEUTRON, KIND_PHOTONUCLEAR,
} from '../index_loader.js';
import { buildDictionaries, filterRows, rowId, rowIndex, rowBit, reactionName, NO_TEMPERATURE } from '../table.js';
import { LIBRARIES } from '../libraries.js';
import { fixtureFetch, FIXTURE_RELEASE } from './fixture_fetch.mjs';

const ORIGIN = 'https://data.test';
const FIX = new URL('./fixtures/', import.meta.url).pathname;
const decoder = createArrowDecoder(arrow, lz4.decompress);
const readJson = (path) => JSON.parse(readFileSync(`${FIX}${path}`, 'utf8'));
const all = new Uint8Array(LIBRARIES.length).fill(1);

test('photonuclear MTs are named by the rules for an incident photon, not a neutron', () => {
  assert.equal(photonuclearReactionName(16), '(gamma,2n)');
  assert.equal(photonuclearReactionName(103), '(gamma,p)');
  assert.equal(photonuclearReactionName(107), '(gamma,a)');
  assert.equal(photonuclearReactionName(3), '(gamma,nonelastic)');
  // These differ from the neutron meaning of the same MT.
  assert.equal(photonuclearReactionName(4), '(gamma,n)');
  assert.equal(photonuclearReactionName(5), '(gamma,X)');
  assert.equal(photonuclearReactionName(50), '(gamma,n0)');
  assert.equal(photonuclearReactionName(51), '(gamma,n1)');
  assert.equal(photonuclearReactionName(90), '(gamma,n40)');
  assert.equal(photonuclearReactionName(91), '(gamma,nc)');
  assert.equal(photonuclearReactionName(102), '(gamma,gamma)');
  assert.equal(photonuclearReactionName(9999), 'MT 9999');
  assert.equal(reactionName(4, KIND_PHOTONUCLEAR), '(gamma,n)');
  assert.equal(reactionName(4, KIND_NEUTRON), '(n,level)');
});

test('each ENDF interpolation law gives its own value between two points', () => {
  const [x0, y0, x1, y1, x] = [1, 1, 100, 100, 10];
  assert.equal(interpolate(1, x0, y0, x1, y1, x), 1, 'histogram holds the left value');
  assert.equal(interpolate(2, x0, y0, x1, y1, x), 10, 'linear-linear');
  assert.ok(Math.abs(interpolate(3, x0, y0, x1, y1, x) - 50.5) < 1e-12, 'linear in ln x: halfway in ln x');
  assert.ok(Math.abs(interpolate(4, x0, y0, x1, y1, x) - Math.pow(100, 9 / 99)) < 1e-12, 'ln y linear in x');
  assert.ok(Math.abs(interpolate(5, x0, y0, x1, y1, x) - 10) < 1e-12, 'log-log');
  assert.equal(interpolate(5, 1, 0, 100, 100, 10), 50, 'a zero cross section makes log-log linear in ln x');
  assert.equal(interpolate(5, 0, 0, 100, 100, 10), 10, 'and a zero energy as well makes it linear-linear');
});

test('the drawn curve keeps every evaluated point and follows each region\'s law', () => {
  // Two regions: points 1-3 histogram, points 3-4 linear-linear.
  const energy = [1, 2, 4, 8];
  const xs = [5, 6, 7, 9];
  const c = drawnCurve(energy, xs, [3, 4], [1, 2]);
  assert.equal(lawOf([3, 4], [1, 2], 0), 1);
  assert.equal(lawOf([3, 4], [1, 2], 1), 1);
  assert.equal(lawOf([3, 4], [1, 2], 2), 2);
  for (let k = 0; k < energy.length; k++) {
    assert.ok([...c.energy].some((e, i) => e === energy[k] && c.xs[i] === xs[k]), `point ${k} is kept`);
  }
  // The histogram intervals are steps: (1,5) (2,5) (2,6) (4,6) (4,7).
  assert.deepEqual([...c.energy.subarray(0, 5)], [1, 2, 2, 4, 4]);
  assert.deepEqual([...c.xs.subarray(0, 5)], [5, 5, 6, 6, 7]);
  // The linear interval is filled in, log-spaced in energy, on the straight line.
  assert.equal(c.energy.length, 5 + POINTS_PER_INTERVAL);
  for (let i = 5; i < c.energy.length; i++) {
    assert.ok(Math.abs(c.xs[i] - (7 + (c.energy[i] - 4) / 2)) < 1e-12);
  }
});

test('the published Fe56 file decodes to one tabulation per MT with its laws', () => {
  const bytes = new Uint8Array(readFileSync(`${FIX}Fe56.photonuclear.arrow/photonuclear.arrow`));
  const byMt = decodePhotonuclear(decoder, bytes, 'Fe56');
  const index = readJson('index/tendl-2025/photonuclear/index.json');
  assert.deepEqual([...byMt.keys()].sort((a, b) => a - b), index.nuclides.Fe56.mts);
  for (const [mt, s] of byMt) {
    assert.equal(s.energy.length, index.nuclides.Fe56.energy_points[mt], `MT ${mt} has the points the index says`);
    assert.equal(s.breakpoints.at(-1), s.energy.length);
  }
  const twoN = byMt.get(16);
  assert.equal(twoN.energy[0], 20495180, 'the (gamma,2n) threshold, 20.50 MeV');
  assert.equal(twoN.energy.at(-1), 2e8);
  assert.throws(() => decodePhotonuclear(decoder, bytes, 'Fe57'), /holds Fe56/);
});

test('a photonuclear series is latest.json, version.json and one whole file, then memory', async () => {
  const fetchImpl = fixtureFetch({ origin: ORIGIN });
  const e = createEngine({ origin: ORIGIN, fetchImpl, decoder });
  const s = await e.photonuclearSeries('tendl-2025', 'Fe56', 16);
  assert.equal(s.mt, 16);
  assert.equal(s.dataVersion, '2026-11-14');
  assert.deepEqual(fetchImpl.log.map((l) => l.url), [
    '/tendl-2025/latest.json',
    `/tendl-2025/${FIXTURE_RELEASE}/photonuclear/Fe56.arrow/version.json`,
    `/tendl-2025/${FIXTURE_RELEASE}/photonuclear/Fe56.arrow/photonuclear.arrow`,
  ]);
  assert.ok(fetchImpl.log.every((l) => l.range === null), 'the file is fetched whole');
  const n = fetchImpl.log.length;
  const p = await e.photonuclearSeries('tendl-2025', 'Fe56', 103);
  assert.equal(p.mt, 103);
  assert.equal(fetchImpl.log.length, n, 'every MT of the nuclide came with the first');
  await assert.rejects(e.photonuclearSeries('tendl-2025', 'Fe56', 17), /no photonuclear MT 17/);
  await assert.rejects(e.photonuclearSeries('tendl-2025', 'Fe57', 16), /Fe57 is not published in tendl-2025/);
});

test('photonuclear rows have no temperature and never share a key with neutron rows', () => {
  const pn = expandPhotonuclearIndex(readJson('index/tendl-2025/photonuclear/index.json'));
  const n = expandNeutronIndex(readJson('index/tendl-2025/neutron/index.json'));
  assert.equal(pn.n, readJson('index/tendl-2025/photonuclear/index.json').nuclides.Fe56.mts.length);
  assert.ok([...pn.kind].every((k) => k === KIND_PHOTONUCLEAR));
  assert.ok([...pn.tmask].every((m) => m === 0));
  assert.equal(pn.z[0], 26);
  assert.equal(pn.a[0], 56);

  const merged = mergeStores([n, pn]);
  const dictionaries = buildDictionaries(merged);
  // Every temperature ticked: neutron rows expand to one per temperature,
  // photonuclear rows stay one each, with no temperature.
  const rows = filterRows(merged, dictionaries, {}, all, 0xff);
  const pnRows = [...rows].filter((r) => merged.kind[rowIndex(r)] === KIND_PHOTONUCLEAR);
  assert.equal(pnRows.length, pn.n);
  assert.ok(pnRows.every((r) => rowBit(r) === NO_TEMPERATURE));
  const ids = pnRows.map((r) => rowId(merged, r));
  assert.ok(ids.includes('tendl-2025/Fe56/16'));

  // `(gamma,2n)` finds the photonuclear MT 16 only; `2n` finds both kinds.
  const only = filterRows(merged, dictionaries, { reaction: '(gamma,2n)' }, all, 0xff);
  assert.deepEqual([...only].map((r) => rowId(merged, r)), ['tendl-2025/Fe56/16']);
  const both = [...filterRows(merged, dictionaries, { reaction: '2n' }, all, 0xff)].map((r) => merged.kind[rowIndex(r)]);
  assert.ok(both.includes(KIND_NEUTRON) && both.includes(KIND_PHOTONUCLEAR));
  // `gamma,n` is MT 4, not the neutron (n,level) of the same number.
  const gn = [...filterRows(merged, dictionaries, { reaction: 'gamma,n' }, all, 0xff)].map((r) => rowId(merged, r));
  assert.deepEqual(gn, ['tendl-2025/Fe56/4']);
});
