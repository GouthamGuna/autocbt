#!/usr/bin/env bash
# Quick Start Script for Automobile Engineering Exam Portal
PORT=8080
echo "=========================================================="
echo " Starting AutoEng Examination Portal on port $PORT..."
echo " Open in your browser: http://localhost:$PORT"
echo " (Or simply double-click index.html to view directly)"
echo "=========================================================="
python3 -m http.server $PORT
