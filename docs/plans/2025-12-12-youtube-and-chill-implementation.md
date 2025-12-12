# YouTube and Chill Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Build an Electron desktop app that turns YouTube into a lean-back, TV-like continuous streaming experience with keyboard controls.

**Architecture:** Electron app with embedded webview loading YouTube.com. JavaScript injected into webview handles scraping, auto-advancement, and keyboard controls. Main process manages window, global shortcuts, and session persistence.

**Tech Stack:** Electron, Node.js, vanilla JavaScript for injection, JSON for persistence

**Design Doc:** `docs/plans/2025-12-12-youtube-and-chill-design.md`

---

## Phase 1: Project Setup

### Task 1: Initialize Electron Project

**Files:**
- Create: `package.json`
- Create: `main.js`
- Create: `.gitignore`

**Step 1: Initialize npm project**

```bash
cd "/Users/eknight/YouTube and Chill 2"
npm init -y
```

**Step 2: Install Electron**

```bash
npm install electron --save-dev
```

**Step 3: Create .gitignore**

```gitignore
node_modules/
dist/
.DS_Store
```

**Step 4: Create minimal main.js**

```javascript
const { app, BrowserWindow } = require('electron');

let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    fullscreen: true,
    autoHideMenuBar: true,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true
    }
  });

  mainWindow.loadURL('https://www.youtube.com');
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  app.quit();
});
```

**Step 5: Update package.json scripts**

Add to package.json:
```json
{
  "main": "main.js",
  "scripts": {
    "start": "electron ."
  }
}
```

**Step 6: Verify - run the app**

```bash
npm start
```

Expected: Fullscreen window opens with YouTube.com loaded.

**Step 7: Commit**

```bash
git add -A
git commit -m "feat: initialize Electron project with YouTube webview"
```

---

### Task 2: Add Preload Script and Basic IPC

**Files:**
- Create: `preload.js`
- Modify: `main.js`

**Step 1: Create preload.js**

```javascript
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('ytcAPI', {
  send: (channel, data) => {
    const validChannels = ['video-ended', 'queue-updated', 'user-action'];
    if (validChannels.includes(channel)) {
      ipcRenderer.send(channel, data);
    }
  },
  receive: (channel, callback) => {
    const validChannels = ['play-next', 'seek', 'control'];
    if (validChannels.includes(channel)) {
      ipcRenderer.on(channel, (event, ...args) => callback(...args));
    }
  }
});
```

**Step 2: Update main.js to use preload**

```javascript
const { app, BrowserWindow } = require('electron');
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

  mainWindow.loadURL('https://www.youtube.com');
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  app.quit();
});
```

**Step 3: Verify**

```bash
npm start
```

Expected: App still launches, no errors in console.

**Step 4: Commit**

```bash
git add -A
git commit -m "feat: add preload script with IPC bridge"
```

---

## Phase 2: Search Interface

### Task 3: Create Custom Search Landing Page

**Files:**
- Create: `renderer/index.html`
- Create: `renderer/styles.css`
- Create: `renderer/search.js`
- Modify: `main.js`

**Step 1: Create renderer/index.html**

```html
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>YouTube and Chill</title>
  <link rel="stylesheet" href="styles.css">
</head>
<body>
  <div id="search-container">
    <input type="text" id="search-input" placeholder="Search YouTube..." autofocus>
    <button id="resume-btn" style="display: none;">Resume</button>
  </div>
  <div id="results-container"></div>
  <script src="search.js"></script>
</body>
</html>
```

**Step 2: Create renderer/styles.css**

