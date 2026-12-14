; BUG-253: CountGfxDrivers und GfxDriverName wie DirectDraw im Original:
; 1 ist der primaere Anzeigetreiber, danach je ein Anzeigegeraet. Vorher
; kamen die Videotreiber von SDL ("windows", "offscreen", "dummy").
n = CountGfxDrivers()
Print "count>=1: " + (n >= 1)
Print "1: " + GfxDriverName(1)
ok = 1
For i = 2 To n
  If GfxDriverName(i) = "" Then ok = 0
  If GfxDriverName(i) = "offscreen" Or GfxDriverName(i) = "dummy" Then ok = 0
Next
Print "names: " + ok
Print "outside: [" + GfxDriverName(0) + "][" + GfxDriverName(n + 1) + "]"
