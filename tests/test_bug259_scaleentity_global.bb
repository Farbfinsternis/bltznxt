; BUG-259: ScaleEntity mit global teilt wie Entity::setWorldScale je Achse durch
; die Skalierung der Eltern. Werte am Original gemessen (2026-12-14).
Graphics3D 200, 100, 0, 2
p = CreatePivot()
ScaleEntity p, 2, 3, 4
c = CreatePivot(p)
ScaleEntity c, 1, 1, 1, True
Print "global: " + GetMatElement(c, 0, 0) + " " + GetMatElement(c, 1, 1) + " " + GetMatElement(c, 2, 2)
ScaleEntity c, 1, 1, 1
Print "lokal: " + GetMatElement(c, 0, 0) + " " + GetMatElement(c, 1, 1) + " " + GetMatElement(c, 2, 2)
TurnEntity p, 0, 90, 0
ScaleEntity c, 1, 1, 1, True
Print "gedreht: " + GetMatElement(c, 0, 2) + " " + GetMatElement(c, 1, 1) + " " + GetMatElement(c, 2, 0)
e = CreatePivot(c)
ScaleEntity e, 6, 6, 6, True
Print "enkel: " + GetMatElement(e, 1, 1)