```css
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

body {
  background: #0f0f0f;
  color: #fff;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  height: 100vh;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}

#search-container {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 20px;
}

#search-input {
  width: 600px;
  padding: 20px 30px;
  font-size: 24px;
  border: none;
  border-radius: 30px;
  background: #272727;
  color: #fff;
  outline: none;
}

#search-input:focus {
  box-shadow: 0 0 0 2px #3ea6ff;
}

#resume-btn {
  padding: 15px 40px;
  font-size: 18px;
  background: #3ea6ff;
  color: #0f0f0f;
  border: none;
  border-radius: 25px;
  cursor: pointer;
}

#resume-btn:hover {
  background: #65b8ff;
}

#results-container {
  display: none;
  flex-wrap: wrap;
  justify-content: center;
  gap: 20px;
  padding: 40px;
  max-width: 1400px;
}

#results-container.active {
  display: flex;
}

.video-card {
  width: 320px;
  cursor: pointer;
  transition: transform 0.2s;
}

.video-card:hover {
  transform: scale(1.05);
}

.video-card img {
  width: 100%;
  border-radius: 12px;
}

.video-card h3 {
  font-size: 14px;
  margin-top: 10px;
  line-height: 1.4;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.video-card p {
  font-size: 12px;
  color: #aaa;
  margin-top: 5px;
}
```

**Step 3: Create renderer/search.js**

```javascript
const searchInput = document.getElementById('search-input');
const resultsContainer = document.getElementById('results-container');
const resumeBtn = document.getElementById('resume-btn');

searchInput.addEventListener('keydown', async (e) => {
  if (e.key === 'Enter' && searchInput.value.trim()) {
    const query = searchInput.value.trim();
    window.ytcAPI.send('user-action', { type: 'search', query });
  }
});

window.ytcAPI.receive('show-results', (results) => {
  resultsContainer.innerHTML = '';
  results.forEach(video => {
    const card = document.createElement('div');
    card.className = 'video-card';
    card.innerHTML = `
      <img src="${video.thumbnail}" alt="${video.title}">
      <h3>${video.title}</h3>
      <p>${video.channel}</p>
    `;
    card.addEventListener('click', () => {
      window.ytcAPI.send('user-action', { type: 'select-video', video });
    });
    resultsContainer.appendChild(card);
  });
  document.getElementById('search-container').style.display = 'none';
  resultsContainer.classList.add('active');
});

window.ytcAPI.receive('show-resume', () => {
  resumeBtn.style.display = 'block';
});

resumeBtn.addEventListener('click', () => {
  window.ytcAPI.send('user-action', { type: 'resume' });
});
```

**Step 4: Update preload.js with new channels**

```javascript
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('ytcAPI', {
  send: (channel, data) => {
    const validChannels = ['video-ended', 'queue-updated', 'user-action'];
    if (validChannels.includes(channel)) {
      ipcRenderer.send(channel, data);
    }
  },
  receive: (channel, callback) => {
    const validChannels = ['play-next', 'seek', 'control', 'show-results', 'show-resume'];
    if (validChannels.includes(channel)) {
      ipcRenderer.on(channel, (event, ...args) => callback(...args));
    }
  }
});
```

**Step 5: Update main.js to load search page first**

```javascript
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
```

**Step 6: Verify**

```bash
npm start
```

Expected: Fullscreen dark page with search box centered.

**Step 7: Commit**

```bash
git add -A
git commit -m "feat: add custom search landing page"
```

---

### Task 4: Implement YouTube Search Scraping

**Files:**
- Create: `youtube-scraper.js`
- Modify: `main.js`

**Step 1: Create youtube-scraper.js**

