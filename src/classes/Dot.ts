/**
 * @file Position and motion of a single dot in the kinematogram.
 * @author Henry Burgess <henry.burgess@wustl.edu>
 */
// Core modules
import { Renderer } from "./Renderer";

// Type definitions
import { IDot } from "../../types";
import { Circle } from "two.js/src/shapes/circle";

/**
 * A single moving dot. Coordinates are relative to the aperture center, with
 * y increasing upward. The dot keeps its own position and moves its Two.js
 * circle on each `step()`.
 */
export class Dot {
  /** Number of sub-steps each frame is split into. See `step()`. */
  private static readonly SUB_STEPS = 2;

  // Position relative to the aperture center
  private x: number;
  private y: number;

  // Dot parameters
  private type: any;
  private width: number;
  private height: number;
  private viewRadius: number;
  private dotVelocity: number;
  private dotRadius: number;
  private direction: any;

  // Two.js circle and whether a coherent dot has entered the aperture
  private dot: Circle;
  private shown: boolean;

  /**
   * @param {number} x Starting x position relative to the aperture center
   * @param {number} y Starting y position relative to the aperture center
   * @param {IDot} parameters Dot type, canvas size, aperture size, velocity and direction
   */
  constructor(x: number, y: number, parameters: IDot) {
    // Cartesian coordinates
    this.x = x;
    this.y = y;

    // Unpack parameters
    this.type = parameters.type;
    this.width = parameters.width;
    this.height = parameters.height;
    this.viewRadius = parameters.viewRadius;
    this.dotVelocity = parameters.dotVelocity;
    this.dotRadius = parameters.dotRadius;
    this.direction = parameters.direction;

    // Dot-specific attributes
    this.dot = null;
    this.shown = false;
  }

  /**
   * Set the Two.js circle drawn for this dot.
   * @param {any} dot Two.js circle
   */
  setDot(dot: any): void {
    this.dot = dot;
  }

  /**
   * @return {number} x position relative to the aperture center
   */
  getX(): number {
    return this.x;
  }

  /**
   * @return {number} y position relative to the aperture center
   */
  getY(): number {
    return this.y;
  }

  /**
   * @return {string} `"reference"` for a coherent dot or `"random"` for a noise dot
   */
  getType(): string {
    return this.type;
  }

  /**
   * Move the dot for one animation frame. Called once per frame by
   * `Renderer.step()`.
   *
   * The frame is split into `SUB_STEPS` equal sub-steps, each covering
   * `dotVelocity / SUB_STEPS` pixels, so the dot moves `dotVelocity` pixels per
   * frame. Edge checks and noise dot direction changes are applied on each
   * sub-step.
   *
   * Motion is counted in frames, not time, so it is only consistent on a
   * 60 Hz display. Other refresh rates change the dot speed and the rate of
   * noise dot direction changes in proportion, and require adjustment.
   * @param {number} frameCount Two.js frame count
   */
  step(frameCount: number): void {
    const distance = this.dotVelocity / Dot.SUB_STEPS;
    for (let s = 0; s < Dot.SUB_STEPS; s++) {
      this.subStep(frameCount, distance);
    }
  }

  /**
   * Move the dot by one sub-step.
   *
   * Coherent (`reference`) dots move in a fixed direction. After a coherent
   * dot has been inside the aperture and then leaves it by more than one dot
   * diameter, it is moved back by one aperture diameter so it re-enters on
   * the opposite side.
   *
   * Noise (`random`) dots change direction by up to π/8 radians on every
   * sixth frame, once per sub-step. A noise dot outside the aperture is moved to the mirrored
   * position through the center.
   *
   * The Two.js circle is only moved while the new position is inside the
   * canvas.
   * @param {number} frameCount Two.js frame count
   * @param {number} distance Distance to move in pixels
   */
  private subStep(frameCount: number, distance: number): void {
    let x = this.x;
    let y = this.y;

    if (this.type === "reference") {
      // Mark the dot once it is inside the aperture
      if (Math.sqrt(x ** 2 + y ** 2) < this.viewRadius) {
        this.shown = true;
      }

      // Wrap the dot to the opposite side once it has left the aperture
      if (
        !Renderer.visible(x, y, this.viewRadius + this.dotRadius * 2) &&
        this.shown === true
      ) {
        x = x - 2 * this.viewRadius * Math.cos(this.direction);
        y = y - 2 * this.viewRadius * Math.sin(this.direction);
        this.shown = false;
      }
    } else if (this.type === "random") {
      if (frameCount % 6 === 0) {
        const delta = Math.random();
        if (delta > 0.5) {
          this.direction -= (Math.PI / 8) * delta;
        } else {
          this.direction += (Math.PI / 8) * delta;
        }
      }

      if (!Renderer.visible(x, y, this.viewRadius)) {
        x = -x;
        y = -y;
      }
    }

    // Move the dot along its direction
    x = x + distance * Math.cos(this.direction);
    y = y + distance * Math.sin(this.direction);
    this.x = x;
    this.y = y;

    // Convert to canvas coordinates and move the circle if it is on the canvas
    const coordinates = Renderer.translate(
      this.x,
      this.y,
      this.width,
      this.height
    );
    if (
      Renderer.renderable(
        coordinates[0],
        coordinates[1],
        this.width,
        this.height
      )
    ) {
      this.dot.translation.x = coordinates[0];
      this.dot.translation.y = coordinates[1];
    }
  }
}
