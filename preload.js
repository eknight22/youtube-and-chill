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
