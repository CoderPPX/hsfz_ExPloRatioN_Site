#requires -Version 7.0
[CmdletBinding()]
param(
    [ValidateSet('Import','Windows','Android')][string]$Action='Import',
    [string]$UnityEditor=$env:UNITY_EDITOR
)
$ErrorActionPreference='Stop'
if (!$IsWindows) { throw 'Run the native build in PowerShell 7 on Windows.' }
$project=Join-Path $PSScriptRoot 'ShipaiUnity'
$versionFile=Join-Path $project 'ProjectSettings/ProjectVersion.txt'
$version=(Get-Content -LiteralPath $versionFile -Raw) -match '(?m)^m_EditorVersion:\s*(\S+)'
if (!$version) { throw 'Missing Unity version in ProjectVersion.txt' }
$editorVersion=$Matches[1]
if (!$UnityEditor) {
    $UnityEditor=Join-Path $env:ProgramFiles "Unity/Hub/Editor/$editorVersion/Editor/Unity.exe"
}
if (!(Test-Path -LiteralPath $UnityEditor -PathType Leaf)) {
    throw "Install Unity $editorVersion in Unity Hub or set UNITY_EDITOR to Unity.exe."
}
if (Test-Path -LiteralPath "$project/Temp/UnityLockfile") { throw "Close Unity first: $project" }
$target='Win64'
$artifact=Join-Path $PSScriptRoot 'ShipaiWindows/Shipai.exe'
$marker='WINDOWS BUILD Succeeded'
$method='CampusBuild.Build'
if ($Action -eq 'Import') {
    foreach ($inputFile in 'world.json','world.bin') {
        if (!(Test-Path -LiteralPath "$PSScriptRoot/$inputFile")) { throw 'Run the Export stage first.' }
    }
    $method='ImportCampus.Run'
} else {
    if (!(Test-Path -LiteralPath "$project/Assets/Scenes/Shipai.unity")) {
        throw 'Missing Shipai.unity. Run the full import first.'
    }
    if ($Action -eq 'Android') {
        $target='Android'
        $method='CampusAndroid.Build'
        $artifact=Join-Path $PSScriptRoot 'Shipai-Android.apk'
        $marker='Shipai Android Succeeded'
    }
}
$logs=Join-Path $PSScriptRoot 'logs20'
[IO.Directory]::CreateDirectory($logs) | Out-Null
$log=Join-Path $logs ("{0:yyyyMMdd-HHmmss}-{1}-{2}.log" -f (Get-Date),$PID,$Action)
$arguments=@('-batchmode','-nographics','-quit','-buildTarget',$target,
    '-projectPath',('"{0}"' -f $project),'-executeMethod',$method,'-logFile',('"{0}"' -f $log))
Write-Host "Unity $method -> $log"
$process=Start-Process -FilePath $UnityEditor -WindowStyle Hidden -WorkingDirectory $project -ArgumentList $arguments -PassThru
$process.WaitForExit()
if ($process.ExitCode -ne 0 -or !(Test-Path -LiteralPath $log) -or
    !(Select-String -LiteralPath $log -Pattern $marker -SimpleMatch -Quiet) -or
    !(Test-Path -LiteralPath $artifact -PathType Leaf)) {
    throw "Unity $method failed (exit $($process.ExitCode)). See $log"
}
if ($Action -eq 'Import' -and !(Select-String -LiteralPath $log -Pattern 'IMPORT COMPLETE' -SimpleMatch -Quiet)) {
    throw "Scene import incomplete. See $log"
}
Write-Host "Created $artifact"
