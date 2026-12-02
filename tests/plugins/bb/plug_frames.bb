; Hook `frame` und Fenster ohne Grafik (PLUGINS.md, PL4)
f = TestPlugFrames()
Delay 250
Print TestPlugFrames() > f            ; Delay taktet
t = CreateTimer(50)
f = TestPlugFrames()
WaitTimer t
WaitTimer t
Print TestPlugFrames() - f            ; je WaitTimer ein Takt
FreeTimer t
Print TestPlugWindow() = ""           ; ohne Fenster
