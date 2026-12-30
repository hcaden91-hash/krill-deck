@echo off
title Krill Deck
powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%~dp0setup\remove.ps1"
if errorlevel 1 echo Something went wrong. Send a picture of this window to Claude.
pause
