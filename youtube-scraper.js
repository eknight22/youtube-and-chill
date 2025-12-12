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
    try {
      await this.scraperWindow.loadURL(watchUrl);
    } catch (err) {
      return [];
    }

    // Scroll to trigger lazy-loading of sidebar
    await this.scraperWindow.webContents.executeJavaScript(`
      window.scrollTo(0, 500);
      setTimeout(() => window.scrollTo(0, 0), 500);
    `);
    await new Promise(resolve => setTimeout(resolve, 4000));

    const videos = await this.scraperWindow.webContents.executeJavaScript(`
      (function() {
        const videos = [];

        // Try standard selectors
        let panels = document.querySelectorAll('ytd-compact-video-renderer');
        if (panels.length === 0) {
          panels = document.querySelectorAll('#related ytd-compact-video-renderer');
        }

        for (let i = 0; i < Math.min(panels.length, 10); i++) {
          const el = panels[i];
          const titleEl = el.querySelector('#video-title') || el.querySelector('a[title]');
          const channelEl = el.querySelector('.ytd-channel-name');
          const linkEl = el.querySelector('a[href*="watch"]');

          if (titleEl && linkEl) {
            const href = linkEl.getAttribute('href');
            const videoId = href ? href.split('v=')[1]?.split('&')[0] : null;

            if (videoId) {
              videos.push({
                id: videoId,
                title: titleEl.textContent?.trim() || titleEl.getAttribute('title') || '',
                channel: channelEl ? channelEl.textContent.trim() : 'Unknown',
                thumbnail: 'https://i.ytimg.com/vi/' + videoId + '/mqdefault.jpg'
              });
            }
          }
        }

        // Fallback: extract from any video links in the sidebar
        if (videos.length === 0) {
          const sidebarLinks = document.querySelectorAll('#secondary a[href*="/watch?v="], #related a[href*="/watch?v="]');
          const seen = new Set();
          sidebarLinks.forEach(link => {
            const href = link.getAttribute('href');
            const videoId = href?.split('v=')[1]?.split('&')[0];
            if (videoId && !seen.has(videoId)) {
              seen.add(videoId);
              const title = link.getAttribute('title') || link.textContent?.trim() || '';
              if (title && title.length > 3) {
                videos.push({
                  id: videoId,
                  title: title.substring(0, 100),
                  channel: 'Unknown',
                  thumbnail: 'https://i.ytimg.com/vi/' + videoId + '/mqdefault.jpg'
                });
              }
            }
          });
        }

        return videos;
      })()
    `);

    return videos;
  }

  destroy() {
    if (this.scraperWindow) {
      this.scraperWindow.close();
      this.scraperWindow = null;
    }
  }
}

module.exports = YouTubeScraper;
