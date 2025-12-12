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

player.addEventListener('dom-ready', () => {
  // Auto-play, set highest quality, and clean up YouTube UI
  player.executeJavaScript(`
    (function() {
      const checkPlayer = setInterval(() => {
        const video = document.querySelector('video');
        const ytPlayer = document.getElementById('movie_player');

        if (ytPlayer && video) {
          clearInterval(checkPlayer);

          // Auto-play
          if (video.paused) {
            video.play().catch(() => {
              // Click play button as fallback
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

          // Request fullscreen within YouTube player
          if (typeof ytPlayer.setFullscreen === 'function') {
            ytPlayer.setFullscreen(true);
          }

          // Hide YouTube page elements for cleaner look
          const style = document.createElement('style');
          style.textContent = \`
            #masthead-container, #secondary, #below, #comments,
            .ytp-chrome-top, .ytp-gradient-top, #end,
            ytd-watch-flexy[flexy] #secondary { display: none !important; }
            #primary { max-width: 100% !important; }
            #player-theater-container, #player {
              position: fixed !important;
              top: 0 !important; left: 0 !important;
              width: 100vw !important; height: 100vh !important;
              z-index: 9999 !important;
            }
            .html5-video-container, video {
              width: 100% !important; height: 100% !important;
            }
          \`;
          document.head.appendChild(style);
        }
      }, 500);

      setTimeout(() => clearInterval(checkPlayer), 10000);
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
