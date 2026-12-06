; Ein Befehl der Laufzeit meldet den Fehler, erst im zweiten Durchlauf
Local i, b = CreateBank(4)
For i = 0 To 1
  PokeInt b, i * 4, 7
Next
