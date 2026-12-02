; Plugin-Befehle ueber den Compiler (PLUGINS.md, PL2). Das Test-Plugin
; bltztest liegt beim Testlauf in plugins/bltztest/ neben dieser Datei.
Print TestPlugAdd(2, 40)
Print TestPlugAdd(1.5, 2.5)          ; Floats werden wie bei Befehlen gerundet
Print TestPlugAdd("7", "8")          ; Strings werden zu Zahlen
Print TestPlugMul(1.5, 3)
Print TestPlugMul(4)                 ; Vorgabe b#=2
Print TestPlugSum(1)                 ; b%? = 0, c%=10
Print testplugsum(1, 2)              ; Schreibweise egal
Print TestPlugSum(1, 2, 3)
g$ = "Gr" + Chr$(252) + Chr$(223) + "e"
Print TestPlugEcho(g$) = g$          ; Umlaute hin und zurueck
Print TestPlugEcho() = g$            ; String-Vorgabe aus dem Plugin
Print TestPlugCodepoints(g$)         ; im Plugin UTF-8: 5 Zeichen ...
Print TestPlugBytes(g$)              ; ... in 7 Bytes
Print Asc(TestPlugEuro())            ; U+20AC wird Windows-1252 0x80
Print TestPlugLoads()
TestPlugLog "log ok"
Print Twice(5)
Print TestPlugAdd(TestPlugAdd(1, 2), 3) + 1

Function Twice(x)
	Return TestPlugAdd(x, x)
End Function
