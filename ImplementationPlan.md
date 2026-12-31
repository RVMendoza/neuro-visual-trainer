# Visual Trainer implementation plan

Build a customizable visual tracking practice aid. The app must not assess vision, diagnose conditions or recommend treatment.

## Evidence and design decisions

Use a clockwise full circle with unlimited duration as the default. Include the upper-left arc among the four quadrant shapes. Use the viewer's left and top. Keep the circle center at the center of the practice area. Offer manual control alongside automatic playback. At 1×, a full circle takes 15 seconds and a quarter circle takes 3.75 seconds in each direction.

CSS keyframes can animate a fixed route. Manual input, pause and live speed changes need a shared position. Use an SVG path for both the guide and the target coordinates. Use [animation frame timestamps](https://developer.mozilla.org/en-US/docs/Web/API/Window/requestAnimationFrame) to track time and [React refs](https://react.dev/reference/react/useRef) to update the target without rendering the settings on every frame. [Pointer events](https://developer.mozilla.org/en-US/docs/Web/API/Pointer_events) support mouse and touch input. Provide keyboard controls. Use the [Fullscreen API](https://developer.mozilla.org/en-US/docs/Web/API/Fullscreen_API) when available and a viewport layout otherwise.

## Milestones

Codex owns each step in this session. Each step starts when the preceding check passes.

1. After research, create a public GitHub repository. Verify its visibility and local connection. Keep the source local until the owner approves a push.
2. With Node and npm available, set up React and Vite. Define paths, directions, timing and the default settings in a small practice module. Check the quadrant endpoints, reversals and loop directions.
3. Connect the practice module to the SVG target and session controls. Verify that pause preserves time, reset restores the starting point and stop ends the session.
4. Add responsive CSS, manual input and fullscreen. Check keyboard access, target bounds and controls at desktop and phone widths. Motion must require user input.
5. Run the tests and production build. Open a local preview. Verify the default settings and session completion. Report any unverified behavior.

## Layout update

On desktop, place shapes on the left and adjustments on the right. Use the available height for the circle and the available width for horizontal movement. Keep diagonal endpoints clear. On mobile, place controls below the field and allow vertical scrolling.

Codex must check that the full circle appears on load. Hold either arrow to move along the path and release it to pause. Verify both directions at different frame rates. Check mobile and desktop layouts before delivery.
