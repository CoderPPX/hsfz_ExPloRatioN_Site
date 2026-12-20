#requires -Version 7.0
[CmdletBinding(DefaultParameterSetName='Range')]
param(
    [Parameter(ParameterSetName='Range')][string]$From='Export',
    [Parameter(ParameterSetName='Range')][string]$To='Package',
    [Parameter(Mandatory,ParameterSetName='Selected')][string[]]$Steps,
    [string]$Python='python',
    [string]$UnityEditor=$env:UNITY_EDITOR
)
$ErrorActionPreference='Stop'
$order='Export','Maps','Students','Web','Bake','Font','Unity','Android','Package'
if ($PSCmdlet.ParameterSetName -eq 'Range') {
    $names=[string[]]$order.ToLowerInvariant()
    $first=[array]::IndexOf($names,$From.ToLowerInvariant())
    $last=[array]::IndexOf($names,$To.ToLowerInvariant())
    if ($first -lt 0 -or $last -lt $first) { throw "Expected an ordered range in $order" }
    $Steps=$order[$first..$last]
} else {
    # Windows skips geometry regeneration and builds the saved scene.
    $Steps=($Steps -split ',').Trim()
    foreach ($name in $Steps) {
        if ($name -notin $order -and $name -ne 'Windows') { throw "Unknown step '$name'. Choose from $order or Windows." }
    }
}
$project=Join-Path $PSScriptRoot 'ShipaiUnity'
$work=Split-Path -Parent $PSScriptRoot
$font=Join-Path $work 'mobilefont'
if (Test-Path -LiteralPath $Python -PathType Leaf) { $Python=(Resolve-Path -LiteralPath $Python).Path }
if ($UnityEditor) { $UnityEditor=(Resolve-Path -LiteralPath $UnityEditor).Path }

function Invoke-CheckedProgram([string]$Program,[string[]]$Options) {
    & $Program @Options
    if ($LASTEXITCODE -ne 0) { throw "$Program $Options failed ($LASTEXITCODE)" }
}
Push-Location -LiteralPath $PSScriptRoot
try {
    foreach ($step in $Steps) {
        Write-Host "=== $step ==="
        if ($step -ne 'Web' -and (Test-Path -LiteralPath "$project/Temp/UnityLockfile")) {
            throw "Close Unity first: $project"
        }
        switch ($step) {
            'Export' {
                Invoke-CheckedProgram node @('export.cjs')
                Invoke-CheckedProgram node @('prepare20.cjs','export')
            }
            'Maps' { Invoke-CheckedProgram node @('maps.cjs') }
            'Students' {
                Invoke-CheckedProgram node @('laneCheck.cjs')
                Invoke-CheckedProgram node @('bakeStudents.cjs')
                Invoke-CheckedProgram node @('prepare20.cjs','students')
            }
            'Web' { Invoke-CheckedProgram node @('prepare20.cjs','web') }
            'Bake' { Invoke-CheckedProgram $Python @('-B','-X','utf8','bakeLight.py') }
            'Font' {
                Invoke-CheckedProgram $Python @('-B','-X','utf8',"$font/v8.py")
                Copy-Item -LiteralPath "$font/ShipaiSans.ttf" -Destination "$project/Assets/Resources/ShipaiSans.ttf" -Force
                Invoke-CheckedProgram $Python @('-B','-X','utf8',"$font/v8.py",'--check')
            }
            'Unity' {
                Invoke-CheckedProgram node @('prepare20.cjs','validate')
                Invoke-CheckedProgram $Python @('-B','-X','utf8',"$font/v8.py",'--check')
                & "$PSScriptRoot/runUnity12.ps1" -Action Import -UnityEditor $UnityEditor
            }
            'Windows' { & "$PSScriptRoot/runUnity12.ps1" -Action Windows -UnityEditor $UnityEditor }
            'Android' { & "$work/mobile/AndroidBuild.ps1" -UnityEditor $UnityEditor }
            'Package' { Invoke-CheckedProgram $Python @('-B','-X','utf8','package20.py') }
        }
    }
} finally {
    Pop-Location
}