```javascript
const { BrowserWindow } = require('electron');

class YouTubeScraper {
  constructor() {
    this.scraperWindow = null;
  }

  async init() {
    this.scraperWindow = new BrowserWindow({
      show: false,
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true
      }
    });
  }

  async search(query) {
    const searchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
    await this.scraperWindow.loadURL(searchUrl);

    // Wait for page to load
    await new Promise(resolve => setTimeout(resolve, 2000));

    const results = await this.scraperWindow.webContents.executeJavaScript(`
      (function() {
        const videos = [];
        const videoElements = document.querySelectorAll('ytd-video-renderer');

        for (let i = 0; i < Math.min(videoElements.length, 12); i++) {
          const el = videoElements[i];
          const titleEl = el.querySelector('#video-title');
          const channelEl = el.querySelector('#channel-name a, .ytd-channel-name a');
          const thumbEl = el.querySelector('img');
          const linkEl = el.querySelector('a#video-title');

          if (titleEl && linkEl) {
            const href = linkEl.getAttribute('href');
            const videoId = href ? href.split('v=')[1]?.split('&')[0] : null;

            if (videoId) {
              videos.push({
                id: videoId,
                title: titleEl.textContent.trim(),
                channel: channelEl ? channelEl.textContent.trim() : 'Unknown',
                thumbnail: 'https://i.ytimg.com/vi/' + videoId + '/mqdefault.jpg'
              });
            }
          }
        }
        return videos;
      })()
    `);

    return results;
  }

  async getUpNext(videoId) {
    const watchUrl = `https://www.youtube.com/watch?v=${videoId}`;
    await this.scraperWindow.loadURL(watchUrl);

    await new Promise(resolve => setTimeout(resolve, 3000));

    const suggestions = await this.scraperWindow.webContents.executeJavaScript(`
      (function() {
        const videos = [];
        const panels = document.querySelectorAll('ytd-compact-video-renderer');

        for (let i = 0; i < Math.min(panels.length, 10); i++) {
          const el = panels[i];
          const titleEl = el.querySelector('#video-title');
          const channelEl = el.querySelector('.ytd-channel-name');
          const linkEl = el.querySelector('a');

          if (titleEl && linkEl) {
            const href = linkEl.getAttribute('href');
            const videoId = href ? href.split('v=')[1]?.split('&')[0] : null;

            if (videoId) {
              videos.push({
                id: videoId,
                title: titleEl.textContent.trim(),
                channel: channelEl ? channelEl.textContent.trim() : 'Unknown',
                thumbnail: 'https://i.ytimg.com/vi/' + videoId + '/mqdefault.jpg'
              });
            }
          }
        }
        return videos;
      })()
    `);

    return suggestions;
  }

  destroy() {
    if (this.scraperWindow) {
      this.scraperWindow.close();
      this.scraperWindow = null;
    }
  }
}

module.exports = YouTubeScraper;
```

**Step 2: Update main.js to use scraper**

```javascript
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
```

**Step 3: Verify**

```bash
npm start
```

Type a search query and press Enter. Expected: Grid of video results appears.

**Step 4: Commit**

```bash
git add -A
git commit -m "feat: implement YouTube search scraping"
```

---

## Phase 3: Video Playback

### Task 5: Create Video Player View

**Files:**
- Create: `renderer/player.html`
- Create: `renderer/player.js`
- Create: `renderer/player.css`
- Modify: `main.js`
- Modify: `preload.js`

**Step 1: Create renderer/player.html**

```html
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>YouTube and Chill - Playing</title>
  <link rel="stylesheet" href="player.css">
</head>
<body>
  <webview id="youtube-player" src="about:blank" allowpopups></webview>
  <div id="overlay">
    <div id="video-info">
      <span id="video-title"></span>
      <span id="video-channel"></span>
    </div>
    <div id="playback-info">
      <span id="speed-display"></span>
      <span id="queue-position"></span>
    </div>
  </div>
  <div id="focus-slider-container" style="display: none;">
    <label>Focus</label>
    <input type="range" id="focus-slider" min="0" max="100" value="50">
    <div id="focus-labels">
      <span>Discovery</span>
      <span>Focused</span>
    </div>
  </div>
  <script src="player.js"></script>
</body>
</html>
```

**Step 2: Create renderer/player.css**

```css
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

body {
  background: #000;
  overflow: hidden;
  height: 100vh;
  width: 100vw;
}

#youtube-player {
  width: 100%;
  height: 100%;
  border: none;
}

#overlay {
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  padding: 20px 40px;
  background: linear-gradient(transparent, rgba(0,0,0,0.9));
  color: #fff;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  opacity: 0;
  transition: opacity 0.3s;
  pointer-events: none;
}

#overlay.visible {
  opacity: 1;
}

#video-info {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

#video-title {
  font-size: 18px;
  font-weight: 600;
}

#video-channel {
  font-size: 14px;
  color: #aaa;
}

