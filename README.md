# Weld Settings

TIG and MIG welding settings on your phone: pick the process, material, thickness (including thick to thin), joint and position, and get amps, tungsten, filler, gas, AC frequency and balance, pulse and technique tips.

It's an installable web app that works offline once installed. Open the GitHub Pages link on your phone and choose **Install app** (Android Chrome) or **Share → Add to Home Screen** (iPhone Safari).

Settings are starting points from standard charts and shop practice: run a test on scrap first.

When you change any file, bump the version `V` in `sw.js` so installed copies refresh their offline files.

## Fuel Calculator

A second app lives in [`fuel/`](fuel/): how much fuel to put in for a race, practice or qualifying, a live check during the race, and a weigh-out page that compares the car's fuel figure with the scales. It is set up for the 2026 GT World Challenge Australia race length (58 minutes plus 1 lap) and works offline once installed.

Tracks and sessions are kept on each device, never in this repository. When you change a file in `fuel/`, bump `V` in `fuel/sw.js`.
