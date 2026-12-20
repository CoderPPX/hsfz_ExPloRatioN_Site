$ErrorActionPreference="Stop"
$log=Join-Path $PSScriptRoot "review12.log"
$data=Get-Content "$PSScriptRoot/ShipaiUnity/Assets/Campus/CampusData.json" -Raw -Encoding UTF8 | ConvertFrom-Json
if($data.views.Count -ne 188 -or $data.sites.Count -ne 26){throw 'Unexpected camera or map data for 2.1'}
$argsList=@('-shipaiCheck','-shipaiTouch','-force-d3d11','-screen-width','1424','-screen-height','680','-screen-fullscreen','0','-logFile',('"' + $log + '"'))
$p=Start-Process -FilePath "$PSScriptRoot/ShipaiWindows/Shipai.exe" -WindowStyle Hidden -WorkingDirectory $PSScriptRoot -ArgumentList $argsList -PassThru
if(!$p.WaitForExit(240000)){throw "Review timed out"}
"Player review exit $($p.ExitCode)"
Select-String -Path $log -Pattern "Route |Blocked balcony|Site |Touch review|Interaction test|Exception:|SHIPAI REVIEW|Destination and route" |Select-Object -Last 18 -ExpandProperty Line
if($p.ExitCode -ne 0 -or !(Select-String -Path $log -Pattern "SHIPAI REVIEW PASS" -Quiet)){throw "Review failed"}
if(!(Select-String -Path $log -SimpleMatch -Pattern "188 cameras, $($data.blocks.Count) blocks" -Quiet)){throw "Windows player does not match the exported scene"}
