# Visual Trainer

Practice smooth pursuit while singing. The controls appear directly on the practice surface. Select **Hide options** to expand the tracking area. Select **Show options** to restore the controls. Choose a path, set the speed and press **Start**. The default session runs clockwise around a circle for 15 seconds.

## Practice controls

- Select **Presets** to load a full circle, an upper-left pursuit, a horizontal sweep or a figure eight. Each preset resets the session.
- Choose **Path** for individual quadrants, vertical movement or either diagonal. Open paths reverse at each end. Closed paths also support clockwise and counterclockwise movement.
- In **Manual** mode, press **Start** and drag horizontally across the practice area. For keyboard control, focus the practice area and use the left and right arrow keys.
- Use **Pause** to keep your position. **Stop** ends the session. **Reset** returns the target and timer to the start.
- The practice area fills the window. Select the expand icon to hide browser controls. Browsers without native fullscreen support use the available viewport.

The upper-left preset takes three seconds to travel from the left edge of the circle to the top at the slow setting. One round trip takes six seconds.

This singing practice aid does not diagnose or treat medical conditions.

## Run locally

Use Node.js 22.12 or later in the 22.x series and npm. From the project folder, run each command in order.

1. Run `npm ci` to install the locked dependencies.
2. Run `npm test` to check the movement and timer logic.
3. Run `npm run build` to create the production files in `dist/`.
4. Run `npm run dev` and open the local URL that Vite prints. Check that the target stays still until you press **Start**.
