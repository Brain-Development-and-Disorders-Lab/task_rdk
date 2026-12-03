/**
 * @file A single stimulus within a trial, such as fixation or dot motion.
 * @author Henry Burgess <henry.burgess@wustl.edu>
 */
// Core modules
import { Graphics } from "./Graphics";

// Type definitions
import { IRenderer, IStimulus } from "../../types";

/**
 * Holds the parameters of one stimulus, its key bindings and its active
 * timer. `Runner` controls when it is shown and removed.
 */
export class Stimulus {
  private parameters: IStimulus;
  private name: string;
  private interactive: boolean;
  private selected: any;
  private keybindings: any;
  private timing: any;
  private target: any;
  private trial: any;
  private postTrialHandler: any;
  private rendererParameters: IRenderer;
  private timer: number;

  /**
   * @param {IStimulus} parameters Stimulus name, components, timing, key bindings and handlers
   */
  constructor(parameters: IStimulus) {
    // Store parameters
    this.parameters = parameters;

    // Unpack parameters
    this.name = parameters.name;
    this.interactive = parameters.interactive;
    this.selected = parameters.selected;
    this.keybindings = parameters.keybindings;
    this.timing = parameters.timing;
    this.target = parameters.target;
    this.trial = parameters.trial;
    this.postTrialHandler = parameters.postTrialHandler;
    this.rendererParameters = parameters.rendererParameters;

    // Timer
    this.timer = null;
  }

  /**
   * @return {any} The parameters object passed to the constructor
   */
  getParameters(): any {
    return this.parameters;
  }

  /**
   * Add a `keyup` listener for each key binding, if the stimulus is
   * interactive.
   */
  createKeybindings(): void {
    // Check if the stimulus can be interacted with
    if (this.interactive) {
      // Bind keys
      for (const binding in this.keybindings) {
        if (this.keybindings[binding]) {
          document.addEventListener("keyup", this.keybindings[binding].handler);
        }
      }
    }
  }

  /**
   * Remove the `keyup` listener for each key binding.
   */
  removeKeybindings(): void {
    // Unbind keys
    for (const binding in this.keybindings) {
      if (this.keybindings[binding]) {
        document.removeEventListener(
          "keyup",
          this.keybindings[binding].handler
        );
      }
    }
  }

  /**
   * Clear the current timer and store a new one.
   * @param {number} timer Timer ID from `window.setTimeout`
   */
  setTimer(timer: number) {
    this.clearTimer();
    this.timer = timer;
  }

  /**
   * @return {number} Timer ID of the current stage
   */
  getTimer(): number {
    return this.timer;
  }

  /**
   * Clear the current timer, if there is one.
   */
  clearTimer(): void {
    if (this.timer !== null) {
      window.clearTimeout(this.timer);
    }
  }

  /**
   * @return {any} The jsPsych display element
   */
  getTarget(): any {
    return this.target;
  }

  /**
   * @return {any} Function called when the stimulus finishes
   */
  getPostTrialHandler(): any {
    return this.postTrialHandler;
  }

  /**
   * Draw each component listed in `parameters.components`, then bind a
   * Two.js `update` handler that calls `step()` on every tracked element and
   * start playback.
   *
   * A new `update` handler is bound on every call and none are removed during
   * a trial. During the `motion` stimulus two handlers are bound (from
   * `initial` and `motion`), so each dot is stepped twice per frame.
   * @param {any} parameters Stimulus parameters, including `two`, `renderer`, `graphics` and `components`
   */
  static run(parameters: any): void {
    // Instantiate graphics.
    const two = parameters.two;
    const renderer = parameters.renderer;
    const graphics = parameters.graphics as Graphics;

    for (let c = 0; c < parameters.components.length; c++) {
      const component = parameters.components[c];
      if (component === "outline") {
        graphics.addOutline();
      } else if (component === "fixation") {
        graphics.addFixation();
      } else if (component === "dots") {
        graphics.addDots();
      } else if (component === "ccw_arc") {
        graphics.addCounterclockwiseArc();
      } else if (component === "cw_arc") {
        graphics.addClockwiseArc();
      } else if (component === "left_arc") {
        graphics.addLeftArc();
      } else if (component === "right_arc") {
        graphics.addRightArc();
      } else if (component === "indicator") {
        graphics.addReferenceIndicator();
      } else if (component === "confidence") {
        graphics.addConfidence(parameters);
      } else if (component === "left") {
        graphics.addLeftLabel();
      } else if (component === "right") {
        graphics.addRightLabel();
      } else {
        console.warn(`Unknown component: '${component}'`);
      }
    }

    two
      .bind("update", (frameCount: number) => {
        for (let d = 0; d < renderer.getElements().length; d++) {
          const element = renderer.getElements()[d];
          if (element.step) {
            element.step(frameCount);
          }
        }
      })
      .play();
  }
}