#playback-info {
  display: flex;
  gap: 20px;
  font-size: 14px;
  color: #aaa;
}

#speed-display:empty {
  display: none;
}

#focus-slider-container {
  position: fixed;
  bottom: 100px;
  left: 50%;
  transform: translateX(-50%);
  background: rgba(0,0,0,0.9);
  padding: 20px 40px;
  border-radius: 12px;
  color: #fff;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
}

#focus-slider-container label {
  display: block;
  text-align: center;
  margin-bottom: 10px;
  font-size: 16px;
}

#focus-slider {
  width: 300px;
  cursor: pointer;
}

#focus-labels {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  color: #aaa;
  margin-top: 5px;
}
```

**Step 3: Create renderer/player.js**

```javascript
const player = document.getElementById('youtube-player');
const overlay = document.getElementById('overlay');
const videoTitle = document.getElementById('video-title');
const videoChannel = document.getElementById('video-channel');
const speedDisplay = document.getElementById('speed-display');
const queuePosition = document.getElementById('queue-position');
const focusContainer = document.getElementById('focus-slider-container');
const focusSlider = document.getElementById('focus-slider');

let overlayTimeout;
let currentSpeed = 1.0;
let zoomLevel = 1;

function showOverlay() {
  overlay.classList.add('visible');
  clearTimeout(overlayTimeout);
  overlayTimeout = setTimeout(() => {
    overlay.classList.remove('visible');
  }, 3000);
}

function updateOverlay(info) {
  videoTitle.textContent = info.title || '';
  videoChannel.textContent = info.channel || '';
  queuePosition.textContent = info.queuePosition || '';
  speedDisplay.textContent = currentSpeed !== 1 ? `${currentSpeed}x` : '';
}

window.ytcAPI.receive('load-video', (video) => {
  const url = `https://www.youtube.com/embed/${video.id}?autoplay=1&rel=0&modestbranding=1`;
  player.src = url;
  updateOverlay({ title: video.title, channel: video.channel });
  zoomLevel = 1;
  player.style.transform = '';
});

window.ytcAPI.receive('update-info', (info) => {
  updateOverlay(info);
  showOverlay();
});

player.addEventListener('dom-ready', () => {
  // Set highest quality
  player.executeJavaScript(`
    (function() {
      const video = document.querySelector('video');
      if (video) {
        // Attempt to set quality via YouTube's API
        const player = document.getElementById('movie_player');
        if (player && player.setPlaybackQualityRange) {
          player.setPlaybackQualityRange('hd1080', 'hd2160');
        }
      }
    })()
  `);
});

document.addEventListener('keydown', (e) => {
  showOverlay();

  switch(e.key) {
    case ' ':
      e.preventDefault();
      player.executeJavaScript(`document.querySelector('video')?.paused ? document.querySelector('video').play() : document.querySelector('video').pause()`);
      break;
    case 'ArrowLeft':
      player.executeJavaScript(`document.querySelector('video').currentTime -= 10`);
      break;
    case 'ArrowRight':
      player.executeJavaScript(`document.querySelector('video').currentTime += 10`);
      break;
    case 'n':
    case 'N':
      window.ytcAPI.send('user-action', { type: 'next' });
      break;
    case 'p':
    case 'P':
      window.ytcAPI.send('user-action', { type: 'previous' });
      break;
    case '[':
      currentSpeed = Math.max(0.25, currentSpeed - 0.25);
      player.executeJavaScript(`document.querySelector('video').playbackRate = ${currentSpeed}`);
      speedDisplay.textContent = currentSpeed !== 1 ? `${currentSpeed}x` : '';
      break;
    case ']':
      currentSpeed = Math.min(2, currentSpeed + 0.25);
      player.executeJavaScript(`document.querySelector('video').playbackRate = ${currentSpeed}`);
      speedDisplay.textContent = currentSpeed !== 1 ? `${currentSpeed}x` : '';
      break;
    case ',':
      player.executeJavaScript(`
        const v = document.querySelector('video');
        if (v.paused) v.currentTime -= 1/30;
      `);
      break;
    case '.':
      player.executeJavaScript(`
        const v = document.querySelector('video');
        if (v.paused) v.currentTime += 1/30;
      `);
      break;
    case 'm':
    case 'M':
      player.executeJavaScript(`document.querySelector('video').muted = !document.querySelector('video').muted`);
      break;
    case 'Tab':
      e.preventDefault();
      focusContainer.style.display = focusContainer.style.display === 'none' ? 'block' : 'none';
      break;
    case 'Escape':
      window.ytcAPI.send('user-action', { type: 'exit' });
      break;
  }
});

