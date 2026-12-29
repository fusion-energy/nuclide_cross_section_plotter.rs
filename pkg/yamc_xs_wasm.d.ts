/* tslint:disable */
/* eslint-disable */

/**
 * The nuclear data a page has fetched, and what is plotted from it.
 *
 * A nuclide lives in a directory of the page's choosing, named
 * `{nuclide}.arrow` and holding the published files. `reactions.arrow` and
 * `energy.arrow` may carry only the reactions and temperatures fetched so far.
 * Temperatures are the published labels, with or without the "K".
 */
export class CrossSections {
    free(): void;
    [Symbol.dispose](): void;
    /**
     * Hand over one published file, replacing any already at `path`.
     */
    addFile(path: string, bytes: Uint8Array): void;
    /**
     * Drop every file handed over. What has been read from them stays valid.
     */
    clear(): void;
    /**
     * The MTs heating-local is built from, which `reactions.arrow` has to
     * hold before `heatingLocal` is asked for. Needs
     * `products.arrow` alone.
     */
    heatingLocalMts(dir: string): Int32Array;
    /**
     * Heating-local (MT 901) of the nuclide in `dir`, in eV barns, or nothing
     * where the nuclide has no heating (MT 301).
     *
     * Needs `products.arrow`, `distributions.arrow`, `fission_photon.arrow`
     * where it is published, and every reaction of
     * `heatingLocalMts` that is published at `temperature`.
     */
    heatingLocal(dir: string, temperature: string): Curve | undefined;
    /**
     * The macroscopic cross section of a material for one reaction, on the
     * union of its nuclides' energy grids.
     *
     * `definition` is the material as JSON: `elements` and `nuclides`, each a
     * list of `{name, fraction}`; `density`, `{unit, value}`; and
     * `fraction_type`, "atom" unless given. Its nuclides are read from
     * `{root}/{nuclide}.arrow`, which must hold the total (MT 1) as well as
     * `mt`, or what `heatingLocal` needs for MT 901.
     */
    macroscopic(root: string, definition: string, mt: number, temperature: string): Curve;
    constructor();
    /**
     * The MTs the nuclide in `dir` has a cross section for at `temperature`,
     * ascending.
     */
    reactionMts(dir: string, temperature: string): Int32Array;
}

/**
 * A cross section and the energies (eV) it is given at.
 */
export class Curve {
    private constructor();
    free(): void;
    [Symbol.dispose](): void;
    energy: Float64Array;
    xs: Float64Array;
}

/**
 * The nuclides each element's natural abundance expands to, as a JSON object.
 */
export function elementNuclides(): string;

export function wasm_start(): void;

export type InitInput = RequestInfo | URL | Response | BufferSource | WebAssembly.Module;

export interface InitOutput {
    readonly memory: WebAssembly.Memory;
    readonly __wbg_crosssections_free: (a: number, b: number) => void;
    readonly __wbg_curve_free: (a: number, b: number) => void;
    readonly __wbg_get_curve_energy: (a: number) => [number, number];
    readonly __wbg_get_curve_xs: (a: number) => [number, number];
    readonly __wbg_set_curve_energy: (a: number, b: number, c: number) => void;
    readonly __wbg_set_curve_xs: (a: number, b: number, c: number) => void;
    readonly crosssections_addFile: (a: number, b: number, c: number, d: number, e: number) => void;
    readonly crosssections_clear: (a: number) => void;
    readonly crosssections_heatingLocal: (a: number, b: number, c: number, d: number, e: number) => [number, number, number];
    readonly crosssections_heatingLocalMts: (a: number, b: number, c: number) => [number, number, number, number];
    readonly crosssections_macroscopic: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number) => [number, number, number];
    readonly crosssections_new: () => number;
    readonly crosssections_reactionMts: (a: number, b: number, c: number, d: number, e: number) => [number, number, number, number];
    readonly elementNuclides: () => [number, number];
    readonly wasm_start: () => void;
    readonly __wbindgen_free: (a: number, b: number, c: number) => void;
    readonly __wbindgen_malloc: (a: number, b: number) => number;
    readonly __wbindgen_realloc: (a: number, b: number, c: number, d: number) => number;
    readonly __wbindgen_externrefs: WebAssembly.Table;
    readonly __externref_table_dealloc: (a: number) => void;
    readonly __wbindgen_start: () => void;
}

export type SyncInitInput = BufferSource | WebAssembly.Module;

/**
 * Instantiates the given `module`, which can either be bytes or
 * a precompiled `WebAssembly.Module`.
 *
 * @param {{ module: SyncInitInput }} module - Passing `SyncInitInput` directly is deprecated.
 *
 * @returns {InitOutput}
 */
export function initSync(module: { module: SyncInitInput } | SyncInitInput): InitOutput;

/**
 * If `module_or_path` is {RequestInfo} or {URL}, makes a request and
 * for everything else, calls `WebAssembly.instantiate` directly.
 *
 * @param {{ module_or_path: InitInput | Promise<InitInput> }} module_or_path - Passing `InitInput` directly is deprecated.
 *
 * @returns {Promise<InitOutput>}
 */
export default function __wbg_init (module_or_path?: { module_or_path: InitInput | Promise<InitInput> } | InitInput | Promise<InitInput>): Promise<InitOutput>;
