; Bedingung eines ElseIf und Ausdruck eines Case haben eigene Zeilen
Dim wert(1)
Local n = 5
Pruefe(1)
Pruefe(2)

Function Pruefe(art)
  If art = 2
    Print "ElseIf"
    If art = 1
      Print "nie"
    ElseIf Sicher(1) = 1
      Print "nie"
    EndIf
  ElseIf art = 1
    Print "Case"
    Select art
      Case 7
        Print "nie"
      Case Sicher(0) + 1
        Print "passt"
      Default
        Print "nie"
    End Select
  EndIf
End Function

Function Sicher(i)
  Return wert(i * 2)
End Function
