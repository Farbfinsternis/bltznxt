; BUG-256: Blitz3D laedt beliebig viele Klaenge und gibt 100 Kanaelen
; zugleich eine Nummer (gemessen 2026-12-14). BLTZNXT schaffte 63 Klaenge
; und 31 Kanaele.
geladen = 0
For i = 1 To 300
	If LoadSound("tests/assets/klang_gleich.wav") Then geladen = geladen + 1
Next
Print "geladen: " + geladen
s = LoadSound("tests/assets/klang_gleich.wav")
Dim ch(100)
kanaele = 0
For i = 1 To 100
	ch(i) = PlaySound(s)
	If ch(i) Then ChannelVolume ch(i), 0 : kanaele = kanaele + 1
Next
Print "kanaele: " + kanaele
verschieden = 1
For i = 1 To 99
	For j = i + 1 To 100
		If ch(i) = ch(j) Then verschieden = 0
	Next
Next
Print "verschieden: " + verschieden
For i = 1 To 100 : StopChannel ch(i) : Next
Print "nach stop: " + ChannelPlaying(ch(50))
