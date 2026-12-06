; "Anhalten" waehrend das Programm wartet, rechnet oder auf eine Eingabe hofft
Print "bereit"
Local art$ = CommandLine()
If art = "delay"
  Delay 60000
ElseIf art = "eingabe"
  Local s$ = Input("")
Else
  Local n
  While n >= 0
    n = (n + 1) And 65535
  Wend
EndIf
Print "weiter"
