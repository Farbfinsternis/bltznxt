; Host mit einer STUN-Abbildung, die nicht zu ihm fuehrt (fake_stun --shift):
; der Client versucht sie zusaetzlich, tritt aber ueber die gelistete Adresse
; bei. Das Log sagt, welche es war (Netchat-Runde 2, Bericht A).
Include "../common.bb"
NetGameApp "joinvia"
NetGameServer "http://127.0.0.1:28811/games"
NetGamePort 28990
Print "host " + HostNetGame("joinvia")
h = CreateNetPlayer("H")
t = MilliSecs() + 12000
While MilliSecs() < t
	While RecvNetMsg()
		If NetMsgType() = 100 Then Print "100 " + NetPlayerName(NetMsgFrom())
	Wend
	Delay 5
Wend
StopNetGame
Print "stopped"
