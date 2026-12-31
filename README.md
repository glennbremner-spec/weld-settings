# Weld Settings

TIG and MIG welding settings on your phone: pick the process, material, thickness (including thick to thin), joint and position, and get amps, tungsten, filler, gas, AC frequency and balance, pulse and technique tips.

It's an installable web app that works offline once installed. Open the GitHub Pages link on your phone and choose **Install app** (Android Chrome) or **Share → Add to Home Screen** (iPhone Safari).

Settings are starting points from standard charts and shop practice: run a test on scrap first.

When you change any file, bump the version `V` in `sw.js` so installed copies refresh their offline files.

## Fuel Calculator

A second app lives in [`fuel/`](fuel/). It works out how much fuel to put in for a race, qualifying or practice, by time or by laps, checks during the race whether it will reach the flag, and works out fuel per lap from two readings. The rules are settings on the page, so it can be used in any series. It works offline once installed.

What you type stays on each device, never in this repository. When you change a file in `fuel/`, bump `V` in `fuel/sw.js` and `VERSION` in `fuel/app.js`.
