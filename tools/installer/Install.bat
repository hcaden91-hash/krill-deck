@echo off
title Krill Deck
powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%~dp0setup\install.ps1"
if errorlevel 1 echo Something went wrong. Send a picture of this window to Claude.
pause
