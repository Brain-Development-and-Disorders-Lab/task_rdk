/**
 * @file Timing of a single stimulus within a trial.
 * @author Henry Burgess <henry.burgess@wustl.edu>
 */
// Core modules
import { Stimulus } from "./Stimulus";

/**
 * Runs a stimulus through four stages using timers: `pre`, `run`, `post` and
 * `finish`. The durations come from the stimulus `timing` object, in
 * milliseconds. A `run` duration of `-1` keeps the stimulus on screen until
 * `Runner.post()` is called by a response handler.
 */
export class Runner {
  /**
   * Start a stimulus. Same as calling `Runner.pre()`.
   * @param {Stimulus} stimulus Stimulus to run
   */
  static start(stimulus: Stimulus): void {
    Runner.pre(stimulus);
  }

  /**
   * Wait for `timing.pre`, then call `Runner.run()`.
   * @param {Stimulus} stimulus Stimulus to run
   */
  static pre(stimulus: Stimulus): void {
    stimulus.setTimer(
      window.setTimeout(() => {
        Runner.run(stimulus);
      }, stimulus.getParameters().timing.pre)
    );
  }

  /**
   * Bind the stimulus keys and draw it. If `timing.run` is zero or more, call
   * `Runner.post()` after that many milliseconds. Otherwise wait for a
   * response handler to call it.
   * @param {Stimulus} stimulus Stimulus to run
   */
  static run(stimulus: Stimulus): void {
    stimulus.createKeybindings();
    Stimulus.run(stimulus.getParameters());
    window.clearTimeout(stimulus.getTimer());
    if (stimulus.getParameters().timing.run >= 0) {
      stimulus.setTimer(
        window.setTimeout(() => {
          Runner.post(stimulus);
        }, stimulus.getParameters().timing.run)
      );
    }
  }

  /**
   * Remove the stimulus keys, wait for `timing.post`, then call
   * `Runner.finish()`.
   * @param {Stimulus} stimulus Stimulus to run
   */
  static post(stimulus: Stimulus): void {
    stimulus.removeKeybindings();
    window.clearTimeout(stimulus.getTimer());
    stimulus.setTimer(
      window.setTimeout(() => {
        Runner.finish(stimulus);
      }, stimulus.getParameters().timing.post)
    );
  }

  /**
   * Remove the stimulus graphics and call its post-trial handler, which
   * starts the next stimulus or ends the trial.
   * @param {Stimulus} stimulus Stimulus to run
   */
  static finish(stimulus: Stimulus): void {
    stimulus.getParameters().graphics.reset();
    window.clearTimeout(stimulus.getTimer());
    stimulus.getPostTrialHandler()();
  }
}
