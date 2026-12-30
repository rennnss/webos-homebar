# Live device test checklist

Use a build from `test/live-devices`. The baseline for comparison is
`optimize/homebar` at `8a43456`. Both packages use the same app ID.
Back up settings before installing the test build. To roll back, reinstall
the package built from the baseline using the same launch method.

## What to check on the TV

1. Open Homebar over a playing video. Check that the bar is transparent and
   no connection notices appear for devices already present.
2. Connect HDMI while focused on another tile. The input should brighten
   without stealing focus. If the device sends a name later, check it updates.
   A custom TV label takes precedence over the device name.
3. Press HOME for wallpaper mode. Connect a USB storage drive and look in
   Inputs. It should appear there even if you have not pinned it to Home.
4. Disconnect any connected HDMI source, including a different port from
   the one selected. Check that Homebar returns to the wallpaper Home row.
   Try removing a USB drive while selecting, editing or holding OK on it.
   No neighbouring tile should launch. Only remove idle drives safely.
5. Repeat with Wallpaper set to Off. Farm Morning should appear for this
   fallback. HOME should return to transparency without changing the setting.
6. Close with BACK. Disconnect a device while watching another app.
   Homebar should stay closed and open transparently on the next HOME.
7. Check the current app label after an external switch, standby and resume.
   Install or remove an app externally and verify its tile refreshes.
8. If anything fails, record the TV model, webOS version, launch method,
   connected device, action and time until the UI changed.

## Power button with native System HOME

Select a wallpaper, play a video and put the TV into standby using the
remote. Power it on. After the TV reports Active, allow about 1.2 seconds
for Homebar to request the wallpaper. Repeat with Live TV and HDMI as the
previous source. Verify that HOME then toggles transparency, BACK dismisses
the bar, and leaving the screensaver alone does not open Homebar.

This selects the Homebar overlay. LG can restore the previous card behind
it. No channel, global sound, SIMPLINK or TV power settings are changed.
If the TV still lands on Live TV, collect the boot log, the panel log and
the helper events from `diagnose.sh`. Look for `native standby`,
`native wake wallpaper` and `power-on wallpaper`.

## Timing and limits

The overlay listens for USB, app and foreground changes where the TV supports
them. Both variants check devices and the foreground every five seconds
while active. The app catalog refreshes every 30 seconds as a fallback.
A suspected disconnect triggers a second read after 550 ms. Service latency
and HDMI-CEC negotiation can add time. A failed read is never treated as an
unplug. A TV that reports a sleeping source as unplugged can trigger the same
fallback. LG SIMPLINK can independently switch the TV input.

Run `node tests/live-devices.js` and `node tests/device-events.js` for the
simulated checks. These do not measure TV performance.
