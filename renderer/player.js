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
