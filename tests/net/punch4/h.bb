; Host hinter der nachgebauten Firewall (BLTZNXT_NET_FIREWALL): Pakete von
; Fremden kommen erst durch, wenn er ihnen selbst etwas geschickt hat. STUN
; meldet seine Abbildung, er traegt sie als map4 ein (Pakete S1-S3).
Include "../common.bb"
NetGameApp "punch"
NetGameServer "http://127.0.0.1:28809/games"
NetGamePort 28970
Print "host " + HostNetGame("punch")
h = CreateNetPlayer("H")
t = MilliSecs() + 24000
While MilliSecs() < t
	While RecvNetMsg()
		If NetMsgType() = 100 Then Print "100 " + NetPlayerName(NetMsgFrom())
		If NetMsgType() = 7 Then Print "7 [" + NetMsgData() + "]"
	Wend
	Delay 5
Wend
StopNetGame
Print "stopped"
