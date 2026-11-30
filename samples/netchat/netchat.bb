; =====================================================================
; Netchat - der oeffentliche Test-Chat des BLTZNXT-Network-Updates
; =====================================================================
;
; Ein einziger Raum: Wer das Programm startet, ist drin. Konzept, Ablauf und
; Entscheidungen stehen in KONZEPT.md (Paket 6.7 in NETWORK.md). Diese Fassung
; ist Paket C4: Startbildschirm, Raumlogik, Chat, Teilnehmer, Status (C3) und
; der anonyme Bericht (C4, Abschnitt "Bericht"). Den Empfang auf bltznxt.com baut C5.
;
; Zugleich ein Beispiel fuer die Net-Befehle (NETWORKING.md):
;   FindNetGames / NetGameName$ / NetGameIP$ / NetGamePlayers  Raeume suchen
;   JoinNetGame / HostNetGame / StopNetGame                     beitreten, hosten
;   NetGameServerStatus                                          ist der Test vorbei?
;   NetGameLog / NetGameReport                                   Bericht schreiben, senden
;   SendNetMsg / RecvNetMsg / NetMsgType 1, 100, 101, 102, 200   Chat und Teilnehmer
;
; Raumlogik (KONZEPT.md, "Raumlogik"):
;   1. Raeume suchen (LAN und Listen-Server), groesster zuerst beitreten.
;   2. Klappt keiner: selbst hosten. Der Raum heisst "Netchat <Kennung>", die
;      Kennung ist zufaellig und entscheidet beim Zusammenfuehren.
;   3. Wer allein in seinem Raum sitzt, sucht alle 60 s neu und wechselt in
;      einen groesseren Raum oder, bei zwei Ein-Personen-Raeumen, in den mit
;      der kleineren Kennung. So bleibt nicht jeder in seinem eigenen Raum.
;   4. Antwortet bltznxt.com mit 404, ist der Test beendet: kein neuer Raum.
;
; Tasten: tippen, Enter sendet, Bild auf/ab und Mausrad scrollen, Klick auf
; einen Namen rechts ignoriert ihn (nur auf diesem Rechner), Esc beendet.
;
; Selbsttest ohne Fenster (tests/net/netchat): NETCHAT_AUTO=<Name> ueberspringt
; den Startbildschirm, oeffnet kein Fenster und gibt am Ende eine Zusammenfassung
; aus. Weitere Schalter dort:
;   NETCHAT_SAY      Nachrichten, mit | getrennt, gesendet sobald der Raum
;                    NETCHAT_WAIT Leute hat (Vorgabe 1)
;   NETCHAT_EXPECT   so viele fremde Nachrichten abwarten, dann beenden
;   NETCHAT_IGNORE   diesen Namen ignorieren (wie ein Klick)
;   NETCHAT_MERGE_MS Abstand der Suche beim Zusammenfuehren (Vorgabe 60000)
;   NETCHAT_DEAD_MS  so lange laesst das Zusammenfuehren einen Raum aus, dem
;                    der Beitritt misslang (Vorgabe 600000)
;   NETCHAT_TIMEOUT  Zeitlimit in ms (Vorgabe 30000)
;   NETCHAT_LANG     de oder en statt der Systemsprache
;   NETCHAT_REPORT   1: am Ende den Bericht senden (wie Enter auf die Frage)
;   NETCHAT_SAVE_MS  Abstand, in dem der Bericht als Datei mitgeschrieben wird
;                    (Vorgabe 30000)

Const SERVER_URL$ = "https://bltznxt.com/live/games.php"
Const APP_ID$ = "netchat"
Const MSG_CHAT = 1
Const MAX_MSG = 200          ; Zeichen je Nachricht
Const MAX_NAME = 16          ; Zeichen je Name
Const SEND_GAP = 1000        ; ms zwischen zwei eigenen Nachrichten
Const MAX_VIEW = 600         ; Bildschirmzeilen im Verlauf
Const FIND_MS = 1500         ; Suchdauer von FindNetGames

Const WIN_W = 1024, WIN_H = 640
Const CHAT_X = 16, CHAT_W = 724, CHAT_TOP = 52, CHAT_BOTTOM = 548
Const SIDE_X = 760, SIDE_W = 248
Const LINE_H = 24

; Arten der Zeilen im Verlauf
Const K_SYS = 0, K_CHAT = 1, K_OWN = 2, K_WARN = 3

Type Member
	Field id
	Field name$
	Field ignored
	Field y              ; Zeile in der Liste rechts, fuer den Klick
End Type

Type ViewLine
	Field kind
	Field txt$
End Type

; Selbsttest: alles, was je im Raum war, und alle gezeigten Nachrichten
Type Seen
	Field txt$
End Type

Global AutoName$ = GetEnv("NETCHAT_AUTO")
Global Auto = (AutoName <> "")
Global Lang$ = Lower(GetEnv("NETCHAT_LANG"))
If Lang = "" Then Lang = SystemProperty("language")
Global MergeMs = EnvInt("NETCHAT_MERGE_MS", 60000)
Global DeadMs = EnvInt("NETCHAT_DEAD_MS", 600000)
Global JoinFailCount         ; misslungene Beitritte (Selbsttest-Zusammenfassung)

Global MyName$, MyId
Global GameName$             ; Name des Raums, in dem wir sitzen
Global OwnRoom$              ; Name, unter dem dieses Programm hostet
Global InRoom
Global LastMerge, LastSend
Global ServerState = -1      ; NetGameServerStatus der letzten Suche
Global Scroll                ; Zeilen nach oben gescrollt
Global Typed$
Global Hint$, HintTime
Global FontBig, FontChat, FontSmall

; Selbsttest
Global AutoSay$, AutoWait, AutoExpect, AutoIgnore$, AutoTimeout
Global Received, IgnoredCount, RateHits

; Bericht (Abschnitt "Bericht")
Global ReportFile$, UnsentFile$, OldUnsentFile$, LogFile$
Global ReportDir$, RunStart$   ; Ordner der Berichte; Startzeit (Ortszeit) fuer Dateiname und Bericht
Global StartTime, LastSave, SaveMs
Global PeakPeople, Sent, HostedCount, JoinedCount, LostCount

; =====================================================================
; Netchat - der Bericht (Paket C4, KONZEPT.md "Der Bericht")
; =====================================================================
;
; Grundlage ist das Diagnose-Log der Laufzeit (NetGameLog): Es nennt Adressen
; nur als Klasse ("IPv6 global"), keine Ports fremder Rechner, keine Namen und
; keine Nachrichten. Netchat setzt fuenf Zeilen Zusammenfassung davor, nur mit
; Zahlen. So kann der Bericht bedenkenlos oeffentlich im Discord stehen.
;
; Der Bericht liegt als Datei neben der EXE (sonst im Temp-Ordner) und wird
; waehrend des Laufs alle 30 s mitgeschrieben, damit auch ein hart beendetes
; Programm einen hinterlaesst. Solange er nicht gesendet und nicht abgelehnt
; ist, liegt daneben eine Datei .unsent; dann bietet Netchat ihn beim naechsten
; Start an. Gesendet wird nur nach Enter auf die Frage (NetGameReport).

