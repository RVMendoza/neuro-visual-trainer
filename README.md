# Visual Trainer

[Open Visual Trainer](https://rvmendoza.github.io/neuro-visual-trainer/) in your browser. No installation is required.

Visual Trainer is a browser app for anyone who wants to practice visual tracking. Follow a moving target with your eyes. Adjust the path, speed and movement range to suit your exercise.

Stefan Weiner’s coaching and Andrew Byrne’s book *The Singing Athlete* inspired the app. You can practice visual tracking on its own or combine it with an activity such as singing.

The camera is optional. If you record a take, you can replay the video with the target and path in view.

The trainer does not measure eye movement or score your performance. It does not diagnose or treat medical conditions.

## Try one lap

1. Open the trainer on a computer or phone. To run it from this repository, see [Run the app locally](#run-the-app-locally).
2. Keep the default circle and speed. Set **Duration** to 15 seconds.
3. Press **Play**.
4. Follow the target with your eyes. The target moves clockwise and stops after one lap.

The default session has no time limit. Press **Stop** to end it. Press **Pause** to hold the target in place and **Resume** to continue from that point.

## Adjust the exercise

On a computer, select a path on the left and adjust the sliders on the right. On a phone, scroll below the target to find the controls.

| Control | What it changes |
| --- | --- |
| **Path** | Select a full circle, one of four quarter circles, a horizontal line, a vertical line, either diagonal or a figure eight. |
| **Direction** | For a full circle or figure eight, select **Clockwise**, **Counterclockwise** or **Back and forth**. On a line or quarter circle, the target reverses at each end. |
| **Constant** | The target moves at one speed. This is the default. |
| **Variable** | The target slows down before it reverses direction. On a loop, it speeds up and slows down once per lap. |
| **Speed** | Adjust how fast the target moves. The default is 1×. |
| **Movement range** | Adjust how far the target travels. The default is 100%. Reduce the range if you start to turn your head. |
| **Target size** | Adjust the diameter of the target. The default is 64 pixels. |
| **Duration** | Set the time remaining. Select **Unlimited** to show elapsed practice time. |
| **Show path** | Show or hide the path during practice. The recording always includes the path. |

You can change settings during practice, during recording or while paused. Changing the path preserves the timer. Changing **Duration** sets the time remaining from that point.

Select **Reset** to return the target and timer to the start. You cannot reset during a recording.

### Move the target manually

- Tap the left or right arrow to move the target one step.
- Hold an arrow to move continuously. Release it to pause.
- Drag left or right across the practice area to change the target position.

You can use the on-screen arrows or the arrow keys. When a slider has keyboard focus, the arrow keys adjust the slider.

### Change the view

Select **Hide options** to hide the settings without moving the target. Select **Show options** to restore them. Use **Enter fullscreen** and **Exit fullscreen** to change the display size.

Hover over a control or press **Tab** to focus it and read its tooltip. Press **Escape** to close the tooltip.

## Record a take

Each take is a **video without audio**. The trainer does not request microphone access.

1. Select **Turn camera on**.
2. Allow camera access if the browser asks.
3. Check your position in the mirrored preview. **Preview opacity** starts at 30% and affects only the preview.
4. If you need time to get into position, enable **3-second countdown**. It is off by default.
5. Press **Play** or hold a movement arrow. If the countdown is on, the recording and timer start after three seconds.
6. Press **Stop** to open the replay. A timed take ends automatically at zero.

| Action | Result |
| --- | --- |
| **Cancel countdown** | Cancels the take before recording starts. If you held an arrow, release it to cancel. |
| **Pause** | Pauses the recording and target movement. |
| **Resume** | Continues the same take. |
| **Stop** | Ends the take, even when paused. The camera stays on. |
| **Record next take** | Starts another take with the current settings. |
| **Turn camera off** | Releases the camera. |

Switching tabs stops the recording and turns off the camera.

## Review and save a take

**Save each take you want to keep before you reload or close the tab.** The trainer keeps recordings in browser memory. It does not upload them. Long takes and multiple recordings use more memory.

1. If you have several takes, select the take you want to review.
2. Select **Play video**. Playback starts at 1×. Select 0.5× or 0.25× to review the movement in slow motion.
3. Select **Save video**. On supported iPhones and iPads, choose **Save Video** in the share menu to add the take to Photos. Choose **Save to Files** to save a file instead. On other devices, the browser downloads the video.

The file includes the target and path. Playback speed does not change the file. The browser determines the video format.

Select **Practice** to return to the trainer. Select **Review recordings** to reopen the takes in the current tab.

## Run the app locally

The app uses React and Vite. Use npm and Node.js 22.12 or a later 22.x release. Run the commands from the project folder.

1. Run `npm ci` to install the dependencies from the lockfile.
2. Run `npm run dev` to start the development server.
3. Open the local URL that Vite displays. Camera access requires a local address such as `localhost` or an HTTPS connection.
4. Check that the target stays still until you press **Play**.

Run `npm run build` to create the production files in `dist/`.

## Run the tests

Run `npm test` to check movement, timing, video format selection and the position of the target in the video.

To test the app in Chrome, keep the development server running.

1. Open `/tests/Browser.html` at the development server address.
2. Keep the test tab visible until the tests finish.
3. Check for **All browser checks passed**. If a check fails, read the message and reload the test page to repeat the checks.

The browser tests use generated video frames. They do not request camera access. They check the controls at four screen sizes, changes during recording, camera errors, timed recording, the target in the video, replay and take selection. They check the download link without saving a file. The production build excludes the test page.

## Publish an update

Pushing changes to `main` does not publish them. To publish an approved update, a repository maintainer must follow these steps.

1. Open [Publish Visual Trainer](https://github.com/RVMendoza/neuro-visual-trainer/actions/workflows/pages.yml) in GitHub Actions.
2. Select **Run workflow**.
3. Select `main` and confirm **Run workflow**.
4. Wait for the build and deployment jobs to pass. The workflow runs the unit tests and publishes only the files in `dist/`.
5. Open [Visual Trainer](https://rvmendoza.github.io/neuro-visual-trainer/). Press **Play** and check that the target moves.
