const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const YouTubeScraper = require('./youtube-scraper');
const QueueManager = require('./queue-manager');
const SessionManager = require('./session-manager');

let mainWindow;
let scraper;
let queueManager;
let sessionManager;
let currentState = {
  originalSearch: '',
  currentVideo: null,
  history: [],
  settings: {
    focusLevel: 0.5,
    playbackSpeed: 1.0
  }
};
let advancingToNext = false;

async function createWindow() {
  scraper = new YouTubeScraper();
  await scraper.init();
  queueManager = new QueueManager(scraper);
  sessionManager = new SessionManager();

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

  mainWindow.webContents.once('did-finish-load', () => {
    if (sessionManager.hasSession()) {
      mainWindow.webContents.send('show-resume');
    }
  });
}

function loadPlayer(video) {
  mainWindow.loadFile('renderer/player.html');
  mainWindow.webContents.once('did-finish-load', () => {
    mainWindow.webContents.send('load-video', video);
    updateOverlayInfo();
  });
}

function updateOverlayInfo() {
  mainWindow.webContents.send('update-info', {
    title: currentState.currentVideo?.title,
    channel: currentState.currentVideo?.channel,
    queuePosition: `${currentState.history.length + 1} videos watched`
  });
}

function saveSession() {
  sessionManager.save(currentState);
}

async function advanceToNext() {
  if (advancingToNext) return;
  advancingToNext = true;

  try {
    if (currentState.currentVideo) {
      currentState.history.push(currentState.currentVideo);
    }

    const nextVideo = await queueManager.getNextVideo(currentState.currentVideo?.id);
    if (nextVideo) {
      currentState.currentVideo = nextVideo;
      mainWindow.webContents.send('load-video', currentState.currentVideo);
      updateOverlayInfo();
      saveSession();
    }
  } finally {
    advancingToNext = false;
  }
}

ipcMain.on('user-action', async (event, data) => {
  switch (data.type) {
    case 'search':
      currentState.originalSearch = data.query;
      currentState.history = [];
      queueManager.setOriginalSearch(data.query);
      const results = await scraper.search(data.query);
      mainWindow.webContents.send('show-results', results);
      break;

    case 'select-video':
      currentState.currentVideo = data.video;
      currentState.history = [];
      loadPlayer(data.video);
      saveSession();
      break;

    case 'resume':
      const savedSession = sessionManager.load();
      if (savedSession) {
        currentState = {
          ...currentState,
          ...savedSession
        };
        queueManager.setOriginalSearch(currentState.originalSearch);
        queueManager.setFocusLevel(currentState.settings.focusLevel);
        loadPlayer(currentState.currentVideo);
      }
      break;

    case 'next':
      await advanceToNext();
      break;

    case 'previous':
      if (currentState.history.length > 0) {
        const previousVideo = currentState.history.pop();
        currentState.currentVideo = previousVideo;
        mainWindow.webContents.send('load-video', currentState.currentVideo);
        updateOverlayInfo();
        saveSession();
      }
      break;

    case 'exit':
      saveSession();
      mainWindow.loadFile('renderer/index.html');
      mainWindow.webContents.once('did-finish-load', () => {
        if (sessionManager.hasSession()) {
          mainWindow.webContents.send('show-resume');
        }
      });
      break;

    case 'focus-change':
      currentState.settings.focusLevel = data.value;
      queueManager.setFocusLevel(data.value);
      saveSession();
      break;
  }
});

ipcMain.on('video-ended', async () => {
  await advanceToNext();
});

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  saveSession();
  if (scraper) scraper.destroy();
  app.quit();
});
