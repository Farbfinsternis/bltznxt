; =====================================================================
; Netchat - Chat-Beispiel fuer die Net-Befehle von BLTZNXT
; =====================================================================
;
; Ein einziger Raum: Wer das Programm startet, ist drin. Netchat war der
; oeffentliche Test des Network-Updates (Paket 6.7 in NETWORK.md, Runden 1 und
; 2 im November 2026); diese Fassung ist das Beispiel daraus, ohne Bericht und
; ohne festen Server. Die Testfassung steht in der Git-Historie (bis 2f3cf2b).
;
; Gezeigt werden (NETWORKING.md):
;   FindNetGames / NetGameName$ / NetGameIP$ / NetGamePlayers  Raeume suchen
;   JoinNetGame / HostNetGame / StopNetGame / NetGameHost      beitreten, hosten
;   NetGameServer / NetGameServerStatus                        Listen-Server
;   NetGameLog                                                 Diagnose-Log lesen
;   SendNetMsg / RecvNetMsg / NetMsgType 1, 100, 101, 102, 200   Chat und Teilnehmer
;
; Raumlogik:
;   1. Raeume suchen (LAN und, wenn gesetzt, Listen-Server), dem groessten
;      beitreten.
;   2. Klappt keiner: selbst hosten. Der Raum heisst "Netchat <Kennung>", die
;      Kennung ist zufaellig und entscheidet beim Zusammenfuehren.
;   3. Wer allein in seinem Raum sitzt, sucht alle 60 s neu und wechselt in
;      einen groesseren Raum oder, bei zwei Ein-Personen-Raeumen, in den mit
;      der kleineren Kennung. So bleibt nicht jeder in seinem eigenen Raum.
;      Raeume, deren Beitritt misslang, laesst es 10 min aus.
;
; Uebers Internet: SERVER_URL unten auf den eigenen Listen-Server setzen
; (listserver/games.php auf einen Webspace laden, siehe listserver/README.md),
; oder ohne neues Kompilieren mit einer Datei netchat.net neben dem Programm
; (Zeile "server = https://..."). Ohne Listen-Server bleibt Netchat im LAN.
;
; Welche Verbindungen Netchat aufnimmt (Einzelheiten: NETWORKING.md,
; "Connections and outside services"). Wer Netchat weitergibt, sollte das
; seinen Nutzern genauso sagen:
;   - Im LAN: ein Suchpaket per IPv4-Broadcast (UDP 2350).
;   - Mit Listen-Server: Anmelden des Raums (oeffentliche Adressen, Raumname,
;     Teilnehmerzahl; jeder, der die Liste abruft, sieht sie) und Anklopfen.
;   - Mit Listen-Server: oeffentliche STUN-Server, als Vorgabe Google und
;     Cloudflare, fuer das Hole Punching. Abschalten: "stun = 0" in netchat.net.
;   - Als Host: UPnP-Bitte an den eigenen Router, den Spielport freizugeben.
;     Abschalten: "upnp = 0" in netchat.net.
;   - Die anderen im Raum sehen Namen, Nachrichten und die IP-Adressen aller.
;     Nachrichten sind nicht verschluesselt.
;   - Das Diagnose-Log (NetGameLog, ohne Adressen und Namen) bleibt im
;     Temp-Ordner; Netchat liest daraus nur, ob das Netz UDP sperrt.
;
; Tasten: tippen, Enter sendet, Bild auf/ab und Mausrad scrollen, Klick auf
; einen Namen rechts ignoriert ihn (nur auf diesem Rechner), Esc beendet.
;
; Selbsttest ohne Fenster (tests/net/netchat*): NETCHAT_AUTO=<Name>
; ueberspringt den Startbildschirm, oeffnet kein Fenster und gibt am Ende eine
; Zusammenfassung aus. Weitere Schalter dort:
;   NETCHAT_SAY      Nachrichten, mit | getrennt, gesendet sobald der Raum
;                    NETCHAT_WAIT Leute hat (Vorgabe 1)
;   NETCHAT_EXPECT   so viele fremde Nachrichten abwarten, dann beenden
;   NETCHAT_IGNORE   diesen Namen ignorieren (wie ein Klick)
;   NETCHAT_MERGE_MS Abstand der Suche beim Zusammenfuehren (Vorgabe 60000)
;   NETCHAT_DEAD_MS  so lange laesst das Zusammenfuehren einen Raum aus, dem
;                    der Beitritt misslang (Vorgabe 600000)
;   NETCHAT_TIMEOUT  Zeitlimit in ms (Vorgabe 30000)
;   NETCHAT_LANG     de oder en statt der Systemsprache