Const REPORT_VERSION = 1
Const REPORT_MAX = 15000     ; Zeichen; der Listen-Server nimmt bis 16 KB
Const ENDED_USER$ = "closed by the user"
Const ENDED_RUNNING$ = "still running when saved; the program did not end normally"

Type LogLine
	Field txt$
End Type

Type RoomSeen
	Field name$
End Type

Dim RepSum$(5)               ; die fuenf Zeilen der Zusammenfassung

; Wohin Bericht und Log kommen: neben die EXE, wenn man dort schreiben darf
Function ReportPaths()
	dir$ = SystemProperty("appdir")
	f = WriteFile(dir + "netchat-write-test.tmp")
	If f
		CloseFile f
		DeleteFile dir + "netchat-write-test.tmp"
	Else
		dir = SystemProperty("tempdir")
	EndIf
	ReportDir = dir
	base$ = "netchat-report"
	If Auto Then base = base + "-" + AutoName      ; mehrere Programme in einem Ordner
	; Runde 2: jeder Lauf bekommt seine eigene Datei mit der Startzeit im Namen,
	; damit sich Berichte von Host und Tester derselben Zeit nebeneinanderlegen
	; lassen (Runde 1 ueberschrieb sie). Die Marke "nicht gesendet" nennt in
	; ihrer ersten Zeile die Datei, die sie meint. Im Selbsttest fester Name.
	If Auto Then ReportFile = dir + base + ".txt" Else ReportFile = dir + base + "-" + FileStamp() + ".txt"
	; Die Marke heisst seit dem 30.11. nicht mehr wie der Bericht: Tester
	; schickten "netchat-report.unsent" statt des Berichts. Die alte Marke wird
	; beim Start noch gelesen.
	mark$ = "netchat-send-later"
	If Auto Then mark = mark + "-" + AutoName
	UnsentFile = dir + mark + ".flag"
	OldUnsentFile = dir + base + ".unsent"
	If Auto
		LogFile = dir + base + ".log"
	Else
		LogFile = SystemProperty("tempdir") + "netchat-net.log"
	EndIf
	If GetEnv("BLTZNXT_NET_LOG") <> "" Then LogFile = GetEnv("BLTZNXT_NET_LOG")   ; gewinnt vor NetGameLog
	SaveMs = EnvInt("NETCHAT_SAVE_MS", 30000)
End Function

; Startzeit als "2026-11-28 18:30" (RunStart) und "2026-11-28_1830" (Dateiname)
Function FileStamp$()
	d$ = CurrentDate()      ; "28 Nov 2026"
	t$ = CurrentTime()      ; "18:30:05"
	m = (Instr("JanFebMarAprMayJunJulAugSepOctNovDec", Mid(d, 4, 3)) + 2) / 3
	If m = 0 Then m = (Instr("JanFebMrzAprMaiJunJulAugSepOktNovDez", Mid(d, 4, 3)) + 2) / 3   ; deutsche Kurznamen
	ymd$ = Right(d, 4) + "-" + Right("0" + m, 2) + "-" + Left(d, 2)
	RunStart = ymd + " " + Left(t, 5)
	Return ymd + "_" + Left(t, 2) + Mid(t, 4, 2)
End Function

; Jeden gefundenen Netchat-Raum merken (nur die Zahl kommt in den Bericht)
Function NoteRooms(n)
	For i = 1 To n
		name$ = NetGameName(i)
		If Lower(Left(name, 8)) = "netchat " And name <> OwnRoom
			known = False
			For r.RoomSeen = Each RoomSeen
				If r\name = name Then known = True
			Next
			If Not known
				r.RoomSeen = New RoomSeen
				r\name = name
			EndIf
		EndIf
	Next
End Function

; In der Hauptschleife: Hoechststand merken, Bericht mitschreiben
Function KeepReport()
	n = Members() + 1
	If InRoom And n > PeakPeople Then PeakPeople = n
	If MilliSecs() - LastSave >= SaveMs
		LastSave = MilliSecs()
		SaveReport(BuildReport(ENDED_RUNNING), True)
	EndIf
End Function

Function ReadLog()
	For l.LogLine = Each LogLine
		Delete l
	Next
	f = ReadFile(LogFile)
	If f = 0 Then Return
	While Not Eof(f)
		t$ = ReadLine(f)
		If t <> ""
			l.LogLine = New LogLine
			l\txt = t
		EndIf
	Wend
	CloseFile f
End Function

; Text eines Ereignisses ohne die Zeit davor: "[   12.345] join: ..." -> "join: ..."
Function EventText$(t$)
	p = Instr(t, "] ")
	If Left(t, 1) = "[" And p > 0 Then Return Mid(t, p + 2)
	Return t
End Function

Function StartsWith(t$, s$)
	Return Left(t, Len(s)) = s
End Function

