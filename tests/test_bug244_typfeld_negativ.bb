; BUG-244 - negativer Index beim Lesen eines festen Felds in einem Type

Type T
  Field x, pos[3]
End Type
k.T = New T
Print "vor dem Fehler"
i = -1
Print k\pos[i]
Print "nicht erreicht"
