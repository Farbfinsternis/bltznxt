; Host, der nie geht: der Testlauf beendet den Prozess hart
NetGameApp "mpunch"
NetGamePort 28980
HostNetGame("mpunch")
h1 = CreateNetPlayer("H1")
While True
	While RecvNetMsg() : Wend
	Delay 5
Wend
