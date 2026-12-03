/**
 * @file Drawing layer between the task and the Two.js library.
 * @author Henry Burgess <henry.burgess@wustl.edu>
 */
// Core modules
import { Dot } from "./Dot";

// External libraries
import { JsPsych } from "jspsych";
import Two from "two.js";
import { Circle } from "two.js/src/shapes/circle";
import { Rectangle } from "two.js/src/shapes/rectangle";
import { ArcSegment } from "two.js/src/shapes/arc-segment";

// Custom types
import { IRenderer } from "../../types";

// Import manipulations
import { Manipulations } from "../index";

/**
 * Draws shapes and HTML elements for a trial. Shape positions are given
 * relative to the canvas center with y increasing upward, and are converted
 * to canvas coordinates with `Renderer.translate()`.
 *
 * Shapes created with `update` set to `true` are added to a list of tracked
 * elements. Tracked elements are stepped once per frame if they have a
 * `step()` method, and are removed from the scene between stimuli by
 * `Graphics.reset()`.
 */
export class Renderer {
  public jsPsych: JsPsych;
  private target: Two;
  private displayElement: HTMLElement;
  private distanceFromScreen: number;
  private viewRadius: number;
  private dotRadius: number;
  private width: number;
  private height: number;
  private renderLayer: any;
  private elements: any[];

  /**
   * @param {JsPsych} jsPsych jsPsych instance
   * @param {Two} two Two.js instance to draw into
   * @param {IRenderer} parameters Canvas size, aperture size, dot size and target element
   */
  constructor(jsPsych: JsPsych, two: Two, parameters: IRenderer) {
    this.jsPsych = jsPsych;
    this.target = two;
    this.displayElement = parameters.target;
    this.distanceFromScreen = parameters.distanceFromScreen;
    this.viewRadius = parameters.viewRadius;
    this.dotRadius = parameters.dotRadius;
    this.width = parameters.width;
    this.height = parameters.height;
    this.renderLayer = null;
    this.elements = [];

    // Step the tracked elements once per frame for the whole trial
    this.target.bind("update", (frameCount: number) => this.step(frameCount));
  }

  /**
   * Call `step()` on every tracked element that has one. Bound to the Two.js
   * `update` event in the constructor, so it runs once per animation frame.
   * Motion therefore depends on the display refresh rate and is only
   * consistent at 60 Hz.
   * @param {number} frameCount Two.js frame count
   */
  step(frameCount: number): void {
    for (let e = 0; e < this.elements.length; e++) {
      const element = this.elements[e];
      if (element && element.step) {
        element.step(frameCount);
      }
    }
  }

  /**
   * Swap `"black"` and `"white"` when the `invertColors` manipulation is
   * enabled. Other colors are returned unchanged.
   * @param {string} defaultColor Color to use when inversion is off
   * @return {string} Color to draw with
   */
  static getInvertedColor(defaultColor: string): string {
    if (!Manipulations.invertColors) {
      return defaultColor;
    }

    // Invert common colors for MRI context
    switch (defaultColor) {
      case "black":
        return "white";
      case "white":
        return "black";
      default:
        return defaultColor;
    }
  }

  /**
   * Draw a circle.
   * @param {number} x x position of the center
   * @param {number} y y position of the center
   * @param {number} r Radius in pixels
   * @param {boolean} update Add the circle to the tracked elements
   * @param {string} fill Fill color
   * @param {string} stroke Stroke color
   * @return {Circle} Two.js circle
   */
  createCircle(
    x: number,
    y: number,
    r: number,
    update: boolean,
    fill = "black",
    stroke = "black"
  ): Circle {
    const coordinates = Renderer.translate(x, y, this.width, this.height);
    const circle = this.target.makeCircle(coordinates[0], coordinates[1], r);
    circle.fill = Renderer.getInvertedColor(fill);
    circle.stroke = Renderer.getInvertedColor(stroke);
    if (update) this.addElement(circle);
    return circle;
  }