; Adresse des eigenen Listen-Servers, z.B. "https://example.org/netchat/games.php".
; Leer: nur LAN. BLTZNXT_NET_SERVER und "server =" in netchat.net gewinnen.
Const SERVER_URL$ = ""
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

; Zeilen des Diagnose-Logs (CheckReach)
Type LogLine
	Field txt$
End Type

; Gefundene fremde Netchat-Raeume (fuer den Hinweis "niemand sonst da")
Type RoomSeen
	Field name$
End Type

Global AutoName$ = GetEnv("NETCHAT_AUTO")
Global Auto = (AutoName <> "")
Global Lang$ = Lower(GetEnv("NETCHAT_LANG"))
If Lang = "" Then Lang = SystemProperty("language")
Global MergeMs = EnvInt("NETCHAT_MERGE_MS", 60000)
Global DeadMs = EnvInt("NETCHAT_DEAD_MS", 600000)
Global JoinFailCount         ; misslungene Beitritte (Selbsttest-Zusammenfassung)

; Der Listen-Server, wie ihn der Startbildschirm nennt (netchat.net liest nur
; die Laufzeit; dann steht hier womoeglich der falsche)
Global ServerUrl$ = SERVER_URL
If GetEnv("BLTZNXT_NET_SERVER") <> "" Then ServerUrl = GetEnv("BLTZNXT_NET_SERVER")

Global MyName$, MyId
Global GameName$             ; Name des Raums, in dem wir sitzen
Global OwnRoom$              ; Name, unter dem dieses Programm hostet
Global InRoom
Global LastMerge, LastSend
Global ServerState = -1      ; NetGameServerStatus der letzten Suche
Global ServerTold            ; Warnung zum Listen-Server schon gezeigt
Global LanTold               ; Hinweis "nur LAN" schon gezeigt
Global Scroll                ; Zeilen nach oben gescrollt
Global Typed$
Global Hint$, HintTime
Global FontBig, FontChat, FontSmall
Global LogFile$, StartTime

; Selbsttest
Global AutoSay$, AutoWait, AutoExpect, AutoIgnore$, AutoTimeout
Global Received, IgnoredCount, RateHits

; ---------------------------------------------------------------------
; Start
; ---------------------------------------------------------------------

SeedRnd MilliSecs()
OwnRoom = "Netchat " + Hex(Rand(0, $FFFFFF)) + Hex(MilliSecs() And $FFFF)
If Auto Then OwnRoom = "Netchat " + AutoName      ; im Selbsttest planbar

NetGameApp APP_ID
NetGameServer SERVER_URL

; Diagnose-Log: im Temp-Ordner, im Selbsttest je Name neben dem Programm
If Auto
	LogFile = SystemProperty("appdir") + "netchat-" + AutoName + ".log"
Else
	LogFile = SystemProperty("tempdir") + "netchat-net.log"
EndIf
If GetEnv("BLTZNXT_NET_LOG") <> "" Then LogFile = GetEnv("BLTZNXT_NET_LOG")   ; gewinnt vor NetGameLog

If Auto
	AutoSay = GetEnv("NETCHAT_SAY")
	AutoWait = EnvInt("NETCHAT_WAIT", 1)
	AutoExpect = EnvInt("NETCHAT_EXPECT", 0)
	AutoIgnore = GetEnv("NETCHAT_IGNORE")
	AutoTimeout = MilliSecs() + EnvInt("NETCHAT_TIMEOUT", 30000)
	MyName = CleanName(AutoName)
