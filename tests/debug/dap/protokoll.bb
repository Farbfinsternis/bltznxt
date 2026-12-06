; DebugLog, Stop und RuntimeStats
Type Ding
  Field x
End Type
Local a.Ding = New Ding, b.Ding = New Ding
Delete b
DebugLog "erste Zeile"
RuntimeStats
Stop
Print "nach Stop"
Print "Umgebung [" + GetEnv("BLTZNXT_DEBUG") + "]"
