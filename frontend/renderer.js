const { ipcRenderer } = require('electron');

// UI Elements
const gameTitle = document.getElementById('game-title');
const gameStatus = document.getElementById('game-status');
const agentStatus = document.getElementById('agent-status');
const neuralLogs = document.getElementById('neural-logs');
const timerDisplay = document.getElementById('session-timer');
const closeBtn = document.getElementById('close-btn');
const minimizeBtn = document.getElementById('minimize-btn');
const themeBtns = document.querySelectorAll('.theme-btn');
const codesList = document.getElementById('codes-list');
const neuralGrid = document.querySelector('.neural-grid');

let sessionStartTime = null;
let timerInterval = null;
let lastStatus = 'Scanning...';
let currentCodes = [];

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

const safeText=(v,max=180)=>typeof v==='string'?v.slice(0,max):'';
const el=(tag,css,content)=>{const n=document.createElement(tag);if(css)n.className=css;if(content!==undefined)n.textContent=content;return n;};
function renderCodes(codes) {
    const list=Array.isArray(codes) ? codes.slice(0,100).filter(x=>x && typeof x==='object').map(x=>({
      code:safeText(x.code),reward:safeText(x.reward,400),status:safeText(x.status,40),source:safeText(x.source,100)
    })) : [];
    if (JSON.stringify(list) === JSON.stringify(currentCodes)) return;
    currentCodes = list;
    codesList.replaceChildren();
    if(!list.length){
      const placeholder=el('div','code-placeholder');
      placeholder.append(el('div','placeholder-icon','⌕'),el('div','placeholder-text','No code listings available.'));
      codesList.appendChild(placeholder);return;
    }
    for(const item of list){
      const card=el('div','code-item'), row=el('div','code-value-row');
      const button=el('button','copy-btn',item.status==='SCANNING'?'Waiting':'Copy');
      button.type='button';button.disabled=!item.code||item.code==='SEARCHING'||item.status==='SCANNING';
      button.addEventListener('click',async()=>{
        try{await navigator.clipboard.writeText(item.code);button.textContent='Copied';addNeuralLog('Code copied.');setTimeout(()=>{button.textContent='Copy'},1800)}
        catch{button.textContent='Copy failed'}
      });
      row.append(el('div','code-text',item.code||'Not available'),button);
      const meta=el('div','code-meta');meta.append(el('span','',item.status||'Status unavailable'),el('span','',item.source||'Source unavailable'));
      card.append(row,el('div','code-desc',item.reward),meta);codesList.appendChild(card);
    }
}

// Display observed detector outcomes; random neural scores and logs are not shown.
function updateAgentTelemetry(data) {
    if (data && Array.isArray(data.codes)) renderCodes(data.codes);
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
        addNeuralLog('Theme changed.');
    });
});

// Load Persisted Theme
const savedTheme = localStorage.getItem('gs-theme');
if (['default','emerald','cyber','onyx'].includes(savedTheme)) {
    const targetBtn = document.querySelector(`.theme-btn[data-theme="${savedTheme}"]`);
    if (targetBtn) targetBtn.click();
}

// IPC Updates. No invented confidence or provider connection states.
ipcRenderer.on('game-update', (_event, data) => {
    updateAgentTelemetry(data);
    if (!data || typeof data.game!=='string' || !data.game || data.game==='No Game Detected') {
        if(lastStatus!=='No Game Detected') {
            gameTitle.textContent='No game detected';
            gameStatus.textContent='Waiting for a detected game';
            agentStatus.textContent='No game detected';
            document.querySelector('.status-pill').style.opacity='0.8';
            neuralGrid.style.animationDuration='20s';
            stopTimer();
            renderCodes([]);
            addNeuralLog('Detector reported no game.');
            lastStatus='No Game Detected';
        }
        return;
    }
    if(data.game!==lastStatus) {
        gameTitle.textContent=safeText(data.game,180);
        gameStatus.textContent='Detector reported a game';
        agentStatus.textContent='Game reported';
        document.querySelector('.status-pill').style.opacity='1';
        neuralGrid.style.animationDuration='5s';
        stopTimer();startTimer();
        lastStatus=data.game;
        addNeuralLog('Game reported: '+safeText(data.game,180));
    }
});

// Only local DOM presentation. No new renderer-to-main command surface.
ipcRenderer.on('pulse-brand', async (_event, settings) => {
    try {
        const { validateProduct, applyBrand, accessibleOnColor } = await import('./brand-consumer.mjs');
        const product = validateProduct(settings);
        const root = document.documentElement;
        applyBrand(root, product, { reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches });
        // Use a verified solid fill, rather than mismatched foreground on a two-color gradient.
        const box = document.querySelector('.logo-box');
        if (box) { box.style.background = product.primaryColor; box.style.color = accessibleOnColor(product.primaryColor); }
        const title = document.getElementById('brand-name');
        if (title) title.textContent = product.displayName;
        document.title = product.displayName;
    } catch { /* keep the local presentation */ }
});
// Actual local desktop presentation only: known enum attributes, no new native IPC commands.
ipcRenderer.on('pulse-ui', async (_event, config) => {
  try {
    const {applyPulseUi}=await import('./pulse-ui.mjs');
    applyPulseUi(document.documentElement,config);
  } catch { /* preserve built-in UI */ }
});