  /**
   * Draw a rectangle. The position is converted using the rectangle's own
   * width and height, not the canvas size, so it is only centered correctly
   * when `w` and `h` equal the canvas size. It is only called that way.
   * @param {number} x x position of the center
   * @param {number} y y position of the center
   * @param {number} w Width in pixels
   * @param {number} h Height in pixels
   * @param {boolean} update Add the rectangle to the tracked elements
   * @param {string} fill Fill color
   * @return {Rectangle} Two.js rectangle
   */
  createRectangle(
    x: number,
    y: number,
    w: number,
    h: number,
    update: boolean,
    fill = "black"
  ): Rectangle {
    const coordinates = Renderer.translate(x, y, w, h);
    const rectangle = this.target.makeRectangle(
      coordinates[0],
      coordinates[1],
      w,
      h
    );
    rectangle.fill = Renderer.getInvertedColor(fill);
    if (update) this.addElement(rectangle);
    return rectangle;
  }

  /**
   * Draw a fixation cross from two rectangles, each `d` long and `d / 4`
   * thick, with no stroke.
   * @param {number} x x position of the center
   * @param {number} y y position of the center
   * @param {number} d Length of each bar in pixels
   * @param {boolean} update Add both rectangles to the tracked elements
   * @param {string} fill Fill color
   * @return {Array} Horizontal and vertical Two.js rectangles
   */
  createFixation(x, y, d, update, fill = "black"): any[] {
    const coordinates = Renderer.translate(x, y, this.width, this.height);
    const rectangleHorizontal = this.target.makeRectangle(
      coordinates[0],
      coordinates[1],
      d,
      d / 4
    );
    const rectangleVertical = this.target.makeRectangle(
      coordinates[0],
      coordinates[1],
      d / 4,
      d
    );
    rectangleHorizontal.fill = Renderer.getInvertedColor(fill);
    rectangleVertical.fill = Renderer.getInvertedColor(fill);
    rectangleHorizontal.noStroke();
    rectangleVertical.noStroke();
    if (update) {
      this.addElement(rectangleHorizontal);
      this.addElement(rectangleVertical);
    }
    return [rectangleHorizontal, rectangleVertical];
  }

  /**
   * Draw a dot in the render layer, which is masked to the aperture. The
   * circle is stored on the `Dot` so it can move it.
   * @param {Dot} dot Dot to draw
   * @param {boolean} update Add the dot to the tracked elements so it is stepped each frame
   * @param {string} fill Fill color
   * @return {Circle} Two.js circle
   */
  createDot(dot: Dot, update: boolean, fill = "black"): Circle {
    const coordinates = Renderer.translate(
      dot.getX(),
      dot.getY(),
      this.width,
      this.height
    );
    const circle = this.target.makeCircle(
      coordinates[0],
      coordinates[1],
      this.dotRadius
    );
    circle.fill = Renderer.getInvertedColor(fill);
    dot.setDot(circle);
    this.renderLayer.add(circle);
    if (update) this.addElement(dot);
    return circle;
  }

  /**
   * Draw an arc on the aperture edge with a 10 pixel stroke. Angles are in
   * radians in canvas coordinates, where y increases downward. The arc is
   * always added to the tracked elements.
   * @param {number} startAngle Start angle in radians
   * @param {number} endAngle End angle in radians
   * @param {string} fill Stroke color
   * @return {ArcSegment} Two.js arc segment
   */
  createArc(startAngle: number, endAngle: number, fill = "red"): ArcSegment {
    const coordinates = Renderer.translate(0, 0, this.width, this.height);
    const arc = this.target.makeArcSegment(
      coordinates[0],
      coordinates[1],
      this.viewRadius,
      this.viewRadius,
      startAngle,
      endAngle
    );
    arc.stroke = Renderer.getInvertedColor(fill);
    arc.linewidth = 10;
    this.target.add(arc);
    this.addElement(arc);
    return arc;
  }

