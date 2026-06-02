@echo off
cd /d "%~dp0"

echo Cleaning up build artifacts...

if exist "dist" (
    echo Deleting dist\...
    rmdir /s /q "dist"
)

if exist "release" (
    echo Deleting release\...
    rmdir /s /q "release"
)

echo Done.
pause
