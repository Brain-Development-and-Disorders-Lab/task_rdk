/**
 * @file Type definitions for the RDK task.
 * @author Henry Burgess <henry.burgess@wustl.edu>
 */
import Two from "two.js";
import DotGamePlugin from "../src/plugin";
import { Graphics } from "../src/classes/Graphics";
import { Renderer } from "../src/classes/Renderer";

/** Phase of the task a `dot-game` trial belongs to. */
export type TrialPhase =
  | "tutorial"
  | "practice"
  | "calibration-constant"
  | "calibration"
  | "main";

/**
 * Data recorded for a `dot-game` trial. The first group of fields is set in
 * `src/index.ts`. The plugin updates some of them and adds the rest during
 * the trial. See the data dictionary in the `analysis` directory.
 */
export type RDKTrialData = {
  name: TrialPhase;
  number: number;
  coherence: number;
  stimulusDuration: number;
  dotDirection: number;
  /** `""` until a response, then `1` for left or `2` for right. */
  referenceSelection: "" | 1 | 2;
  deviation: "left" | "right";
  /** `false` until a response, then `1` if correct or `0` if not. */
  correct: false | 0 | 1;
  /** `0` without a rating, otherwise the slider value as a string, such as `"70"`. */
  confidenceSelection: 0 | string;

  trialNumber?: number;
  /** `main` trials only. */
  score?: number;
  /** `main` trials only. Low and high coherence. */
  coherences?: [number, number];
  /** Only set, to `true`, when a mistake is reported. */
  confidenceMistake?: true;
  trialStartTime?: number;
  trialEndTime?: number;
  trialTotalTime?: number;
  referenceStartTime?: number;
  referenceEndTime?: number;
  referenceTotalTime?: number;
  confidenceStartTime?: number;
  confidenceEndTime?: number;
  confidenceTotalTime?: number;
};

/** Shape of a `dot-game` trial as it is built in `src/index.ts`. */
export type RDKTrial = {
  type: typeof DotGamePlugin;
  name: TrialPhase;
  distance: number;
  coherence: number;
  stimulusDuration: number;
  dotDirection: number;
  /** Distance each dot moves per frame, in pixels. */
  dotVelocity: number;
  showFeedback: boolean;
  checkConfidence: boolean;
  keyLayout: IKeys;
  data: RDKTrialData;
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
  type: "reference" | "random";
  width: number;
  height: number;
  viewRadius: number;
  /** Distance moved per frame, in pixels. */
  dotVelocity: number;
  dotRadius: number;
  /** Direction of motion in radians. `0` is rightward and `Math.PI` is leftward. */
  direction: number;
};

/** A key binding on an interactive stimulus. */
export type IKeybinding = {
  /** Action the key performs, such as `"left"` or `"submit"`. */
  choice: string;
  handler: (event: KeyboardEvent) => void;
};

/** Parameters for a `Stimulus`, as built in `src/plugin.ts`. */
export type IStimulus = {
  /** `initial`, `motion`, `reference`, `decision` or `confidence`. */
  name: string;
  /** Graphics components to draw, such as `"outline"` or `"dots"`. */
  components: string[];
  two: Two;
  renderer: Renderer;
  graphics: Graphics;
  /** Bind the key bindings while the stimulus runs. */
  interactive: boolean;
  selected: boolean;
  /** Key bindings, keyed by `KeyboardEvent.key`. Interactive stimuli only. */
  keybindings?: { [key: string]: IKeybinding };
  /** Stage durations in milliseconds. A `run` of `-1` waits for a response. */
  timing: { pre: number; run: number; post: number };
  /** jsPsych display element. */
  target: HTMLElement;
  /** Trial parameters passed to the plugin. */
  trial: any;
  rendererParameters: IRenderer;
  /** Response handler, also bound by the confidence screen. */
  eventHandler: (event: KeyboardEvent) => void;
  /** Called when the stimulus finishes, to start the next one. */
  postTrialHandler: () => void;
};

/** Mapping from task actions to `KeyboardEvent.key` values. */
export type IKeys = {
  name: string;
  left: string;
  right: string;
  alt: string;
  submit: string;
  /** Key sent by the scanner. Spectrometer layout only. */
  trigger?: string;
  showButtons: boolean;
};