  /**
   * Add a key image to the left or right of the graphics container. Uses
   * `F.png` and `J.png` on desktop, and `2.png` and `3.png` otherwise. Not
   * used by the current trial structure, which uses `addLabel()` instead.
   * @param {string} imageType `"left"` or `"right"`
   */
  addImage(imageType: string): void {
    if (imageType === "left") {
      // Access the graphics container
      const graphicsCanvasDiv =
        document.getElementsByClassName("graphics-container")[0];

      // Create the left image container and the left image
      const leftImage = document.createElement("img");
      if (__TARGET__ === "desktop") {
        leftImage.src = this.jsPsych.extensions.Neurocog.getStimulus("F.png");
      } else {
        leftImage.src = this.jsPsych.extensions.Neurocog.getStimulus("2.png");
      }
      leftImage.style.height = "20vh";
      leftImage.style.position = "absolute";
      leftImage.style.paddingRight = "70%";

      // Prepend the left image container to the graphics container
      graphicsCanvasDiv.prepend(leftImage);
    } else if (imageType === "right") {
      // Access the graphics container
      const graphicsCanvasDiv =
        document.getElementsByClassName("graphics-container")[0];

      // Create the right image container and the right image
      const rightImage = document.createElement("img");
      if (__TARGET__ === "desktop") {
        rightImage.src = this.jsPsych.extensions.Neurocog.getStimulus("J.png");
      } else {
        rightImage.src = this.jsPsych.extensions.Neurocog.getStimulus("3.png");
      }
      rightImage.style.height = "20vh";
      rightImage.style.position = "absolute";
      rightImage.style.paddingLeft = "70%";

      // Append the right image to the graphics container
      graphicsCanvasDiv.append(rightImage);
    } else {
      // Unknown type
      console.warn(`Unknown image type: '${imageType}'`);
    }
  }

  /**
   * Create a bordered box containing a text label.
   * @param {string} buttonText Label text
   * @param {string} offset Unused
   * @return {HTMLDivElement} The box element
   */
  addButton(buttonText: string, offset = "none"): HTMLDivElement {
    // Create container
    const buttonContainer = document.createElement("div");
    buttonContainer.style.display = "flex";
    buttonContainer.style.justifyContent = "center";
    buttonContainer.style.alignItems = "center";
    buttonContainer.style.width = "100px";
    buttonContainer.style.height = "50px";
    buttonContainer.style.padding = "2px";
    buttonContainer.style.border = "4px solid " + Renderer.getInvertedColor("black");
    buttonContainer.style.borderRadius = "12px";
    buttonContainer.style.backgroundColor = Renderer.getInvertedColor("white");

    // Add label text for the button
    const buttonLabel = document.createElement("p");
    buttonLabel.textContent = buttonText;
    buttonLabel.style.fontWeight = "bold";
    buttonLabel.style.fontSize = "xx-large";
    buttonContainer.appendChild(buttonLabel);

    return buttonContainer;
  }

