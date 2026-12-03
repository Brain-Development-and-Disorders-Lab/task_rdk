# RDK Task - Data Dictionary

> Version 1.8.1

This dictionary describes the data recorded by the current code (`package.json` version 1.8.1, with the MRI changes made after the `v1.8.1` tag). It replaces [`rdk_data_dictionary_v1.7.1.md`](rdk_data_dictionary_v1.7.1.md) for data collected with this version.

## Data Files

Each session produces one CSV file named `rdk_task_<timestamp>.csv`, where `<timestamp>` is the session start time in milliseconds since 1970. The same CSV is backed up to the browser's `localStorage` under the key `rdk_task_<timestamp>` after every trial. See "Data Preservation" in the [README](../README.md).

Each row is one jsPsych trial. Rows with `trial_type` of `dot-game` are RDK trials. Other rows come from instruction screens and forms.

The file is downloaded when the end screen appears, so it does not include a row for the end screen. The `localStorage` backup gains an end screen row once the participant presses the key to close it.

## Columns Present on Every Row

Added by jsPsych.

| Column | Description |
| --- | --- |
| `trial_type` | `dot-game` for RDK trials. `instructions`, `survey-html-form` or `fullscreen` for other rows. |
| `trial_index` | Position of the row in the timeline, from `0`. Counts every row, not only RDK trials. |
| `time_elapsed` | Milliseconds since the experiment started, when the row was written. |
| `internal_node_id` | jsPsych timeline node ID. |

## Columns From Other Rows

| Column | Row type | Description |
| --- | --- | --- |
| `rt` | `instructions`, `survey-html-form`, `fullscreen` | Milliseconds spent on the screen or form. |
| `view_history` | `instructions` | JSON list of pages viewed and the time spent on each. |
| `response` | `survey-html-form` | JSON object with the participant ID, for example `{"participantIdentifier":"12345678"}`. Only present when the ID form is shown, which is the default for the spectrometer build. |
| `success` | `fullscreen` | `true` if fullscreen was entered. Spectrometer build only. |

## RDK Trial Columns

The columns below are only filled on `dot-game` rows. Blank cells mean the value was not recorded for that row.

### Trial

| Column | Description |
| --- | --- |
| `name` | Phase of the task: `tutorial`, `practice`, `calibration-constant`, `calibration` or `main`. The first two calibration trials are named `calibration-constant`. |
| `number` | Trial number within the phase, from `0`. Calibration numbering includes the `calibration-constant` trials, so the first `calibration` trial has `number` `2`. |
| `trialNumber` | Trial number across all `dot-game` trials, from `0`. |

### Stimulus

| Column | Description |
| --- | --- |
| `coherence` | Proportion of dots moving coherently, from `0` to `1`. Each of the 400 dots is coherent with this probability, so the exact count varies. |
| `coherences` | `main` trials only. The low and high coherence pair `[low, high]`, as JSON. See "Coherence by phase" below. |
| `dotDirection` | Direction of coherent motion in radians: `0` for rightward, `3.142` for leftward. |
| `deviation` | Direction of coherent motion as text: `right` or `left`. Always `left` on `tutorial` trials, whatever the actual direction. |
| `stimulusDuration` | Duration of the dot motion in milliseconds. `1500` except on `tutorial` trials, which use a random duration between `1000` and `5000`. |

### Response

| Column | Description |
| --- | --- |
| `referenceSelection` | The direction chosen: `1` for left, `2` for right. |
| `correct` | `1` if `referenceSelection` matches `deviation`, `0` otherwise. Not meaningful on `tutorial` trials because `deviation` is always `left` there. |
| `score` | `main` trials only. Running count of correct `main` trials, including the current trial. |

### Confidence

Confidence is rated on calibration (including `calibration-constant`) and main trials where `number` is a multiple of 5 (`0`, `5`, `10` and so on). With the default trial counts that is 24 calibration and 40 main trials, 64 in total. Tutorial and practice trials have no confidence rating.

