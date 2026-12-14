---
id: plugin.bltzsteam.steamlanguage
kind: command
title: SteamLanguage
symbol: SteamLanguage
category: plugins/steam
plugin: bltzsteam
summary: Language of the game: "english", "german" ...
compat: new
see: [topic.steam.setup, plugin.bltzsteam.steaminit]
samples: [samples/steam/steam480.bb]
---

## Syntax

```blitz
result$ = SteamLanguage()
```

## Returns

The game language as a token such as english or german, or an empty string if unavailable. Map the token to your own resources and keep a fallback language.

## Differences to Blitz3D

Requires the experimental [Steam plugin](help:topic.steam.setup) for BLTZNXT.

## Usage example

```blitz
If SteamLanguage() = "german" Then Print "Hallo"
```
