@echo off
chcp 65001 >nul
title CouscousArt TV - Serveur local
cd /d "%~dp0"
where python >nul 2>nul
if %errorlevel%==0 (
    python "%~dp0serve.py"
    goto :eof
)
where py >nul 2>nul
if %errorlevel%==0 (
    py -3 "%~dp0serve.py"
    goto :eof
)
echo Python n'est pas trouve dans le PATH. Installe Python ou lance : python serve.py
pause
