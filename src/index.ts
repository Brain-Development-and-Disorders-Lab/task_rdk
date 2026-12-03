/**
 * @file Entry point of the RDK task. Sets up jsPsych, the Neurocog extension
 * and data saving, then builds and runs the timeline.
 *
 * Timeline order:
 * 1. Participant ID form, if `requireID` is set.
 * 2. Fullscreen prompt, if `enableFullscreen` is set.
 * 3. Instruction video, if `showInstructions` is set (desktop only).
 * 4. Tutorial trials, without feedback or confidence.
 * 5. Practice trials, with feedback.
 * 6. Start screen, or a screen that waits for the scanner trigger on the spectrometer.
 * 7. Calibration trials, with a coherence staircase.
 * 8. Main trials, at a low or high coherence derived from calibration.
 * 9. End screen, which downloads the data.
 * @see https://github.com/Brain-Development-and-Disorders-Lab/task_rdk/blob/main/src/index.ts
 * @author Henry Burgess <henry.burgess@wustl.edu>
 */
// Utility libraries
import _ from "lodash";
import i18next from "i18next";

// jsPsych and plugins
import { initJsPsych } from "jspsych";
import InstructionsPlugin from "@jspsych/plugin-instructions";
import FullscreenPlugin from "@jspsych/plugin-fullscreen";
import SurveyHtmlFormPlugin from "@jspsych/plugin-survey-html-form";

// Attention check plugin, removed on November 26, 2023 for testing new MRI controllers
// import jsPsychAttentionCheck from "jspsych-attention-check";

// Neurocog extension
import NeurocogExtension from "neurocog";

// RDK trial plugin
import DotGamePlugin from "./plugin";

// Utilities
import { scaling } from "./functions";
import { Renderer } from "./classes/Renderer";

// Participant-facing text
import * as en_us from "../locales/en-us.json";
i18next.init({
  lng: "en",
  debug: true,
  resources: {
    en: en_us,
  },
});

// Session ID, used as the localStorage key and the data file name
const sessionId = `rdk_task_${Date.now()}`;
console.info("Experiment Session:", sessionId);

/**
 * jsPsych instance. After every trial, all data so far is written to
 * localStorage under the session ID as CSV. See "Data Preservation" in the
 * README.
 */
const jsPsych = initJsPsych({
  on_data_update: () => {
    try {
      localStorage.setItem(sessionId, jsPsych.data.get().csv());
    } catch (e) {
      console.error("Unable to back store data to localStorage:", e);
    }
  },
  extensions: [
    {
      type: NeurocogExtension,
      params: {
        name: "RDK Task",
        studyName: "task_rdk",
        allowParticipantContact: false,
        contact: "henry.burgess@wustl.edu",
        seed: 0.3723,
      },
    },
  ],
});

/**
 * Key mappings for each delivery target, as `KeyboardEvent.key` values.
 * `left` and `right` select a direction, move the confidence slider and page
 * through instructions. `submit` confirms the confidence rating. `alt`
 * reports a mistake on the confidence screen. `trigger` is the scanner
 * signal that starts the main games on the spectrometer.
 */
const InputConfigurations = {
  desktop: {
    name: "desktop",
    left: "f",
    right: "j",
    submit: "k",
    alt: "d",
    showButtons: false,
  },
  spectrometer: {
    name: "spectrometer",
    left: "1",
    right: "4",
    submit: "3",
    alt: "2",
    trigger: "5",
    showButtons: false,
  },
};

/**
 * Experiment settings. Values read with `getManipulation()` come from the
 * Gorilla task manipulations when running on Gorilla, and use the default
 * shown here otherwise.
 *
 * - `numTutorialTrials`: tutorial trials (default 4).
 * - `numPracticeTrials`: practice trials with feedback (default 4).
 * - `numCalibrationOneTrials`: calibration trials (default 120).
 * - `numMainTrials`: main trials (default 200).
 * - `invertColors`: swap black and white and invert the graphics container. Fixed at `false`.
 * - `requireID`: show the participant ID form. Defaults to `true` for the spectrometer build.
 * - `enableFullscreen`: show the fullscreen prompt. `true` for the spectrometer build.
 * - `showInstructions`: show the instruction video on desktop (default `false`).
 */
