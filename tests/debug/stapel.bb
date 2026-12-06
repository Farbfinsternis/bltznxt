; Endlose Rekursion: die Meldung kommt trotz vollem Stapel, die Ausgabe davor auch
Print "los"
Print Runter(1)
Function Runter(n)
  Local a[20]
  a[1] = n
  Return Runter(n + 1) + a[1]
End Function
