/**
 * @file Drawing of each stimulus component within a trial.
 * @author Henry Burgess <henry.burgess@wustl.edu>
 */
// jsPsych
import { JsPsych } from "jspsych";

// Core modules
import { Dot } from "./Dot";
import { Renderer } from "./Renderer";

// Utility libraries
import _ from "lodash";

// Type definitions
import { IDot } from "../../types";

// Import manipulations
import { Manipulations } from "../index";

/**
 * Draws the components of a stimulus, such as the aperture, fixation cross,
 * dots, response arcs and confidence slider, using a `Renderer`. One instance
 * is created per trial.
 */
export class Graphics {
  private jsPsych: JsPsych;
  private trial: any;
  private renderer: Renderer;

  /**
   * @param {JsPsych} jsPsych jsPsych instance
   * @param {any} trial Trial parameters passed to the plugin
   * @param {Renderer} renderer Renderer for this trial
   */
  constructor(jsPsych: JsPsych, trial: any, renderer: Renderer) {
    this.jsPsych = jsPsych;
    this.trial = trial;
    this.renderer = renderer;

    // Apply color inversion if enabled
    this.applyColorInversion();
  }

  /**
   * Add the `inverted` class to the graphics container when the
   * `invertColors` manipulation is enabled.
   */
  private applyColorInversion(): void {
    if (Manipulations.invertColors) {
      const graphicsContainer = document.getElementsByClassName("graphics-container")[0];
      if (graphicsContainer) {
        graphicsContainer.classList.add("inverted");
      } else {
        console.warn("Graphics container not found for color inversion");
      }
    }
  }

  /**
   * Show or hide the mouse cursor over the jsPsych content area.
   * @param {boolean} visible `true` to show the cursor
   */
  cursorVisibility(visible = true): void {
    document.getElementById("jspsych-content").style.cursor = visible
      ? "auto"
      : "none";
  }

  /**
   * Draw the aperture. A grey (`#e8e8e8`) circle masks the dot layer so dots
   * are only visible inside it, and a 5 pixel black circle marks its edge.
   */
  addOutline(): void {
    const viewCircle = this.renderer.createCircle(
      0,
      0,
      this.renderer.getViewRadius(),
      false
    );
    const dotLayer = this.renderer.createRectangle(
      0,
      0,
      this.renderer.getWidth(),
      this.renderer.getHeight(),
      false
    );
    viewCircle.fill = "#e8e8e8";
    dotLayer.fill = "#e8e8e8";
    this.renderer.setRenderLayer(this.renderer.getTarget().makeGroup(dotLayer));
    this.renderer.getRenderLayer().mask = viewCircle;

    const viewCircleOutline = this.renderer.createCircle(
      0,
      0,
      this.renderer.getViewRadius(),
      false
    );
    viewCircleOutline.noFill();
    viewCircleOutline.stroke = Renderer.getInvertedColor("black");
    viewCircleOutline.linewidth = 5;
  }

  /**
   * Draw the fixation cross. Its size is `ceil(|distance * tan(0.4)|)`, with
   * the angle in radians.
   *
   * When feedback is enabled and a response has been made, the cross is green
   * for a correct response and red for an incorrect one. Otherwise a black
   * cross is drawn over a grey circle that hides dots behind it.
   */
  addFixation(): void {
    const fixationDiameter = Math.ceil(
      Math.abs(this.renderer.getDistanceFromScreen() * Math.tan(0.4))
    );
    if (
      this.trial.showFeedback === true &&
      this.trial.data.referenceSelection !== ""
    ) {
      if (this.trial.data.correct === 1) {
        this.renderer.createFixation(0, 0, fixationDiameter, false, Renderer.getInvertedColor("green"));
      } else {
        this.renderer.createFixation(0, 0, fixationDiameter, false, Renderer.getInvertedColor("red"));
      }
    } else {
      const fixationCircle = this.renderer.createCircle(
        0,
        0,
        fixationDiameter * 0.8,
        true,
        "#e8e8e8",
        "#e8e8e8",
      );
      this.renderer.createFixation(0, 0, fixationDiameter, false, "black");
    }
  }

  /**
   * Draw an orange arc spanning π/4 clockwise from the dot direction. Not used
   * by the current trial structure.
   */
  addClockwiseArc(): void {
    const startAngle = 2 * Math.PI - this.trial.dotDirection;
    const endAngle = startAngle + Math.PI / 4;
    this.renderer.createArc(startAngle, endAngle + Math.PI / 128, "#e8e8e8");
    this.renderer.createArc(startAngle, endAngle, Renderer.getInvertedColor("#d78000"));
  }

  /**
   * Draw an orange (`#d78000`) arc on the left half of the aperture.
   */
  addLeftArc(): void {
    const startAngle = Math.PI / 2;
    const endAngle = 2 * Math.PI - Math.PI / 2;
    this.renderer.createArc(startAngle, endAngle, Renderer.getInvertedColor("#d78000"));
  }

