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
