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
