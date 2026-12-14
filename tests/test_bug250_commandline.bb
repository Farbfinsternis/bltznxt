; BUG-250 - CommandLine gibt die Befehlszeile wie Blitz3D zurueck.
;
; tests/test_bug250_commandline.args uebergibt zwei Argumente: one und
; "two words". Das Original liefert `one "two words"` (gemessen 2026-12-14),
; BLTZNXT lieferte `one two words` - die Anfuehrungszeichen fehlten.
Print "[" + CommandLine() + "]"
