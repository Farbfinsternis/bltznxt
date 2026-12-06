; Division durch 0: ein Signal der CPU, kein eigener Fehlertext. Die Zeile muss
; stimmen, auch zwischen Anweisungen, die g++ zusammenziehen koennte.
Local a = 10, b = 0, c
c = a + 1
c = a / b
c = a + 2
Print "nie " + c
