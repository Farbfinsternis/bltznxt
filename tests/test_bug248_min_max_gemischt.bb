; BUG-248 - Min/Max mit Int und Float scheiterte im C++-Compiler.
;
; Min und Max sind Befehle von BLTZNXT (nicht im Original). Gemischte Typen
; rechnen wie die Arithmetik: ist eine Seite Float, ist das Ergebnis Float.
Print Max(1, 2.5)                 ; 2.5
Print Max(2.5, 1)                 ; 2.5
Print Min(1, 2.5)                 ; 1.0 - Float, weil eine Seite Float ist
Print Min(Sin(30), 1)             ; 0.5 - Ergebnis von Sin zaehlt als Float
Print Max(3, 7) / 2               ; 3 - zwei Ints bleiben Int
Print Max(1, 2.5) / 2             ; 1.25
x = Max(1, 2.7) : Print x         ; 3 - Zuweisung an Int rundet
y# = Min(4, 9) : Print y          ; 4.0
Print Max("pear", "apple")        ; pear - Strings vergleichen wie "<"
Print Min("pear", "apple")        ; apple
