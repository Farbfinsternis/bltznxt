; BUG-247 - MilliSecs wurde nach 24,8 Tagen Laufzeit des Rechners negativ.
;
; MilliSecs zaehlt jetzt ab dem Programmstart, mit einem Startwert aus der
; Systemzeit. tests/test_bug247_millisecs_umlauf.env setzt den Startwert
; 648 ms vor die Grenze 2^31 (BLTZNXT_MILLISECS_START): der Test prueft, dass
; der Startwert greift und Abstaende und Fristen mit "MilliSecs() - bis"
; den Umlauf ueberstehen.
t0 = MilliSecs()
Print t0 >= 2147483000            ; Startwert greift
bis = t0 + 700                    ; Frist liegt schon hinter der Grenze
Print MilliSecs() - bis < 0       ; noch nicht abgelaufen
Delay 800
t1 = MilliSecs()
Print t1 < 0                      ; umgelaufen
d = t1 - t0
Print d >= 790 And d < 1500       ; Abstand stimmt trotzdem
Print MilliSecs() - bis >= 0      ; Frist abgelaufen
