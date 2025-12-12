const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');

let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    fullscreen: true,
    autoHideMenuBar: true,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js')
    }
  });

  mainWindow.loadFile('renderer/index.html');
}

ipcMain.on('user-action', (event, data) => {
  console.log('User action:', data);
  // Will be implemented in next tasks
});

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  app.quit();
});
