; Prueft, was beim Listen-Server ankam (reports.log von listserver.js --reports):
; drei Berichte, darunter der nachgereichte eines hart beendeten Programms, und
; keine Adresse, kein Port des Listen-Servers, kein Name, kein Chat-Text.
Function Count(t$, s$)
	n = 0 : p = Instr(t, s)
	While p > 0
		n = n + 1
		p = Instr(t, s, p + 1)
	Wend
	Return n
End Function

f = ReadFile("bin/net_netchat_report/reports.log")
If f = 0 Then Print "no reports.log" : End
t$ = ""
While Not Eof(f)
	t = t + ReadLine(f) + Chr(10)
Wend
CloseFile f
Print "reports " + Count(t, "==== report received")
Print "summaries " + Count(t, "Netchat report 1 - BLTZNXT network test")
Print "event lists " + Count(t, "Events (seconds since the start):")
Print "closed by the user " + Count(t, "closed by the user")
Print "saved while running " + Count(t, "still running when saved")
Print "connection lines " + Count(t, Chr(10) + "Connection: IPv")
Print "addresses " + (Count(t, "127.0.0.1") + Count(t, "::1") + Count(t, "28803"))
Print "names " + (Count(t, "Anna") + Count(t, "Bert") + Count(t, "Kai"))
Print "chat " + Count(t, "Hi_")
