; BUG-243 - ein Index ausserhalb eines Dim-Felds endet mit der Meldung des
; Originals (_bbArrayBoundsEx), nicht mit der C++-Ausnahme std::out_of_range.
; Die Grenzwerte davor sind erlaubt, auch nach einem zweiten Dim.

Dim a(3), b$(2,4)
For i = 0 To 3 : a(i) = i * i : Next
b(0,0) = "links" : b(2,4) = "rechts"
Print a(0) + " " + a(3) + " " + b(0,0) + " " + b(2,4) + " [" + b(1,1) + "]"
Dim a(5)
a(5) = 7
Print a(3) + " " + a(5)
Print "vor dem Fehler"
j = 5
b(2,j) = "daneben"
Print "nicht erreicht"
