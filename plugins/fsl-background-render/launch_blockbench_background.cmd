@echo off
setlocal

tasklist /NH /FI "IMAGENAME eq Blockbench.exe" | findstr /I /B /C:"Blockbench.exe" >nul
if not errorlevel 1 (
    echo Save your work and exit Blockbench before using this launcher.
    pause
    exit /b 1
)

set "blockbench=%ProgramFiles%\Blockbench\Blockbench.exe"
if not exist "%blockbench%" set "blockbench=%LocalAppData%\Programs\Blockbench\Blockbench.exe"
if not exist "%blockbench%" (
    echo Blockbench was not found in the standard installation folders.
    pause
    exit /b 1
)

start "" "%blockbench%" --disable-renderer-backgrounding
