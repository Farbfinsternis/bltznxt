; Host fuer gone_names (BUG-240): nimmt nur an
Include "../common.bb"
NetGamePort 28960
Print "host " + HostNetGame("gone")
h1 = CreateNetPlayer("H1")
t = MilliSecs() + 7000
While MilliSecs() < t
	While RecvNetMsg()
	Wend
	Delay 5
Wend
StopNetGame
Print "stopped"
