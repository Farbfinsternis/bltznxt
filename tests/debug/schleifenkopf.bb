; Der Fehler steckt in der Bedingung des While und kommt erst im dritten
; Durchlauf: gemeldet wird die Zeile des While, nicht die des Wend.
Dim stufe(2)
stufe(0) = 1
stufe(1) = 1
stufe(2) = 1
Local i
While stufe(i) = 1
  i = i + 1
  Print "Stufe " + i
Wend
