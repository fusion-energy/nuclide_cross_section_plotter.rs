// The nuclear data libraries published at the data host, in the order the
// page offers them. `id` is the directory prefix on the host and the keyword
// yamc itself uses; `label` is what the page shows; `photon` and
// `photonuclear` say whether the library publishes photoatomic data (per
// element) and photonuclear data (per nuclide) as well as neutron data, so the
// page never asks for an index that cannot exist.
//
// Shared by the page and the engine (which refuses a library it has never
// heard of before fetching anything), so the two can never disagree about
// what is on offer.

export const LIBRARIES = Object.freeze([
  { id: 'endf-b8.1', label: 'ENDF/B-VIII.1', photon: true, photonuclear: false },
  { id: 'jeff-4.0', label: 'JEFF-4.0', photon: false, photonuclear: false },
  { id: 'jendl-5.0', label: 'JENDL-5.0', photon: true, photonuclear: false },
  { id: 'tendl-2025', label: 'TENDL-2025', photon: false, photonuclear: true },
  { id: 'tendl-2017', label: 'TENDL-2017', photon: false, photonuclear: true },
  { id: 'fendl-3.2d', label: 'FENDL-3.2d', photon: true, photonuclear: false },
]);

export const DEFAULT_LIBRARY = 'endf-b8.1';

/// The display label of a library id, or the id itself if unknown.
export function libraryLabel(id) {
  return LIBRARIES.find((l) => l.id === id)?.label ?? id;
}
