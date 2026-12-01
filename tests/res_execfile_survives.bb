; Startet einen Befehl und endet sofort (run_tests.sh): der Befehl muss
; das Ende des Programms und von blitzcc ueberleben
ExecFile "cmd /c ping -n 3 127.0.0.1 > res_exec_out.txt"
End