  /**
   * Draw a teal arc spanning π/4 counterclockwise from the dot direction. Not
   * used by the current trial structure.
   */
  addCounterclockwiseArc(): void {
    const reference = 2 * Math.PI - this.trial.dotDirection;
    const startAngle = reference - Math.PI / 4;
    const endAngle = startAngle + Math.PI / 4;
    this.renderer.createArc(startAngle - Math.PI / 128, endAngle, "#e8e8e8");
    this.renderer.createArc(startAngle, endAngle, Renderer.getInvertedColor("#3ea3a3"));
  }

  /**
   * Draw a teal (`#3ea3a3`) arc on the right half of the aperture.
   */
  addRightArc(): void {
    const startAngle = -Math.PI / 2;
    const endAngle = Math.PI / 2;
    this.renderer.createArc(startAngle, endAngle, Renderer.getInvertedColor("#3ea3a3"));
  }

  /**
   * Add the left key image. Not used by the current trial structure.
   */
  addLeftKey(): void {
    this.renderer.addImage("left");
  }

  /**
   * Add the right key image. Not used by the current trial structure.
   */
  addRightKey(): void {
    this.renderer.addImage("right");
  }

  /**
   * Add the "Left" response label.
   */
  addLeftLabel(): void {
    this.renderer.addLabel("left");
  }

  /**
   * Add the "Right" response label.
   */
  addRightLabel(): void {
    this.renderer.addLabel("right");
  }

  /**
   * Draw a short line on the aperture edge at the dot direction. Not used by
   * the current trial structure.
   */
  addReferenceIndicator(): void {
    const reference = this.trial.dotDirection;
    const length = Math.ceil(Math.abs(Math.tan(0.8))) * 6;
    const width = Math.ceil(Math.abs(Math.tan(0.08))) * 6;
    const x1 =
      (this.renderer.getViewRadius() - length / 2) * Math.cos(reference);
    const y1 =
      (this.renderer.getViewRadius() - length / 2) * Math.sin(reference);
    const x2 = (this.renderer.getViewRadius() + length) * Math.cos(reference);
    const y2 = (this.renderer.getViewRadius() + length) * Math.sin(reference);
    this.renderer.createLine(x1, y1, x2, y2, width);
  }

  /**
   * Draw 400 dots on a 20 by 20 grid covering the canvas. Each dot is offset
   * within its grid cell by a random value `delta` between 0 and 1. If
   * `delta` is at most `trial.data.coherence` the dot is coherent and moves
   * in `trial.dotDirection`. Otherwise it is a noise dot with a random
   * starting direction. Each dot is therefore coherent with probability equal
   * to the coherence.
   */
  addDots(): void {
    // Parameters shared by coherent dots
    const referenceDotParameters: IDot = {
      type: "reference",
      width: this.renderer.getWidth(),
      height: this.renderer.getHeight(),
      viewRadius: this.renderer.getViewRadius(),
      dotVelocity: this.trial.dotVelocity,
      dotRadius: this.renderer.getDotRadius(),
      direction: this.trial.dotDirection,
    };

    const randomDotParameters: IDot = {
      type: "random",
      width: this.renderer.getWidth(),
      height: this.renderer.getHeight(),
      viewRadius: this.renderer.getViewRadius(),
      dotVelocity: this.trial.dotVelocity,
      dotRadius: this.renderer.getDotRadius(),
      direction: this.trial.dotDirection,
    };

    // 20 by 20 grid
    const dotCount = 20 ** 2;
    const dotRowCount = Math.floor(Math.sqrt(dotCount));

    for (let i = -dotRowCount / 2; i < dotRowCount / 2; i++) {
      for (let j = -dotRowCount / 2; j < dotRowCount / 2; j++) {
        const delta = Math.random();
        const x =
          (i * this.renderer.getWidth()) / dotRowCount +
          (delta * this.renderer.getWidth()) / dotRowCount;
        const y =
          (j * this.renderer.getHeight()) / dotRowCount +
          (delta * this.renderer.getHeight()) / dotRowCount;

        if (delta > this.trial.data.coherence) {
          // Noise dot with a random starting direction
          randomDotParameters.direction = 2 * Math.PI * Math.random();
          this.renderer.createDot(new Dot(x, y, randomDotParameters), true);
        } else {
          this.renderer.createDot(new Dot(x, y, referenceDotParameters), true);
        }
      }
    }
  }

