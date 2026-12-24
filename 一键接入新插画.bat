@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo ==========================================================
echo   ReadSeed (读籽) 一键接入新插画工具
echo   1. 自动转换 PNG/WEBP 为平板高清 JPG 并瘦身压缩
echo   2. 自动扫描 50 本书文件夹，识别新增的第 1-12 幕插画
echo   3. 自动刷新绘本清单元数据与提示词进度表
echo ==========================================================
echo.
powershell -NoProfile -ExecutionPolicy Bypass -File scripts\sync-custom-art.ps1
if %errorlevel% neq 0 goto :err
node scripts\sync-art-manifest.mjs
if %errorlevel% neq 0 goto :err
node scripts\export-all-prompts.mjs
if %errorlevel% neq 0 goto :err
echo.
echo [完成] 新插画已全部自动接入！
echo - 浏览器预览：直接刷新 http://localhost:5173/ 即可看到新画面与新幕数
echo - 如需同步到安卓 APK：运行 npm.cmd run build:android ^&^& npm.cmd run cap:sync
echo.
pause
exit /b 0

:err
echo.
echo [出错] 执行过程中遇到错误，请查看上方提示。
pause
exit /b 1
