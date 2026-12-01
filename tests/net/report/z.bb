; Prueft reports.log von listserver.js --reports nach r: genau ein Bericht,
; Zeilenumbruch erhalten, Steuerzeichen entfernt, Kopfzeile mit app, keine
; Adresse des Absenders.
Function Count(t$, s$)
	n = 0 : p = Instr(t, s)
	While p > 0
		n = n + 1
		p = Instr(t, s, p + 1)
	Wend
	Return n
End Function

f = ReadFile("bin/net_report/reports.log")
If f = 0 Then Print "no reports.log" : End
t$ = ""
While Not Eof(f)
	t = t + ReadLine(f) + Chr(10)
Wend
CloseFile f
Print "reports " + Count(t, "==== report received")
Print "app " + Count(t, ", app reporttest, protocol ")
Print "lines " + Count(t, Chr(10) + "line one" + Chr(10) + "line two end" + Chr(10))
Print "control characters " + Count(t, Chr(7))
Print "unsent text " + (Count(t, "nobody gets this") + Count(t, "aaaa"))
Print "addresses " + (Count(t, "127.0.0.1") + Count(t, "::1") + Count(t, "28803"))
