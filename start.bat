@echo off
echo Installing dependencies...
pip install -q flask
echo.
echo Starting AI Job Helper...
python app.py
pause