// Zoom at cursor
document.addEventListener('wheel', (e) => {
  e.preventDefault();
  const delta = e.deltaY > 0 ? -0.1 : 0.1;
  zoomLevel = Math.max(1, Math.min(3, zoomLevel + delta));

  if (zoomLevel === 1) {
    player.style.transform = '';
    player.style.transformOrigin = '';
  } else {
    const rect = player.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    player.style.transformOrigin = `${x}% ${y}%`;
    player.style.transform = `scale(${zoomLevel})`;
  }
}, { passive: false });

focusSlider.addEventListener('change', () => {
  window.ytcAPI.send('user-action', { type: 'focus-change', value: focusSlider.value / 100 });
});

// Listen for video end
setInterval(() => {
  player.executeJavaScript(`
    (function() {
      const v = document.querySelector('video');
      if (v && v.duration && v.currentTime >= v.duration - 1) {
        return true;
      }
      return false;
    })()
  `).then(ended => {
    if (ended) {
      window.ytcAPI.send('video-ended', {});
    }
  }).catch(() => {});
}, 1000);
```

**Step 4: Update preload.js**

```javascript
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('ytcAPI', {
  send: (channel, data) => {
    const validChannels = ['video-ended', 'queue-updated', 'user-action'];
    if (validChannels.includes(channel)) {
      ipcRenderer.send(channel, data);
    }
  },
  receive: (channel, callback) => {
    const validChannels = ['play-next', 'seek', 'control', 'show-results', 'show-resume', 'load-video', 'update-info'];
    if (validChannels.includes(channel)) {
      ipcRenderer.on(channel, (event, ...args) => callback(...args));
    }
  }
});
```

**Step 5: Update main.js with video selection handling**

```javascript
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
```

**Step 6: Verify**

```bash
npm start
```

Search, select a video. Expected: Video plays fullscreen in embed player.

**Step 7: Commit**

```bash
git add -A
git commit -m "feat: add video player view with keyboard controls"
```

---

## Phase 4: Queue Logic & Focus Slider

### Task 6: Implement Focus Slider Queue Logic

**Files:**
- Create: `queue-manager.js`
- Modify: `main.js`

**Step 1: Create queue-manager.js**

```javascript
class QueueManager {
  constructor(scraper) {
    this.scraper = scraper;
    this.originalSearch = '';
    this.focusLevel = 0.5;
  }

  setOriginalSearch(query) {
    this.originalSearch = query.toLowerCase();
  }

  setFocusLevel(level) {
    this.focusLevel = level;
  }

  async getNextVideo(currentVideoId) {
    const suggestions = await this.scraper.getUpNext(currentVideoId);

    if (suggestions.length === 0) {
      return null;
    }

    // Focus level: 0 = discovery (top pick), 1 = focused (must match search)
    if (this.focusLevel < 0.33) {
      // Discovery mode: just take YouTube's top suggestion
      return suggestions[0];
    } else if (this.focusLevel < 0.66) {
      // Balanced: prefer matches from top 5, fall back to top pick
      const searchTerms = this.originalSearch.split(' ').filter(t => t.length > 2);
      const top5 = suggestions.slice(0, 5);

      const match = top5.find(video => {
        const title = video.title.toLowerCase();
        const channel = video.channel.toLowerCase();
        return searchTerms.some(term => title.includes(term) || channel.includes(term));
      });

      return match || suggestions[0];
    } else {
      // Focused: require match, fall back to fresh search
      const searchTerms = this.originalSearch.split(' ').filter(t => t.length > 2);

      const match = suggestions.find(video => {
        const title = video.title.toLowerCase();
        const channel = video.channel.toLowerCase();
        return searchTerms.some(term => title.includes(term) || channel.includes(term));
      });

      if (match) {
        return match;
      }

      // Fall back to fresh search
      const searchResults = await this.scraper.search(this.originalSearch);
      // Skip videos we might have already seen (simple check by ID)
      return searchResults.find(v => v.id !== currentVideoId) || searchResults[0];
    }
  }
}

