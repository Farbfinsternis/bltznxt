@echo off
rem Builds the Steam plugin with your copy of the Steamworks SDK.
rem
rem   build.bat <sdk folder> [output folder]
rem
rem The SDK is not part of BLTZNXT: Valve does not allow passing it on. Download
rem it from https://partner.steamgames.com/downloads/list and give its "sdk"
rem folder here or in STEAMWORKS_SDK. Without an output folder the plugin goes
rem into plugins\bltzsteam of BLTZNXT and is there for every program.
setlocal
set "HERE=%~dp0"
if "%BLTZNXT%"=="" (set "ROOT=%HERE%..\..") else (set "ROOT=%BLTZNXT%")
set "SDK=%~1"
if "%SDK%"=="" set "SDK=%STEAMWORKS_SDK%"
set "OUT=%~2"
if "%OUT%"=="" set "OUT=%ROOT%\plugins\bltzsteam"

if "%SDK%"=="" goto nosdk
if not exist "%SDK%\public\steam\steam_api_flat.h" goto nosdk

rem The first line "v1.65 ..." of Readme.txt is the version of the SDK
set "VER="
for /f "tokens=1" %%v in ('findstr /r /b /c:"v[0-9]*\.[0-9]" "%SDK%\Readme.txt" 2^>nul') do if not defined VER set "VER=%%v"
if not defined VER goto build
for /f "tokens=1,2 delims=v." %%a in ("%VER%") do (set "MAJOR=%%a" & set "MINOR=%%b")
if %MAJOR% GTR 1 goto build
if 1%MINOR% LSS 165 goto oldsdk

:build
if not exist "%OUT%" mkdir "%OUT%"
copy /y "%SDK%\redistributable_bin\win64\steam_api64.dll" "%OUT%\" >nul
if errorlevel 1 exit /b 1
rem g++ needs its own folder in PATH; -static: no MinGW runtime DLL next to the plugin
set "PATH=%ROOT%\tools\mingw64\bin;%PATH%"
g++.exe -std=c++17 -O2 -Wall -shared -static -I "%ROOT%\src\compiler" -I "%SDK%\public" ^
  "%HERE%bltzsteam.cpp" -o "%OUT%\bltzsteam.dll" "%SDK%\redistributable_bin\win64\steam_api64.lib"
if errorlevel 1 exit /b 1

rem --write: the description the compiler and the IDE read. This loads the
rem plugin once, but does not start Steam.
"%ROOT%\bin\blitzcc.exe" -plugin-check --write "%OUT%"
exit /b %errorlevel%

:nosdk
echo Steamworks SDK not found: build.bat ^<sdk folder^> (the folder that contains public\steam) 1>&2
exit /b 1

:oldsdk
echo Steamworks SDK %VER% is too old: 1.65 or newer is needed 1>&2
exit /b 1
