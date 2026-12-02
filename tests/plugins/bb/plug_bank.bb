; Banks und eigene Handles eines Plugins (PLUGINS.md, PL3)
b = CreateBank(4)
PokeByte b, 0, 1 : PokeByte b, 1, 2 : PokeByte b, 2, 3 : PokeByte b, 3, 250
Print TestPlugBankSum(b)              ; 256
TestPlugBankFill b, 7
Print PeekByte(b, 3)                  ; 7
e = CreateBank(0)
Print TestPlugBankSum(e)              ; leere Bank: 0, kein Fehler
m = TestPlugBankMake(5)               ; Bank vom Plugin, gehoert dem Programm
Print BankSize(m)
Print PeekByte(m, 4)
FreeBank m

o = TestPlugObjNew(42)
p = TestPlugObjNew(7)
Print TestPlugObjGet(o)
Print TestPlugObjGet(p)
Print o <> p
Print TestPlugObjLive()               ; 2
TestPlugObjFree o
Print TestPlugObjValid(o)             ; 0, ohne Fehler
Print TestPlugObjValid(p)             ; 1
Print TestPlugObjValid(0)             ; 0
Print TestPlugObjLive()               ; 1