module.exports = QueueManager;
```

**Step 2: Update main.js to use QueueManager**

```javascript
const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const YouTubeScraper = require('./youtube-scraper');
const QueueManager = require('./queue-manager');

let mainWindow;
let scraper;
let queueManager;
let currentState = {
  originalSearch: '',
  currentVideo: null,
  history: [],
  settings: {
    focusLevel: 0.5,
    playbackSpeed: 1.0
  }
};

async function createWindow() {
  scraper = new YouTubeScraper();
  await scraper.init();
  queueManager = new QueueManager(scraper);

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

async function advanceToNext() {
  if (currentState.currentVideo) {
    currentState.history.push(currentState.currentVideo);
  }

  const nextVideo = await queueManager.getNextVideo(currentState.currentVideo?.id);
  if (nextVideo) {
    currentState.currentVideo = nextVideo;
    mainWindow.webContents.send('load-video', currentState.currentVideo);
    updateOverlayInfo();
  }
}

ipcMain.on('user-action', async (event, data) => {
  switch (data.type) {
    case 'search':
      currentState.originalSearch = data.query;
      queueManager.setOriginalSearch(data.query);
      const results = await scraper.search(data.query);
      mainWindow.webContents.send('show-results', results);
      break;

    case 'select-video':
      currentState.currentVideo = data.video;
      currentState.history = [];
      loadPlayer(data.video);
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
      }
      break;

    case 'exit':
      mainWindow.loadFile('renderer/index.html');
      break;

    case 'focus-change':
      currentState.settings.focusLevel = data.value;
      queueManager.setFocusLevel(data.value);
      break;
  }
});

ipcMain.on('video-ended', async () => {
  await advanceToNext();
});

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (scraper) scraper.destroy();
  app.quit();
});
```

**Step 3: Verify**

```bash
npm start
```

Test: Search, select video, let it play, press N for next. Test focus slider with Tab key.

**Step 4: Commit**

```bash
git add -A
git commit -m "feat: implement focus slider queue logic"
```

---

## Phase 5: Session Persistence

### Task 7: Add Session Save/Load

**Files:**
- Create: `session-manager.js`
- Modify: `main.js`
- Modify: `renderer/search.js`

**Step 1: Create session-manager.js**

```javascript
const fs = require('fs');
const path = require('path');
const os = require('os');

class SessionManager {
  constructor() {
    this.sessionDir = path.join(os.homedir(), '.youtube-and-chill');
    this.sessionFile = path.join(this.sessionDir, 'session.json');
    this.ensureDirectory();
  }

  ensureDirectory() {
    if (!fs.existsSync(this.sessionDir)) {
      fs.mkdirSync(this.sessionDir, { recursive: true });
    }
  }

  save(state) {
    const sessionData = {
      originalSearch: state.originalSearch,
      currentVideo: state.currentVideo,
      history: state.history.slice(-50), // Keep last 50 videos
      settings: state.settings
    };

    try {
      fs.writeFileSync(this.sessionFile, JSON.stringify(sessionData, null, 2));
    } catch (err) {
      console.error('Failed to save session:', err);
    }
  }

  load() {
    try {
      if (fs.existsSync(this.sessionFile)) {
        const data = fs.readFileSync(this.sessionFile, 'utf8');
        return JSON.parse(data);
      }
    } catch (err) {
      console.error('Failed to load session:', err);
    }
    return null;
  }

  hasSession() {
    return fs.existsSync(this.sessionFile) && this.load()?.currentVideo != null;
  }

