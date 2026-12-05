; Konsolen-Benchmark fuer das Speed-Update (SPEED.md, Paket S0).
; Misst Befehle, die ein Programm in heissen Schleifen ruft, ohne Fenster.
; Jeder Teil gibt seine Zeit in Millisekunden aus; die Pruefsumme verhindert,
; dass g++ eine Schleife als wirkungslos wegoptimiert.

Type TNode
	Field x
	Field y#
	Field s$
End Type

Global check = 0
Dim arr(100000)

Function TimeStrings()
	Local t = MilliSecs()
	Local i, s$, n = 0
	For i = 1 To 1600000
		s$ = "Wert " + Str(i)
		s$ = Left(s$, 6) + Mid(s$, 3, 2) + Right(s$, 2)
		n = n + Len(s$) + Instr(s$, "e") + Asc(s$)
		s$ = Upper(s$) + Lower(s$)
		n = n + Len(Trim(" " + s$ + " "))
	Next
	check = check + n
	Return MilliSecs() - t
End Function

Function TimeMath()
	Local t = MilliSecs()
	Local i, f# = 0.0
	For i = 1 To 2000000
		f# = f# + Sin(i) * Cos(i * 0.5) + Sqr(i) * 0.001 + Abs(-i Mod 7)
		f# = f# + ATan2(i, 3) * 0.0001 + Float(Int(f#) Mod 13)
	Next
	check = check + Int(f#) Mod 1000
	Return MilliSecs() - t
End Function

Function TimeTypes()
	Local t = MilliSecs()
	Local r, i, n = 0, o.TNode
	For r = 1 To 200
		For i = 1 To 20000
			o = New TNode
			o\x = i
			o\y# = i * 0.5
		Next
		For o = Each TNode
			n = n + o\x + Int(o\y#)
		Next
		For o = Each TNode
			If o\x Mod 2 = 0 Then Delete o
		Next
		Delete Each TNode
	Next
	check = check + n Mod 1000
	Return MilliSecs() - t
End Function

Function TimeBanks()
	Local t = MilliSecs()
	Local b = CreateBank(65536)
	Local r, i, n = 0
	For r = 1 To 1200
		For i = 0 To 65532 Step 4
			PokeInt b, i, i + r
		Next
		For i = 0 To 65532 Step 4
			n = n + PeekInt(b, i)
		Next
		For i = 0 To 65535
			PokeByte b, i, PeekByte(b, i) + 1
		Next
	Next
	FreeBank b
	check = check + n Mod 1000
	Return MilliSecs() - t
End Function

Function TimeArrays()
	Local t = MilliSecs()
	Local r, i, n = 0
	For r = 1 To 4000
		For i = 0 To 100000
			arr(i) = arr(i) + i Xor r
		Next
		For i = 1 To 100000
			n = n + (arr(i) And 255) - (arr(i - 1) Shr 3)
		Next
	Next
	check = check + n Mod 1000
	Return MilliSecs() - t
End Function

Local ts = TimeStrings()
Local tm = TimeMath()
Local tt = TimeTypes()
Local tb = TimeBanks()
Local ta = TimeArrays()
Print "strings " + ts
Print "math " + tm
Print "types " + tt
Print "banks " + tb
Print "arrays " + ta
Print "total " + (ts + tm + tt + tb + ta)
Print "check " + check