  /**
   * Add a "Left" or "Right" response label to the graphics container, with
   * the key or controller button that selects it. Desktop shows F and J.
   * Spectrometer shows controller buttons 1 and 4.
   * @param {string} labelType `"left"` or `"right"`
   */
  addLabel(labelType: string): void {
    if (labelType === "left") {
      // Access the graphics container
      const graphicsCanvasDiv =
        document.getElementsByClassName("graphics-container")[0];

      // Create the left label container
      const leftContainer = document.createElement("div");
      leftContainer.style.display = "flex";
      leftContainer.style.justifyContent = "center";
      leftContainer.style.alignItems = "center";
      leftContainer.style.flexDirection = "column";
      leftContainer.style.gap = "10px";
      leftContainer.style.position = "absolute";
      leftContainer.style.marginRight = "60%";
      leftContainer.style.marginTop = "40px";

      // Add the left button to the left label container
      const leftButton = this.addButton("Left", "left");
      leftContainer.append(leftButton);

      // Add the input indicators
      const leftButtonContainer = document.createElement("div");
      if (__TARGET__ === "spectrometer") {
        leftButtonContainer.innerHTML = Renderer.getEmbeddedControllerButton(1);
      } else {
        leftButtonContainer.innerHTML = Renderer.getEmbeddedKeyboardButton("F");
      }
      leftContainer.append(leftButtonContainer);

      // Prepend the left label container to the graphics container
      graphicsCanvasDiv.prepend(leftContainer);
    } else if (labelType === "right") {
      // Access the graphics container
      const graphicsCanvasDiv =
        document.getElementsByClassName("graphics-container")[0];

      // Create the right label container
      const rightContainer = document.createElement("div");
      rightContainer.style.display = "flex";
      rightContainer.style.justifyContent = "center";
      rightContainer.style.alignItems = "center";
      rightContainer.style.flexDirection = "column";
      rightContainer.style.gap = "10px";
      rightContainer.style.position = "absolute";
      rightContainer.style.marginLeft = "60%";
      rightContainer.style.marginTop = "40px";

      // Add the right button to the right label container
      const rightButton = this.addButton("Right", "right");
      rightContainer.append(rightButton);

      // Add the input indicators
      const rightButtonContainer = document.createElement("div");
      if (__TARGET__ === "spectrometer") {
        rightButtonContainer.innerHTML = Renderer.getEmbeddedControllerButton(4);
      } else {
        rightButtonContainer.innerHTML = Renderer.getEmbeddedKeyboardButton("J");
      }
      rightContainer.append(rightButtonContainer);

      // Append the right label container to the graphics container
      graphicsCanvasDiv.append(rightContainer);
    } else {
      // Unknown type
      console.warn(`Unknown label type: '${labelType}'`);
    }
  }

  /**
   * Create an SVG of a four-button controller with one button filled red.
   * @param {number} buttonIndex Button to highlight, from 1 to 4. Values outside that range are clamped.
   * @return {string} SVG markup
   */
  static getEmbeddedControllerButton(buttonIndex: number): string {
    // Clamp the index to 1-4
    const validIndex = Math.max(1, Math.min(4, buttonIndex));

    // Create SVG with 4 circles representing the controller buttons
    const svg = `
      <svg width="90" height="45" style="display: inline-block; vertical-align: middle;">
        <rect x="2" y="2" width="86" height="41"
              fill="white" stroke="black" stroke-width="2"
              rx="4" ry="4"/>
        ${[1, 2, 3, 4].map((index) => {
          const centerX = 18 * index;
          const centerY = 22.5;
          const radius = 6;
          const isHighlighted = index === validIndex;

          return `
            <circle cx="${centerX}" cy="${centerY}" r="${radius}"
                    fill="${isHighlighted ? 'red' : 'none'}"
                    stroke="${Renderer.getInvertedColor('black')}" stroke-width="1"/>
          `;
        }).join('')}
      </svg>
    `;

    return svg;
  }

  /**
   * Create an SVG of a keyboard key with a letter in the middle.
   * @param {string} key Text to show on the key, such as `"F"`
   * @return {string} SVG markup
   */
  static getEmbeddedKeyboardButton(key: string): string {
    // Create SVG with a rounded square containing the key text
    const svg = `
      <svg width="60" height="60" style="display: inline-block; vertical-align: middle;">
        <rect x="2" y="2" width="56" height="56"
              fill="white" stroke="black" stroke-width="2"
              rx="5" ry="5"/>
        <text x="30" y="38" text-anchor="middle"
              font-family="Arial, sans-serif"
              font-size="20"
              font-weight="bold"
              fill="black">${key}</text>
      </svg>
    `;

    return svg;
  }

  /**
   * Draw a line. The line is not added to the tracked elements.
   * @param {number} x1 x position of the start
   * @param {number} y1 y position of the start
   * @param {number} x2 x position of the end
   * @param {number} y2 y position of the end
   * @param {number} width Line width in pixels
   * @param {string} fill Stroke color
   * @return {any} Two.js line
   */
  createLine(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    width: number,
    fill = "black"
  ): any {
    const startCoordinates = Renderer.translate(
      x1,
      y1,
      this.width,
      this.height
    );
    const endCoordinates = Renderer.translate(x2, y2, this.width, this.height);
    const line = this.target.makeLine(
      startCoordinates[0],
      startCoordinates[1],
      endCoordinates[0],
      endCoordinates[1]
    );
    line.stroke = Renderer.getInvertedColor(fill);
    line.linewidth = width;
    this.target.add(line);
    return line;
  }

