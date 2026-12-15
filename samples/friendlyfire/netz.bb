; Friendly Fire - LAN und direkte IPv4. Der Host simuliert 60 Takte/s.
; Datagramme: Kennung, Typ, Sitzungsnummer, dann feste Felder.
; 1 Anmeldung, 2 Zusage, 3 Eingabe, 4 Weltbild, 5 Ende, 6 voll.
; Nur der Host bestimmt Positionen, Punkte, Inventar und Karte.


Const NT_MAGIC = $46463032, NT_MAX = 8, NT_BILDSCHRITT = 3
Global Netz_Fehler$, nt_udp, nt_host, nt_ich, nt_ip, nt_port, nt_token
Global nt_tick, nt_letztes, nt_zeit, nt_geladen, nt_karte$, nt_sprung
Global nt_spieler.Spieler
; Vorhersage nach der Eingabe mit derselben Nummer wie das Server-Echo.
Dim nt_hist(63), nt_pos#(63,5)
Global nt_echo
Type BildEffekt
	Field art,x#,y#,z#,ex#,ey#,ez#
End Type

Function Nt_Merken(art,x#,y#,z#,ex#,ey#,ez#)
	b.BildEffekt=New BildEffekt
	b\art=art : b\x=x : b\y=y : b\z=z : b\ex=ex : b\ey=ey : b\ez=ez
End Function



Type Teilnehmer
	Field nr, ip, port, token, zeit, folge, name$
	Field p.Spieler, f.Figur
	Field vor, seit, sprung, taste, abzug, wahl, aktiv, warte
	Field punkte, tod, schuss, lebenNr
	Field x#, y#, z#, g#, n#, tempo#, boden, rest
End Type
Dim nt_slot.Teilnehmer(NT_MAX)
Dim nt_mun(NT_MAX,3), nt_hat(NT_MAX,3)
Type Kugel
	Field e, von, dx#, dy#, dz#, dauer
End Type

Function Nt_Abgleich(p.Spieler,t.Teilnehmer,folge,vx#,vy#,vz#)
	If folge<=nt_echo Or folge>nt_tick Then Return
	i=folge Mod 64
	nt_echo=folge
	If nt_hist(i)<>folge Then Return
	dx#=t\x-nt_pos(i,0) : dy#=t\y-nt_pos(i,1) : dz#=t\z-nt_pos(i,2)
	If dx*dx+dy*dy+dz*dz>4
		PositionEntity p\koerper,t\x,t\y,t\z
		ResetEntity p\koerper
		p\vx=vx : p\vy=vy : p\vz=vz : p\boden=t\boden
		nt_echo=nt_tick-1
		Return
	EndIf
	dx=dx*0.35 : dy=dy*0.35 : dz=dz*0.35
	TranslateEntity p\koerper,dx,dy,dz
	ax#=(vx-nt_pos(i,3))*0.5 : ay#=(vy-nt_pos(i,4))*0.5 : az#=(vz-nt_pos(i,5))*0.5
	p\vx=p\vx+ax : p\vy=p\vy+ay : p\vz=p\vz+az
	If p\vy>1 Then p\boden=False
	; Spaetere Vorhersagen um denselben Fehler korrigieren.
	For k=folge+1 To nt_tick-1
		j=k Mod 64
		nt_pos(j,0)=nt_pos(j,0)+dx : nt_pos(j,1)=nt_pos(j,1)+dy : nt_pos(j,2)=nt_pos(j,2)+dz
		nt_pos(j,3)=nt_pos(j,3)+ax : nt_pos(j,4)=nt_pos(j,4)+ay : nt_pos(j,5)=nt_pos(j,5)+az
	Next
End Function

Function Netz_Aktiv()
	Return nt_udp <> 0
End Function

Function Nt_Kopf(art, kennung)
	WriteInt nt_udp, NT_MAGIC
	WriteByte nt_udp, art
	WriteInt nt_udp, kennung
End Function

Function Nt_Text(s$, breite)
	For i=1 To breite
		z=32
		If i<=Len(s) Then z=Asc(Mid(s,i,1))
		WriteByte nt_udp,z
	Next
End Function

Function Nt_Lesen$(breite)
	s$=""
	For i=1 To breite
		z=ReadByte(nt_udp)
		If z>=32 And z<>127 Then s=s+Chr(z)
	Next
	Return Trim(s)
End Function

Function Nt_Neu.Teilnehmer(nr,name$)
	t.Teilnehmer=New Teilnehmer
	nt_slot(nr)=t
	t\nr=nr : t\name=name : t\zeit=MilliSecs()
	If t\name="" Then t\name="Spieler "+nr
	If nr=nt_ich
		t\p=nt_spieler
	Else
		t\f=Figur_Neu(80+(nr*73 Mod 170),80+(nr*47 Mod 170),80+(nr*109 Mod 170),t\name)
		; Nur die Welt nimmt an der Boden- und Sichtpruefung teil.
		Nt_Dekor(t\f\ent)
		If nt_host
			t\p=Spieler_Neu(0,0,0,0)
			CameraProjMode t\p\kamera,0
		EndIf
	EndIf
	If nt_host Then Nt_Startpunkt(t)
	Return t
End Function

Function Nt_Dekor(e)
	EntityPickMode e,0
	For i=1 To CountChildren(e)
		Nt_Dekor(GetChild(e,i))
	Next
End Function

Function Nt_Weg(t.Teilnehmer)
	If t\f<>Null Then Figur_Weg(t\f)
	If t\p<>Null
		If t\p<>nt_spieler Then FreeEntity t\p\koerper : Delete t\p
	EndIf
	nt_slot(t\nr)=Null
	Delete t
End Function

Function Nt_Startpunkt(t.Teilnehmer)
	; Waehle den groessten Abstand zum jeweils naechsten Mitspieler.
	best#=-1
	sx#=rd_sx : sy#=rd_sy : sz#=rd_sz : sg#=rd_sg
	For i=0 To karte_spawns-1
		e=karte_spawn_e(i)
		d#=1000000
		For u.Teilnehmer=Each Teilnehmer
			If u<>t
				If Not u\p\tot
					dist#=EntityDistance(e,u\p\koerper)
					If dist<d Then d=dist
				EndIf
			EndIf
		Next
		If d>best
			best=d
			sx=EntityX(e,True) : sy=EntityY(e,True) : sz=EntityZ(e,True) : sg=EntityYaw(e,True)
		EndIf
	Next
	If karte_spawns<2 And t\nr>1
		sx=sx+Sin(t\nr*45)*1.6 : sz=sz+Cos(t\nr*45)*1.6
	EndIf
	Spieler_Setzen(t\p,sx,sy,sz,sg)
	Spieler_Beleben(t\p)
	t\lebenNr=t\lebenNr+1 : t\tod=0 : t\warte=W_HEBEN
	t\aktiv=W_MG : t\wahl=W_MG
	For i=1 To 3
		nt_hat(t\nr,i)=False : nt_mun(t\nr,i)=0
	Next
	nt_hat(t\nr,W_MG)=True : nt_mun(t\nr,W_MG)=W_START
	If t\nr=nt_ich Then Waffen_Neu(t\p)
End Function

Function Nt_Anmelden(ip,port,token)
	name$=Nt_Lesen(16)
	frei=0
	For i=2 To NT_MAX
		t.Teilnehmer=nt_slot(i)
		If t=Null
			If frei=0 Then frei=i
		ElseIf t\ip=ip And t\port=port
			If t\token<>token Then Nt_Weg(t)
			frei=i : Exit
		EndIf
	Next
	If frei=0
		Nt_Kopf(6,token)
	Else
		t=nt_slot(frei)
		If t=Null Then t=Nt_Neu(frei,name)
		t\ip=ip : t\port=port : t\token=token
		Nt_Kopf(2,token)
		WriteByte nt_udp,frei
		Nt_Text(rd_karte,64)
	EndIf
	SendUDPMsg nt_udp,ip,port
End Function

Function Nt_Verbindung()
	If CountHostIPs(Spiel_Adresse)<1 Then Netz_Fehler="Adresse unbekannt" : Return False
	nt_ip=HostIP(1) : nt_port=Spiel_Port
	nt_token=Rand(1,1000000000) Xor MilliSecs()
	start=MilliSecs() : senden=-1
	While MilliSecs()-start<4500
		If MilliSecs()-start>senden
			Nt_Kopf(1,nt_token)
			Nt_Text(Spiel_Name,16)
			SendUDPMsg nt_udp,nt_ip,nt_port
			senden=MilliSecs()-start+250
		EndIf
		ip=RecvUDPMsg(nt_udp)
		If ip=nt_ip And UDPMsgPort(nt_udp)=nt_port And ReadAvail(nt_udp)>=9
			magic=ReadInt(nt_udp) : art=ReadByte(nt_udp) : token=ReadInt(nt_udp)
			If magic=NT_MAGIC And token=nt_token
				If art=6 Then Netz_Fehler="Spiel ist voll" : Return False
				If art=2 And ReadAvail(nt_udp)=65
					nt_ich=ReadByte(nt_udp)
					If nt_ich<2 Or nt_ich>NT_MAX Then Return False
					index=Menue_Karten_Index(Nt_Lesen(64))
					If index=0 Then Netz_Fehler="Karte des Hosts fehlt" : Return False
					nt_karte=mn_karten(index)
					Return True
				EndIf
			EndIf
		EndIf
		If KeyHit(1) Then Netz_Fehler="Abgebrochen" : Return False
		Delay 5
	Wend
	Netz_Fehler="Host antwortet nicht"
	Return False
End Function

Function Netz_Starten(p.Spieler)
	Netz_Beenden()
	Netz_Fehler="" : nt_ich=1 : nt_host=(Spiel_Modus=SM_HOST)
	nt_tick=0 : nt_echo=0 : nt_letztes=0 : nt_sprung=0 : nt_spieler=p
	If nt_geladen=False Then Figuren_Laden("daten") : nt_geladen=True
	UDPTimeouts 0
	If nt_host
		If Len(rd_karte)>64 Then Netz_Fehler="Kartenname zu lang" : Return False
		nt_udp=CreateUDPStream(Spiel_Port)
	Else
		nt_udp=CreateUDPStream()
	EndIf
	If nt_udp=0 Then Netz_Fehler="UDP-Port nicht verfuegbar" : Return False
	If Not nt_host
		If Not Nt_Verbindung() Then CloseUDPStream nt_udp : nt_udp=0 : Return False
		If rd_karte<>nt_karte Then Runde_Starten(p,nt_karte)
	EndIf
	For z.Ziel=Each Ziel
		FreeEntity z\ent : Delete z
	Next
	Nt_Neu(nt_ich,Spiel_Name)
	nt_zeit=MilliSecs()
	Return True
End Function

Function Netz_Beenden()
	If nt_udp=0 Then Return
	If nt_host
		For t.Teilnehmer=Each Teilnehmer
			If t\nr<>nt_ich
				Nt_Kopf(5,t\token)
				SendUDPMsg nt_udp,t\ip,t\port
			EndIf
		Next
	Else
		Nt_Kopf(5,nt_token)
		SendUDPMsg nt_udp,nt_ip,nt_port
	EndIf
	CloseUDPStream nt_udp : nt_udp=0
	For t.Teilnehmer=Each Teilnehmer
		Nt_Weg(t)
	Next
	For q.Kugel=Each Kugel
		FreeEntity q\e : Delete q
	Next
	Delete Each BildEffekt
	nt_spieler=Null
End Function

; Eigene Eingaben mit laufender Nummer. Spruenge als Zaehler, damit
; der Verlust eines einzelnen Pakets keinen Sprung verschluckt.
Function Nt_Eingabe(p.Spieler,vor,seit,sprung,abzug)
	If sprung Then nt_sprung=(nt_sprung+1) Mod 256
	Nt_Kopf(3,nt_token)
	WriteInt nt_udp,nt_tick
	WriteInt nt_udp,Int((p\gier Mod 360.0)*100)
	WriteInt nt_udp,Int(p\nick*100)
	WriteByte nt_udp,vor+1 : WriteByte nt_udp,seit+1
	WriteByte nt_udp,nt_sprung : WriteByte nt_udp,abzug
	WriteByte nt_udp,w_wunsch
	SendUDPMsg nt_udp,nt_ip,nt_port
End Function

Function Nt_HostPaket(art,ip,port,token)
	If art=1 And ReadAvail(nt_udp)=16 Then Nt_Anmelden(ip,port,token) : Return
	For t.Teilnehmer=Each Teilnehmer
		If t\ip=ip And t\port=port And t\token=token And t\nr<>nt_ich
			If art=5 Then Nt_Weg(t) : Return
			If art<>3 Or ReadAvail(nt_udp)<>17 Then Return
			nr=ReadInt(nt_udp)
			If nr<=t\folge Then Return
			g=ReadInt(nt_udp) : n=ReadInt(nt_udp)
			v=ReadByte(nt_udp)-1 : s=ReadByte(nt_udp)-1
			j=ReadByte(nt_udp) : a=ReadByte(nt_udp) : w=ReadByte(nt_udp)
			If g< -36000 Or g>36000 Or n< -8900 Or n>8900 Or v>1 Or s>1 Or w<1 Or w>3 Then Return
			t\zeit=MilliSecs() : t\folge=nr
			t\vor=v : t\seit=s : t\abzug=(a<>0) : t\wahl=w
			If t\taste<>j Then t\sprung=True
			t\taste=j
			p.Spieler=t\p
			Spieler_Schauen(p,g/100.0-p\gier,n/100.0-p\nick)
			Return
		EndIf
	Next
End Function

Function Nt_Zahl(wert#)
	WriteInt nt_udp,Int(wert*1000)
End Function

Function Nt_Wert#()
	Return ReadInt(nt_udp)/1000.0
End Function

Function Nt_Welt(empf.Teilnehmer)
	Nt_Kopf(4,empf\token)
	WriteInt nt_udp,nt_tick
	WriteInt nt_udp,empf\folge
	Nt_Zahl(empf\p\vx) : Nt_Zahl(empf\p\vy) : Nt_Zahl(empf\p\vz)
	For i=1 To 3
		WriteByte nt_udp,nt_hat(empf\nr,i) : WriteByte nt_udp,nt_mun(empf\nr,i)
	Next
	For t.Teilnehmer=Each Teilnehmer
		p.Spieler=t\p
		WriteByte nt_udp,t\nr : Nt_Text(t\name,16)
		Nt_Zahl(EntityX(p\koerper)) : Nt_Zahl(EntityY(p\koerper)) : Nt_Zahl(EntityZ(p\koerper))
		Nt_Zahl(p\gier Mod 360.0) : Nt_Zahl(p\nick)
		WriteShort nt_udp,p\leben+10000
		WriteByte nt_udp,p\panzer : WriteByte nt_udp,t\aktiv
		WriteInt nt_udp,t\punkte
		WriteByte nt_udp,p\boden : WriteByte nt_udp,t\schuss
		WriteByte nt_udp,t\lebenNr : WriteByte nt_udp,Int(Spieler_Tempo(p)*5)
	Next
	WriteByte nt_udp,0
	For it.Item=Each Item
		WriteByte nt_udp,(it\weg>0)
	Next
	anz=0
	For b.BildEffekt=Each BildEffekt
		If anz>=12 Then Exit
		WriteByte nt_udp,b\art
		Nt_Zahl(b\x) : Nt_Zahl(b\y) : Nt_Zahl(b\z)
		Nt_Zahl(b\ex) : Nt_Zahl(b\ey) : Nt_Zahl(b\ez)
		anz=anz+1
	Next
	WriteByte nt_udp,0
	For q.Kugel=Each Kugel
		Nt_Zahl(EntityX(q\e)) : Nt_Zahl(EntityY(q\e)) : Nt_Zahl(EntityZ(q\e))
	Next
	SendUDPMsg nt_udp,empf\ip,empf\port
End Function

Function Nt_Effekt(t.Teilnehmer)
	If t\nr=nt_ich
		e=w_muendung(w_aktiv)
		Animate w_modell(w_aktiv),3,1,W_ANIM_FEUERN
		ShowEntity w_feuer(w_aktiv) : w_feuer_zeit=4
		w_schuesse=w_schuesse+1
	Else
		e=t\f\ent
		Figur_Feuern(t\f)
	EndIf
	Select t\aktiv
	Case W_MG : Klang(kl_mg,e)
	Case W_RAIL : Klang(kl_rail,e)
	Case W_RL : Klang(kl_rl,e)
	End Select
End Function

Function Nt_Zustand(p.Spieler)
	If ReadAvail(nt_udp)<27 Then Return
	taktNr=ReadInt(nt_udp)
	If taktNr<=nt_letztes Then Return
	folge=ReadInt(nt_udp)
	vx#=Nt_Wert() : vy#=Nt_Wert() : vz#=Nt_Wert()
	For i=1 To 3
		b=ReadByte(nt_udp)
		If b And (Not w_besitz(i)) Then w_wunsch=i
		w_besitz(i)=b : w_munition(i)=ReadByte(nt_udp)
	Next
	anz=0
	Repeat
		If ReadAvail(nt_udp)<1 Then Return
		nr=ReadByte(nt_udp)
		If nr=0 Then Exit
		anz=anz+1
		If nr>NT_MAX Or anz>NT_MAX Or ReadAvail(nt_udp)<48 Then Return
		name$=Nt_Lesen(16)
		t.Teilnehmer=nt_slot(nr)
		If t=Null Then t=Nt_Neu(nr,name)
		If t\name<>name And nr<>nt_ich Then t\name=name : Figur_Name(t\f,name)
		t\folge=taktNr
		t\x=Nt_Wert() : t\y=Nt_Wert() : t\z=Nt_Wert()
		t\g=Nt_Wert() : t\n=Nt_Wert()
		hp=ReadShort(nt_udp)-10000 : ruest=ReadByte(nt_udp)
		t\aktiv=ReadByte(nt_udp)
		If t\aktiv<1 Or t\aktiv>3 Then Return
		t\punkte=ReadInt(nt_udp)
		t\boden=ReadByte(nt_udp) : schuss=ReadByte(nt_udp)
		lebenNr=ReadByte(nt_udp) : t\tempo=ReadByte(nt_udp)/5.0
		If t\schuss<>schuss And t\lebenNr<>0 Then Nt_Effekt(t)
		t\schuss=schuss
		If nr=nt_ich
			If t\lebenNr<>lebenNr
				Spieler_Setzen(p,t\x,t\y-SP_HALB,t\z,t\g)
				Waffen_Neu(p)
				p\vx=vx : p\vy=vy : p\vz=vz : p\boden=t\boden
				nt_echo=nt_tick-1
			Else
				Nt_Abgleich(p,t,folge,vx,vy,vz)
			EndIf
			If hp<p\leben-1 Or ruest<p\panzer-1 Then p\schmerz=0.6 : p\wunden=p\wunden+1
			p\leben=hp : p\panzer=ruest : p\tot=(hp<=0)
		Else
			t\rest=NT_BILDSCHRITT
			If t\lebenNr<>lebenNr Then Figur_Beleben(t\f) : t\rest=1
			If hp<=0 Then Figur_Sterben(t\f)
		EndIf
		t\lebenNr=lebenNr
	Forever
	If nt_slot(nt_ich)\folge<>taktNr Then Return
	For t.Teilnehmer=Each Teilnehmer
		If t\folge<>taktNr Then Nt_Weg(t)
	Next
	For it.Item=Each Item
		If ReadAvail(nt_udp)<1 Then Return
		it\weg=ReadByte(nt_udp)
		If it\weg Then HideEntity it\ent Else ShowEntity it\ent
	Next
	For q.Kugel=Each Kugel
		FreeEntity q\e : Delete q
	Next
	For i=0 To 12
		If ReadAvail(nt_udp)<1 Then Return
		art=ReadByte(nt_udp)
		If art=0 Then Exit
		If ReadAvail(nt_udp)<24 Then Return
		x#=Nt_Wert() : y#=Nt_Wert() : z#=Nt_Wert()
		ex#=Nt_Wert() : ey#=Nt_Wert() : ez#=Nt_Wert()
		If art=W_RL
			Effekt_Sprite(x,y,z,fx_glanz,3,255,170,60,0.6,3,1,0,0.45)
			Effekt_Klang(x,y,z,kl_explosion,1.7)
		Else
			If art=W_RAIL Then Effekt_Spur(x,y-0.1,z,ex,ey,ez,120,220,255,0.07,0.5)
			Effekt_Sprite(ex,ey,ez,fx_glanz,3,255,190,90,0.2,0.05,1,0,0.15)
		EndIf
	Next
	While ReadAvail(nt_udp)>=12
		x#=Nt_Wert() : y#=Nt_Wert() : z#=Nt_Wert()
		Nt_Kugel(x,y,z)
		If ReadAvail(nt_udp)>600 Then Return
	Wend
	nt_letztes=taktNr : nt_zeit=MilliSecs()
End Function

Function Nt_Empfang(p.Spieler)
	For i=1 To 64
		ip=RecvUDPMsg(nt_udp)
		If ip=0 Then Return
		port=UDPMsgPort(nt_udp)
		If ReadAvail(nt_udp)>=9
			If ReadInt(nt_udp)=NT_MAGIC
				art=ReadByte(nt_udp) : token=ReadInt(nt_udp)
				If nt_host
					Nt_HostPaket(art,ip,port,token)
				ElseIf ip=nt_ip And port=nt_port And token=nt_token
					If art=4 Then Nt_Zustand(p)
					If art=5 Then Netz_Fehler="Host hat die Runde beendet" : Return
				EndIf
			EndIf
		EndIf
	Next
End Function

; Schnitt mit den Spielerkapseln bis zur ersten Wand. EntityPickMode 1
; benutzt nur einen Radius und trifft sonst auf Augenhoehe nicht.
Function Nt_Treffer.Teilnehmer(von,x#,y#,z#,dx#,dy#,dz#)
	grenze#=1.0
	If LinePick(x,y,z,dx,dy,dz) Then grenze=PickedTime()
	treffer.Teilnehmer=Null
	For t.Teilnehmer=Each Teilnehmer
		If t\nr<>von And (Not t\p\tot)
			k=t\p\koerper
			ax#=x-EntityX(k) : az#=z-EntityZ(k)
			; Drei ueberlappende Kugeln entlang der senkrechten Achse.
			a#=dx*dx+dy*dy+dz*dz
			For h=-1 To 1
				ay#=y-EntityY(k)-h*(SP_HALB-SP_RADIUS)
				b#=ax*dx+ay*dy+az*dz
				c#=ax*ax+ay*ay+az*az-SP_RADIUS*SP_RADIUS
				d#=b*b-a*c
				If d>=0 And a>0
					zeit#=(-b-Sqr(d))/a
					If c<=0 Then zeit=0
					If zeit>=0 And zeit<grenze Then grenze=zeit : treffer=t
				EndIf
			Next
		EndIf
	Next
	w_ex=x+dx*grenze : w_ey=y+dy*grenze : w_ez=z+dz*grenze
	Return treffer
End Function

Function Nt_Punkte(t.Teilnehmer,von,schaden)
	If t\p\tot Then Return
	Spieler_Schaden(t\p,schaden)
	If t\p\tot
		If t\nr=von
			t\punkte=t\punkte-1
		ElseIf von>0
			If nt_slot(von)<>Null Then nt_slot(von)\punkte=nt_slot(von)\punkte+1
		EndIf
	EndIf
End Function

Function Nt_Kugel.Kugel(x#,y#,z#)
	q.Kugel=New Kugel
	q\e=CreateSprite()
	EntityTexture q\e,fx_glanz
	EntityBlend q\e,3
	EntityFX q\e,9
	EntityColor q\e,255,190,100
	ScaleSprite q\e,0.22,0.22
	PositionEntity q\e,x,y,z
	Return q
End Function

Function Nt_Flug()
	For q.Kugel=Each Kugel
		x#=EntityX(q\e) : y#=EntityY(q\e) : z#=EntityZ(q\e)
		u.Teilnehmer=Nt_Treffer(q\von,x,y,z,q\dx,q\dy,q\dz)
		q\dauer=q\dauer-1
		If u<>Null Or q\dauer<=0 Or Abs(w_ex-x-q\dx)+Abs(w_ey-y-q\dy)+Abs(w_ez-z-q\dz)>0.001
			x=w_ex-q\dx*0.05 : y=w_ey-q\dy*0.05 : z=w_ez-q\dz*0.05
			For t.Teilnehmer=Each Teilnehmer
				p.Spieler=t\p
				dx#=EntityX(p\koerper)-x : dy#=EntityY(p\koerper)-y : dz#=EntityZ(p\koerper)-z
				d#=Sqr(dx*dx+dy*dy+dz*dz)
				If d<RK_RADIUS And (Not p\tot)
					If Waffe_Frei(x,y,z,x+dx,y+dy,z+dz)
						k#=RK_FLAECHE*(1-d/RK_RADIUS)
						If t=u Then k=RK_SCHADEN
						f#=k*W_STOSS/(d+0.2)
						Spieler_Stoss(p,dx*f,(dy+0.77)*f,dz*f)
						If t\nr=q\von Then k=k*0.5
						Nt_Punkte(t,q\von,Int(k))
					EndIf
				EndIf
			Next
			Effekt_Sprite(x,y,z,fx_glanz,3,255,170,60,0.6,3,1,0,0.45)
			Effekt_Klang(x,y,z,kl_explosion,1.7)
			Nt_Merken(W_RL,x,y,z,0,0,0)
			FreeEntity q\e : Delete q
		Else
			TranslateEntity q\e,q\dx,q\dy,q\dz
		EndIf
	Next
End Function

Function Nt_Aktion(t.Teilnehmer)
	p.Spieler=t\p
	If t\warte>0 Then t\warte=t\warte-1
	If t\warte>0 Or p\tot Then Return
	If t\wahl<>t\aktiv And nt_hat(t\nr,t\wahl)
		t\aktiv=t\wahl : t\warte=W_SENKEN+W_HEBEN
		Return
	EndIf
	If Not t\abzug Then Return
	If nt_mun(t\nr,t\aktiv)<=0
		If t\nr=nt_ich Then Waffe_Blaettern(1)
		Return
	EndIf
	nt_mun(t\nr,t\aktiv)=nt_mun(t\nr,t\aktiv)-1
	t\warte=w_takt(t\aktiv) : t\schuss=(t\schuss+1) Mod 256
	Nt_Effekt(t)
	x#=EntityX(p\kamera,True) : y#=EntityY(p\kamera,True) : z#=EntityZ(p\kamera,True)
	s#=0 : If t\aktiv=W_MG Then s=MG_STREU
	TFormVector Rnd(-s,s),Rnd(-s,s),1,p\kamera,0
	dx#=TFormedX() : dy#=TFormedY() : dz#=TFormedZ()
	If t\aktiv=W_RL
		q.Kugel=Nt_Kugel(x,y,z)
		q\von=t\nr : q\dauer=Int(RK_LEBEN*60)
		q\dx=dx*RK_TEMPO*TAKT : q\dy=dy*RK_TEMPO*TAKT : q\dz=dz*RK_TEMPO*TAKT
	Else
		u.Teilnehmer=Nt_Treffer(t\nr,x,y,z,dx*W_WEITE,dy*W_WEITE,dz*W_WEITE)
		Nt_Merken(t\aktiv,x,y,z,w_ex,w_ey,w_ez)
		schaden=MG_SCHADEN
		If t\aktiv=W_RAIL
			schaden=RAIL_SCHADEN
			Effekt_Spur(x,y-0.1,z,w_ex,w_ey,w_ez,120,220,255,0.07,0.5)
		EndIf
		If u<>Null Then Nt_Punkte(u,t\nr,schaden)
		Effekt_Sprite(w_ex,w_ey,w_ez,fx_glanz,3,255,190,90,0.2,0.05,1,0,0.15)
	EndIf
End Function

Function Nt_Items()
	If it_meldung_zeit>0 Then it_meldung_zeit=it_meldung_zeit-TAKT
	For it.Item=Each Item
		it\phase=it\phase+TAKT
		If nt_host And it\weg>0
			it\weg=it\weg-1
			If it\weg=0 Then ShowEntity it\ent
		EndIf
		If it\weg=0
			PositionEntity it\ent,it\x,it\y+0.1*Sin(it\phase*150),it\z
			RotateEntity it\ent,0,it\phase*90,0
			If nt_host
				For t.Teilnehmer=Each Teilnehmer
					p.Spieler=t\p
					If Not p\tot And Item_Beruehrt(p,it)
						i=it\nr : ok=False
						Select it\art
						Case IT_WAFFE,IT_MUNITION
							m=nt_mun(t\nr,i)
							If it\art=IT_WAFFE
								nt_hat(t\nr,i)=True
								If m<it\menge Then m=it\menge Else m=m+1
								ok=True
							ElseIf m<W_VOLL
								m=m+it\menge : ok=True
							EndIf
							If m>W_VOLL Then m=W_VOLL
							nt_mun(t\nr,i)=m
						Case IT_RUESTUNG
							If p\panzer<200 Then p\panzer=p\panzer+it\menge : ok=True
							If p\panzer>200 Then p\panzer=200
						Case IT_GESUNDHEIT
							grenze=100 : If it\menge>=100 Then grenze=200
							If p\leben<grenze
								p\leben=p\leben+it\menge : ok=True
								If p\leben>grenze Then p\leben=grenze
							EndIf
						End Select
						If ok
							it\weg=Int(it\wieder*60) : HideEntity it\ent
							Klang(kl_nehmen,p\kamera)
							Exit
						EndIf
					EndIf
				Next
			EndIf
		EndIf
	Next
End Function

Function Nt_Figuren()
	For t.Teilnehmer=Each Teilnehmer
		If t\f<>Null
			f.Figur=t\f
			If nt_host
				p.Spieler=t\p
				If p\tot And f\lebt Then Figur_Sterben(f)
				If Not p\tot And (Not f\lebt) Then Figur_Beleben(f)
				Figur_Setzen(f,EntityX(p\koerper),EntityY(p\koerper)-SP_HALB,EntityZ(p\koerper),p\gier,p\nick)
				t\tempo=Spieler_Tempo(p) : t\boden=p\boden
			ElseIf t\rest>0
				a#=1.0/t\rest : t\rest=t\rest-1
				dg#=t\g-f\gier
				While dg>180 : dg=dg-360 : Wend
				While dg< -180 : dg=dg+360 : Wend
				Figur_Setzen(f,f\x+(t\x-f\x)*a,f\y+(t\y-SP_HALB-f\y)*a,f\z+(t\z-f\z)*a,f\gier+dg*a,f\nick+(t\n-f\nick)*a)
			EndIf
			If t\aktiv<>f\waffe Then Figur_Waffe(f,t\aktiv)
			Figur_Takt(f,t\tempo,t\boden)
		EndIf
	Next
End Function

Function Netz_Takt(p.Spieler,vor#,seit#,springen,abzug)
	If nt_udp=0 Or Netz_Fehler<>"" Then Return
	nt_tick=nt_tick+1
	Nt_Empfang(p)
	If nt_host
		mein.Teilnehmer=nt_slot(nt_ich)
		mein\vor=vor : mein\seit=seit : mein\sprung=springen
		mein\abzug=abzug : mein\wahl=w_wunsch
		For t.Teilnehmer=Each Teilnehmer
			alter=MilliSecs()-t\zeit
			If t\nr<>nt_ich And alter>8000
				Nt_Weg(t)
			Else
				If (t\nr<>nt_ich And alter>250) Or t\p\tot
					t\vor=0 : t\seit=0 : t\sprung=False : t\abzug=False
				EndIf
				Spieler_Takt(t\p,t\vor,t\seit,t\sprung)
				t\sprung=False
			EndIf
		Next
		UpdateWorld
		For t.Teilnehmer=Each Teilnehmer
			Spieler_Nach(t\p)
			If EntityY(t\p\koerper)< -50 Then Nt_Punkte(t,t\nr,1000)
			If t\p\tot
				t\tod=t\tod+1
				If t\tod>=120 Then Nt_Startpunkt(t)
			Else
				Nt_Aktion(t)
			EndIf
		Next
		Nt_Flug()
		Nt_Items()
		For i=1 To 3
			If nt_hat(nt_ich,i) And (Not w_besitz(i)) Then w_wunsch=i
			w_besitz(i)=nt_hat(nt_ich,i) : w_munition(i)=nt_mun(nt_ich,i)
		Next
		If nt_tick Mod NT_BILDSCHRITT=0
			For t.Teilnehmer=Each Teilnehmer
				If t\nr<>nt_ich Then Nt_Welt(t)
			Next
			Delete Each BildEffekt
		EndIf
	Else
		If MilliSecs()-nt_zeit>8000 Then Netz_Fehler="Verbindung zum Host verloren" : Return
		If abzug And w_munition(w_aktiv)=0 And w_wunsch=w_aktiv Then Waffe_Blaettern(1)
		Nt_Eingabe(p,vor,seit,springen,abzug)
		If p\tot Then vor=0 : seit=0 : springen=False
		Spieler_Takt(p,vor,seit,springen)
		UpdateWorld
		Spieler_Nach(p)
		j=nt_tick Mod 64 : nt_hist(j)=nt_tick
		nt_pos(j,0)=EntityX(p\koerper) : nt_pos(j,1)=EntityY(p\koerper) : nt_pos(j,2)=EntityZ(p\koerper)
		nt_pos(j,3)=p\vx : nt_pos(j,4)=p\vy : nt_pos(j,5)=p\vz
		Nt_Items()
	EndIf
	Nt_Figuren()
	Waffen_Takt(p,False)
	Effekte_Takt()
	Anzeige_Takt(p)
End Function

Function Netz_Bild(p.Spieler)
	If Not Netz_Aktiv() Then Return
	If az_klein Then SetFont az_klein
	x=GraphicsWidth()-218
	Color 100,220,255
	If nt_host Then Text x,10,"HOST  /  UDP "+Spiel_Port Else Text x,10,"CLIENT  /  "+Spiel_Adresse
	y=34
	For i=1 To NT_MAX
		t.Teilnehmer=nt_slot(i)
		If t<>Null
			Color 235,240,255
			If i=nt_ich Then Color 255,215,100
			Text x,y,t\name
			Text x+180,y,t\punkte,True
			y=y+20
		EndIf
	Next
	If p\tot Then Text GraphicsWidth()/2,GraphicsHeight()/2-40,"Wiedereinstieg ...",True,True
End Function
