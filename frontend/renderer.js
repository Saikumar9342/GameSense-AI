const { ipcRenderer } = require('electron');

// UI Elements
const gameTitle = document.getElementById('game-title');
const gameStatus = document.getElementById('game-status');
const agentStatus = document.getElementById('agent-status');
const confidenceFill = document.getElementById('confidence-fill');
const neuralLogs = document.getElementById('neural-logs');
const timerDisplay = document.getElementById('session-timer');
const closeBtn = document.getElementById('close-btn');
const minimizeBtn = document.getElementById('minimize-btn');
const themeBtns = document.querySelectorAll('.theme-btn');
const refreshBtn = document.getElementById('refresh-btn');
const neuralGrid = document.querySelector('.neural-grid');

let sessionStartTime = null;
let timerInterval = null;
let lastStatus = 'Scanning...';

// AI Agent Personality
const AI_LOG_MESSAGES = [
    "Analyzing visual buffer for game signatures...",
    "Neural weights synchronized with system processes",
    "Pattern recognition active: Searching for UI anchors",
    "Filtering background noise: Windows/System ignored",
    "Scanning process memory for known game offsets",
    "Sub-module 'Game-Sense' v2.0 optimized for detection",
    "Heuristic engine at peak performance",
    "Cross-referencing telemetry with local database...",
    "Vsync-aligned neural scan in progress",
    "GPU-accelerated pattern matching active"
];

function updateTimer() {
    if (!sessionStartTime) return;
    const now = new Date();
    const diff = Math.floor((now - sessionStartTime) / 1000);
    const hrs = Math.floor(diff / 3600).toString().padStart(2, '0');
    const mins = Math.floor((diff % 3600) / 60).toString().padStart(2, '0');
    const secs = (diff % 60).toString().padStart(2, '0');
    timerDisplay.innerText = `${hrs}:${mins}:${secs}`;
}

function startTimer() {
    if (timerInterval) return;
    sessionStartTime = new Date();
    timerInterval = setInterval(updateTimer, 1000);
}

function stopTimer() {
    clearInterval(timerInterval);
    timerInterval = null;
    sessionStartTime = null;
    timerDisplay.innerText = '00:00:00';
}

function addNeuralLog(message) {
    const entry = document.createElement('div');
    entry.className = 'log-entry';
    entry.innerText = `> ${message}`;
    neuralLogs.appendChild(entry);
    neuralLogs.scrollTop = neuralLogs.scrollHeight;
    
    // Keep only last 15 logs
    while (neuralLogs.children.length > 15) {
        neuralLogs.removeChild(neuralLogs.firstChild);
    }
}

function updateAgentTelemetry(data) {
    if (!data) return;
    
    if (data.agent_data) {
        // Update Agent Status Badge
        if (agentStatus) agentStatus.innerText = data.agent_data.action || 'SCANNING...';
        
        // Update Confidence Bar
        const conf = data.agent_data.confidence || 0;
        confidenceFill.style.width = `${conf}%`;
        
        // Add specific logs if they exist
        if (data.agent_data.logs) {
            data.agent_data.logs.forEach(log => addNeuralLog(log));
        }
    }

    // Random AI flavor
    if (Math.random() > 0.85) {
        const randomMsg = AI_LOG_MESSAGES[Math.floor(Math.random() * AI_LOG_MESSAGES.length)];
        addNeuralLog(randomMsg);
    }
}

// Window Controls
closeBtn.addEventListener('click', () => ipcRenderer.send('close-app'));
minimizeBtn.addEventListener('click', () => ipcRenderer.send('minimize-window'));

// Theme Logic
themeBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        const theme = btn.getAttribute('data-theme');
        document.body.className = theme === 'default' ? 'theme-default' : `theme-${theme}`;
        
        themeBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        localStorage.setItem('gs-theme', theme);
        addNeuralLog(`NEURAL INTERFACE THEME: ${theme.toUpperCase()}`);
    });
});

// Force Refresh
if (refreshBtn) {
    refreshBtn.addEventListener('click', () => {
        refreshBtn.classList.add('spinning');
        ipcRenderer.send('force-refresh');
        addNeuralLog("MANUAL NEURAL RE-SYNC INITIATED");
        setTimeout(() => refreshBtn.classList.remove('spinning'), 1000);
    });
}

// Load Persisted Theme
const savedTheme = localStorage.getItem('gs-theme');
if (savedTheme) {
    const targetBtn = document.querySelector(`.theme-btn[data-theme="${savedTheme}"]`);
    if (targetBtn) targetBtn.click();
}

// IPC Updates
ipcRenderer.on('game-update', (event, data) => {
    updateAgentTelemetry(data);

    if (!data || !data.game || data.game === 'No Game Detected') {
        if (lastStatus !== 'No Game Detected') {
            gameTitle.innerText = 'SEARCHING...';
            gameStatus.innerText = 'Neural Scanning';
            document.querySelector('.status-pill').classList.add('inactive');
            document.querySelector('.agent-info').classList.remove('scanning');
            neuralGrid.style.animationDuration = '20s';
            stopTimer();
            lastStatus = 'No Game Detected';
        }
        return;
    }

    // New Game Detected
    if (data.game !== lastStatus) {
        gameTitle.innerText = data.game.toUpperCase();
        gameStatus.innerText = 'Live Detection';
        document.querySelector('.status-pill').classList.remove('inactive');
        document.querySelector('.agent-info').classList.add('scanning');
        
        // Speed up grid on detection
        neuralGrid.style.animationDuration = '5s';
        
        stopTimer();
        startTimer();
        
        lastStatus = data.game;
        addNeuralLog(`TARGET LOCKED: ${data.game}`);
        addNeuralLog("INJECTING TELEMETRY STREAM...");
    }
});
