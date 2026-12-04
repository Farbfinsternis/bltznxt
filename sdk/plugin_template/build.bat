@echo off
rem Builds the template plugin into plugins\myplugin\ next to test.bb and checks it.
rem Uses the MinGW that comes with BLTZNXT; BLTZNXT is found two folders up
rem (set BLTZNXT to point elsewhere).
setlocal
set "HERE=%~dp0"
if "%BLTZNXT%"=="" (set "ROOT=%HERE%..\..") else (set "ROOT=%BLTZNXT%")
set "NAME=myplugin"
set "OUT=%HERE%plugins\%NAME%"
if not exist "%OUT%" mkdir "%OUT%"

rem -static: the plugin needs no MinGW runtime DLL next to the program
"%ROOT%\tools\mingw64\bin\gcc.exe" -std=c99 -O2 -Wall -shared -static ^
  -I "%ROOT%\src\compiler" "%HERE%%NAME%.c" -o "%OUT%\%NAME%.dll"
if errorlevel 1 exit /b 1

rem --write: also write myplugin.bltzplug, the description the compiler and the
rem IDE read (they never load the plugin itself)
"%ROOT%\bin\blitzcc.exe" -plugin-check --write "%OUT%"