  /**
   * Add an element to the tracked elements.
   * @param {any} element Two.js shape or `Dot`
   */
  addElement(element: any): void {
    this.elements.push(element);
  }

  /**
   * @return {any[]} Tracked elements
   */
  getElements(): any[] {
    return this.elements;
  }

  /**
   * Remove the tracked elements from the scene, empty the list and clear the
   * Two.js scene.
   */
  clearElements(): void {
    for (let e = 0; e < this.elements.length; e++) {
      this.target.remove(this.elements[e]);
      this.elements[e] = null;
    }
    this.elements = [];
    this.target.clear();
  }

  /**
   * Remove every child of the graphics container except the first, which
   * holds the Two.js canvas. This removes labels and other HTML added during
   * the trial.
   */
  clearHTMLElements(): void {
    const graphicsContainer = document.getElementsByClassName("graphics-container")[0];
    if (graphicsContainer) {
      // Remove all child elements except the Two.js canvas div
      const children = Array.from(graphicsContainer.children);
      for (let i = 0; i < children.length; i++) {
        const child = children[i];
        // Keep the first child, which holds the Two.js canvas
        if (i > 0) {
          graphicsContainer.removeChild(child);
        }
      }
    }
  }

  /**
   * @return {number} Canvas width in pixels
   */
  getWidth(): number {
    return this.width;
  }

  /**
   * @return {number} Canvas height in pixels
   */
  getHeight(): number {
    return this.height;
  }

  /**
   * @return {number} Scaled viewing distance used to derive the stimulus sizes
   */
  getDistanceFromScreen(): number {
    return this.distanceFromScreen;
  }

  /**
   * @return {number} Aperture radius in pixels
   */
  getViewRadius(): number {
    return this.viewRadius;
  }

  /**
   * @return {number} Dot radius in pixels
   */
  getDotRadius(): number {
    return this.dotRadius;
  }

  /**
   * @return {any} Element the Two.js canvas is appended to
   */
  getDisplayElement(): any {
    return this.displayElement;
  }

  /**
   * @return {any} Two.js instance
   */
  getTarget(): any {
    return this.target;
  }

  /**
   * @return {any} Two.js group that holds the dots, masked to the aperture
   */
  getRenderLayer(): any {
    return this.renderLayer;
  }

  /**
   * @param {any} layer Two.js group that holds the dots
   */
  setRenderLayer(layer: any): void {
    this.renderLayer = layer;
  }

  /**
   * Convert a position relative to the center, with y increasing upward, to
   * canvas coordinates with the origin at the top left and y increasing
   * downward. For a 300 by 300 canvas, (-150, 150) becomes (0, 0).
   * @param {number} x x position relative to the center
   * @param {number} y y position relative to the center
   * @param {number} width Canvas width
   * @param {number} height Canvas height
   * @return {number[]} Canvas x and y
   */
  static translate(
    x: number,
    y: number,
    width: number,
    height: number
  ): number[] {
    x += width / 2;
    y = height / 2 - y;
    return [x, y];
  }

  /**
   * Check whether a position relative to the center is inside a circle.
   * @param {number} x x position relative to the center
   * @param {number} y y position relative to the center
   * @param {number} radius Circle radius
   * @return {boolean} `true` if the distance from the center is less than `radius`
   */
  static visible(x: number, y: number, radius: number): boolean {
    const distance = Math.sqrt(x ** 2 + y ** 2);
    return distance < radius;
  }

  /**
   * Check whether canvas coordinates are inside the canvas.
   * @param {number} x Canvas x
   * @param {number} y Canvas y
   * @param {number} w Canvas width
   * @param {number} h Canvas height
   * @return {boolean} `true` if the point is within the canvas bounds
   */
  static renderable(x: number, y: number, w: number, h: number): boolean {
    return x >= 0 && x <= w && y >= 0 && y <= h;
  }
}
