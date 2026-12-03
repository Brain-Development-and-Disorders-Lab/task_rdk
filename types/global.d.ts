/**
 * Delivery target, set at build time by the webpack `DefinePlugin` from
 * `--env target=...`. Either `"desktop"` (default) or `"spectrometer"`.
 */
declare var __TARGET__: string;
