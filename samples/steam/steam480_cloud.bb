; steam480_cloud.bb - saved games in the Steam cloud, test app 480 ("Spacewar")
;
; Writes a small save file, copies it into the cloud, deletes it on the
; computer and gets it back. Then the same with a bank, without a file.
; Cleans up after itself. The test app has room for only 4096 bytes.
;
; If your game just writes its save files into one folder, you do not need
; these commands: "Auto-Cloud" in the Steamworks settings does it without code.

Const SAVE$ = "bltznxt_save.txt"
Const BANKFILE$ = "bltznxt_bank.dat"

If Not SteamInit(480)
	Print "Steam not available: " + SteamInitError()
	End
EndIf

Print "cloud enabled " + SteamCloudEnabled()
Print "space " + SteamCloudTotal() + " bytes, free " + SteamCloudFree()
Print "files " + SteamCloudCount()
For i = 0 To SteamCloudCount() - 1
	Print "  " + SteamCloudName(i) + ", " + SteamCloudSize(SteamCloudName(i)) + " bytes"
Next

If SteamCloudExists(SAVE) Or SteamCloudExists(BANKFILE) Or FileType(SAVE) <> 0
	Print "The test files already exist, nothing changed"
	End
EndIf

; --- a file ---
f = WriteFile(SAVE)
WriteLine f, "level 7"
WriteLine f, "score 12345"
CloseFile f

Print "save " + SteamCloudSave(SAVE)
DeleteFile SAVE
Print "in the cloud " + SteamCloudExists(SAVE) + ", on the computer " + (FileType(SAVE) = 1)
Print "load " + SteamCloudLoad(SAVE)
f = ReadFile(SAVE)
If f
	Print "read: " + ReadLine(f) + ", " + ReadLine(f)
	CloseFile f
EndIf
DeleteFile SAVE
Print "delete " + SteamCloudDelete(SAVE)
Print "load a missing file " + SteamCloudLoad(SAVE)

; --- a bank ---
b = CreateBank(8)
PokeInt b, 0, 42
PokeFloat b, 4, 1.5
Print "write bank " + SteamCloudWriteBank(BANKFILE, b)
FreeBank b
b = SteamCloudReadBank(BANKFILE)
If b
	Print "bank of " + BankSize(b) + " bytes: " + PeekInt(b, 0) + ", " + PeekFloat(b, 4)
	FreeBank b
EndIf
Print "delete " + SteamCloudDelete(BANKFILE)
Print "read a missing bank " + SteamCloudReadBank(BANKFILE)

Print "files " + SteamCloudCount()
Print "done"
End
