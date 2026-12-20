@echo off
setlocal
set "EDITOR=%ProgramFiles%\Unity\Hub\Editor\6000.7.1f1\Editor\Unity.exe"
if not exist "%EDITOR%" (
  echo Please open this folder from Unity Hub with Unity 6000.7.1f1.
  pause
  exit /b 1
)
start "" "%EDITOR%" -projectPath "%~dp0." -executeMethod CampusBuild.Open
