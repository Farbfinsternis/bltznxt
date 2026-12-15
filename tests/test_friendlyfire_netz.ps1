$ErrorActionPreference='Stop'
$game=Join-Path $PSScriptRoot '..\samples\friendlyfire'
$cc=Join-Path $PSScriptRoot '..\bin\blitzcc.exe'
$dir=Join-Path $env:TEMP ('ff-test-'+[guid]::NewGuid())
New-Item $dir -ItemType Directory | Out-Null
$jobs=@()
Push-Location $game
try {
    $out=Join-Path $dir 'ffnet'
    & $cc -q -d -o $out (Join-Path $PSScriptRoot 'test_friendlyfire_netz.bb')
    if ($LASTEXITCODE -ne 0) {throw 'Build fehlgeschlagen'}
    $slots=Start-Process -FilePath "$out.exe" -WorkingDirectory $game -ArgumentList slots -WindowStyle Hidden -PassThru -RedirectStandardOutput "$dir\slots.log" -RedirectStandardError "$dir\slots.err"
    $jobs+=$slots
    if (!$slots.WaitForExit(15000)) {throw 'Zeitlimit im Platztest'}
    Get-Content "$dir\slots.err","$dir\slots.log"
    if (!(Select-String -Quiet -SimpleMatch 'PASS slots' -Path "$dir\slots.log")) {throw 'Spielerlimit'}
    foreach ($role in 'host','client') {
        $jobs+=Start-Process -FilePath "$out.exe" -WorkingDirectory $game -ArgumentList $role -WindowStyle Hidden -PassThru -RedirectStandardOutput "$dir\$role.log" -RedirectStandardError "$dir\$role.err"
        Start-Sleep -Milliseconds 650
    }
    foreach ($job in $jobs) {
        if (!$job.WaitForExit(20000)) {throw 'Zeitlimit im Netztest'}
    }
    $ok=$true
    foreach ($role in 'host','client') {
        Get-Content "$dir\$role.err","$dir\$role.log"
        if (!(Select-String -Quiet -SimpleMatch "PASS $role" -Path "$dir\$role.log")) {$ok=$false}
    }
    if (!$ok) {throw "Test fehlgeschlagen. Protokolle unter $dir"}
} finally {
    foreach ($job in $jobs) { if (!$job.HasExited) { $job.Kill() } }
    Pop-Location
}