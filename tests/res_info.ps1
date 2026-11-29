# Versionsangaben und Icon einer EXE fuer run_tests.sh (blitzcc -icon/-version).
# Ausgabe: FileVersion|ProductName|CompanyName|LegalCopyright|eigenes Icon (1/0)
#
# Eigenes Icon: das Standard-Icon einer EXE ohne Icon-Ressource ist fast ganz
# deckend (768 von 1024 Bildpunkten bei 32x32), das BLTZNXT-Logo aus
# tests/assets/app_icon.png mit seinem freien Rand deutlich weniger.
param([string]$Exe)
$full = (Resolve-Path $Exe).Path
$v = (Get-Item $full).VersionInfo
Add-Type -AssemblyName System.Drawing
$b = [System.Drawing.Icon]::ExtractAssociatedIcon($full).ToBitmap()
$opaque = 0
for ($x = 0; $x -lt $b.Width; $x++) {
	for ($y = 0; $y -lt $b.Height; $y++) {
		if ($b.GetPixel($x, $y).A -gt 128) { $opaque++ }
	}
}
$own = [int]($opaque -gt 0 -and $opaque -lt 600)
'{0}|{1}|{2}|{3}|{4}' -f $v.FileVersion, $v.ProductName, $v.CompanyName, $v.LegalCopyright, $own
