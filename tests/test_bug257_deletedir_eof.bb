; BUG-257: DeleteDir entfernt wie im Original (RemoveDirectory) nur leere
; Ordner; ein voller bleibt samt Inhalt, eine Datei ebenso (gemessen 2026-12-14).
; BUG-258: Eof direkt nach dem Schreiben meldet am Ende 1 wie im Original, und
; Lesen nach Schreiben ohne SeekFile liest das naechste Byte. (Das Original
; liefert dabei Zufaelliges aus seinem Puffer; das bilden wir nicht nach.)
CreateDir "__bug257"
w = WriteFile("__bug257\a.txt") : WriteLine w, "x" : CloseFile w
DeleteDir "__bug257"
Print "voll: " + FileType("__bug257") + " " + FileType("__bug257\a.txt")
DeleteDir "__bug257\a.txt"
Print "datei: " + FileType("__bug257\a.txt")
DeleteFile "__bug257\a.txt"
DeleteDir "__bug257"
Print "geleert: " + FileType("__bug257")
w = WriteFile("__bug258.bin") : WriteByte w, 1
Print "eof nach schreiben: " + Eof(w)
WriteByte w, 2 : CloseFile w
Print "groesse: " + FileSize("__bug258.bin")
w = WriteFile("__bug258.bin") : For i = 1 To 6 : WriteByte w, i : Next : CloseFile w
o = OpenFile("__bug258.bin")
WriteByte o, 9
r1 = ReadByte(o)
WriteByte o, 8
r2 = ReadByte(o)
Print "lesen nach schreiben: " + r1 + " " + r2 + " pos " + FilePos(o)
SeekFile o, 6 : WriteByte o, 7
Print "eof am ende: " + Eof(o)
CloseFile o
r = ReadFile("__bug258.bin") : s$ = ""
While Not Eof(r) : s = s + ReadByte(r) + " " : Wend
CloseFile r
Print "datei: " + s
DeleteFile "__bug258.bin"