| Column | Description |
| --- | --- |
| `confidenceSelection` | Slider value: `50`, `60`, `70`, `80`, `90` or `100`. `0` on trials without a confidence rating. The slider starts at `70`. |
| `confidenceMistake` | `true` if the participant pressed the mistake key on the confidence screen. **Blank otherwise, never `false`.** On a mistake trial `confidenceSelection` holds the slider position when the key was pressed. |

### Timing

`*StartTime` and `*EndTime` values are `performance.now()` timestamps: milliseconds since the page loaded, with sub-millisecond precision. `*TotalTime` values are durations in milliseconds.

| Column | Description |
| --- | --- |
| `trialStartTime` | Start of the trial, just before the fixation cross. |
| `trialEndTime` | End of the last stimulus of the trial. |
| `trialTotalTime` | `trialEndTime - trialStartTime`. |
| `referenceStartTime` | Start of the response screen, after the dots disappear. |
| `referenceEndTime` | Time of the direction response. |
| `referenceTotalTime` | `referenceEndTime - referenceStartTime`. The direction response time. |
| `confidenceStartTime` | Start of the confidence screen. Confidence trials only. |
| `confidenceEndTime` | Time the rating was submitted or a mistake was reported. Confidence trials only. |
| `confidenceTotalTime` | `confidenceEndTime - confidenceStartTime`. Confidence trials only. |

## Trial Structure

Each `dot-game` trial shows these stimuli in order:

1. `initial`: fixation cross for `1000` ms.
2. `motion`: moving dots for `stimulusDuration` ms.
3. `reference`: left and right response options, until a response.
4. `decision`: fixation cross for `250` ms. On `practice` trials the cross is green for a correct response or red for an incorrect one, shown for `1250` ms.
5. `confidence`: confidence slider, until a response. Only on confidence trials.

## Coherence by Phase

| Phase | Default trials | Coherence |
| --- | --- | --- |
| `tutorial` | 4 | `0.3` or `0.6`, chosen at random. |
| `practice` | 4 | `0.3` or `0.6`, chosen at random. |
| `calibration-constant` | 2 | `0.2`. |
| `calibration` | 118 | Staircase, below. |
| `main` | 200 | `low` or `high` from `coherences`, chosen at random. |

Calibration staircase: the first two `calibration` trials use `0.2`. From the third `calibration` trial onward, the coherence is set from the previous two trials, in steps of `0.01`:

- Decrease if both were correct and had the same coherence.
- Increase if the most recent was incorrect.
- Otherwise keep the most recent coherence.

The staircase has no lower or upper bound.

Main coherences: at the first `main` trial, the median coherence of the last 21 calibration trials is computed and clamped to `[0.12, 0.5]`. `coherences` is then `[median * 0.5, median * 2.0]`, and every `main` trial uses one of the two at random.

The trial counts can be changed with Gorilla manipulations. See "Configuration" in the [README](../README.md).

## Changes Since Version 1.7.1

- Confidence is rated on every fifth calibration and main trial instead of every trial.
- `confidenceMistake` is only ever `true` or blank. The 1.7.1 dictionary listed `true` or `false`.
- Default trial counts are 4 tutorial, 4 practice, 120 calibration and 200 main.
- The spectrometer build adds `survey-html-form` (participant ID) and `fullscreen` rows.
- Data is backed up to `localStorage` after every trial and downloaded when the end screen appears.

## Notes

- `trialTotalTime` is longer than the sum of the fixed durations and the `*TotalTime` values, because of timer and rendering delays between stimuli. In testing the difference was between about 30 and 75 ms per trial, and it varies by machine.
- Dots move 4 pixels per frame (`dotVelocity` of `4`), which is 240 pixels per second on a 60 Hz display. Motion is only consistent on 60 Hz displays. Other refresh rates change the speed in proportion and require adjustment. Speed in degrees per second also depends on the display's pixel size and the viewing distance.