; Der ganze Bericht als Text, Zeilen mit Chr(10) getrennt
Function BuildReport$(ended$)
	ReadLog()
	connection$ = "unknown" : sockets$ = "" : upnp$ = "UPnP not used" : listOk = 0 : listFail = 0
	firstJoin$ = "" : joinFails = 0 : in4 = 0 : in6 = 0 : migrations = 0
	nat$ = "" : punched = 0
	For l.LogLine = Each LogLine
		e$ = EventText(l\txt)
		If StartsWith(e, "this computer: ") Then connection = Mid(e, 16)
		If StartsWith(e, "client sockets: ") Then sockets = Mid(e, 17)
		If StartsWith(e, "UPnP: ") Then upnp = "UPnP: " + Mid(e, 7)
		; STUN (NETWORK.md, "IPv4 durch NAT"): nur die Klasse, die erste Messung zaehlt
		If StartsWith(e, "STUN: ") And nat = "" And (Instr(e, " answered; ") Or StartsWith(e, "STUN: no answer"))
			If Instr(e, " answered; ") Then nat = Mid(e, Instr(e, " answered; ") + 11) Else nat = "no STUN answer"
		EndIf
		If StartsWith(e, "join: joined ") And Instr(e, "(hole punched)") Then punched = punched + 1
		If StartsWith(e, "list server: registered") Or (StartsWith(e, "list server: ") And Instr(e, " game(s), ")) Then listOk = listOk + 1
		If StartsWith(e, "list server: no list") Or StartsWith(e, "list server: registration failed") Then listFail = listFail + 1
		If StartsWith(e, "join: joined ") And firstJoin = "" Then firstJoin = Mid(e, 14)
		If StartsWith(e, "join: no answer") Or StartsWith(e, "join: refused") Then joinFails = joinFails + 1
		If StartsWith(e, "a program joined over IPv4") Then in4 = in4 + 1
		If StartsWith(e, "a program joined over IPv6") Then in6 = in6 + 1
		If StartsWith(e, "migration: this program is the host now") Or StartsWith(e, "migration: reconnected to the new host") Then migrations = migrations + 1
	Next
	rooms = 0
	For r.RoomSeen = Each RoomSeen
		rooms = rooms + 1
	Next
	secs = (MilliSecs() - StartTime) / 1000

	RepSum(1) = "Connection: " + connection
	If sockets <> "" Then RepSum(1) = RepSum(1) + " (client sockets: " + sockets + ")"
	If nat <> "" Then RepSum(1) = RepSum(1) + "; NAT: " + nat
	RepSum(2) = "Rooms: " + rooms + " other seen; joined " + JoinedCount + "x"
	If punched > 0 Then RepSum(2) = RepSum(2) + " (" + punched + "x by hole punching)"
	If firstJoin <> "" Then RepSum(2) = RepSum(2) + " (first " + firstJoin + ")"
	RepSum(2) = RepSum(2) + ", joins without success " + joinFails + "; hosted " + HostedCount + "x"
	RepSum(3) = "Hosting: joins received over IPv4 " + in4 + ", over IPv6 " + in6 + "; " + upnp
	RepSum(4) = "Room: at most " + PeakPeople + " people; " + Sent + " messages sent, " + Received + " received; host migrations " + migrations + ", connection lost " + LostCount + "x"
	RepSum(5) = "Duration: " + (secs / 60) + " min " + (secs Mod 60) + " s, " + ended + "; list server answered " + listOk + "x, failed " + listFail + "x"
	If RunStart <> "" Then RepSum(5) = RepSum(5) + "; started " + RunStart + " local time"

	nl$ = Chr(10)
	rep$ = "Netchat report " + REPORT_VERSION + " - BLTZNXT network test (package 6.7, round 2)" + nl
	For i = 1 To 5
		rep = rep + RepSum(i) + nl
	Next
	rep = rep + nl + "Events (seconds since the start):" + nl

	; Ereignisse; bei sehr langen Laeufen Anfang und Ende
	total = 0 : count = 0
	For l.LogLine = Each LogLine
		total = total + Len(l\txt) + 1
		count = count + 1
	Next
	room = REPORT_MAX - Len(rep)
	If total <= room
		For l.LogLine = Each LogLine
			rep = rep + l\txt + nl
		Next
	Else
		head = 0 : used = 0
		For l.LogLine = Each LogLine
			If used + Len(l\txt) + 1 > room / 3 Then Exit
			rep = rep + l\txt + nl
			used = used + Len(l\txt) + 1
			head = head + 1
		Next
		; vom Ende her, so viel wie noch passt
		tail$ = "" : tailCount = 0
		l.LogLine = Last LogLine
		While l <> Null And Len(tail) + Len(l\txt) + 1 < room - used - 60 And count - tailCount > head
			tail = l\txt + nl + tail
			tailCount = tailCount + 1
			l = Before l
		Wend
		rep = rep + "... " + (count - head - tailCount) + " events left out ..." + nl + tail
	EndIf
	Return rep
End Function

; Bericht als Datei; unsent: die Marke fuer "beim naechsten Start anbieten"
Function SaveReport(text$, unsent)
	f = WriteFile(ReportFile)
	If f
		While text <> ""
			p = Instr(text, Chr(10))
			If p = 0 Then p = Len(text) + 1
			WriteLine f, Left(text, p - 1)
			text = Mid(text, p + 1)
		Wend
		CloseFile f
	EndIf
	If unsent
		; nur der Dateiname, kein Pfad: der Pfad enthaelt den Namen des
		; Windows-Kontos, oft ein Klarname, und Tester posten die Marke weiter
		f = WriteFile(UnsentFile)
		If f
			WriteLine f, ReportName()
			WriteLine f, "This is not the report. The report is " + ReportName() + " in this folder; Netchat offers it at the next start. To send it by hand, post that .txt file."
			CloseFile f
		EndIf
		If FileType(OldUnsentFile) = 1 Then DeleteFile OldUnsentFile
	Else
		ForgetUnsent()
	EndIf
End Function

Function ForgetUnsent()
	If FileType(UnsentFile) = 1 Then DeleteFile UnsentFile
	If FileType(OldUnsentFile) = 1 Then DeleteFile OldUnsentFile
End Function

; Dateiname des Berichts ohne Ordner
Function ReportName$()
	Return Mid(ReportFile, Len(ReportDir) + 1)
End Function

; Wo der Bericht liegt, ohne Pfad (fuer Bildschirm und Fotos davon)
Function ReportPlace$()
	If ReportDir = SystemProperty("appdir") Then Return L("neben netchat.exe", "next to netchat.exe")
	Return L("im Temp-Ordner von Windows (%TEMP%)", "in the Windows temp folder (%TEMP%)")
End Function

Function LoadReport$(file$)
	f = ReadFile(file)
	If f = 0 Then Return ""
	r$ = ""
	While Not Eof(f)
		r = r + ReadLine(f) + Chr(10)
	Wend
	CloseFile f
	Return r
End Function

; Senden mit Rueckmeldung im Fenster. True, wenn es geklappt hat.
Function SendScreen(text$)
	DrawBusy(L("Sende den Bericht ...", "Sending the report ..."))
	If NetGameReport(text)
		ForgetUnsent()
		Background()
		SetFont FontBig
		Color 255, 176, 64
		Text WIN_W / 2, WIN_H / 2, L("Danke!", "Thank you!"), True, True
		Flip
		Delay 1500
		Return True
	EndIf
	FlushKeys
	While Not (KeyHit(1) Or KeyHit(28) Or KeyHit(156))
		Background()
		SetFont FontBig
		Color 255, 196, 96
		Text 60, 90, L("Senden hat nicht geklappt", "Sending did not work")
		SetFont FontChat
		Color 230, 230, 236
		y = 150
		y = y + Para(60, y, 900, L("Der Bericht ist die Datei " + ReportName() + " " + ReportPlace() + ". Netchat bietet ihn beim n" + Chr(228) + "chsten Start wieder an. Du kannst die Datei auch im BLTZNXT-Discord posten.", "The report is the file " + ReportName() + " " + ReportPlace() + ". Netchat offers it again at the next start. You can also post the file in the BLTZNXT Discord."))
		Color 255, 176, 64
		Text 60, WIN_H - 60, L("Enter oder Esc: weiter", "Enter or Esc: continue")
		Flip
	Wend
	Return False
End Function

; Zusammenfassung und Frage zeichnen
Function DrawReportQuestion(title$, intro$, question$)
	Background()
	SetFont FontBig
	Color 255, 176, 64
	Text 60, 70, title
	SetFont FontChat
	Color 230, 230, 236
	y = 124
	y = y + Para(60, y, 900, intro) + 12
	SetFont FontSmall
	Color 180, 186, 198
	For i = 1 To 5
		y = y + Para(76, y, 880, RepSum(i)) + 4
	Next
	SetFont FontChat
	Color 255, 176, 64
	Para(60, WIN_H - 84, 900, question)
	Flip
