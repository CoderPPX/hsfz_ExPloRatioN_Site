#requires -Version 7.0
[CmdletBinding()]
param(
  [string]$Apk="$PSScriptRoot/../../outputs/校园复原版/Shipai-Android.apk",
  [string]$BuildTools,
  [string]$Jdk
)
$ErrorActionPreference='Stop'
$assetRoot=Join-Path $PSScriptRoot '../v8/ShipaiUnity/ProjectSettings'
$ver=(Get-Content "$assetRoot/ProjectVersion.txt" | Select-String '^m_EditorVersion: (\S+)' | Select-Object -First 1).Matches[0].Groups[1].Value
$editor=$env:UNITY_EDITOR
if(!$editor){$editor="$env:ProgramFiles/Unity/Hub/Editor/$ver/Editor/Unity.exe"}
$player=Join-Path (Split-Path -Parent $editor) 'Data/PlaybackEngines/AndroidPlayer'
if(!$BuildTools){$BuildTools="$player/SDK/build-tools/36.0.0"}
if(!$Jdk){$Jdk="$player/OpenJDK"}
$Apk=(Resolve-Path -LiteralPath $Apk).Path
& "$Jdk/bin/java.exe" -jar "$BuildTools/lib/apksigner.jar" verify --verbose --print-certs "$Apk"
if($LASTEXITCODE){throw 'Signature verification failed'}
& "$BuildTools/zipalign.exe" -c -P 16 4 "$Apk"
if($LASTEXITCODE){throw 'APK not aligned'}
$info=& "$BuildTools/aapt2.exe" dump badging "$Apk"
if($LASTEXITCODE){throw 'Could not read APK manifest'}
foreach($value in "name='com.juqing.shipai' versionCode='13' versionName='2.1'","native-code: 'arm64-v8a'","minSdkVersion:'26'","targetSdkVersion:'36'"){
  if(!($info | Select-String -SimpleMatch -Pattern $value -Quiet)){throw "Unexpected manifest. Expected $value"}
}
$zip=[IO.Compression.ZipFile]::OpenRead($Apk)
try {
  foreach($p in 'lib/arm64-v8a/libunity.so','lib/arm64-v8a/libil2cpp.so','assets/bin/Data/data.unity3d','classes.dex','AndroidManifest.xml'){
    if($zip.GetEntry($p).Length -le 0){throw "Missing $p"}
  }
} finally {$zip.Dispose()}
Get-FileHash -Algorithm SHA256 -LiteralPath $Apk | Select-Object -ExpandProperty Hash
