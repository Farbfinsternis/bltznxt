; Plugin-Konstanten (PLUGINS.md, PL6): ohne Const benutzbar, jeder Typ.
; Eine eigene Deklaration mit demselben Namen geht vor.
Const TestPlugNegHalf# = 9.5
Print TestPlugAnswer
Print testplugnegative               ; Schreibweise egal
Print TestPlugMinimum
Print TestPlugHalf
Print TestPlugNegHalf                ; die eigene Const
g$ = "Gr" + Chr$(252) + Chr$(223) + "e " + Chr$(128)
Print TestPlugGreeting = g$          ; UTF-8 im Plugin, 1252 im Programm
Print Asc(TestPlugWide) + " " + Asc(Mid$(TestPlugWide, 2)) + " " + Len(TestPlugWide)
Const Doubled = TestPlugAnswer * 2   ; in einem konstanten Ausdruck
Print Doubled
Print Twice()
Select 42
Case TestPlugAnswer : Print "case ok"
End Select

Function Twice()
	Return TestPlugAnswer + TestPlugAnswer
End Function
