; steam480_overlay.bb - the Steam overlay in a BLTZNXT window (test app 480)
;
; SteamInit must come before Graphics: Steam hooks the OpenGL output of the
; window when it is created. Shift+Tab opens the overlay by hand; the program
; also opens it by itself after two seconds and reports the overlay events.
;
;   steam480_overlay        runs until Esc
;   steam480_overlay auto   ends by itself once the overlay showed up (test)

; SteamEventOverlay is a constant of the plugin

If Not SteamInit(480)
	RuntimeError "Steam not available: " + SteamInitError()
EndIf

; Friends can read this under "view game info". A line in the friends list
; itself needs texts set up in the Steamworks settings (key "steam_display").
DebugLog "presence " + SteamSetPresence("status", "Looking at the overlay")

auto = Instr(Lower(CommandLine()), "auto") > 0

Graphics 800, 600, 0, 2
SetBuffer BackBuffer()

start = MilliSecs()
asked = False
shown = 0
log$ = ""

While Not KeyHit(1)
	t = MilliSecs() - start

	If t > 2000 And (Not asked)
		DebugLog "overlay enabled " + SteamOverlayEnabled()
		SteamOverlay "achievements"
		asked = True
	EndIf

	Repeat
		ev = SteamNextEvent()
		If ev = SteamEventOverlay
			If SteamEventValue() Then shown = shown + 1
			log$ = "overlay " + SteamEventValue() + " at " + t + " ms"
			DebugLog log$
		EndIf
	Until ev = 0

	Cls
	Color 255, 255, 255
	Text 20, 20, "Steam user: " + SteamUserName() + "   app " + SteamAppID()
	Text 20, 40, "overlay enabled: " + SteamOverlayEnabled()
	Text 20, 60, "Shift+Tab opens the overlay, Esc ends"
	Text 20, 90, log$
	Color 80, 160, 255
	Oval 400 + Sin(t / 5.0) * 200 - 20, 300 - 20, 40, 40
	Flip

	If auto And shown > 0 And t > 4000 Then Exit
	If auto And t > 15000 Then Exit
Wend

DebugLog "overlay shown " + shown
End
