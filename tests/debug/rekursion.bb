; Eine lange Aufrufkette wird gekuerzt: die innersten zwanzig und das Hauptprogramm
Function Tiefer(n)
  If n = 50
    Local feld[2]
    Return feld[n]
  EndIf
  Return Tiefer(n + 1) + 1
End Function
Print Tiefer(1)
