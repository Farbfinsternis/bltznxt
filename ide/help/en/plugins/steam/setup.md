---
id: topic.steam.setup
kind: topic
title: Set up Steam for a project
category: plugins/steam
summary: Use the experimental bltzsteam plugin with Steamworks, an app ID and the Steam client.
see: [plugin.bltzsteam.steaminit, plugin.bltzsteam.steamrestart, plugin.bltzsteam.steaminiterror, plugin.bltzsteam.steamoverlayenabled, topic.steam.events, topic.steam.stats, topic.steam.cloud, topic.steam.scores, topic.steam.devices]
samples: [samples/steam/steam480.bb]
---

## Prepare the project

1. Open the project and choose **Program > Set Up Steam (experimental)...**. Select your unpacked Steamworks SDK (1.65 or newer) to build the plugin. The SDK is distributed separately.
2. In **File > Project Settings...**, enter the Steam App ID for development. Use 480 only for Spacewar tests. Start the Steam client and sign in.
3. Press F5 and check [SteamInit](help:plugin.bltzsteam.steaminit). Passing a positive ID explicitly overrides the development setting. Leave it out when launched by Steam.

## Diagnose startup

An unknown command at compile time means the compiler cannot see that command in the project. Compare the project plugin with the bundled reference in the plugin list. If initialization fails at runtime, print SteamInitError and restart after correcting the cause. The plugin attempts initialization once.

## Test the overlay

After initialization, open a graphics window and keep calling Flip. Wait for SteamOverlayEnabled and open the overlay on a key press. Use SteamEventOverlay to pause local play while it is active. See `samples/steam/steam480_overlay.bb`.

## Protect test data

The reference works offline. Running samples uses your signed-in account. Inspect write options before testing achievements, leaderboards or cloud saves.

## Sample

See `samples/steam/steam480.bb` in the BLTZNXT source tree.
