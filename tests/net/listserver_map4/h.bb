; Host hinter einem (nachgebauten) NAT: STUN meldet 127.0.0.1:<Port + 1000>,
; der Host traegt das als map4 beim Listen-Server ein und beantwortet ein
; Klopfen mit IPv4 vom Spielport aus (NETWORK.md, "IPv4 durch NAT", Paket S2).
; Am Ende die Zeilen "list server:" und "STUN:" seines Diagnose-Logs.
Include "../common.bb"
NetGameServer "http://127.0.0.1:28807/games"
NetGamePort 28952
logfile$ = SystemProperty("tempdir") + "bltznxt-map4-h.log"
NetGameLog logfile
Print "host " + HostNetGame("map4 game")
t = MilliSecs() + 9000
While MilliSecs() < t
	While RecvNetMsg()
	Wend
	Delay 20
Wend
StopNetGame
NetGameLog ""
; erst STUN, dann der Listen-Server: beide laufen in eigenen Threads, ihre
; Reihenfolge im Log ist zufaellig
For pass = 1 To 2
	f = ReadFile(logfile)
	While Not Eof(f)
		l$ = ReadLine(f)
		If pass = 1 Then p = Instr(l, "STUN:") Else p = Instr(l, "list server:")
		If p Then Print Mid(l, p)
	Wend
	CloseFile f
Next
DeleteFile logfile
