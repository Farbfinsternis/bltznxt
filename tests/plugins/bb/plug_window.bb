; Hook `frame` in Flip und bltz.window mit Fenster (PLUGINS.md, PL4).
; Nach Graphics schreibt Print ins Fenster, deshalb DebugLog (stderr).
DebugLog TestPlugWindow() = ""
Graphics 64, 48, 0, 2
w$ = TestPlugWindow()
DebugLog w <> "" And Instr(w, "-") = 0   ; Fenster samt Display (PL7)
f = TestPlugFrames()
Flip 0 : Flip 0 : Flip 0
DebugLog TestPlugFrames() - f
EndGraphics
DebugLog TestPlugWindow() = ""