export const Manipulations = {
  numTutorialTrials: jsPsych.extensions.Neurocog.getManipulation(
    "numTutorialTrials",
    4
  ),
  numPracticeTrials: jsPsych.extensions.Neurocog.getManipulation(
    "numPracticeTrials",
    4
  ),
  numCalibrationOneTrials: jsPsych.extensions.Neurocog.getManipulation(
    "numCalibrationOneTrials",
    120
  ),
  numMainTrials: jsPsych.extensions.Neurocog.getManipulation(
    "numMainTrials",
    200
  ),
  invertColors: false, // Keep the reduced-contrast colors without inverting them
  requireID: jsPsych.extensions.Neurocog.getManipulation("requireID", __TARGET__ === "spectrometer"),
  enableFullscreen: __TARGET__ === "spectrometer",
  showInstructions: jsPsych.extensions.Neurocog.getManipulation(
    "showInstructions",
    false
  ),
};

if (Manipulations.invertColors) {
  document.body.classList.add("inverted");
}

const timeline = [];

const keyLayout = InputConfigurations[__TARGET__];

// Tutorial trials: motion duration range in seconds, and the two coherences
const tutorialDuration = [1, 5];
const tutorialCoherence = [0.3, 0.6];

// Practice trials: the two coherences
const practiceCoherence = [0.3, 0.6];

// Participant ID form. The response is saved in the `response` column.
if (_.isEqual(Manipulations.requireID, true)) {
  timeline.push({
    type: SurveyHtmlFormPlugin,
    preamble: `<p>${i18next.t("enter_identifier")}</p>`,
    html: `<input name="participantIdentifier" type="text" required /></br></br>`,
  });
}

// Fullscreen prompt
if (_.isEqual(Manipulations.enableFullscreen, true)) {
  timeline.push({
    type: FullscreenPlugin,
    fullscreen_mode: true,
    message: `<p>Enable fullscreen to continue.</p>`,
  });
}

// -------------------- Instructions --------------------
// Back and Next hints shown at the bottom of each instruction page
let instructionContinueText = `<div id="instructions-navigation">
    <hr>
    <div style="display: flex; flex-direction: row; justify-content: space-between;">
      <div style="display: flex; flex-direction: row; gap: 10px; align-items: center;">
        <p style="font-weight: bold; font-size: large;">\< Back</p>
        ${__TARGET__ === "spectrometer" ? Renderer.getEmbeddedControllerButton(1) : Renderer.getEmbeddedKeyboardButton("F")}
      </div>
      <div style="display: flex; flex-direction: row; gap: 10px; align-items: center;">
        ${__TARGET__ === "spectrometer" ? Renderer.getEmbeddedControllerButton(4) : Renderer.getEmbeddedKeyboardButton("J")}
        <p style="font-weight: bold; font-size: large;">Next \></p>
      </div>
    </div>
  </div>`;

if (
  _.isEqual(Manipulations.showInstructions, true) &&
  !_.isEqual(keyLayout.name, "spectrometer")
) {
  // Instruction video
  timeline.push({
    type: InstructionsPlugin,
    pages: [
      `<h1>RDK Task</h1>
      <h2>Instructions - Video</h2>
      <iframe src="https://wustl.box.com/embed/v/rdk-instructions-video" class="video-container" frameborder="0" allowfullscreen webkitallowfullscreen msallowfullscreen></iframe>
      <p><i>This video is best viewed in fullscreen mode.</i></p>` +
        instructionContinueText,
    ],
    allow_keys: !keyLayout.showButtons,
    key_forward: keyLayout.right.charAt(keyLayout.right.length - 1),
    key_backward: keyLayout.left.charAt(keyLayout.left.length - 1),
    show_page_number: true,
    show_clickable_nav: keyLayout.showButtons,
  });
}

// -------------------- Tutorial games --------------------
// Random duration between 1 and 5 s, coherence 0.3 or 0.6, direction left or
// right. No feedback or confidence. `deviation` is always recorded as `left`,
// so `correct` does not reflect accuracy on tutorial trials.
const tutorialGames = [
  `<h1>RDK Task</h1>` +
    `<h2>Practice Games</h2>` +
    `<p>Play a few games now and practice watching the dots while ` +
    `observing the appearance of the game.</p>` +
    `<p>Use the buttons associated with the prompts to interact with the game.</p>` +
    instructionContinueText,
];

timeline.push({
  type: InstructionsPlugin,
  pages: tutorialGames,
  allow_keys: !keyLayout.showButtons,
  key_forward: keyLayout.right.charAt(keyLayout.right.length - 1),
  key_backward: keyLayout.left.charAt(keyLayout.left.length - 1),
  show_page_number: true,
  show_clickable_nav: keyLayout.showButtons,
});

