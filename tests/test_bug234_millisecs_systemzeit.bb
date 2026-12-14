; BUG-234 - MilliSecs beginnt nicht bei jedem Start bei 0.
;
; BLTZNXT lieferte die Zeit seit Programmstart, also direkt am Anfang 0 -
; SeedRnd MilliSecs() ergab bei jedem Start fast dieselbe Zufallsfolge. Seit
; BUG-247 beginnt die Uhr bei der Laufzeit des Rechners modulo 2^28 und zaehlt
; ab dem Programmstart. Annahme des Tests: der Startwert liegt nicht in der
; ersten Sekunde dieses Bereichs (Wahrscheinlichkeit dafuer etwa 1 : 270 000).
; Abstaende muessen weiter stimmen.
t0 = MilliSecs()
Print t0 > 1000 And t0 < 268500000
Delay 100
d = MilliSecs() - t0
Print d >= 90 And d < 1000