  clear() {
    try {
      if (fs.existsSync(this.sessionFile)) {
        fs.unlinkSync(this.sessionFile);
      }
    } catch (err) {
      console.error('Failed to clear session:', err);
    }
  }
}

module.exports = SessionManager;
```

**Step 2: Update main.js with session management**

```javascript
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
```

**Step 3: Verify**

```bash
npm start
```

Test: Search and watch a video, close app, reopen. Resume button should appear.

**Step 4: Commit**

```bash
git add -A
git commit -m "feat: add session persistence with resume capability"
```

---

## Phase 6: Polish & Quality

### Task 8: Auto-Select Highest Quality

**Files:**
- Modify: `renderer/player.js`

**Step 1: Update player.js quality selection**

Find the `dom-ready` event listener and replace with:

```javascript
player.addEventListener('dom-ready', () => {
  // Set highest quality available
  player.executeJavaScript(`
    (function() {
      // Wait for player to be ready
      const checkPlayer = setInterval(() => {
        const video = document.querySelector('video');
        const player = document.getElementById('movie_player');

        if (player && typeof player.setPlaybackQualityRange === 'function') {
          clearInterval(checkPlayer);
          // Try to set highest quality
          const qualities = player.getAvailableQualityLevels();
          if (qualities && qualities.length > 0) {
            const highest = qualities[0]; // Usually hd2160, hd1080, etc.
            player.setPlaybackQualityRange(highest, highest);
          }
        }
      }, 500);

      // Stop checking after 10 seconds
      setTimeout(() => clearInterval(checkPlayer), 10000);
    })()
  `);
});
```

**Step 2: Verify**

```bash
npm start
```

Test: Play a video, check if quality is set to highest (visible in YouTube player settings if you right-click).

**Step 3: Commit**

```bash
git add -A
git commit -m "feat: auto-select highest video quality"
```

---

### Task 9: Final Cleanup and README

**Files:**
- Create: `README.md`
- Update: `package.json`

**Step 1: Update package.json with metadata**

```json
{
  "name": "youtube-and-chill",
  "version": "1.0.0",
  "description": "Lean-back TV-like YouTube streaming experience",
  "main": "main.js",
  "scripts": {
    "start": "electron ."
  },
  "author": "",
  "license": "MIT",
  "devDependencies": {
    "electron": "^28.0.0"
  }
}
```

**Step 2: Create README.md**

```markdown
# YouTube and Chill

A desktop app that transforms YouTube into a lean-back, TV-like continuous streaming experience.

## Features

- Search YouTube and select a starting video
- Continuous auto-playing queue built from related videos
- Fullscreen-only playback
- Keyboard-only controls
- Focus slider to control topic drift vs discovery
- Session persistence (resume where you left off)

## Keyboard Controls

| Key | Action |
|-----|--------|
| Space | Play/pause |
| ← / → | Skip back/forward 10s |
| N / P | Next/previous video |
| [ / ] | Speed down/up |
| , / . | Frame step (when paused) |
| M | Mute/unmute |
| Scroll | Zoom at cursor |
| Tab | Toggle focus slider |
| Esc | Exit to search |

## Installation

```bash
npm install
npm start
```

## Development

Built with Electron. Uses a webview to embed YouTube.com and injects JavaScript to control playback and scrape related video suggestions.

## License

MIT
```

**Step 3: Verify everything works end-to-end**

```bash
npm start
```

Full test: Search → Select → Watch → Skip → Adjust focus → Exit → Resume

**Step 4: Final commit**

```bash
git add -A
git commit -m "docs: add README and finalize package.json"
```

---

## Summary

**9 tasks total across 6 phases:**

1. Initialize Electron project
2. Add preload script and IPC
3. Create search landing page
4. Implement YouTube search scraping
5. Create video player view
6. Implement focus slider queue logic
7. Add session persistence
8. Auto-select highest quality
9. Final cleanup and README

**Execution:** Use `/superpowers:execute-plan` in a new session, pointing to this plan file.
