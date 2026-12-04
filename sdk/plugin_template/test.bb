; Uses the template plugin. Build it first (build.bat or build.sh): blitzcc
; finds it in plugins/myplugin/ next to this file.
Print MyPlugAdd(2, 40)
Print MyPlugGreet()
Print MyPlugGreet("BLTZNXT")
counter = MyPlugCounterNew(10)
Print MyPlugCounterNext(counter)
Print MyPlugCounterNext(counter)
MyPlugCounterFree counter
Print MyPlugAnswer
Print MyPlugTitle
