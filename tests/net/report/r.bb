; NetGameReport (NETWORKING.md): ohne Listen-Server 0, mit listserver.js
; --reports 1, zu lang (ueber 16 KB) 0 ohne Anfrage. Was ankam, prueft z.
Include "../common.bb"

NetGameApp "reporttest"
Print "without server " + NetGameReport("nobody gets this")
NetGameServer "http://" + LoUrl() + ":28803/games"
Print "sent " + NetGameReport("line one" + Chr(10) + "line two" + Chr(7) + " end")
Print "too long " + NetGameReport(String("a", 17000))
