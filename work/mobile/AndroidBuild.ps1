#requires -Version 7.0
[CmdletBinding()]
param([string]$UnityEditor=$env:UNITY_EDITOR)
$ErrorActionPreference='Stop'
# Use Unity Hub's Android module and the same project as the Windows build.
# No SDK downloads, license acceptance or signing credentials are scripted.
$work=Split-Path -Parent $PSScriptRoot
$v8=Join-Path $work 'v8'
& "$v8/runUnity12.ps1" -Action Android -UnityEditor $UnityEditor
$dest=Join-Path (Split-Path -Parent $work) 'outputs/校园复原版'
[IO.Directory]::CreateDirectory($dest) | Out-Null
$apk=Join-Path $dest 'Shipai-Android.apk'
$source=Join-Path $v8 'Shipai-Android.apk'
Copy-Item -LiteralPath $source -Destination $apk -Force
if ((Get-FileHash -LiteralPath $source).Hash -ne (Get-FileHash -LiteralPath $apk).Hash) {
    throw 'APK copy verification failed.'
}
Write-Host "APK $apk"
