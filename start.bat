@echo off
chcp 65001 >nul
title 🐾 Фурри Хоррор — Сервер

echo ============================================
echo   🐾 СЕССИЯ: ФУРРИ ХОРРОР
echo ============================================
echo.

where node >nul 2>nul
if %ERRORLEVEL% NEQ 0 (
    echo ❌ Node.js не найден!
    echo Скачай с https://nodejs.org/
    pause
    exit /b 1
)

if not exist "node_modules" (
    echo ⚠️  node_modules не найден, запускаю установку...
    call npm install
    if %ERRORLEVEL% NEQ 0 (
        echo ❌ Ошибка установки!
        pause
        exit /b 1
    )
    echo.
)

echo 🚀 Запускаю сервер...
echo.
echo ============================================
echo   Открой в браузере: http://localhost:3000
echo   Для других: узнай свой IP (ipconfig)
echo   и дай ссылку http://ТВОЙ_IP:3000
echo ============================================
echo.
echo Нажми Ctrl+C чтобы остановить сервер
echo.

node server.js

echo.
echo Сервер остановлен.
pause