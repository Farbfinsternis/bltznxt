using namespace System.Drawing
using namespace System.Drawing.Drawing2D
param([string]$OutputPath = (Join-Path $PSScriptRoot '../daten/menue/titel.png'))
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Drawing
# Original polygon lettering, 100 units high. Semicolon separates counters.
$letters=@{
 F='0,0 50,0 50,19 19,19 19,41 44,41 44,59 19,59 19,100 0,100'
 R='0,0 41,0 53,12 53,50 42,61 56,100 35,100 23,64 19,64 19,100 0,100;19,18 31,18 34,21 34,43 31,46 19,46'
 I='0,0 19,0 19,100 0,100'
 E='0,0 49,0 49,18 19,18 19,40 44,40 44,58 19,58 19,82 49,82 49,100 0,100'
 N='0,0 18,0 38,54 38,0 56,0 56,100 38,100 18,47 18,100 0,100'
 D='0,0 40,0 54,14 54,86 40,100 0,100;19,18 30,18 35,23 35,77 30,82 19,82'
 L='0,0 19,0 19,81 46,81 46,100 0,100'
 Y='0,0 20,0 30,36 40,0 60,0 39,59 39,100 20,100 20,59'
}
function Ink($hex){[ColorTranslator]::FromHtml('#'+$hex)}
$canvas=[Bitmap]::new(720,170)
$g=[Graphics]::FromImage($canvas)
$g.SmoothingMode='AntiAlias'
$g.TranslateTransform(28,27)
$g.MultiplyTransform([Matrix]::new(1.03,0,-0.16,1.05,0,0))
$words=@([GraphicsPath]::new(),[GraphicsPath]::new())
$index=0
$x=0
foreach($char in 'FRIENDLY FIRE'.ToCharArray()){
 if($char -eq ' '){$index++; $x+=18;continue}
 $width=0
 foreach($poly in $letters[[string]$char].Split(';')){
  $points=foreach($pair in $poly.Split(' ')){
   $a,$b=$pair.Split(',')
   $width=[Math]::Max([int]$width,[int]$a)
   [PointF]::new(($x+[int]$a),[int]$b)
  }
  $words[$index].AddPolygon([PointF[]]$points)
 }
 $x+=$width+6
}
function Outline($shape,$width,$hex){
 $pen=[Pen]::new((Ink $hex),$width)
 $pen.LineJoin='Bevel'
 $g.DrawPath($pen,$shape)
 $pen.Dispose()
}
foreach($shape in $words){
 $g.TranslateTransform(0,6)
 Outline $shape 14 '090f18'
 $g.TranslateTransform(0,-6)
 Outline $shape 14 '090f18'
 Outline $shape 7 '354352'
 Outline $shape 4 '0d1520'
}
for($i=0;$i -lt 2;$i++){
 $shape=$words[$i]
 $tones=if($i){'fff38c','ffb133','ff8820','f5640d','ff9427'}else{'ffffff','edf6ff','c6d6e5','94a9bb','e1edf3'}
 $blend=[ColorBlend]::new(5)
 $blend.Colors=[Color[]]($tones | ForEach-Object {Ink $_})
 $blend.Positions=[single[]](0,0.22,0.49,0.51,1)
 $brush=[LinearGradientBrush]::new([Point]::new(0,-1),[Point]::new(0,101),[Color]::White,[Color]::Black)
 $brush.InterpolationColors=$blend
 $g.FillPath($brush,$shape)
 Outline $shape 1.1 $tones[0]
 $brush.Dispose()
 $shape.Dispose()
}
$orange=[SolidBrush]::new((Ink 'ff861b'))
foreach($k in 0..6){$g.FillRectangle($orange,(8+$k*13),114,8,7)}
$g.FillRectangle($orange,103,114,($x-109),3)
$orange.Dispose()
$g.Dispose()
[IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName([IO.Path]::GetFullPath($OutputPath))) | Out-Null
$canvas.Save($OutputPath,[Imaging.ImageFormat]::Png)
$canvas.Dispose()

