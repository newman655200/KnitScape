export const MAX_SIM_SCALE = 6;
export const MIN_SIM_SCALE = 0.6;

export {
  DEFAULT_MACHINE_GAUGE,
  MAX_MACHINE_GAUGE,
  MIN_MACHINE_GAUGE,
} from "./domain/machineGauge.js";

export const DEFAULT_YARN_COLOR = "rgba(190,190,190,1)";


export const DEFAULT_YARN_PLIES = [
  {
    name: "main",
    color: DEFAULT_YARN_COLOR,
    diameter: 0.24,
    lengthScaleY: 1,
    enabled: true,
    texture: null,
  },
  {
    name: "companion",
    color: "rgba(80,140,220,1)",
    diameter: 0.14,
    lengthScaleY: 1,
    enabled: false,
    texture: null,
  },
];

export const DEFAULT_SYMBOLS = ["knit", "purl", "slip", "tuck"];
export const DEFAULT_STITCH_SYMBOL = "knit";
export const DEFAULT_STITCH_SYMBOL_INDEX = DEFAULT_SYMBOLS.indexOf(
  DEFAULT_STITCH_SYMBOL
);
