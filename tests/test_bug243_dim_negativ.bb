; BUG-243 - ein negativer Index beim Lesen eines Dim-Felds

Dim a(3)
Print "vor dem Fehler"
i = -1
Print a(i)
Print "nicht erreicht"
