; Ein Raum, der in der Liste steht, aber nicht mehr antwortet: hostet und wird
; dann hart beendet (kill in case.txt), die Anmeldung bleibt beim Listen-Server
Include "../common.bb"
NetGameServer "http://" + LoUrl() + ":28804/games"
NetGamePort 28841
HostNetGame("Netchat 0")
StartClock(20000)
While Not TimeUp()
	While RecvNetMsg()
	Wend
	Delay 5
Wend
