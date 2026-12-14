; BUG-249 - Notify, Confirm und Proceed wie in BlitzPlus.
;
; Nur uebersetzen (keine .expected): die Dialoge warten auf eine Taste.
; BlitzPlus (sys_link.cpp): Notify text$[,serious], Confirm(text$[,serious])
; mit OK/Abbrechen -> 1/0, Proceed(text$[,serious]) mit Ja/Nein/Abbrechen
; -> 1/0/-1. Vorher fehlte serious, und die Knoepfe waren vertauscht.
If CommandLine() = "zeigen"
	Notify "Hinweis"
	Notify "Warnung", True
	a = Confirm("OK oder Abbrechen?")
	b = Confirm("Wirklich?", 1)
	c = Proceed("Ja, Nein oder Abbrechen?")
	d = Proceed("Speichern?", True)
	Print a + " " + b + " " + c + " " + d
	If d = -1 Then Print "abgebrochen"
EndIf