Else
	Graphics WIN_W, WIN_H, 0, 2
	SetBuffer BackBuffer()
	AppTitle "Netchat - BLTZNXT"
	FontBig = OpenFont(30)
	FontChat = OpenFont(20)
	FontSmall = OpenFont(17)
	MyName = StartScreen()
	If MyName = "" Then End
EndIf

NetGameLog LogFile
StartTime = MilliSecs()

EnterRoom("")
ChatLoop()
Leave()
End


; ---------------------------------------------------------------------
; Hilfen
; ---------------------------------------------------------------------

; Text in der Sprache des Systems: Deutsch, sonst Englisch
Function L$(de$, en$)
	If Lang = "de" Then Return de
	Return en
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

; Rechnername aus einer Adresse: "https://example.org/x/games.php" -> "example.org"
Function UrlHost$(u$)
	p = Instr(u, "//")
	If p > 0 Then u = Mid(u, p + 2)
	p = Instr(u, "/")
	If p > 0 Then u = Left(u, p - 1)
	Return u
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

; Jeden gefundenen fremden Netchat-Raum merken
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

; Raeume suchen und dem groessten beitreten, sonst selbst hosten. skip$: ein
; Raum, der nicht in Frage kommt. Beim Zusammenfuehren (merging) nur ein
; groesserer Raum oder einer mit kleinerer Kennung.
Function EnterRoom(skip$, merging = False)
	If Not merging Then DrawBusy(L("Suche Raum ...", "Looking for a room ..."))
	n = FindNetGames(FIND_MS)
	ServerState = NetGameServerStatus()
	NoteRooms(n)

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
			AddLine(K_SYS, L("Gerade ist niemand sonst da - du hast einen eigenen Raum er" + Chr(246) + "ffnet. Wer jetzt Netchat startet, tritt dir bei.", "Nobody else is here right now - you opened your own room. Whoever starts Netchat now joins you."))
		Else
			AddLine(K_SYS, L("Kein Raum erreichbar - du hast einen eigenen er" + Chr(246) + "ffnet. Andere treten ihm bei.", "No room reachable - you opened your own. Others will join it."))
		EndIf
		If ServerState = -1 And (Not LanTold) Then LanTold = True : AddLine(K_SYS, L("Ohne Listen-Server findet Netchat nur Rechner im selben Netz. F" + Chr(252) + "rs Internet: SERVER_URL im Quelltext oder 'server =' in netchat.net setzen.", "Without a list server Netchat only finds computers on the same network. For the internet: set SERVER_URL in the source or 'server =' in netchat.net."))
		ReachDue = MilliSecs() + 2000
	Else
		AddLine(K_SYS, L("Du bist im Raum.", "You are in the room."))
	EndIf
	CheckServer()
End Function

; Listen-Server gesetzt, aber keine Antwort (0) oder ein HTTP-Fehler (404:
; games.php weg oder Adresse falsch): einmal sagen, das LAN geht weiter
Function CheckServer()
	If ServerTold Or (ServerState <> 0 And ServerState < 400) Then Return
	ServerTold = True
	If ServerState = 0
		AddLine(K_WARN, L("Listen-Server " + UrlHost(ServerUrl) + " antwortet nicht - Internetverbindung pr" + Chr(252) + "fen. Im LAN geht es trotzdem.", "List server " + UrlHost(ServerUrl) + " does not answer - check the internet connection. The LAN still works."))
	Else
		AddLine(K_WARN, L("Listen-Server meldet HTTP " + ServerState + " - Adresse pr" + Chr(252) + "fen. Im LAN geht es trotzdem.", "List server answers HTTP " + ServerState + " - check the address. The LAN still works."))
	EndIf
	Note("list server status " + ServerState)
End Function

; Raeume, denen der Beitritt misslang (Firewall, kein UPnP beim Host). Das
; Zusammenfuehren laesst sie aus, sonst gaebe es den eigenen Raum jede Minute
; fuer einen sicher scheiternden Versuch auf. Wieder versucht wird nach DeadMs
; oder sobald sich die Teilnehmerzahl aendert.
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

