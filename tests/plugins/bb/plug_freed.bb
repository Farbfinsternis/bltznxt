o = TestPlugObjNew(1)
TestPlugObjFree o
Print "before"
TestPlugObjFree o
Print "after (must not appear)"
