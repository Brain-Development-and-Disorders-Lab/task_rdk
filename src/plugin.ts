/**
 * @file jsPsych plugin for a single trial of the RDK task, adapted from
 * Bang et al.
 * @see https://github.com/Brain-Development-and-Disorders-Lab/task_rdk/blob/main/src/plugin.ts
 * @author Henry Burgess <henry.burgess@wustl.edu>
 */

// Stylesheets
import "jspsych/css/jspsych.css";
import "./css/styles.css";

// Additional functions
import { scaling } from "./functions";

// Core modules
import { Graphics } from "./classes/Graphics";
import { Renderer } from "./classes/Renderer";
import { Stimulus } from "./classes/Stimulus";
import { Runner } from "./classes/Runner";

// Custom types
import { IRenderer } from "../types";

// External libraries
import Two from "two.js";
import { JsPsych, JsPsychPlugin, ParameterType, TrialType } from "jspsych";

/**
 * Plugin information. The trial type is recorded in the data as `dot-game`.
 *
 * Trials in `src/index.ts` also pass `dotDirection` and `dotVelocity`. These
 * are not declared here but are passed through to the plugin unchanged.
 */
const info = {
  name: "dot-game",
  parameters: {
    /** Phase name: `tutorial`, `practice`, `calibration-constant`, `calibration` or `main`. */
    name: {
      type: ParameterType.STRING,
      default: undefined,
    },
    /** Scaled viewing distance. Aperture, dot and fixation sizes are derived from it. */
    distance: {
      type: ParameterType.FLOAT,
      default: undefined,
    },
    /** Key mapping for the delivery target. See `InputConfigurations` in `src/index.ts`. */
    keyLayout: {
      type: ParameterType.COMPLEX,
      default: undefined,
    },
    /** Trial data. The plugin adds to and updates this object during the trial. */
    data: {
      type: ParameterType.COMPLEX,
      default: undefined,
    },
    /** Color the fixation cross green or red after the response. */
    showFeedback: {
      type: ParameterType.BOOL,
      default: false,
    },
    /** Proportion of coherent dots, from 0 to 1. Calibration and main trials set it from previous data. */
    coherence: {
      type: ParameterType.FLOAT,
      default: undefined,
    },
    /** Low and high coherence pair used in main trials. Set by the plugin. */
    coherences: {
      type: ParameterType.COMPLEX,
      default: undefined,
      readonly: false,
    },
    /** Duration of the dot motion in milliseconds. */
    stimulusDuration: {
      type: ParameterType.INT,
      default: undefined,
    },
    /** Show the confidence slider after the response. */
    checkConfidence: {
      type: ParameterType.BOOL,
      default: false,
    },
  },
};

type Info = typeof info;

/**
 * Runs one random dot motion trial. Each trial shows these stimuli in order:
 *
 * 1. `initial`: fixation cross for 1000 ms.
 * 2. `motion`: moving dots for `stimulusDuration` ms.
 * 3. `reference`: left and right response options until a response.
 * 4. `decision`: fixation cross for 250 ms, or 1250 ms with feedback.
 * 5. `confidence`: confidence slider until a response, if `checkConfidence` is set.
 *
 * Responses and timings are written to `trial.data`. See the data dictionary
 * in the `analysis` directory for each field.
 */
class DotGamePlugin implements JsPsychPlugin<Info> {
  static info = info;

  /**
   * @param {JsPsych} jsPsych jsPsych instance
   */
  constructor(private jsPsych: JsPsych) {}

