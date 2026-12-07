; What a program does first. Runs against a stand-in for Valve's library that
; only says what it was asked (run_steam_tests.sh), never against Steam.
If SteamRestart(1234)
	Print "restarted by Steam"
	End
EndIf
If Instr(CommandLine(), "own") Then Print "init " + SteamInit(480) Else Print "init " + SteamInit()
