; Haltepunkte und Schritte. Die Zeilennummern stehen in run_dap_tests.js.
Include "teile/rechnen.bb"

Local summe, i

For i = 1 To 3
  summe = summe + Doppelt(i)
Next

; keine Anweisung auf dieser Zeile
Print "Summe " + summe : Print "fertig"
Print Tief(3)
End
