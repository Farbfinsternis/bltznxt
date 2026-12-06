; Datei und Zeile hinter einem Include, mit mehreren Anweisungen je Zeile
Type Tuer
  Field offen
End Type
Include "teile/tueren.bb"
Print "start" : Oeffne(First Tuer) : Print "nie"
