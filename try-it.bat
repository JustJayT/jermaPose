@echo off
rem Try the Jerma clips site on this computer: http://localhost:3000  (reviewer password: test)
cd /d "%~dp0"
where node >/dev/null 2>/dev/null || (echo Node.js is needed first:  winget install OpenJS.NodeJS.LTS   then open this again. & pause & exit /b)
if not exist node_modules call npm install
set ADMIN_KEY=test
start "" http://localhost:3000
node dev.js
pause
