; Jede Art von Wert (run_dap_tests.js liest und setzt sie)
Const ANZAHL = 3, PI_HALB# = 1.5, TITEL$ = "Konstante"
Type Gegner
  Field leben, tempo#, name$
  Field ziel.Gegner
  Field beute[2]
End Type
Type Leer
  Field x
End Type
Global punkte = 42
Global held.Gegner
Dim welt(3, 2), namen$(1)
Dim gross(25000)
Dim feinde.Gegner(1)

held = New Gegner
held\leben = 5 : held\tempo = 2.5 : held\name = "Bob"
held\beute[1] = 7
g.Gegner = New Gegner
g\name = "Eva" : g\ziel = held : held\ziel = g
weg.Gegner = New Gegner
Delete weg
feinde(1) = g
welt(2, 1) = 21 : namen(0) = "null" : gross(20000) = 9
x = 2 : y# = 0.25 : s$ = "Grüße"
Zeige(x, "par")
Print x + " " + y + " " + s
Print punkte + " " + held\name + " " + held\beute[2] + " " + welt(3, 0) + " " + namen(1)
If g = Null Then Print "g ist Null"
Print held\ziel\name

Function Zeige(n, t$)
  Local feld#[2], punkte = 1
  feld[1] = 0.5
  n = n + 1
  Print t + n
End Function