  /**
   * Run the trial.
   * @param {HTMLElement} display_element jsPsych display element
   * @param {TrialType<Info>} trial Trial parameters
   */
  trial(display_element: HTMLElement, trial: TrialType<Info>) {
    const distanceFromScreen = trial.distance;

    // Stimulus sizes in pixels. Math.tan takes radians, so these use
    // tan(8 rad) and tan(0.12 rad).
    let viewRadius = Math.ceil(Math.abs(distanceFromScreen * Math.tan(8)));
    let dotRadius = Math.ceil(Math.abs(distanceFromScreen * Math.tan(0.12)));

    // Canvas size, with a 5 pixel margin around the aperture
    let width = viewRadius * 2 + 10;
    let height = viewRadius * 2 + 10;

    // Apply scaling() if the canvas is taller than the window
    if (height > window.innerHeight * 1.0) {
      height *= scaling();
      width *= scaling();
      viewRadius *= scaling();
      dotRadius *= scaling();
    }

    const keyLayout = trial.keyLayout;

    // Container for the canvas and any HTML added during the trial
    const containerDiv = document.createElement("div");
    containerDiv.className = "graphics-container";
    display_element.appendChild(containerDiv);
    const childDiv = document.createElement("div");
    containerDiv.appendChild(childDiv);

    const rendererParameters: IRenderer = {
      distanceFromScreen: distanceFromScreen,
      viewRadius: viewRadius,
      dotRadius: dotRadius,
      width: width,
      height: height,
      target: childDiv,
    };

    const twoParameters = {
      type: Two.Types.webgl,
      width: rendererParameters.width,
      height: rendererParameters.height,
    };

    // Create the WebGL canvas
    const two = new Two(twoParameters).appendTo(childDiv);

    let renderer = new Renderer(this.jsPsych, two, rendererParameters);
    let graphics = new Graphics(this.jsPsych, trial, renderer);

    let selection = "";

    // Number of earlier `dot-game` trials, across all phases
    trial.data.trialNumber = 0;
    const previousTrialCollection = this.jsPsych.data.get().values();
    previousTrialCollection.forEach((storedTrial) => {
      if (storedTrial.trial_type === "dot-game") {
        trial.data.trialNumber = storedTrial.trialNumber + 1;
      }
    });

    // Carry over the running score from the previous main trial
    if (trial.name === "main") {
      trial.data.score = 0;
      previousTrialCollection.forEach((storedTrial) => {
        if (
          storedTrial.trial_type === "dot-game" &&
          storedTrial.name === "main"
        ) {
          trial.data.score = storedTrial.score;
        }
      });
    }

    /**
     * Start the next stimulus in the list, recording timestamps and setting
     * cursor visibility for it. Ends the trial when the list is empty.
     */
    const nextStimulus = () => {
      if (stimuli.length === 0) {
        trial.data.trialEndTime = performance.now();
        trial.data.trialTotalTime =
          trial.data.trialEndTime - trial.data.trialStartTime;

        endTrial();
        return;
      }

      currentStimulus = stimuli.shift();

      if (currentStimulus.getParameters().name === "reference") {
        trial.data.referenceStartTime = performance.now();

        // Hide the mouse cursor
        graphics.cursorVisibility(false);
      } else if (currentStimulus.getParameters().name === "confidence") {
        trial.data.confidenceStartTime = performance.now();

        // Show the mouse cursor
        graphics.cursorVisibility(true);
      } else if (currentStimulus.getParameters().name === "motion") {
        trial.data.stimulusDuration =
          currentStimulus.getParameters().timing.run;

        // Hide the mouse cursor
        graphics.cursorVisibility(false);
      } else if (currentStimulus.getParameters().name === "initial") {
        // Hide the mouse cursor
        graphics.cursorVisibility(false);
      } else if (currentStimulus.getParameters().name === "decision") {
        // Show feedback for 1250 ms instead of 250 ms
        if (trial.showFeedback === true) {
          currentStimulus.getParameters().timing.run = 1250;
        }
      } else {
        // Show the mouse cursor
        graphics.cursorVisibility(true);
      }

      // Start the stimulus
      Runner.start(currentStimulus);
    };

    /**
     * Handle a key press during the `reference` or `confidence` stimulus.
     * Keys that are not bound for the current stimulus are ignored with a
     * warning.
     *
     * On `reference`, records the left or right choice, whether it was
     * correct and the response time, then moves on.
     *
     * On `confidence`, the left and right keys move the slider and reveal its
     * thumb. The submit key records the slider value once the thumb is
     * visible. The alt key records the slider value and sets
     * `confidenceMistake` to `true`.
     *
     * The handler is also bound to clicks on the desktop mistake button, but
     * a click has no `key` value, so it is treated as an unbound key and
     * ignored.
     * @param {KeyboardEvent} event Key event
     */
    const decisionHandler = (event: KeyboardEvent) => {
      const keycode = event.key;

      if (
        Object.keys(currentStimulus.getParameters().keybindings).includes(
          keycode
        )
      ) {
        if (currentStimulus.getParameters().name === "confidence") {
          const slider = document.getElementById(
            "confidence-slider"
          ) as HTMLInputElement;
          if (slider) {
            // Reveal the thumb on the first slider adjustment
            if (
              slider.className === "confidence-slider-hidden" &&
              (keycode === keyLayout.left || keycode === keyLayout.right)
            ) {
              slider.className = "confidence-slider";
            }

            if (keycode === keyLayout.left) {
              slider.stepDown(1);
            } else if (keycode === keyLayout.right) {
              slider.stepUp(1);
            }

            // Mistake reported
            if (keycode === keyLayout.alt || event.type === "click") {
              trial.data.confidenceMistake = true;
              trial.data.confidenceEndTime = performance.now();
              trial.data.confidenceTotalTime =
                trial.data.confidenceEndTime - trial.data.confidenceStartTime;
              trial.data.confidenceSelection = slider.value;

              console.warn("Mistake stored in trial data");
              Runner.post(currentStimulus);
            }

            // Submit only once the thumb is visible
            if (
              keycode === keyLayout.submit &&
              slider.className === "confidence-slider"
            ) {
              trial.data.confidenceEndTime = performance.now();
              trial.data.confidenceTotalTime =
                trial.data.confidenceEndTime - trial.data.confidenceStartTime;
              trial.data.confidenceSelection = slider.value;

              Runner.post(currentStimulus);
            }
          } else {
            console.warn("Did not get reference to slider element");
          }
        } else if (currentStimulus.getParameters().name === "reference") {
          selection =
            currentStimulus.getParameters().keybindings[keycode].choice;
          currentStimulus.removeKeybindings();

          trial.data.referenceEndTime = performance.now();
          trial.data.referenceTotalTime =
            trial.data.referenceEndTime - trial.data.referenceStartTime;

          // 1 for left, 2 for right
          trial.data.referenceSelection = selection === "left" ? 1 : 2;

          // 1 if the choice matches the coherent motion direction
          trial.data.correct = selection === trial.data.deviation ? 1 : 0;

          if (trial.data.correct === 1 && trial.name === "main") {
            trial.data.score++;
          }

          Runner.post(currentStimulus);
        }
      } else {
        console.warn(
          `Invalid key "${keycode}" for stimulus type "${
            currentStimulus.getParameters().name
          }"`
        );
      }
    };

    /**
     * Set the coherence of a calibration trial from the previous two trials,
     * in steps of 0.01:
     *
     * - Decrease if both were correct at the same coherence.
     * - Increase if the most recent was incorrect.
     * - Otherwise keep the most recent coherence.
     *
     * The coherence has no lower or upper bound.
     */
    const adjustCalibrationCoherence = () => {
      // [second most recent, most recent]
      const previousTrialData = this.jsPsych.data.get().last(2).values();

      if (previousTrialData[0] !== undefined) {
        trial.data.coherence = previousTrialData[1].coherence;

        if (
          previousTrialData[0].correct === 1 &&
          previousTrialData[1].correct === 1
        ) {
          if (
            previousTrialData[0].coherence === previousTrialData[1].coherence
          ) {
            trial.data.coherence = parseFloat(
              (previousTrialData[1].coherence - 0.01).toFixed(3)
            );
          }
        } else if (previousTrialData[1].correct === 0) {
          trial.data.coherence = parseFloat(
            (previousTrialData[1].coherence + 0.01).toFixed(3)
          );
        }
      }
    };

    /**
     * Remove the graphics and finish the jsPsych trial.
     */
    const endTrial = () => {
      graphics.clear();
      renderer = null;
      graphics = null;
      Two.Instances.pop();
      display_element.innerHTML = "";

      this.jsPsych.finishTrial();
    };

    // Set the coherence for calibration and main trials from earlier data.
    // previousData is [second most recent row, most recent row].
    const previousData = this.jsPsych.data.get().last(2).values();
    if (trial.name === "calibration") {
      // Only adjust once the previous two trials were both `calibration`,
      // so the first two `calibration` trials use the coherence set in the
      // timeline
      if (
        previousData[0].name === "calibration" &&
        previousData[1].name === "calibration"
      ) {
        adjustCalibrationCoherence();
      }
    } else if (trial.name === "main") {
      const previousTrial = previousData[0];

      if (previousTrial.name !== "main" && trial.data.number === 0) {
        // First main trial: take the median coherence of the last 21 rows
        // of data. These are calibration trials if there are at least 21.
        let kMedian = this.jsPsych.data
          .get()
          .last(21)
          .select("coherence")
          .median();

        // Clamp to [0.12, 0.5]
        if (kMedian > 0.5) {
          kMedian = 0.5;
        } else if (kMedian < 0.12) {
          kMedian = 0.12;
        }

        // Low and high coherence
        trial.data.coherences = [kMedian * 0.5, kMedian * 2.0];
      } else {
        // Later main trials reuse the pair from the previous trial
        trial.data.coherences = previousData[1].coherences;
        trial.coherences = previousData[1].coherences;
      }

      // Pick low or high with equal probability
      trial.data.coherence =
        trial.data.coherences[
          Math.floor(Math.random() * trial.data.coherences.length)
        ];
      trial.coherence = trial.data.coherence;
    }

    // Stimulus definitions. Timing values are in milliseconds and a `run` of
    // -1 waits for a response.

    // Fixation cross before the dots
    const initial = {
      name: "initial",
      components: ["outline", "fixation"],
      two: two,
      renderer: renderer,
      graphics: graphics,
      interactive: false,
      selected: false,
      timing: {
        pre: 0,
        run: 1000,
        post: 0,
      },
      target: display_element,
      trial: trial,
      rendererParameters: rendererParameters,
      eventHandler: decisionHandler,
      postTrialHandler: nextStimulus,
    };

    // Moving dots
    const motion = {
      name: "motion",
      components: ["outline", "fixation", "dots"],
      two: two,
      renderer: renderer,
      graphics: graphics,
      interactive: false,
      selected: false,
      timing: {
        pre: 0,
        run: trial.stimulusDuration,
        post: 0,
      },
      target: display_element,
      trial: trial,
      rendererParameters: rendererParameters,
      eventHandler: decisionHandler,
      postTrialHandler: nextStimulus,
    };

    // Left and right response options
    const reference = {
      name: "reference",
      components: [
        "outline",
        "fixation",
        "left",
        "right",
        "left_arc",
        "right_arc",
      ],
      two: two,
      renderer: renderer,
      graphics: graphics,
      interactive: true,
      selected: false,
      timing: {
        pre: 0,
        run: -1,
        post: 0,
      },
      keybindings: {
        [keyLayout.left]: {
          choice: "left",
          handler: decisionHandler,
        },
        [keyLayout.right]: {
          choice: "right",
          handler: decisionHandler,
        },
      },
      target: display_element,
      trial: trial,
      rendererParameters: rendererParameters,
      eventHandler: decisionHandler,
      postTrialHandler: nextStimulus,
    };

    // Fixation cross after the response, colored when feedback is shown
    const decision = {
      name: "decision",
      components: ["outline", "fixation"],
      two: two,
      renderer: renderer,
      graphics: graphics,
      interactive: false,
      selected: false,
      timing: {
        pre: 0,
        run: 250,
        post: 0,
      },
      target: display_element,
      trial: trial,
      rendererParameters: rendererParameters,
      eventHandler: decisionHandler,
      postTrialHandler: nextStimulus,
    };

    // Confidence slider
    const confidence = {
      name: "confidence",
      components: ["confidence"],
      two: two,
      renderer: renderer,
      graphics: graphics,
      interactive: true,
      selected: false,
      timing: {
        pre: 0,
        run: -1,
        post: 0,
      },
      keybindings: {
        [keyLayout.submit]: {
          choice: "submit",
          handler: decisionHandler,
        },
        [keyLayout.left]: {
          choice: "decrease",
          handler: decisionHandler,
        },
        [keyLayout.right]: {
          choice: "increase",
          handler: decisionHandler,
        },
        [keyLayout.alt]: {
          choice: "mistake",
          handler: decisionHandler,
        },
      },
      target: display_element,
      trial: trial,
      rendererParameters: rendererParameters,
      eventHandler: decisionHandler,
      postTrialHandler: nextStimulus,
    };

    const stimuli = [];
    stimuli.push(
      new Stimulus(initial),
      new Stimulus(motion),
      new Stimulus(reference),
      new Stimulus(decision)
    );

    if (trial.checkConfidence === true) {
      stimuli.push(new Stimulus(confidence));
    }

    let currentStimulus = null;
    trial.data.trialStartTime = performance.now();

    nextStimulus();
  }
}

export default DotGamePlugin;
