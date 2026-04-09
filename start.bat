@echo off
echo === AI Aggregator ===
echo Dang tat cac tien trinh cu...
taskkill /F /IM node.exe >nul 2>&1
taskkill /F /IM chrome.exe >nul 2>&1
timeout /t 3 /nobreak >nul
echo Khoi dong...
cd /d "d:\multi agent"
npm run dev:visible
pause
