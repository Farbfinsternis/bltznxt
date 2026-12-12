; Zwei Prozesse, mit test_friendlyfire_netz.ps1 ausfuehren.
Include "../samples/friendlyfire/karte.bb"
Include "../samples/friendlyfire/spieler.bb"
Include "../samples/friendlyfire/effekte.bb"
Include "../samples/friendlyfire/ziele.bb"
Include "../samples/friendlyfire/waffen.bb"
Include "../samples/friendlyfire/klang.bb"
Include "../samples/friendlyfire/items.bb"
Include "../samples/friendlyfire/anzeige.bb"
Include "../samples/friendlyfire/runde.bb"
Include "../samples/friendlyfire/menue.bb"
Include "../samples/friendlyfire/figuren.bb"
Include "../samples/friendlyfire/netz.bb"

rolle$=Trim(CommandLine())
If rolle="" Then End
Graphics3D 320,240,0,2
SetBuffer BackBuffer()
SeedRnd 17
Menue_Karten_Suchen()
p.Spieler=Spieler_Neu(0,1,0,0)
Effekte_Laden()
Waffen_Laden(p,"daten")
Anzeige_Laden(p)
Spiel_Port=28783
Spiel_Name=rolle
If rolle="host" Or rolle="slots"
	Spiel_Modus=SM_HOST
	Runde_Starten(p,"arena2.glb")
Else
	Spiel_Modus=SM_CLIENT
	Spiel_Adresse="127.0.0.1"
	Runde_Starten(p,"arena.glb")
EndIf
If Not Netz_Starten(p) Then Print "Fehler "+Netz_Fehler : End
Print "start "+rolle+" "+nt_ich+" "+rd_karte
If rolle="slots"
	; Sieben weitere LAN-Endpunkte. Der achte Gast bekommt eine Absage.
	Dim sock(8)
	ok=True
	For i=1 To 8
		sock(i)=CreateUDPStream()
		WriteInt sock(i),NT_MAGIC : WriteByte sock(i),1 : WriteInt sock(i),i
		For k=1 To 16
			WriteByte sock(i),64+i
		Next
		SendUDPMsg sock(i),2130706433,Spiel_Port
		Delay 5
		Nt_Empfang(p)
		UDPTimeouts 300
		ip=RecvUDPMsg(sock(i))
		UDPTimeouts 0
		If ip=0 Then ok=False
		magic=ReadInt(sock(i)) : art=ReadByte(sock(i)) : token=ReadInt(sock(i))
		If magic<>NT_MAGIC Or token<>i Then ok=False
		If i<8
			If art<>2 Or ReadByte(sock(i))<>i+1 Then ok=False
		Else
			If art<>6 Then ok=False
		EndIf
	Next
	For i=1 To 6
		Netz_Takt(p,0,0,False,False)
	Next
	For i=1 To 8
		CloseUDPStream sock(i)
	Next
	Netz_Beenden()
	If ok And (First Teilnehmer=Null) And (First Figur=Null) Then Print "PASS slots"
	End
EndIf
startzeit=MilliSecs()
verbunden=0 : bewegt=False : gesehen=False : punkte=False : neu=False
While MilliSecs()-startzeit<12000
	If Not nt_host Then Spieler_Schauen(p,-p\gier,-p\nick)
	Netz_Takt(p,(Not nt_host) And verbunden>155,0,False,(Not nt_host) And verbunden>=30 And verbunden<60)
	If Netz_Fehler<>"" Then Print Netz_Fehler : Exit
	If nt_slot(2)<>Null And nt_slot(1)<>Null
		verbunden=verbunden+1
		gast.Teilnehmer=nt_slot(2)
		If nt_host
			If verbunden=75 Then Print "signal "+gast\schuss+" hp "+p\leben+" score "+gast\punkte
			If gast\folge>0 And gast\vor<>0 Then bewegt=True
			If verbunden>=20 And verbunden<85 And (Not p\tot)
				; Freier Raum ueber der Karte. Nur die echte Clienteingabe kann punkten.
				Spieler_Setzen(p,0,30,3,180)
				Spieler_Setzen(gast\p,0,30,0,0)
				p\leben=5 : p\panzer=0
			EndIf
		Else
			If nt_letztes>0 Then bewegt=True
		EndIf
		If gast\punkte=1 Then punkte=True
		If nt_slot(1)\lebenNr>=2 Then neu=True
		If First Figur<>Null Then gesehen=True
		If verbunden>=235 And (Not nt_host) Then Exit
	ElseIf nt_host And verbunden>0
		Exit
	EndIf
	If verbunden Mod 15=0 Then RenderWorld : Netz_Bild(p) : Flip False
	Delay 15
Wend
Print "takte "+verbunden+" signal "+bewegt+" figur "+gesehen+" punkte "+punkte+" neu "+neu
Netz_Beenden()
If bewegt And gesehen And punkte And neu And rd_karte="arena2.glb" And (First Figur=Null) And (First Teilnehmer=Null) And (Not Netz_Aktiv()) Then Print "PASS "+rolle
End