for (let t = 0; t < Manipulations.numTutorialTrials; t++) {
  const trialName = "tutorial";
  const d = parseFloat(
    (
      (Math.random() * (tutorialDuration[1] - tutorialDuration[0]) +
        tutorialDuration[0]) *
      1000
    ).toFixed(2)
  );
  const k = Math.random() > 0.5 ? tutorialCoherence[0] : tutorialCoherence[1];
  let r = Math.random() > 0.5 ? 0 : Math.PI;
  r = parseFloat(r.toFixed(3));

  const trial = {
    type: DotGamePlugin,
    name: trialName,
    distance: 50 * scaling(),
    coherence: k,
    stimulusDuration: d,
    dotDirection: r,
    dotVelocity: 4.0,
    showFeedback: false,
    checkConfidence: false,
    keyLayout: keyLayout,
    data: {
      name: trialName,
      number: t,
      coherence: k,
      stimulusDuration: d,
      dotDirection: r,
      referenceSelection: "",
      deviation: "left",
      correct: false,
      confidenceSelection: 0,
    },
    extensions: [{ type: NeurocogExtension }],
  };

  timeline.push(trial);
}

// -------------------- Practice games --------------------
// 1500 ms of motion, coherence 0.3 or 0.6, direction left or right, with
// feedback and no confidence.
const practice = [
  `<h1>RDK Task</h1>` +
    `<h2>Practice Games</h2>` +
    `<p>You will now play another ${Manipulations.numPracticeTrials} ` +
    `practice games. ` +
    `You won't have to rate your confidence after each game, ` +
    `but you will be shown if your answer was correct or not.</p>` +
    `<p>If your answer was correct, the cross in the ` +
    `middle of the screen will briefly turn green.</p>` +
    `<p>If your answer was wrong, the cross in the ` +
    `middle of the screen will briefly turn red.</p>` +
    instructionContinueText,
];

timeline.push({
  type: InstructionsPlugin,
  pages: practice,
  allow_keys: !keyLayout.showButtons,
  key_forward: keyLayout.right.charAt(keyLayout.right.length - 1),
  key_backward: keyLayout.left.charAt(keyLayout.left.length - 1),
  show_page_number: true,
  show_clickable_nav: keyLayout.showButtons,
});

// Attention check removed on November 26, 2023 for testing new MRI controllers

for (let t = 0; t < Manipulations.numPracticeTrials; t++) {
  const trialName = "practice";
  let r = Math.random() > 0.5 ? 0 : Math.PI;
  r = parseFloat(r.toFixed(3));
  const k = Math.random() > 0.5 ? practiceCoherence[0] : practiceCoherence[1];
  const deviation = r === 0 ? "right" : "left";

  const trial = {
    type: DotGamePlugin,
    name: trialName,
    distance: 50 * scaling(),
    coherence: k,
    stimulusDuration: 1500,
    dotDirection: r,
    dotVelocity: 4.0,
    showFeedback: true,
    checkConfidence: false,
    keyLayout: keyLayout,
    data: {
      name: trialName,
      number: t,
      coherence: k,
      stimulusDuration: 1500,
      dotDirection: r,
      referenceSelection: "",
      deviation: deviation,
      correct: false,
      confidenceSelection: 0,
    },
    extensions: [{ type: NeurocogExtension }],
  };

  timeline.push(trial);
}

// -------------------- Start of the main games --------------------
// Screen shown before the calibration and main trials on desktop
const main = [];

if (Manipulations.numCalibrationOneTrials + Manipulations.numMainTrials > 0) {
  main.push(
    `<h1>RDK Task</h1>` +
      `<p>That concludes all the practice games.</p>` +
      `<p>Take a short break now.</p>` +
      `<p>When you are ready to continue, you will play ` +
      `${
        Manipulations.numCalibrationOneTrials + Manipulations.numMainTrials
      } ` +
      `games.</p>` +
      `<p>You will not be shown if you have correctly ` +
      `answered or not, and you will be asked to rate your ` +
      `confidence after some of the games. </p>` +
      `<br>` +
      `<p><b>Good luck!</b></p>` +
      instructionContinueText
  );
} else {
  // Shown when there are no calibration or main trials
  main.push(
    `<h1>RDK Task</h1>` +
      `<p>That concludes all the practice games.</p>` +
      `<p>When you are ready, press <b>Right</b> to continue with the main games.</p>` +
      instructionContinueText
  );
}

