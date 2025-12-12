const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const YouTubeScraper = require('./youtube-scraper');

let mainWindow;
let scraper;

async function createWindow() {
  scraper = new YouTubeScraper();
  await scraper.init();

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

ipcMain.on('user-action', async (event, data) => {
  if (data.type === 'search') {
    const results = await scraper.search(data.query);
    mainWindow.webContents.send('show-results', results);
  }
});

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (scraper) scraper.destroy();
  app.quit();
});
