# GameSense AI - Phase 1

A lightweight desktop application that automatically detects which game you are currently playing using system-level signals.

## 🚀 Features
- **Real-Time Detection**: Monitors active windows every 3 seconds.
- **Dynamic Identification**: Intelligent title parsing (No hardcoded game lists).
- **Roblox Support**: Automatically extracts sub-game names from Roblox titles.
- **Premium UI**: Modern glassmorphism design with real-time status updates.

## 🛠️ Tech Stack
- **Backend**: Python (psutil, pywin32, pygetwindow)
- **Frontend**: Electron (Node.js)

## 📦 Installation

### 1. Backend Dependencies
Ensure you have Python installed, then run:
```bash
pip install -r backend/requirements.txt
```

### 2. Frontend Dependencies
Ensure you have Node.js installed, then run:
```bash
cd frontend
npm install
```

## 🎮 How to Run
From the `game-sense-ai` root directory, you can use the provided launcher:
```bash
python main.py
```
Or run the frontend directly:
```bash
cd frontend
npm start
```

## 🧠 Logic
The application uses the Windows API to identify the foreground window, extracts the title, and applies a series of cleaning heuristics to identify the game name while stripping away platform suffixes and metadata.
