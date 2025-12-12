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
