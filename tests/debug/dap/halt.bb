; Was steht, solange der Debugger das Programm anhaelt (run_dap_tests.js)
; Befehlszeile: uhr, delay, ton
Graphics 320, 240, 32, 1
Select CommandLine$()
Case "uhr"
  timer = CreateTimer(10)
  WaitTimer timer
  t = MilliSecs()
  Stop
  Print "Uhr " + (MilliSecs() - t < 250)
  Print "Takte " + (WaitTimer(timer) < 3)
Case "delay"
  t = MilliSecs()
  Print "bereit" : DebugLog "jetzt"
  Delay 600
  t = MilliSecs() - t
  Print "Delay " + (t >= 590 And t < 900)
Case "ton"
  Wav "bin/debug/dap/halt.wav"
  ton = LoadSound("bin/debug/dap/halt.wav")
  kanal = PlaySound(ton)
  Print "laeuft " + ChannelPlaying(kanal)
  Stop
  Print "laeuft " + ChannelPlaying(kanal)
  Delay 1200
  Print "laeuft " + ChannelPlaying(kanal)
Case "fenster"
  Text 10, 10, "ohne Flip"
  Stop
  Print "weiter"
End Select
End

; Eine halbe Sekunde Ton, 8000 Hz, 16 Bit
Function Wav(datei$)
  f = WriteFile(datei)
  WriteInt f, $46464952 : WriteInt f, 36 + 8000 : WriteInt f, $45564157
  WriteInt f, $20746D66 : WriteInt f, 16 : WriteShort f, 1 : WriteShort f, 1
  WriteInt f, 8000 : WriteInt f, 16000 : WriteShort f, 2 : WriteShort f, 16
  WriteInt f, $61746164 : WriteInt f, 8000
  For i = 1 To 4000
    WriteShort f, (i And 15) * 100
  Next
  CloseFile f
End Function
