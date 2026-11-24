; Kommt, legt B1 an und loescht ihn gleich wieder, dann geht er
Include "../common.bb"
Print "join " + JoinNetGame("gone", LoUrl() + ":28960")
b1 = CreateNetPlayer("B1")
Delay 300
DeleteNetPlayer b1
Delay 300
StopNetGame
Print "stopped"