  /**
   * Replace the graphics container contents with the confidence screen: the
   * control hints, a slider from 50 to 100 in steps of 10 starting at 70, and
   * the "I made a mistake" prompt. The slider thumb is hidden until the
   * slider is clicked or adjusted with a key.
   *
   * Binds `parameters.eventHandler` to `keyup` on the document. On desktop it
   * is also bound to clicks on the mistake button.
   * @param {any} parameters Stimulus parameters, including `eventHandler`
   */
  addConfidence(parameters: any): void {
    let html = "";

    // Controls for confidence slider and submission
    if (__TARGET__ === "spectrometer") {
      html += `<div id="confidence-controls-container">`;
      // Decrease confidence
      html += `<div id="confidence-controls-container-element">`;
      html += Renderer.getEmbeddedControllerButton(1);
      html += `<p style="font-size: large; font-weight: bold;">Decrease Confidence</p>`;
      html += `</div>`;

      // Submit
      html += `<div id="confidence-controls-container-element">`;
      html += `<p style="font-size: large; font-weight: bold;">Continue</p>`;
      html += Renderer.getEmbeddedControllerButton(3);
      html += `</div>`;

      // Increase confidence
      html += `<div id="confidence-controls-container-element">`;
      html += `<p style="font-size: large; font-weight: bold;">Increase Confidence</p>`;
      html += Renderer.getEmbeddedControllerButton(4);
      html += `</div>`;
      html += `</div>`;
    } else {
      html += `<div id="confidence-controls-container">`;
      // Decrease confidence
      html += `<div id="confidence-controls-container-element">`;
      html += Renderer.getEmbeddedKeyboardButton("F");
      html += `<p style="font-size: large; font-weight: bold;">Decrease Confidence</p>`;
      html += `</div>`;

      // Submit
      html += `<div id="confidence-controls-container-element">`;
      html += `<p style="font-size: large; font-weight: bold;">Continue</p>`;
      html += Renderer.getEmbeddedKeyboardButton("K");
      html += `</div>`;

      // Increase confidence
      html += `<div id="confidence-controls-container-element">`;
      html += `<p style="font-size: large; font-weight: bold;">Increase Confidence</p>`;
      html += Renderer.getEmbeddedKeyboardButton("J");
      html += `</div>`;
      html += `</div>`;
    }

    // Confidence slider
    html += `<div style="margin: 50px 0px; height: 80px; width: 100%; display: flex; justify-content: center; align-items: center;">`;
    html += `<div style="position: relative; width: 60vw;">`;
    html += `<input type="range" value="70" min="50" max="100" step="10" style="width: 100%;" class="confidence-slider-hidden" id="confidence-slider">`;
    html += `</input>`;

    // Add labels
    const labels = ["50%", "60%", "70%", "80%", "90%", "100%"];
    html += `<div>`;
    for (let i = 0; i < labels.length; i++) {
      const width = 100 / (labels.length - 1);
      const offset = i * width - width / 2;
      html += `<div style="display: inline-block; position: absolute; left:${offset}%; text-align: center; margin-top: 4vh; width: ${width}%;">`;
      html += `<span style="text-align: center; font-size: 1.5em;">${labels[i]}</span>`;
      html += `</div>`;
    }
    html += `</div>`;
    html += `</div>`;
    html += `<br>`;
    html += `</div>`;

    // Button to notify of a mistake
    html += `<div id="mistake-button-container">`;
    if (__TARGET__ === "spectrometer") {
      html += `<p style="font-size: large; font-weight: bold">`;
      html += `I made a mistake`;
      html += `</p>`;
      html += Renderer.getEmbeddedControllerButton(2);
    } else {
      html += `<button id="mistake-button" class="jspsych-btn">`;
      html += `I made a mistake`;
      html += `</button>`;
      html += Renderer.getEmbeddedKeyboardButton("D");
    }
    html += `</div>`;

    // Add the HTML to the display element
    this.renderer.getDisplayElement().parentNode.innerHTML = html;

    // Show the slider thumb once the slider is clicked
    document
      .getElementById("confidence-slider")
      .addEventListener("click", () => {
        const slider = document.getElementById("confidence-slider");
        slider.className = "confidence-slider";
      });

    // Bind appropriate event listeners to actions
    document.addEventListener("keyup", parameters.eventHandler);
    if (__TARGET__ === "desktop") {
      document
        .getElementById("mistake-button")
        .addEventListener("click", parameters.eventHandler);
    }
  }

  /**
   * Remove all shapes and added HTML. Called once at the end of a trial.
   */
  clear(): void {
    this.renderer.clearElements();
    this.renderer.clearHTMLElements();
  }

  /**
   * Remove the tracked elements from the scene between stimuli. Shapes that
   * are not tracked, such as the aperture outline and fixation cross, stay on
   * screen so the display does not flicker. The tracked element list itself
   * is not emptied.
   */
  reset(): void {
    // Get all tracked elements
    const trackedElements = this.renderer.getElements();

    // Remove all tracked elements
    for (let i = 0; i < trackedElements.length; i++) {
      this.renderer.getTarget().remove(trackedElements[i]);
    }
  }
}
