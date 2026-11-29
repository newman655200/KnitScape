export const MAX_SIM_SCALE = 6;
export const MIN_SIM_SCALE = 0.6;

export {
  DEFAULT_MACHINE_GAUGE,
  MAX_MACHINE_GAUGE,
  MIN_MACHINE_GAUGE,
} from "./domain/machineGauge.js";

export const DEFAULT_YARN_COLOR = "rgba(190,190,190,1)";

export const YARN_UV_TEXTURE_REPEAT_LENGTH = 48;
// UV sampling and repeat length are measured in model units (one needle pitch).
export const YARN_UV_SAMPLE_SPACING = 0.03;
export const YARN_UV_MAX_POINTS_PER_PATH = 1200;

export const TEXTURE_PERFORMANCE_MODES = {
  AUTO: "auto",
  QUALITY: "quality",
  SOLID: "solid",
};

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
