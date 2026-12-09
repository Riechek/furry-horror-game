@echo off
chcp 65001 >nul
title Установка Фурри Хоррор

echo ============================================
echo   🐾 Установка зависимостей...
echo ============================================
echo.

where node >nul 2>nul
if %ERRORLEVEL% NEQ 0 (
    echo ❌ Node.js не установлен!
    echo Скачай с https://nodejs.org/ и установи
    echo.
    pause
    exit /b 1
)

echo ✅ Node.js найден:
node -v
echo.

if exist "node_modules" (
    echo 📦 node_modules уже есть, пропускаем установку
) else (
    echo 📦 Устанавливаем зависимости...
    call npm install
    if %ERRORLEVEL% NEQ 0 (
        echo ❌ Ошибка установки!
        pause
        exit /b 1
    )
    echo ✅ Зависимости установлены!
)

echo.
echo ============================================
echo   ✅ Готово! Теперь запускай start.bat
echo ============================================
pause