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
  // Use full YouTube watch page instead of embed (embed blocked with Error 153)
  const url = `https://www.youtube.com/watch?v=${video.id}`;
  player.src = url;
  updateOverlay({ title: video.title, channel: video.channel });
  zoomLevel = 1;
  player.style.transform = '';
  currentSpeed = 1.0;
  speedDisplay.textContent = '';
});

window.ytcAPI.receive('update-info', (info) => {
  updateOverlay(info);
  showOverlay();
});

// Listen for keyboard and wheel events from YouTube via console messages
player.addEventListener('console-message', (event) => {
  if (event.message.startsWith('YTC_KEY:')) {
    const key = event.message.replace('YTC_KEY:', '');
    handleKeyInput(key);
  } else if (event.message.startsWith('YTC_WHEEL:')) {
    const data = JSON.parse(event.message.replace('YTC_WHEEL:', ''));
    handleZoom(data.deltaY, data.clientX, data.clientY);
  }
});

player.addEventListener('dom-ready', () => {
  // Inject all handlers: auto-play, quality, UI hiding, keyboard, and wheel
  player.executeJavaScript(`
    (function() {
      // Input handlers (keyboard + wheel)
      if (!window.ytcInputInjected) {
        window.ytcInputInjected = true;

        document.addEventListener('keydown', (e) => {
          const dominated = ['n', 'N', 'p', 'P', '[', ']', ',', '.', 'Tab', 'Escape'];
          if (dominated.includes(e.key)) {
            e.preventDefault();
            e.stopPropagation();
            e.stopImmediatePropagation();
            console.log('YTC_KEY:' + e.key);
          }
        }, true);

        document.addEventListener('wheel', (e) => {
          e.preventDefault();
          e.stopPropagation();
          console.log('YTC_WHEEL:' + JSON.stringify({
            deltaY: e.deltaY,
            clientX: e.clientX,
            clientY: e.clientY
          }));
        }, { capture: true, passive: false });
      }

      // Wait for player to be ready
      const checkPlayer = setInterval(() => {
        const video = document.querySelector('video');
        const ytPlayer = document.getElementById('movie_player');

        if (ytPlayer && video) {
          clearInterval(checkPlayer);

          // Auto-play
          if (video.paused) {
            video.play().catch(() => {
              const playBtn = document.querySelector('.ytp-play-button');
              if (playBtn) playBtn.click();
            });
          }

          // Set highest quality
          if (typeof ytPlayer.setPlaybackQualityRange === 'function') {
            const qualities = ytPlayer.getAvailableQualityLevels();
            if (qualities && qualities.length > 0) {
              ytPlayer.setPlaybackQualityRange(qualities[0], qualities[0]);
            }
          }

          // Hide ALL YouTube UI elements
          if (!document.getElementById('ytc-hide-style')) {
            const style = document.createElement('style');
            style.id = 'ytc-hide-style';
            style.textContent = \`
              #masthead-container, #secondary, #below, #comments, #end,
              .ytp-chrome-top, .ytp-chrome-bottom, .ytp-gradient-top, .ytp-gradient-bottom,
              .ytp-progress-bar-container, .ytp-show-cards-title, .ytp-ce-element,
              .ytp-watermark, .ytp-youtube-button, .ytp-contextmenu, .ytp-popup,
              .ytp-spinner, .ytp-paid-content-overlay, .ytp-suggested-action,
              .iv-branding, .annotation, ytd-watch-flexy[flexy] #secondary,
              .ytp-endscreen-content, .ytp-ce-covering-overlay,
              ytd-compact-video-renderer, #related { display: none !important; }
              #primary { max-width: 100% !important; }
              #player-theater-container, #player, #movie_player, .html5-video-player {
                position: fixed !important;
                top: 0 !important; left: 0 !important;
                width: 100vw !important; height: 100vh !important;
                z-index: 9999 !important;
              }
              .html5-video-container, video {
                width: 100% !important; height: 100% !important;
                object-fit: contain !important;
              }
              .ytp-chrome-bottom { opacity: 0 !important; pointer-events: none !important; }
            \`;
            document.head.appendChild(style);
          }
        }
      }, 500);

      setTimeout(() => clearInterval(checkPlayer), 10000);
    })()
  `);
});

function handleKeyInput(key) {
  showOverlay();

  switch(key) {
    // YouTube handles natively: space, k (play/pause), arrows (seek), m (mute), </> (speed)
    case 'n':
    case 'N':
      window.ytcAPI.send('user-action', { type: 'next' });
      return true;
    case 'p':
    case 'P':
      window.ytcAPI.send('user-action', { type: 'previous' });
      return true;
    case '[':
      currentSpeed = Math.max(0.25, currentSpeed - 0.25);
      player.executeJavaScript(`document.querySelector('video').playbackRate = ${currentSpeed}`);
      speedDisplay.textContent = currentSpeed !== 1 ? `${currentSpeed}x` : '';
      return true;
    case ']':
      currentSpeed = Math.min(2, currentSpeed + 0.25);
      player.executeJavaScript(`document.querySelector('video').playbackRate = ${currentSpeed}`);
      speedDisplay.textContent = currentSpeed !== 1 ? `${currentSpeed}x` : '';
      return true;
    case ',':
      player.executeJavaScript(`
        const v = document.querySelector('video');
        if (v.paused) v.currentTime -= 1/30;
      `);
      return true;
    case '.':
      player.executeJavaScript(`
        const v = document.querySelector('video');
        if (v.paused) v.currentTime += 1/30;
      `);
      return true;
    case 'Tab':
      focusContainer.style.display = focusContainer.style.display === 'none' ? 'block' : 'none';
      return true;
    case 'Escape':
      window.ytcAPI.send('user-action', { type: 'exit' });
      return true;
  }
  return false;
}

// Handle keys when document has focus (before video loads or focus is outside webview)
document.addEventListener('keydown', (e) => {
  if (handleKeyInput(e.key)) {
    e.preventDefault();
  }
});

// Zoom handler (scroll down = zoom in, scroll up = zoom out)
function handleZoom(deltaY, clientX, clientY) {
  const delta = deltaY > 0 ? 0.1 : -0.1;
  zoomLevel = Math.max(1, Math.min(3, zoomLevel + delta));

  if (zoomLevel === 1) {
    player.style.transform = '';
    player.style.transformOrigin = '';
  } else {
    const rect = player.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * 100;
    const y = ((clientY - rect.top) / rect.height) * 100;
    player.style.transformOrigin = `${x}% ${y}%`;
    player.style.transform = `scale(${zoomLevel})`;
  }
}

// Zoom at cursor (when document has focus)
document.addEventListener('wheel', (e) => {
  e.preventDefault();
  handleZoom(e.deltaY, e.clientX, e.clientY);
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