; Als Host: Kann uns ueberhaupt jemand erreichen? Keine STUN-Antwort und kein
; globales IPv6 heisst fast immer, dass das Netz UDP nach draussen sperrt
; (Firmennetz; so in beiden Testrunden gesehen). Das steht im Diagnose-Log der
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
		AddLine(K_WARN, L("Dein Netz l" + Chr(228) + "sst anscheinend keine UDP-Verbindungen nach drau" + Chr(223) + "en zu (keine Antwort der STUN-Server, kein IPv6). Andere k" + Chr(246) + "nnen deinem Raum dann nicht beitreten. In einem anderen Netz, etwa zu Hause oder am Handy-Hotspot, klappt es eher.", "Your network seems to block outgoing UDP (no answer from the STUN servers, no IPv6). Others then cannot join your room. On another network, such as at home or on a phone hotspot, it is more likely to work."))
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
			InRoom = False
			AddLine(K_WARN, L("Verbindung verloren - suche neu ...", "Connection lost - searching again ..."))
			StopNetGame
			EnterRoom(GameName)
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
	Text 16 + StringWidth("Netchat  "), 9, L("Chat-Beispiel f" + Chr(252) + "r BLTZNXT", "BLTZNXT chat sample")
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
	If ServerState = -1
		st = st + L(" - nur LAN", " - LAN only")
	ElseIf ServerState = 0 Or ServerState >= 400
		st = st + L(" - Listen-Server nicht erreichbar", " - list server not reachable")
	EndIf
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
		; ein Wort breiter als die Zeile (z.B. eine lange Adresse): zeichenweise trennen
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

; Was Netchat ins Netz schickt, in zwei Saetzen fuer den Startbildschirm
Function PrivacyText$()
	t$ = L("Verbindungen: Netchat sucht per Broadcast im eigenen Netz. Als Host bittet es deinen Router per UPnP, den Spielport freizugeben.", "Connections: Netchat searches your own network by broadcast. As host it asks your router via UPnP to open the game port.")
	If ServerUrl <> ""
		t = t + L(" Der Raum wird bei " + UrlHost(ServerUrl) + " angemeldet; wer die Liste abruft, sieht deine " + Chr(246) + "ffentliche IP-Adresse. Um durch Router zu kommen, fragt Netchat einen STUN-Server (Google oder Cloudflare) nach deiner " + Chr(246) + "ffentlichen Adresse.", " The room is registered with " + UrlHost(ServerUrl) + "; anyone who fetches the list sees your public IP address. To get through routers, Netchat asks a STUN server (Google or Cloudflare) for your public address.")
	EndIf
	t = t + L(" Die anderen im Raum sehen deinen Namen, deine Nachrichten und deine IP-Adresse. Nachrichten sind nicht verschl" + Chr(252) + "sselt.", " The others in the room see your name, your messages and your IP address. Messages are not encrypted.")
	Return t
End Function

; Startbildschirm: was Netchat ist, Verbindungen, Name. Gibt den Namen zurueck
; oder "" bei Esc.
Function StartScreen$()
	name$ = L("Gast-", "Guest-") + Rand(1000, 9999)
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
		If ServerUrl = ""
			intro$ = L("Ein Chatraum f" + Chr(252) + "r alle, die Netchat im selben Netz starten. Ein Beispiel f" + Chr(252) + "r die Net-Befehle von BLTZNXT.", "One chat room for everyone who starts Netchat on the same network. A sample for the net commands of BLTZNXT.")
		Else
			intro$ = L("Ein Chatraum f" + Chr(252) + "r alle, die Netchat starten, im selben Netz oder " + Chr(252) + "ber das Internet. Ein Beispiel f" + Chr(252) + "r die Net-Befehle von BLTZNXT.", "One chat room for everyone who starts Netchat, on the same network or over the internet. A sample for the net commands of BLTZNXT.")
		EndIf
		y = y + Para(60, y, 900, intro) + 14
		Color 180, 186, 198
		y = y + Para(60, y, 900, PrivacyText()) + 14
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

; Leerzeichen am Ende entfernen, den Einzug vorn behalten
Function TrimRight$(t$)
	While Right(t, 1) = " "
		t = Left(t, Len(t) - 1)
	Wend
	Return t
End Function