// Attention check removed on November 26, 2023 for testing new MRI controllers

// -------------------- Spectrometer --------------------
// On the spectrometer, wait for the scanner trigger key. Otherwise show the
// start screen above.
if (_.isEqual(keyLayout.name, "spectrometer")) {
  const spectrometer = [
    `<h1>RDK Task</h1>` +
      `<h2>Please Wait...</h2>` +
      `<p>You have now completed all of the practice games.</p>` +
      `<p>Waiting for spectrometer to be ready.</p>` +
      `<p>When this page changes, the games will commence.</p>` +
      `<p><b>Good luck!</b></p>`,
  ];

  timeline.push({
    type: InstructionsPlugin,
    pages: spectrometer,
    allow_keys: !keyLayout.showButtons,
    key_forward: keyLayout.trigger.charAt(keyLayout.trigger.length - 1),
    show_clickable_nav: keyLayout.showButtons,
  });
} else {
  timeline.push({
    type: InstructionsPlugin,
    pages: main,
    allow_keys: !keyLayout.showButtons,
    key_forward: keyLayout.right.charAt(keyLayout.right.length - 1),
    key_backward: keyLayout.left.charAt(keyLayout.left.length - 1),
    show_page_number: true,
    show_clickable_nav: keyLayout.showButtons,
  });
}

// -------------------- Calibration games --------------------
// Coherence starts at 0.2. The first two trials are named
// `calibration-constant` and stay at 0.2. The plugin adjusts later trials
// with a staircase. Confidence is asked on every fifth trial (t = 0, 5, 10, ...).
for (let t = 0; t < Manipulations.numCalibrationOneTrials; t++) {
  let trialName = "calibration";
  if (t === 0 || t === 1) trialName = "calibration-constant";

  const k = 0.2;
  let r = Math.random() > 0.5 ? 0 : Math.PI;
  r = parseFloat(r.toFixed(3));
  const deviation = r === 0 ? "right" : "left";

  const trial = {
    type: DotGamePlugin,
    name: trialName,
    distance: 50 * scaling(),
    coherence: k,
    stimulusDuration: 1500,
    dotDirection: r,
    dotVelocity: 4.0,
    showFeedback: false,
    checkConfidence: t % 5 === 0,
    keyLayout: keyLayout,
    data: {
      name: trialName,
      number: t,
      coherence: k,
      stimulusDuration: 1500,
      dotDirection: r,
      referenceSelection: "",
      deviation: deviation,
      correct: false,
      confidenceSelection: 0,
    },
    extensions: [{ type: NeurocogExtension }],
  };

  timeline.push(trial);
}

// Attention check removed on November 26, 2023 for testing new MRI controllers

// -------------------- Main games --------------------
// The coherence of 0.2 set here is replaced by the plugin with the low or
// high coherence derived from calibration. Confidence is asked on every
// fifth trial (t = 0, 5, 10, ...).
for (let t = 0; t < Manipulations.numMainTrials; t++) {
  const trialName = "main";
  const k = 0.2;
  let r = Math.random() > 0.5 ? 0 : Math.PI;
  r = parseFloat(r.toFixed(3));
  const deviation = r === 0 ? "right" : "left";

  const trial = {
    type: DotGamePlugin,
    name: trialName,
    distance: 50 * scaling(),
    coherence: k,
    stimulusDuration: 1500,
    dotDirection: r,
    dotVelocity: 4.0,
    showFeedback: false,
    checkConfidence: t % 5 === 0,
    keyLayout: keyLayout,
    data: {
      name: trialName,
      number: t,
      coherence: k,
      stimulusDuration: 1500,
      dotDirection: r,
      referenceSelection: "",
      deviation: deviation,
      correct: false,
      confidenceSelection: 0,
    },
    extensions: [{ type: NeurocogExtension }],
  };

  timeline.push(trial);
}

// -------------------- End screen --------------------
const end =
  `<h1>RDK Task</h1>` +
  `<h2>Task finished</h2>` +
  `<p>Thank you for your participation in this research.</p>`;

timeline.push({
  type: InstructionsPlugin,
  pages: [end],
  allow_backward: false,
  button_label_next: "Finish",
  show_clickable_nav: false,
  key_forward: keyLayout.right,
  on_start: () => {
    // Download all data as CSV when the end screen appears
    jsPsych.data.get().localSave("csv", `${sessionId}.csv`);
  },
});

jsPsych.run(timeline);
