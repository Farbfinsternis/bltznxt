; Aeltester Client hinter der nachgebauten Firewall: wird neuer Host und muss
; die anderen anklopfen, sonst verwirft er ihre RESUME-Pakete (Paket S4)
Include "../common.bb"
NetGameApp "mpunch"
NetGamePort 28980
Print "join " + JoinNetGame("mpunch", Lo())
While RecvNetMsg() : Print "early " + Describe() : Wend
a1 = CreateNetPlayer("A1") : Remember(a1)
StartClock(30000)
done = False
While (Not done) And (Not TimeUp())
	While RecvNetMsg()
		Print Describe()
		If NetMsgType() = 102 Then Print "host " + NetGameHost()
		If NetMsgType() = 21 Then SendNetMsg 22, "A ack", a1, NetMsgFrom()
		If NetMsgType() = 101 And NameOf(NetMsgFrom()) = "B1" Then done = True
	Wend
	Delay 2
Wend
StopNetGame
Print "stopped"