End Function

; Wartet auf Enter (True) oder Esc (False)
Function AskEnter(title$, intro$, question$)
	FlushKeys
	While True
		DrawReportQuestion(title, intro, question)
		If KeyHit(28) Or KeyHit(156) Then Return True
		If KeyHit(1) Then Return False
		Delay 10
	Wend
End Function

; Beim Start: ein Bericht vom letzten Mal, der nicht gesendet wurde?
Function OfferUnsent()
	mark$ = UnsentFile
	If FileType(mark) <> 1 Then mark = OldUnsentFile
	If FileType(mark) <> 1 Then Return True
	; erste Zeile der Marke: der Dateiname des Berichts; eine Marke aus Runde 2
	; bis 30.11. hat dort den vollen Pfad, eine aus Runde 1 einen Satz
	f = ReadFile(mark)
	old$ = ""
	If f Then old = ReadLine(f) : CloseFile f
	If Instr(old, "\") = 0 And Instr(old, "/") = 0 Then old = ReportDir + old
	If FileType(old) <> 1 Then old = ReportDir + "netchat-report.txt"
	If FileType(old) <> 1
		ForgetUnsent()
		Return True
	EndIf
	text$ = LoadReport(old)
	If text = ""
		ForgetUnsent()
		Return True
	EndIf
	If Auto
		If NetGameReport(text)
			ForgetUnsent()
			Note("resent the report of the last run")
		Else
			Note("could not resend the report of the last run")
		EndIf
		Return True
	EndIf
	; die Zusammenfassung steht in den Zeilen 2 bis 6 der Datei
	rest$ = text
	For i = 0 To 5
		p = Instr(rest, Chr(10))
		If p = 0 Then p = Len(rest) + 1
		If i >= 1 Then RepSum(i) = Left(rest, p - 1)
		rest = Mid(rest, p + 1)
	Next
	If AskEnter(L("Bericht vom letzten Mal", "Report from last time"), L("Netchat wurde beim letzten Mal beendet, ohne den Bericht zu senden. Er enth" + Chr(228) + "lt keine Adressen, keine Namen und keine Chat-Texte:", "Last time Netchat ended without sending its report. It contains no addresses, no names and no chat text:"), L("Enter: jetzt anonym an bltznxt.com senden " + Chr(183) + " Esc: nicht senden", "Enter: send it anonymously to bltznxt.com now " + Chr(183) + " Esc: do not send"))
		SendScreen(text)
	Else
		ForgetUnsent()
	EndIf
	Return True
End Function

; Am Ende: Bericht zeigen, fragen, senden
Function FinalReport()
	text$ = BuildReport(ENDED_USER)
	SaveReport(text, True)
	If Auto
		If GetEnv("NETCHAT_REPORT") = "1"
			If NetGameReport(text)
				ForgetUnsent()
				Print "report sent"
			Else
				Print "report not sent"
			EndIf
		Else
			ForgetUnsent()
		EndIf
		Return
	EndIf
	If AskEnter(L("Danke f" + Chr(252) + "rs Testen!", "Thanks for testing!"), L("Das ist dein Bericht. Er enth" + Chr(228) + "lt keine Adressen, keine Namen und keine Chat-Texte und liegt auch als Datei neben dem Programm.", "This is your report. It contains no addresses, no names and no chat text and is also saved as a file next to the program."), L("Enter: Bericht anonym an bltznxt.com senden " + Chr(183) + " Esc: nicht senden", "Enter: send the report anonymously to bltznxt.com " + Chr(183) + " Esc: do not send"))
		SendScreen(text)
	Else
		ForgetUnsent()
	EndIf
End Function

; ---------------------------------------------------------------------
; Start
; ---------------------------------------------------------------------

SeedRnd MilliSecs()
OwnRoom = "Netchat " + Hex(Rand(0, $FFFFFF)) + Hex(MilliSecs() And $FFFF)
If Auto Then OwnRoom = "Netchat " + AutoName      ; im Selbsttest planbar

NetGameApp APP_ID
NetGameServer SERVER_URL      ; BLTZNXT_NET_SERVER oder netchat.net gewinnen
ReportPaths()

If Auto
	AutoSay = GetEnv("NETCHAT_SAY")
	AutoWait = EnvInt("NETCHAT_WAIT", 1)
	AutoExpect = EnvInt("NETCHAT_EXPECT", 0)
	AutoIgnore = GetEnv("NETCHAT_IGNORE")
	AutoTimeout = MilliSecs() + EnvInt("NETCHAT_TIMEOUT", 30000)
	MyName = CleanName(AutoName)
	OfferUnsent()
Else
	Graphics WIN_W, WIN_H, 0, 2
	SetBuffer BackBuffer()
	AppTitle "Netchat - BLTZNXT"
	FontBig = OpenFont(30)
	FontChat = OpenFont(20)
	FontSmall = OpenFont(17)
	If Not OfferUnsent() Then End
	MyName = StartScreen()
	If MyName = "" Then End
	; Schliessen ueber das X beendet sofort, ohne Bericht (beide Berichte vom
	; 29./30.11. endeten so): ab hier fragt Windows vorher nach
	AppTitle "Netchat - BLTZNXT", CloseQuestion()
EndIf

; Ab hier schreibt die Laufzeit mit, was der Netzcode tut (ohne Adressen, ohne
; Namen); daraus wird der Bericht
NetGameLog LogFile
StartTime = MilliSecs()
LastSave = StartTime - SaveMs + 3000     ; erste Sicherung nach 3 s: auch wer das Fenster
                                         ; gleich schliesst, bekommt den Bericht beim
                                         ; naechsten Start angeboten

If Not EnterRoom("")
	TestOver()
	End
EndIf
ChatLoop()
Leave()
If Not Auto Then AppTitle "Netchat - BLTZNXT"   ; der Bericht steht schon in der Datei
FinalReport()
End


; ---------------------------------------------------------------------
; Hilfen
; ---------------------------------------------------------------------

; Text in der Sprache des Systems: Deutsch, sonst Englisch
Function L$(de$, en$)
	If Lang = "de" Then Return de
	Return en
End Function

; Rueckfrage beim Schliessen des Fensters (zweite Angabe von AppTitle)
Function CloseQuestion$()
	nl$ = Chr(13) + Chr(10)
	Return L("Netchat wirklich " + Chr(252) + "ber das Fenster schlie" + Chr(223) + "en?" + nl + nl + "Dann wird dein Bericht nicht gesendet. Besser: Abbrechen und mit Esc beenden. Dann zeigt Netchat den Bericht und fragt, ob er gesendet werden darf.", "Really close Netchat with the window button?" + nl + nl + "Your report is not sent then. Better: Cancel and quit with Esc. Netchat then shows the report and asks whether it may be sent.")
End Function

Function EnvInt(key$, def)
	v$ = GetEnv(key)
	If v = "" Then Return def
	Return Int(v)
End Function

Function OpenFont(size)
	f = LoadFont("Segoe UI", size)
	If f = 0 Then f = LoadFont("Arial", size)
	Return f
End Function

; Name: hoechstens 16 Zeichen, nur Buchstaben, Ziffern, - und _
Function NameChar(c)
	If c >= 65 And c <= 90 Then Return True
	If c >= 97 And c <= 122 Then Return True
	If c >= 48 And c <= 57 Then Return True
	Return c = 45 Or c = 95
End Function

; Auch fremde Namen gehen hier durch: ein veraendertes Programm koennte
; beliebige Bytes schicken
Function CleanName$(n$)
	r$ = ""
	For i = 1 To Len(n)
		c = Asc(Mid(n, i, 1))
		If NameChar(c) Then r = r + Chr(c) Else r = r + "?"
		If Len(r) >= MAX_NAME Then Exit
	Next
	If r = "" Then r = "?"
	Return r
End Function

; Fremder Text: ohne Steuerzeichen, hoechstens 200 Zeichen
Function CleanText$(t$)
	r$ = ""
	For i = 1 To Len(t)
		c = Asc(Mid(t, i, 1))
		If c >= 32 And c <> 127 Then r = r + Chr(c)
		If Len(r) >= MAX_MSG Then Exit
	Next
	Return r
End Function

Function ShowHint(t$)
	Hint = t
	HintTime = MilliSecs()
End Function

Function Members()
	n = 0
	For m.Member = Each Member
		n = n + 1
	Next
	Return n
End Function

Function MemberOf.Member(id)
	For m.Member = Each Member
		If m\id = id Then Return m
	Next
	Return Null
End Function

Function Note(t$)
	If Auto
		s.Seen = New Seen
		s\txt = t
	EndIf
End Function

; ---------------------------------------------------------------------
; Verlauf
; ---------------------------------------------------------------------

; Eine Nachricht in Bildschirmzeilen umbrechen; Folgezeilen eingerueckt
Function AddLine(kind, txt$)
	If Auto Then Return
	SetFont FontChat
	rest$ = txt
	isFirst = True
	While rest <> ""
		If Not isFirst Then rest = "    " + rest
		isFirst = False
		If StringWidth(rest) <= CHAT_W
			cut = Len(rest)
		Else
			cut = Len(rest)
			While cut > 5 And StringWidth(Left(rest, cut)) > CHAT_W
				cut = cut - 1
			Wend
			sp = cut
			While sp > cut / 2 And Mid(rest, sp, 1) <> " "
				sp = sp - 1
			Wend
			If sp > cut / 2 Then cut = sp
		EndIf
		v.ViewLine = New ViewLine
		v\kind = kind
		v\txt = TrimRight(Left(rest, cut))
		rest = Trim(Mid(rest, cut + 1))
		If Scroll > 0 Then Scroll = Scroll + 1   ; wer zurueckliest, behaelt seine Stelle
	Wend
	n = 0
	For v.ViewLine = Each ViewLine
		n = n + 1
	Next
	While n > MAX_VIEW
		Delete First ViewLine
		n = n - 1
	Wend
End Function

; ---------------------------------------------------------------------
; Raumlogik
; ---------------------------------------------------------------------

; Raeume suchen und dem groessten beitreten, sonst selbst hosten. skip$: ein
; Raum, der nicht in Frage kommt. Beim Zusammenfuehren (merging) nur ein
; groesserer Raum oder einer mit kleinerer Kennung. Gibt False zurueck, wenn
; der Test vorbei ist (bltznxt.com: 404).
Function EnterRoom(skip$, merging = False)
	If Not merging Then DrawBusy(L("Suche Raum ...", "Looking for a room ..."))
	n = FindNetGames(FIND_MS)
	ServerState = NetGameServerStatus()
	NoteRooms(n)
	If ServerState = 404 And (Not merging) Then Return False

	; Reihenfolge: viele Teilnehmer zuerst, bei Gleichstand kleinere Kennung
	Dim order(n)
	For i = 1 To n
		order(i) = i
	Next
	For i = 1 To n - 1
		For j = i + 1 To n
			a = order(i) : b = order(j)
			If NetGamePlayers(b) > NetGamePlayers(a) Or (NetGamePlayers(b) = NetGamePlayers(a) And NetGameName(b) < NetGameName(a))
				order(i) = b : order(j) = a
			EndIf
		Next
	Next

	For i = 1 To n
		k = order(i)
		name$ = NetGameName(k)
		If Lower(name) <> Lower(skip) And Lower(Left(name, 8)) = "netchat "
			ok = True
			If merging Then ok = (NetGamePlayers(k) > 1 Or name < skip) And (Not RoomDead(name, NetGamePlayers(k)))
			If ok
				If merging
					StopNetGame
					InRoom = False
				EndIf
				If Not Auto Then DrawBusy(L("Trete einem Raum bei ...", "Joining a room ..."))
				If JoinNetGame(name, NetGameIP(k))
					GameName = name
					JoinedCount = JoinedCount + 1
					Arrive(False)
					Return True
				EndIf
				MarkDead(name, NetGamePlayers(k))
				If merging Then Exit       ; zurueck in den eigenen Raum
			EndIf
		EndIf
	Next
	If merging And InRoom Then Return True   ; nichts Passendes, bleiben

	If HostNetGame(OwnRoom)
		GameName = OwnRoom
		HostedCount = HostedCount + 1
		Arrive(True)
		Return True
	EndIf
	RuntimeError L("Netchat konnte keinen Raum er" + Chr(246) + "ffnen.", "Netchat could not open a room.")
End Function

Function Arrive(host)
	For m.Member = Each Member
		Delete m
	Next
	MyId = CreateNetPlayer(MyName)
	InRoom = True
	LastMerge = MilliSecs()
	If host
		seen = 0
		For r.RoomSeen = Each RoomSeen
			seen = seen + 1
		Next
		If seen = 0
			; Bericht 30.11.: 51 min allein, ohne zu wissen, dass niemand da war
			AddLine(K_SYS, L("Gerade ist niemand sonst online - du hast einen eigenen Raum er" + Chr(246) + "ffnet. Wer jetzt Netchat startet, tritt dir bei. Am meisten bringt der Test, wenn zwei gleichzeitig laufen: Verabredet euch gern im BLTZNXT-Discord.", "Nobody else is online right now - you opened your own room. Whoever starts Netchat now joins you. The test is most useful when two run at the same time: feel free to meet up in the BLTZNXT Discord."))
		Else
			AddLine(K_SYS, L("Kein Raum erreichbar - du hast einen eigenen er" + Chr(246) + "ffnet. Andere treten ihm bei.", "No room reachable - you opened your own. Others will join it."))
		EndIf
		ReachDue = MilliSecs() + 2000
	Else
		AddLine(K_SYS, L("Du bist im Raum.", "You are in the room."))
	EndIf
	If ServerState = 0 Then AddLine(K_WARN, L("bltznxt.com nicht erreichbar - Internetverbindung pr" + Chr(252) + "fen. Im LAN geht es trotzdem.", "bltznxt.com not reachable - check the internet connection. The LAN still works."))
End Function

; Raeume, denen der Beitritt misslang (Firewall, kein UPnP beim Host). Das
; Zusammenfuehren laesst sie aus, sonst gaebe es den eigenen Raum jede Minute
; fuer einen sicher scheiternden Versuch auf (Rueckmeldung 24.11.). Wieder
; versucht wird nach DeadMs oder sobald sich die Teilnehmerzahl aendert.
Type DeadRoom
	Field name$, players, expires
End Type

Function MarkDead(name$, players)
	JoinFailCount = JoinFailCount + 1
	For d.DeadRoom = Each DeadRoom
		If d\name = name Then Delete d
	Next
	d.DeadRoom = New DeadRoom
	d\name = name
	d\players = players
	d\expires = MilliSecs() + DeadMs
End Function

Function RoomDead(name$, players)
	For d.DeadRoom = Each DeadRoom
		If d\name = name
			If d\players = players And MilliSecs() - d\expires < 0 Then Return True
			Delete d
			Return False
		EndIf
	Next
	Return False
End Function

; Als Host: Kann uns ueberhaupt jemand erreichen? Keine STUN-Antwort und kein
; globales IPv6 heisst fast immer, dass das Netz UDP nach draussen sperrt
; (Firmennetz; Bericht 30.11. und Rueckmeldung 24.11.). Das steht im Log der
; Laufzeit; gesagt wird es einmal je Lauf. ReachDue: naechste Pruefung, 0 aus.
Global ReachDue, ReachTold

Function CheckReach()
	If ReachDue = 0 Or ReachTold Or MilliSecs() - ReachDue < 0 Then Return
	ReachDue = 0
	If Not (InRoom And NetGameHost()) Then Return
	ReadLog()
	stun$ = "" : v6 = False
	For l.LogLine = Each LogLine
		e$ = EventText(l\txt)
		If StartsWith(e, "this computer: ") And Instr(e, "IPv6 global") Then v6 = True
		If StartsWith(e, "STUN: no answer") Then stun = "none"
		If StartsWith(e, "STUN: ") And Instr(e, " answered; ") Then stun = "ok"
	Next
	If stun = ""
		If MilliSecs() - StartTime < 60000 Then ReachDue = MilliSecs() + 2000   ; STUN braucht ein paar Sekunden
		Return
	EndIf
	If stun = "none" And (Not v6)
		ReachTold = True
		AddLine(K_WARN, L("Dein Netz l" + Chr(228) + "sst anscheinend keine UDP-Verbindungen nach drau" + Chr(223) + "en zu (keine Antwort der STUN-Server, kein IPv6). Andere k" + Chr(246) + "nnen deinem Raum dann nicht beitreten. In einem anderen Netz, etwa zu Hause oder am Handy-Hotspot, klappt es eher. Auch dieser Bericht hilft uns.", "Your network seems to block outgoing UDP (no answer from the STUN servers, no IPv6). Others then cannot join your room. On another network, such as at home or on a phone hotspot, it is more likely to work. This report helps us too."))
		Note("reach warning")
	EndIf
End Function

; Allein im eigenen Raum: ab und zu nach einem anderen suchen
Function TryMerge()
	If Members() > 0 Or (Not NetGameHost()) Then Return
	If MilliSecs() - LastMerge < MergeMs Then Return
	LastMerge = MilliSecs()
	EnterRoom(GameName, True)
End Function

Function Leave()
	If InRoom Then StopNetGame
	InRoom = False
	If Auto Then Summary()
End Function

; ---------------------------------------------------------------------
; Nachrichten
; ---------------------------------------------------------------------

Function Receive()
	While RecvNetMsg()
		from = NetMsgFrom()
		Select NetMsgType()
		Case MSG_CHAT
			m.Member = MemberOf(from)
			If m <> Null
				Received = Received + 1
				If m\ignored
					IgnoredCount = IgnoredCount + 1
				Else
					t$ = CleanText(NetMsgData())
					AddLine(K_CHAT, m\name + ": " + t)
					Note("chat " + m\name + ": " + t)
				EndIf
			EndIf
		Case 100
			If Not NetPlayerLocal(from) And MemberOf(from) = Null
				m.Member = New Member
				m\id = from
				m\name = CleanName(NetPlayerName(from))
				If Auto And m\name = AutoIgnore Then m\ignored = True
				AddLine(K_SYS, L(m\name + " ist da.", m\name + " joined."))
				Note("member " + m\name)
			EndIf
		Case 101
			m.Member = MemberOf(from)
			If m <> Null
				AddLine(K_SYS, L(m\name + " ist gegangen.", m\name + " left."))
				Delete m
			EndIf
		Case 102
			AddLine(K_SYS, L("Der Host ist gegangen - du bist jetzt Host.", "The host left - you are the host now."))
		Case 200
			; Verbindung verloren: neu suchen
			LostCount = LostCount + 1
			InRoom = False
			AddLine(K_WARN, L("Verbindung verloren - suche neu ...", "Connection lost - searching again ..."))
			StopNetGame
			If Not EnterRoom(GameName) Then TestOver() : End
		End Select
	Wend
End Function

; Eigene Nachricht senden: hoechstens 200 Zeichen, eine je Sekunde.
; Gibt False zurueck, wenn sie noch warten muss.
Function SendChat(t$)
	t = Trim(CleanText(t))
	If t = "" Then Return True
	If MilliSecs() - LastSend < SEND_GAP
		RateHits = RateHits + 1
		ShowHint(L("Bitte langsamer: h" + Chr(246) + "chstens eine Nachricht pro Sekunde.", "Slow down: at most one message per second."))
		Return False
	EndIf
	LastSend = MilliSecs()
	SendNetMsg MSG_CHAT, t, MyId, 0, 1
	Sent = Sent + 1
	AddLine(K_OWN, MyName + ": " + t)
	Return True
End Function

; ---------------------------------------------------------------------
; Hauptschleife
; ---------------------------------------------------------------------

Function ChatLoop()
	While True
		Receive()
		TryMerge()
		KeepReport()
		CheckReach()
		If Auto
			If AutoStep() Then Return
			Delay 5
		Else
			If HandleKeys() Then Return
			HandleMouse()
			DrawChat()
			Flip
		EndIf
	Wend
End Function

; Selbsttest: sagen, warten, beenden. True, wenn fertig.
Global AutoDoneAt
Function AutoStep()
	If MilliSecs() > AutoTimeout
		Print "timeout"
		Return True
	EndIf
	If AutoSay <> "" And Members() + 1 >= AutoWait
		p = Instr(AutoSay, "|")
		If p = 0 Then t$ = AutoSay Else t$ = Left(AutoSay, p - 1)
		If SendChat(t)
			If p = 0 Then AutoSay = "" Else AutoSay = Mid(AutoSay, p + 1)
		EndIf
	EndIf
	If AutoSay = "" And Received >= AutoExpect And AutoDoneAt = 0 Then AutoDoneAt = MilliSecs()
	; noch etwas bleiben, damit die eigenen Nachrichten ankommen
	Return AutoDoneAt > 0 And MilliSecs() - AutoDoneAt > 1500
End Function

; Nur Zahlen und Namen, die der Fall vorgibt: sortiert, damit die Reihenfolge
; der Prozesse keine Rolle spielt
Function Summary()
	Print "name " + MyName
	n = 0
	For s.Seen = Each Seen
		n = n + 1
	Next
	Dim sorted$(n)
	i = 0
	For s.Seen = Each Seen
		i = i + 1
		sorted(i) = s\txt
	Next
	For i = 1 To n - 1
		For j = i + 1 To n
			If sorted(j) < sorted(i) Then t$ = sorted(i) : sorted(i) = sorted(j) : sorted(j) = t
		Next
	Next
	For i = 1 To n
		If i = 1 Or sorted(i) <> sorted(i - 1) Then Print sorted(i)
	Next
	Print "ignored " + IgnoredCount
	If JoinFailCount > 0 Then Print "joins failed " + JoinFailCount
	If RateHits > 0 Then Print "rate limit held messages back"
End Function

; Tastatur: tippen, Enter, Rueckschritt, Bild auf/ab. True bei Esc.
Function HandleKeys()
	If KeyHit(1) Then Return True
	If KeyHit(201) Then Scroll = Scroll + 10
	If KeyHit(209) Then Scroll = Scroll - 10
	k = GetKey()
	While k <> 0
		Select k
		Case 27
			Return True
		Case 8
			If Typed <> "" Then Typed = Left(Typed, Len(Typed) - 1)
		Case 13
			If SendChat(Typed)
				Typed = ""
				Scroll = 0
			EndIf
		Default
			If k >= 32 And k <> 127 And k < 256
				If Len(Typed) < MAX_MSG
					Typed = Typed + Chr(k)
				Else
					ShowHint(L("H" + Chr(246) + "chstens 200 Zeichen je Nachricht.", "At most 200 characters per message."))
				EndIf
			EndIf
		End Select
		k = GetKey()
	Wend
	Return False
End Function

; Mausrad scrollt, Klick auf einen Namen ignoriert ihn (oder nicht mehr)
Function HandleMouse()
	Scroll = Scroll + MouseZSpeed() * 3
	If MouseHit(1)
		mx = MouseX() : my = MouseY()
		If mx >= SIDE_X And mx < SIDE_X + SIDE_W
			For m.Member = Each Member
				If my >= m\y And my < m\y + LINE_H
					m\ignored = Not m\ignored
					If m\ignored
						AddLine(K_SYS, L(m\name + " wird ignoriert (nur bei dir).", "Ignoring " + m\name + " (only on your computer)."))
					Else
						AddLine(K_SYS, L(m\name + " wird nicht mehr ignoriert.", "No longer ignoring " + m\name + "."))
					EndIf
				EndIf
			Next
		EndIf
	EndIf
End Function

; ---------------------------------------------------------------------
; Zeichnen
; ---------------------------------------------------------------------

Function Background()
	ClsColor 18, 20, 26
	Cls
	Color 34, 38, 48
	Rect 0, 0, WIN_W, 40, True
	SetFont FontChat
	Color 255, 176, 64
	Text 16, 9, "Netchat"
	Color 170, 176, 188
	Text 16 + StringWidth("Netchat  "), 9, L("Test des BLTZNXT-Network-Updates", "BLTZNXT network update test")
End Function

Function DrawBusy(t$)
	If Auto Then Return
	Background()
	SetFont FontBig
	Color 235, 235, 240
	Text WIN_W / 2, WIN_H / 2, t, True, True
	Flip
End Function

Function DrawChat()
	Background()

	; Verlauf, von unten nach oben
	SetFont FontChat
	rows = (CHAT_BOTTOM - CHAT_TOP) / LINE_H
	total = 0
	For v.ViewLine = Each ViewLine
		total = total + 1
	Next
	If Scroll > total - rows Then Scroll = total - rows
	If Scroll < 0 Then Scroll = 0
	v.ViewLine = Last ViewLine
	For i = 1 To Scroll
		v = Before v
	Next
	y = CHAT_BOTTOM - LINE_H
	While v <> Null And y >= CHAT_TOP
		Select v\kind
		Case K_SYS  : Color 150, 160, 176
		Case K_WARN : Color 255, 196, 96
		Case K_OWN  : Color 140, 210, 255
		Default     : Color 236, 236, 240
		End Select
		Text CHAT_X, y, v\txt
		y = y - LINE_H
		v = Before v
	Wend
	If Scroll > 0
		SetFont FontSmall
		Color 255, 176, 64
		Text CHAT_X + CHAT_W, CHAT_TOP, L("zur" + Chr(252) + "ckgescrollt - Bild ab", "scrolled back - Page Down"), True
	EndIf

	; Teilnehmer
	Color 28, 31, 40
	Rect SIDE_X - 8, 48, SIDE_W + 8, CHAT_BOTTOM - 44, True
	SetFont FontChat
	Color 255, 176, 64
	Text SIDE_X, 54, L("Im Raum: ", "In the room: ") + (Members() + 1)
	y = 54 + LINE_H + 6
	Color 140, 210, 255
	Text SIDE_X, y, MyName + L(" (du)", " (you)")
	y = y + LINE_H
	For m.Member = Each Member
		m\y = y
		If y + LINE_H <= CHAT_BOTTOM - 26
			If m\ignored
				Color 110, 116, 128
				Text SIDE_X, y, m\name + L(" (ignoriert)", " (ignored)")
			Else
				Color 236, 236, 240
				Text SIDE_X, y, m\name
			EndIf
		EndIf
		y = y + LINE_H
	Next
	SetFont FontSmall
	Color 130, 138, 152
	Text SIDE_X, CHAT_BOTTOM - 22, L("Klick auf Namen: ignorieren", "Click a name: ignore")

	; Eingabezeile
	Color 44, 48, 60
	Rect 8, 558, WIN_W - 16, 34, True
	Color 90, 98, 116
	Rect 8, 558, WIN_W - 16, 34, False
	SetFont FontChat
	shown$ = Typed
	While shown <> "" And StringWidth("> " + shown + "_") > WIN_W - 110
		shown = Mid(shown, 2)
	Wend
	caret$ = ""
	If (MilliSecs() / 500) Mod 2 = 0 Then caret = "_"
	Color 245, 245, 250
	Text 16, 563, "> " + shown + caret
	SetFont FontSmall
	Color 130, 138, 152
	Text WIN_W - 20 - StringWidth(Len(Typed) + "/" + MAX_MSG), 566, Len(Typed) + "/" + MAX_MSG

	; Statuszeile: als Text, nicht nur als Farbe
	SetFont FontSmall
	n = Members() + 1
	If NetGameHost()
		st$ = L("Du bist Host - " + n + " im Raum", "You are the host - " + n + " in the room")
	Else
		st$ = L("Verbunden - " + n + " im Raum", "Connected - " + n + " in the room")
	EndIf
	If n = 1 Then st = st + L(" - warte auf andere", " - waiting for others")
	If ServerState = 0 Then st = st + L(" - bltznxt.com nicht erreichbar", " - bltznxt.com not reachable")
	Color 200, 206, 216
	Text 16, 606, st
	If Hint <> "" And MilliSecs() - HintTime < 4000
		Color 255, 196, 96
		Text WIN_W - 16 - StringWidth(Hint), 606, Hint
	Else
		Color 130, 138, 152
		Text WIN_W - 16 - StringWidth(L("Enter senden " + Chr(183) + " Esc beenden", "Enter send " + Chr(183) + " Esc quit")), 606, L("Enter senden " + Chr(183) + " Esc beenden", "Enter send " + Chr(183) + " Esc quit")
	EndIf
End Function

; Absatz mit Wortumbruch zeichnen; gibt die Hoehe zurueck
Function Para(x, y, w, t$)
	ln$ = ""
	y0 = y
	h = FontHeight() + 4
	t = t + " "
	While t <> ""
		p = Instr(t, " ")
		word$ = Left(t, p - 1)
		t = Mid(t, p + 1)
		If ln = "" Then try$ = word Else try$ = ln + " " + word
		If StringWidth(try) > w And ln <> ""
			Text x, y, ln
			y = y + h
			ln = word
		Else
			ln = try
		EndIf
		; ein Wort breiter als die Zeile (z.B. der Pfad des Berichts): zeichenweise trennen
		While StringWidth(ln) > w And Len(ln) > 1
			n = Len(ln) - 1
			While n > 1 And StringWidth(Left(ln, n)) > w
				n = n - 1
			Wend
			Text x, y, Left(ln, n)
			y = y + h
			ln = Mid(ln, n + 1)
		Wend
	Wend
	If ln <> "" Then Text x, y, ln : y = y + h
	Return y - y0
End Function

; Startbildschirm: was der Test ist, Datenschutz, Name. Gibt den Namen zurueck
; oder "" bei Esc.
Function StartScreen$()
	name$ = "Tester-" + Rand(1000, 9999)
	fresh = True              ; erster Tastendruck ersetzt den Vorschlag
	FlushKeys
	While True
		Background()
		SetFont FontBig
		Color 255, 176, 64
		Text 60, 70, L("Willkommen beim Netchat", "Welcome to Netchat")
		SetFont FontChat
		Color 230, 230, 236
		y = 124
		y = y + Para(60, y, 900, L("Netchat ist ein Test f" + Chr(252) + "r das Netzwerk-Update von BLTZNXT. Wer das Programm startet, landet im selben Chatraum wie alle anderen Tester. So pr" + Chr(252) + "fen wir, ob sich Rechner an ganz verschiedenen Internetanschl" + Chr(252) + "ssen erreichen.", "Netchat is a test of the BLTZNXT network update. Everyone who starts it ends up in the same chat room as all other testers. This checks whether computers on very different internet connections can reach each other.")) + 14
		Color 180, 186, 198
		y = y + Para(60, y, 900, L("Datenschutz: Dein Rechner meldet sich bei bltznxt.com an, damit andere den Raum finden. Dabei sehen der Server und die anderen Teilnehmer deine " + Chr(246) + "ffentliche IP-Adresse. Am Ende bietet Netchat einen anonymen Bericht an: nur Zahlen und Verbindungsarten, keine Adressen, keine Namen, keine Chat-Texte. Gesendet wird er nur, wenn du zustimmst.", "Privacy: your computer registers with bltznxt.com so that others can find the room. The server and the other participants see your public IP address. At the end Netchat offers an anonymous report: only numbers and connection types, no addresses, no names, no chat text. It is only sent if you agree.")) + 14
		y = y + Para(60, y, 900, L("Bitte freundlich bleiben. Nachrichten haben h" + Chr(246) + "chstens 200 Zeichen; wer st" + Chr(246) + "rt, l" + Chr(228) + "sst sich per Klick auf den Namen ignorieren.", "Please be friendly. Messages have at most 200 characters; anyone who bothers you can be ignored by clicking their name.")) + 30

		Color 230, 230, 236
		Text 60, y, L("Dein Name im Chat:", "Your name in the chat:")
		Color 44, 48, 60
		Rect 60, y + 30, 320, 36, True
		Color 255, 176, 64
		Rect 60, y + 30, 320, 36, False
		caret$ = ""
		If (MilliSecs() / 500) Mod 2 = 0 Then caret = "_"
		Color 245, 245, 250
		Text 72, y + 36, name + caret
		SetFont FontSmall
		Color 150, 158, 172
		Text 396, y + 40, L("bis 16 Zeichen: Buchstaben, Ziffern, - und _", "up to 16 characters: letters, digits, - and _")

		SetFont FontChat
		Color 255, 176, 64
		Text 60, WIN_H - 60, L("Enter: los " + Chr(183) + " Esc: beenden", "Enter: start " + Chr(183) + " Esc: quit")
		Flip

		If KeyHit(1) Then Return ""
		k = GetKey()
		While k <> 0
			Select k
			Case 27
				Return ""
			Case 13
				If name <> "" Then Return name
			Case 8
				If fresh
					name = ""
				ElseIf name <> ""
					name = Left(name, Len(name) - 1)
				EndIf
				fresh = False
			Default
				If NameChar(k)
					If fresh Then name = ""
					fresh = False
					If Len(name) < MAX_NAME Then name = name + Chr(k)
				EndIf
			End Select
			k = GetKey()
		Wend
	Wend
End Function

; bltznxt.com meldet 404: der Test ist beendet
Function TestOver()
	If Auto
		Print "test over"
		Return
	EndIf
	FlushKeys
	While Not (KeyHit(1) Or KeyHit(28) Or KeyHit(156))
		Background()
		SetFont FontBig
		Color 255, 176, 64
		Text WIN_W / 2, WIN_H / 2 - 30, L("Der Test ist beendet - danke f" + Chr(252) + "rs Mitmachen!", "The test has ended - thanks for taking part!"), True, True
		SetFont FontChat
		Color 180, 186, 198
		Text WIN_W / 2, WIN_H / 2 + 30, L("Enter oder Esc schlie" + Chr(223) + "t das Programm.", "Enter or Esc closes the program."), True, True
		Flip
	Wend
End Function

; Leerzeichen am Ende entfernen, den Einzug vorn behalten
Function TrimRight$(t$)
	While Right(t, 1) = " "
		t = Left(t, Len(t) - 1)
	Wend
	Return t
End Function
