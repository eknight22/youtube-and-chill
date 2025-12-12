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
