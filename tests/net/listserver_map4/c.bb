; Spricht die Schnittstelle des Listen-Servers direkt (HTTP ueber TCP):
; Feld 7 (map4) des Hosts h, Klopfen mit ip4= an Hs Spiel, das h vom
; Spielport aus beantwortet (fake_stun.js auf 28951 zaehlt die Pakete), und
; die Pruefungen von map4= und ip4= an einem Listen-Server ohne
; --allow-local-ip4 (NETWORK.md, "IPv4 durch NAT", Paket S2).

; POST an den Listen-Server auf port; Antwort ohne Kopf, Zeilen mit " / "
; getrennt, Tabulatoren als " | "
Function Http$(port, body$)
	s = OpenTCPStream("127.0.0.1", port)
	If s = 0 Then Return "no connection"
	WriteLine s, "POST /games HTTP/1.0"
	WriteLine s, "Host: 127.0.0.1"
	WriteLine s, "Content-Type: application/x-www-form-urlencoded"
	WriteLine s, "Content-Length: " + Len(body)
	WriteLine s, ""
	For i = 1 To Len(body)
		WriteByte s, Asc(Mid(body, i, 1))
	Next
	inBody = False
	out$ = ""
	While Not Eof(s)
		l$ = ReadLine(s)
		If inBody
			If l <> ""
				If out <> "" Then out = out + " / "
				out = out + Replace(l, Chr(9), " | ")
			EndIf
		ElseIf l = ""
			inBody = True
		EndIf
	Wend
	CloseTCPStream s
	Return out
End Function

; Feld n (ab 1) einer Zeile der Liste
Function Part$(line$, n)
	For i = 2 To n
		p = Instr(line, " | ")
		If p = 0 Then Return ""
		line = Mid(line, p + 3)
	Next
	p = Instr(line, " | ")
	If p Then line = Left(line, p - 1)
	Return line
End Function

; --- Listen-Server mit --allow-local-ip4: das Spiel von h ---
game$ = Http(28807, "a=list&app=&v=3")
Print "fields: " + Part(game, 1) + " | " + Part(game, 2) + " | " + Part(game, 3) + " | map4 " + Part(game, 7)
token$ = Part(game, 5)
Print "knock: " + Http(28807, "a=knock&app=&token=" + token + "&ip4=127.0.0.1&port=28951")
Delay 4500   ; der Host fragt alle 3 s nach Klopfern
s = OpenTCPStream("127.0.0.1", 28952)
While Not Eof(s)
	l$ = ReadLine(s)
	If l <> "" Then Print "stun server: " + l
Wend
CloseTCPStream s

; --- Listen-Server ohne --allow-local-ip4: Pruefungen ---
k1$ = Mid(Http(28808, "a=host&app=chk&name=local&port=5000&v=3&token=11&map4=127.0.0.1:6000"), 4)
k2$ = Mid(Http(28808, "a=host&app=chk&name=cgnat&port=5000&v=3&token=12&map4=100.64.1.2:6000"), 4)
k3$ = Mid(Http(28808, "a=host&app=chk&name=public&port=5000&v=3&token=13&map4=203.0.113.9:6000"), 4)
k4$ = Mid(Http(28808, "a=host&app=chk&name=port0&port=5000&v=3&token=14&map4=203.0.113.9:0"), 4)
Print "beat: " + Http(28808, "a=beat&key=" + k1 + "&players=1&map4=198.51.100.7:7000")
Print "beat private: " + Http(28808, "a=beat&key=" + k3 + "&players=1&map4=192.168.0.9:7000")
lst$ = Http(28808, "a=list&app=chk&v=3")
While lst <> ""
	p = Instr(lst, " / ")
	If p Then l$ = Left(lst, p - 1) : lst = Mid(lst, p + 3) Else l$ = lst : lst = ""
	Print "list: " + Part(l, 1) + " map4 '" + Part(l, 7) + "'"
Wend
Print "knock private: " + Http(28808, "a=knock&app=chk&token=13&ip4=192.168.1.5&port=40000")
Print "knock loopback: " + Http(28808, "a=knock&app=chk&token=13&ip4=127.0.0.1&port=40000")
Print "knock port 0: " + Http(28808, "a=knock&app=chk&token=13&ip4=198.51.100.2&port=0")
Print "knock public: " + Http(28808, "a=knock&app=chk&token=13&ip4=198.51.100.2&port=40000")
Print "knock ip6: " + Http(28808, "a=knock&app=chk&token=13&ip6=2001:db8::5&port=40001")
Print "knocks: " + Http(28808, "a=knocks&key=" + k3)
Http(28808, "a=bye&key=" + k1)
Http(28808, "a=bye&key=" + k2)
Http(28808, "a=bye&key=" + k3)
Http(28808, "a=bye&key=" + k4)
