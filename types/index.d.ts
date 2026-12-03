/**
 * @file Type definitions for the RDK task.
 * @author Henry Burgess <henry.burgess@wustl.edu>
 */
import DotGamePlugin from "../src/plugin";

/**
 * Shape of a `dot-game` trial as it is built in `src/index.ts`.
 *
 * The `data` object holds the values at the start of the trial. The plugin
 * changes some of them during the trial: `referenceSelection` becomes `1` or
 * `2` and `correct` becomes `1` or `0`.
 */
export type RDKTrial = {
  type: DotGamePlugin;
  name: string;
  distance: number;
  coherence: number;
  stimulusDuration: number;
  dotDirection: number;
  dotVelocity: number;
  showFeedback: boolean;
  checkConfidence: boolean;
  keyLayout: IKeys;
  data: {
    name: string;
    number: number;
    coherence: number;
    stimulusDuration: number;
    dotDirection: number;
    referenceSelection: string;
    deviation: "left" | "right";
    correct: boolean;
    confidenceSelection: number;
  };
};

/** Size and placement of the drawing area, passed to `Renderer`. */
export type IRenderer = {
  /** Scaled viewing distance used to derive the sizes below. */
  distanceFromScreen: number;
  /** Radius of the circular aperture in pixels. */
  viewRadius: number;
  /** Radius of each dot in pixels. */
  dotRadius: number;
  /** Width of the Two.js canvas in pixels. */
  width: number;
  /** Height of the Two.js canvas in pixels. */
  height: number;
  /** Element the Two.js canvas is appended to. */
  target: HTMLElement;
};

/** Parameters for a single `Dot`. */
export type IDot = {
  /** `"reference"` for coherent dots or `"random"` for noise dots. */
  type: string;
  width: number;
  height: number;
  viewRadius: number;
  /** Distance moved per update step, in pixels. */
  dotVelocity: number;
  dotRadius: number;
  /** Direction of motion in radians. `0` is rightward and `Math.PI` is leftward. */
  direction: number;
};

/**
 * Parameters for a `Stimulus`. The plugin also passes `components`, `two`,
 * `renderer`, `graphics` and `eventHandler`, which are read from the object
 * returned by `Stimulus.getParameters()` but are not listed here.
 */
export type IStimulus = {
  name: string;
  interactive: boolean;
  selected: any;
  keybindings?: any;
  timing: any;
  target: any;
  trial: any;
  postTrialHandler: any;
  rendererParameters: IRenderer;
};

/**
 * Mapping from task actions to `KeyboardEvent.key` values. The spectrometer
 * layout also defines `trigger`, the key sent by the scanner.
 */
export type IKeys = {
  name: string;
  left: string;
  right: string;
  alt: string;
  submit: string;
  showButtons: boolean;
};
