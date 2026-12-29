const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const { spawn } = require('child_process');

let mainWindow;
let pythonProcess;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 700,
    height: 500,
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false
    },
    frame: false,
    transparent: true,
    resizable: true,
    backgroundColor: '#00000000'
  });

  mainWindow.webContents.on('did-finish-load', () => {
    const windowAtLoad = mainWindow;
    // Public, presentation-only UI JSON; no renderer navigation or native data.
    import('./pulse-ui.mjs').then(async ({loadPulseUi}) => {
      const ui=await loadPulseUi();
      if(windowAtLoad && !windowAtLoad.isDestroyed()) windowAtLoad.webContents.send('pulse-ui',ui);
    }).catch(()=>{ /* built-in UI remains */ });
    import('./pulse-brand.mjs').then(async ({loadPulseBrand}) => {
      const settings = await loadPulseBrand();
      if (windowAtLoad && !windowAtLoad.isDestroyed()) {
        windowAtLoad.webContents.send('pulse-brand', settings);
      }
    }).catch(() => { /* local brand defaults remain available */ });
  });
  mainWindow.loadFile('index.html');
}

function startBackend() {
  // Use relative path to backend/detector.py
  const backendPath = path.join(__dirname, '..', 'backend', 'detector.py');
  
  // Spawn Python process
  pythonProcess = spawn('python', [backendPath]);

  pythonProcess.stdout.on('data', (data) => {
    try {
      const message = JSON.parse(data.toString());
      if (mainWindow) {
        mainWindow.webContents.send('game-update', message);
      }
    } catch (e) {
      console.error('Failed to parse backend data:', data.toString());
    }
  });

  pythonProcess.stderr.on('data', (data) => {
    console.error(`Backend Error: ${data}`);
  });

  pythonProcess.on('close', (code) => {
    console.log(`Backend process exited with code ${code}`);
  });
}

app.whenReady().then(() => {
  createWindow();
  startBackend();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    if (pythonProcess) pythonProcess.kill();
    app.quit();
  }
});

ipcMain.on('close-app', () => {
  if (pythonProcess) pythonProcess.kill();
  app.quit();
});

ipcMain.on('minimize-window', () => {
  if (mainWindow) mainWindow.minimize();
});

ipcMain.on('force-refresh', () => {
  if (pythonProcess) {
    pythonProcess.kill();
    startBackend();
  }
});
