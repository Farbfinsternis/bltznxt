; Gosub hat keinen eigenen Rahmen; ein Goto mitten in einen Block stoert nicht
Local n, k$
Goto mitte
While n < 3
  Print "n " + n
  .mitte
  n = n + 1
Wend
Gosub pruefen
Print "zurueck"
k = "x"
Gosub pruefen
End

.pruefen
If k = "x" Then RuntimeError "eigener Fehler: " + n
Print "ok"
Return
