# Random Dot Kinematogram (RDK) Task

This task is built with the [jsPsych](https://www.jspsych.org/7.3/) 7.3 library using TypeScript. Interoperability across online and in-person delivery is enabled using the [`Neurocog.js`](https://github.com/Brain-Development-and-Disorders-Lab/Neurocog.js) package.

## Repository Layout

- `src/index.ts`: jsPsych and Neurocog.js setup, task settings, key mappings, data saving and the experiment timeline.
- `src/plugin.ts`: the `dot-game` jsPsych plugin that runs a single RDK trial and records its data.
- `src/classes`: classes used by the plugin to time stimuli (`Runner`, `Stimulus`) and draw them with Two.js (`Graphics`, `Renderer`, `Dot`).
- `src/functions.ts`: utility functions.
- `src/css`: styles.
- `src/stimuli`: images used by the task.
- `locales`: participant-facing text loaded with i18next.
- `types`: TypeScript type definitions.
- `test`: Jest unit and integration test files. These are placeholders and contain no tests yet.
- `analysis`: data dictionaries for each version of the recorded data.

## Task Structure

The timeline runs in this order. The trial counts are defaults and can be changed with the settings below.

1. Participant ID form (spectrometer build only, by default).
2. Fullscreen prompt (spectrometer build only).
3. Instruction video (desktop only, off by default).
4. 4 tutorial trials, without feedback or confidence ratings.
5. 4 practice trials, with feedback on the fixation cross.
6. A start screen on desktop, or a screen that waits for the scanner trigger on the spectrometer.
7. 120 calibration trials. Coherence starts at 0.2 and follows a staircase.
8. 200 main trials, each at a low or high coherence derived from the calibration trials.
9. An end screen, which downloads the data.

Confidence is rated on every fifth calibration and main trial. Each `dot-game` trial records one row of data. See the data dictionary in [`analysis/rdk_data_dictionary_v1.8.1.md`](analysis/rdk_data_dictionary_v1.8.1.md) for every field.

## Configuration

Task settings are defined in `Manipulations` in `src/index.ts`. When the task runs on Gorilla, settings read with `getManipulation()` come from the Gorilla task manipulations. Otherwise the defaults below are used.

| Setting | Default | Notes |
| --- | --- | --- |
| `numTutorialTrials` | `4` | |
| `numPracticeTrials` | `4` | |
| `numCalibrationOneTrials` | `120` | |
| `numMainTrials` | `200` | |
| `requireID` | `true` for the spectrometer build, `false` for desktop | |
| `showInstructions` | `false` | Desktop only |
| `enableFullscreen` | `true` for the spectrometer build, `false` for desktop | Not read from Gorilla |
| `invertColors` | `false` | Not read from Gorilla |

Key mappings are defined in `InputConfigurations` in `src/index.ts`:

| Action | Desktop key | Spectrometer key |
| --- | --- | --- |
| Left choice, decrease confidence, previous page | `F` | `1` |
| Right choice, increase confidence, next page | `J` | `4` |
| Submit confidence rating | `K` | `3` |
| Report a mistake on the confidence screen | `D` | `2` |
| Scanner trigger, starts the calibration and main games | | `5` |

## Development

This project uses `yarn` to manage dependencies. Install dependencies using the `yarn` command.

To start a development server that rebuilds the code on any change, run `yarn start` for the desktop build or `yarn start:spectrometer` for the spectrometer build. The task can be accessed at [localhost:8080](http://localhost:8080).

To execute the code styling utility on all source code, run `yarn style`. To clean up build artefacts, run `yarn clean`.

`yarn test` runs Jest. The test files in `test` contain no tests yet, so Jest reports them as failing. The integration tests start the development server and use Puppeteer's bundled Chromium.

## Delivery

Run `yarn build` (desktop) or `yarn build:spectrometer` to generate a bundled output in the `dist` subdirectory that includes all stimuli, source code, and an `index.html` file. The bundle is built in webpack's development mode, so it is not minified and includes inline source maps. The Data Preservation section below relies on this.

**Display refresh rate:** dot motion is advanced once per display frame, so it is only consistent on a 60 Hz display. At 60 Hz, dots move 240 pixels per second. On a display with a different refresh rate, such as a 120 Hz MacBook display, dots move faster or slower in proportion, noise dots change direction more or less often, and `dotVelocity` or the motion code must be adjusted. Check the refresh rate of every display used for testing.

To deliver this task offline, open `index.html` in a browser of choice. To deliver this task online, upload the `index.bundle.js` output file and the stimuli to a Gorilla project. Additional configuration will be required for the Gorilla project, and further documentation about online delivery can be found with the [`Neurocog.js`](https://github.com/Brain-Development-and-Disorders-Lab/Neurocog.js) package.

To deliver this task offline in a spectrometer, run `yarn build:spectrometer`. This build uses the spectrometer key mapping above, shows controller button icons in place of keyboard keys, asks for a participant ID and requires fullscreen. The task needs four physical buttons and a trigger signal from the scanner, each sent as a key press. If the controllers send different keys, change the `spectrometer` entry in `InputConfigurations` in `src/index.ts`.

## Data Preservation

The task saves data in two ways. The browser also offers a third way to recover data if both fail.

When the task runs on Gorilla, the Neurocog.js extension also sends each `dot-game` trial's data to Gorilla as the trial finishes. Rows from other trials, including the participant ID form, are only included in the downloaded file and the `localStorage` backup.

### 1. Automatic download at the end of the task

When the participant reaches the "Task finished" screen, all collected data is downloaded as a CSV file named `rdk_task_<timestamp>.csv`, using jsPsych's `localSave()` (see the end screen's `on_start` in `src/index.ts`). The file is saved to the browser's default download location, usually `~/Downloads`.

This download can fail. The task may crash or freeze before the end screen, the browser may block or prompt for the download, or the tab may be closed early. The two methods below cover those cases.

### 2. Backup to `localStorage` after every trial

When the task starts, it creates a session ID of the form `rdk_task_<timestamp>` and prints it to the DevTools console (`Experiment Session: rdk_task_...`). After every trial, the `on_data_update` callback in `initJsPsych` writes all data collected so far to the browser's `localStorage` under that session ID, as a CSV string. The backup is replaced after each trial, so it always holds every trial completed so far.

`localStorage` persists after the tab is closed, after the page is reloaded, and after the browser restarts. The backup can therefore be recovered after a crash, but only from the **same browser profile, on the same machine, opened from the same origin**. For offline delivery, that means opening `index.html` from the same location again.

To recover a backup:

1. Open the task page again in the same browser (or keep the original tab open) and open DevTools (F12, or Cmd+Opt+I on macOS).
2. Use either of these approaches:
   - **Application tab:** expand **Storage → Local storage**, select the origin, and find the `rdk_task_<timestamp>` key. The timestamp is the session start time in milliseconds.
   - **Console:** list the backups, then download the one you need:

     ```js
     // List all RDK task sessions stored in this browser
     Object.keys(localStorage).filter((k) => k.startsWith("rdk_task_"));

     // Download one session as a CSV file
     const key = "rdk_task_1700000000000"; // replace with the key from the list
     const a = document.createElement("a");
     a.href = URL.createObjectURL(new Blob([localStorage.getItem(key)], { type: "text/csv" }));
     a.download = `${key}.csv`;
     a.click();
     ```

     In Chrome, you can instead run `copy(localStorage.getItem(key))` to copy the CSV to the clipboard.

Notes:

- Backups are not deleted automatically. Once you have confirmed a session's data is saved somewhere else, remove its backup with `localStorage.removeItem("rdk_task_<timestamp>")`. This keeps the browser under its storage limit, which is usually about 5 MB per origin. If a write fails, for example because storage is full, the error is printed to the console as `Unable to back store data to localStorage`, and the task continues.
- In Chrome, every page opened from `file://` shares one `localStorage`. Backups from offline sessions therefore all appear together under the same origin.
- Private or incognito windows clear `localStorage` when the window closes. Do not run sessions in private windows.

### 3. Recovering data from memory with a heap snapshot

In jsPsych 6, the `jsPsych` object was a global variable, so data could be exported from the console with `jsPsych.data.get().localSave("csv", "data.csv")`. In jsPsych 7, `initJsPsych()` returns an instance that only exists inside the task's bundled code. It is no longer a global, so typing `jsPsych` in the console fails with `ReferenceError: jsPsych is not defined`.

As long as **the task's tab is still open** and has not been reloaded, the instance is still in memory. Chrome DevTools can find it and make it available in the console:

1. **Do not reload or close the tab.** If the task is fullscreen, press Esc to exit fullscreen, then open DevTools.
2. Open the **Memory** tab, select **Heap snapshot**, and click **Take snapshot**.
3. When the snapshot finishes, type `JsPsych` in the **Class filter** box at the top of the panel.
4. Several entries will match, such as `JsPsychData`. Expand the entry named exactly **`JsPsych`**. It contains a single object, `JsPsych @<id>`.
5. Right-click that object and select **Store as global variable**. The console opens and shows a new variable, usually `temp1`.
6. In the console, export the data:

   ```js
   temp1.data.get().localSave("csv", "rdk_task_recovered.csv");
   // or copy it to the clipboard instead:
   copy(temp1.data.get().csv());
   ```

This method relies on the `JsPsych` class keeping its name in the bundled code. That holds for the current build, because `webpack.config.js` uses `mode: "development"`. If the build is changed to `mode: "production"`, class names may be minified, and the object will be hard to find in the snapshot.

This method has been tested against the built `dist` bundle in Chrome. Microsoft Edge uses the same DevTools, so the steps should be the same there.

### Recommended order when the end-of-task download fails

1. If the tab is still open, try the **heap snapshot** method first. It recovers everything in memory, including data from a trial that was in progress.
2. Otherwise, recover the most recent **`localStorage` backup**. It contains every trial that finished before the failure.

## License

<!-- CC BY-NC-SA 4.0 License -->
<a rel="license" href="http://creativecommons.org/licenses/by-nc-sa/4.0/">
  <img alt="Creative Commons License" style="border-width:0" src="https://i.creativecommons.org/l/by-nc-sa/4.0/88x31.png" />
</a>
<br />
This work is licensed under a <a rel="license" href="http://creativecommons.org/licenses/by-nc-sa/4.0/">Creative Commons Attribution-NonCommercial-ShareAlike 4.0 International License</a>.

## Issues and Feedback

Please contact **Henry Burgess** <[henry.burgess@wustl.edu](mailto:henry.burgess@wustl.edu)> for all code-related issues and feedback.
