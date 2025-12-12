const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const YouTubeScraper = require('./youtube-scraper');

let mainWindow;
let scraper;
let currentState = {
  originalSearch: '',
  currentVideo: null,
  history: [],
  queue: [],
  focusLevel: 0.5
};

async function createWindow() {
  scraper = new YouTubeScraper();
  await scraper.init();

  mainWindow = new BrowserWindow({
    fullscreen: true,
    autoHideMenuBar: true,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js'),
      webviewTag: true
    }
  });

  mainWindow.loadFile('renderer/index.html');
}

function loadPlayer(video) {
  mainWindow.loadFile('renderer/player.html');
  mainWindow.webContents.once('did-finish-load', () => {
    mainWindow.webContents.send('load-video', video);
  });
}

ipcMain.on('user-action', async (event, data) => {
  switch (data.type) {
    case 'search':
      currentState.originalSearch = data.query;
      const results = await scraper.search(data.query);
      mainWindow.webContents.send('show-results', results);
      break;

    case 'select-video':
      currentState.currentVideo = data.video;
      currentState.history = [];
      loadPlayer(data.video);
      break;

    case 'next':
      if (currentState.currentVideo) {
        currentState.history.push(currentState.currentVideo);
      }
      // Get next from queue or fetch new
      if (currentState.queue.length > 0) {
        currentState.currentVideo = currentState.queue.shift();
      } else {
        const suggestions = await scraper.getUpNext(currentState.currentVideo.id);
        if (suggestions.length > 0) {
          currentState.currentVideo = suggestions[0];
        }
      }
      mainWindow.webContents.send('load-video', currentState.currentVideo);
      break;

    case 'previous':
      if (currentState.history.length > 0) {
        currentState.queue.unshift(currentState.currentVideo);
        currentState.currentVideo = currentState.history.pop();
        mainWindow.webContents.send('load-video', currentState.currentVideo);
      }
      break;

    case 'exit':
      mainWindow.loadFile('renderer/index.html');
      break;

    case 'focus-change':
      currentState.focusLevel = data.value;
      break;
  }
});

ipcMain.on('video-ended', async () => {
  // Auto-advance to next video
  if (currentState.currentVideo) {
    currentState.history.push(currentState.currentVideo);
    const suggestions = await scraper.getUpNext(currentState.currentVideo.id);
    if (suggestions.length > 0) {
      currentState.currentVideo = suggestions[0];
      mainWindow.webContents.send('load-video', currentState.currentVideo);
    }
  }
});

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (scraper) scraper.destroy();
  app.quit();
});
