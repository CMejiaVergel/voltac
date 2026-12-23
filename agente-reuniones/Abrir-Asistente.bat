@echo off
title Asistente de reuniones Voltac
cd /d "%~dp0"
if not exist node_modules call npm install
call npm start
pause
