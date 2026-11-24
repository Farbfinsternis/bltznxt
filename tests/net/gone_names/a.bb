; Liest seine Schlange erst, als B1 schon wieder weg ist (BUG-240): die 100
; und die 101 nennen den Namen trotzdem, nach der naechsten Abfrage nicht mehr
Include "../common.bb"
Print "join " + JoinNetGame("gone", LoUrl() + ":28960")
While RecvNetMsg()
Wend
a1 = CreateNetPlayer("A1")
Delay 3000
While RecvNetMsg()
	Print NetMsgType() + " " + NetPlayerName(NetMsgFrom())
	If NetMsgType() = 100 Then gone = NetMsgFrom()
Wend
Print "after the 101: " + NetPlayerName(gone)
StopNetGame
Print "stopped"
