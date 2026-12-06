Function Doppelt(n)
  Local e = n * 2
  Return e
End Function

Function Tief(n)
  If n = 0 Then Return 0
  Local rest = Tief(n - 1)
  Return rest + 1
End Function

; danach steht nichts mehr, was laeuft
