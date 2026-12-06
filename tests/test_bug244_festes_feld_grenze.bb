; BUG-244 - ein Index ausserhalb eines festen Felds a[n] schrieb still in
; fremden Speicher. Das Original meldet im Debug-Bau "Blitz array index out of
; bounds" (_bbVecBoundsEx). Erlaubt sind 0 bis n, lokal, global, als Feld eines
; Type, als Parameter und in einer Kette.

Type T
  Field pos[3], weiter.T
End Type
Global g#[2]
Local a[3]
For i = 0 To 3 : a[i] = i * 10 : Next
g[0] = 0.5 : g[2] = 2.5
k.T = New T : k\weiter = New T
k\pos[3] = 4 : k\weiter\pos[0] = 5 : k\weiter\pos[k\pos[3] - 1] = 6
Print a[0] + " " + a[3] + " " + g[0] + " " + g[2] + " " + Summe(a)
Print k\pos[3] + " " + k\weiter\pos[0] + " " + k\weiter\pos[3]
Print "vor dem Fehler"
i = 4
a[i] = 1
Print "nicht erreicht"

Function Summe(f[3])
  For n = 0 To 3 : s = s + f[n] : Next
  Return s
End Function
