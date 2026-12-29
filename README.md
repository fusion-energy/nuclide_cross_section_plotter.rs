# Nuclide cross section plotter

The source of the Nuclide Cross Section Plotter hosted on [xsplot.com](https://xsplot.com).

[Direct link to the web app](https://fusion-energy.github.io/nuclide_cross_section_plotter.rs/index.html)

Search every published neutron, photon and photonuclear reaction across six
nuclear data libraries and temperatures, compare libraries and temperatures on one plot,
and download the data. Each table row is one nuclide, reaction, library and
temperature. The Library and Temperature columns are filtered with dropdowns
of checkboxes; the temperature dropdown lists all seven published
temperatures (250, 294, 600, 900, 1200 and 2500 K, plus 0 K for elastic
scattering only) and starts with 294 K ticked. The page is a static site
with no build step: plain JavaScript modules, Bootstrap and Plotly. Every
file it loads is served from this repository, so opening the page contacts no
third party.

## Where the data comes from

The cross sections are the Arrow files published at
`https://yamc-data.xsplot.com/<library>/<release>/<particle>/<Name>.arrow/`,
the same files the [yamc](https://github.com/fusion-neutronics/yamc) Monte
Carlo code reads. Each library is published as immutable releases, and
`<library>/latest.json` names the current one; the page reads it once per
library and takes every file of that library from that release. A release in
a data format the page does not read is refused with a message rather than
misread. Each release also publishes an `index.json` per particle listing
every nuclide, reaction and temperature, which is what the table is built
from.

Nothing is downloaded until a reaction is ticked. Each nuclide's `version.json`
carries the byte range and sha256 of every record batch (every piece fetched is
checked against it), and the reactions file is written
one batch per reaction and temperature, so plotting one cross section is one
small HTTP range request plus the energy grid of that temperature. The pieces
are spliced into an Arrow IPC stream and decoded in a Web Worker with
apache-arrow and an LZ4 codec (every published batch is LZ4-frame compressed).

Heating-local (MT 901) is the one reaction the data does not carry: it is the
heating (MT 301) with the energy of the photons deposited where they are made,
so it is worked out from the photon data. Ticking it loads yamc's own code,
compiled to WebAssembly (`pkg/`, 2 MB, once), and fetches the nuclide's photon
products, distributions (0.1 to 16 MB) and every reaction that makes photons.
The curve is the one yamc uses, to the last bit.

Libraries: ENDF/B-VIII.1, JEFF-4.0, JENDL-5.0, TENDL-2025, TENDL-2017 and
FENDL-3.2d. Temperatures: 250, 294, 600, 900, 1200 and 2500 K, plus the
unbroadened 0 K grid where only elastic scattering is published. Photon
cross sections (coherent, incoherent, photoelectric and pair production) are
per element and have no temperature.

Photonuclear cross sections ((gamma,n), (gamma,2n), (gamma,p) and the rest)
are TENDL-2025's and TENDL-2017's gamma evaluations, per nuclide, from
`photonuclear/index.json` and each nuclide's `photonuclear.arrow`. They are not
processed to a temperature or a common grid: each reaction keeps the
evaluation's own energy points and ENDF interpolation laws, so the page draws
each interval along its law (24 points between each pair; a coarse
linear-linear tabulation is curved on log axes) and downloads the evaluated
points with their laws (`interpolation` in the JSON, `interpolation_law` in the
CSV). The MT numbers follow ENDF-6 for an incident photon: MT 4 is (gamma,n),
MT 50 to 91 that neutron leaving the residual in each level, MT 102 is
(gamma,gamma). The whole file is fetched once per nuclide (72 kB for Fe56).

Both kinds are spelled `(gamma,...)`, and no library here publishes both, so
the page keeps them apart where a reader would otherwise take a missing
reaction for two libraries disagreeing: a photo-atomic row reads
`atomic (element)` in the Nucleons column, every photon-induced curve's name
ends in `photo-atomic` or `photonuclear`, and while one is drawn a note under
the plot says the two are different processes and which libraries publish
which. Example [9] draws them together: iron's photonuclear absorption peaks
near 18 MeV at about 3% of its photo-atomic total.

## Cite the nuclear data

Every cross section the page draws comes from an evaluated nuclear data
library, and the evaluators who made each library ask to be cited wherever
their data is used. If you use a plot or a download from this page, cite the
libraries it came from:

| Library | Made by | Cite |
| --- | --- | --- |
| ENDF/B-VIII.1 | CSEWG, released by the National Nuclear Data Center, BNL | G.P.A. Nobre, R. Capote, M.T. Pigni et al., Nucl. Data Sheets 210 (2026) 1-224, [doi:10.1016/j.nds.2026.04.001](https://doi.org/10.1016/j.nds.2026.04.001), and the library itself, [doi:10.11578/endf/2571019](https://doi.org/10.11578/endf/2571019) |
| JEFF-4.0 | the JEFF project, OECD Nuclear Energy Agency Data Bank | the JEFF-4.0 neutron data set, OECD NEA (2025), [doi:10.82555/e9ajn-a3p20](https://doi.org/10.82555/e9ajn-a3p20) (the journal paper is in preparation, so the NEA asks for the data set) |
| JENDL-5 | the Nuclear Data Center, JAEA | O. Iwamoto et al., J. Nucl. Sci. Technol. 60 (2023) 1-60, [doi:10.1080/00223131.2022.2141903](https://doi.org/10.1080/00223131.2022.2141903) (required by JAEA) |
| TENDL-2025, TENDL-2017 | A.J. Koning and D. Rochman, with J.-Ch. Sublet | A.J. Koning, D. Rochman, Nucl. Data Sheets 113 (2012) 2841, [doi:10.1016/j.nds.2012.11.002](https://doi.org/10.1016/j.nds.2012.11.002), and A.J. Koning et al., Nucl. Data Sheets 155 (2019) 1, [doi:10.1016/j.nds.2019.01.002](https://doi.org/10.1016/j.nds.2019.01.002) |
| FENDL-3.2d | the IAEA Nuclear Data Section | G. Schnabel et al., Nucl. Data Sheets 193 (2024) 1-78, [doi:10.1016/j.nds.2024.01.001](https://doi.org/10.1016/j.nds.2024.01.001) |

The page says the same in three places. A "Cite the nuclear data" section
under the plot lists every library with its references, DOIs and terms, the
libraries in the current plot first and marked. Hovering over a library's
name, in the table or in the Library dropdown, shows its citation. And every
download carries it: each JSON series has `citations` (a list of
`{reference, doi}`) and `terms`, the fields yamc gives a run's
`data_releases`, and the CSV has a `cite` column of DOI links. JEFF-4.0 and
JENDL-5 are released under CC BY 4.0, which asks for the credit and the terms
to travel with the data. [`nuclear-data.bib`](nuclear-data.bib) holds every
reference as BibTeX, with the full author lists.

The references are the ones each library's developers ask for, the same ones
yamc and yani cite in their docs, in each release's `NOTICE.md` and in each
run's results. `citations.js` holds them, and is the same file in
[materials_for_mc_online](https://github.com/shimwell/materials_for_mc_online)
and
[xsplot-angular-energy-distribution](https://github.com/fusion-energy/xsplot-angular-energy-distribution).

## Example plots

The links under the headline open ready-made plots: tritium breeding
(Li6 and Li7 (n,Xt) with Be9 and lead (n,2n) at 900 K, mixed libraries), one
reaction in six libraries (Fe56 (n,2n)), Doppler broadening (U238 capture at
six temperatures), neutron absorbers (B10, Li6, He3, Gd157, Cd113, Xe135),
fission (U233, U235, Pu239, U238, Th232), activation foils (Ni58, Al27, Fe56,
Nb93, In115, Au197) and photon interactions in lead. Each is just a URL hash,
so any plot you make can be shared the same way.

## Files

- `index.html`, `style.css`, `app.js`: the page and its controller
- `worker.js`: Web Worker that fetches and decodes; `deps.browser.js` names the vendored builds it uses
- `pkg/`: the yamc WebAssembly that builds heating-local; `pkg/CORE_COMMIT` names the yamc-and-yani commit it is from
- `vendor/`: Bootstrap, Plotly, apache-arrow and lz4js, copied in at pinned versions rather than loaded from a CDN
- `privacy.html`: the privacy notice linked from the page footer
- `engine.js`: fetch planning, byte-range splicing and caching; `arrow.js`: Arrow decoding
- `index_loader.js`, `table.js`: the reaction table (typed-array store, filters, sort, pages)
- `plot.js`, `url_state.js`, `download.js`: the figure, the shareable URL hash, JSON and CSV export
- `ranges.js`, `libraries.js`, `mt_names.js`: shared with [materials_for_mc_online](https://github.com/shimwell/materials_for_mc_online)
- `citations.js`, `nuclear-data.bib`: what to cite for each library, its terms, and the BibTeX; the same in every xsplot.com plotter
- `elements.js`, `photon.js`: element symbols and photon reaction names
- `photonuclear.js`: photonuclear reaction names, decoding, and drawing along ENDF interpolation laws
- `tests/`: Node unit tests and a Playwright end-to-end run against fixture data

## Running locally

```bash
python3 -m http.server 8000
```

then open [http://localhost:8000](http://localhost:8000). The page fetches
its data from the network.

## Tests

```bash
npm ci
npm test                 # unit tests against the fixtures in tests/fixtures
npx playwright install chromium
python3 -m http.server 8000 &
node tests/e2e.mjs       # drives the page in headless Chromium
```

The energy axis can be shown in eV or MeV; downloads are always in eV. The
sharing URL keeps the enabled libraries, selected reactions, axis scales and
energy unit in the hash, for example
`#l=endf-b8.1,jeff-4.0&s=endf-b8.1:Fe56:294:16.102;endf-b8.1:Fe56:600:16;jeff-4.0:Li6:294:1&e=MeV`.

## Rebuilding the wasm

`pkg/` is built from `crates/yamc-xs-wasm` of
[yamc-and-yani](https://github.com/fusion-neutronics/yamc-and-yani), checked
out beside this repository:

```bash
(cd ../yamc-and-yani/crates/yamc-xs-wasm && wasm-pack build --target web)
cp ../yamc-and-yani/crates/yamc-xs-wasm/pkg/yamc_xs_wasm{.js,.d.ts,_bg.wasm,_bg.wasm.d.ts} pkg/
git -C ../yamc-and-yani rev-parse HEAD > pkg/CORE_COMMIT
```

## Browser support

The page uses a module Web Worker: Chrome and Edge 80+, Firefox 114+, Safari 15+.
