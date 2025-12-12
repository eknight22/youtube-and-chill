# YouTube and Chill - Design Document

## Overview

YouTube and Chill is an Electron desktop app that transforms YouTube into a lean-back, TV-like continuous streaming experience. One search, one click, then endless auto-playing content with keyboard-only controls.

### Core Philosophy

- Eliminate decision fatigue after initial video selection
- Fullscreen-only reinforces the "TV mode" mental model
- No settings screens, no menus, no chrome - just video

### What It Is NOT

- Not a YouTube replacement (use YouTube for browsing/discovery)
- Not a downloader (streams via webview, nothing saved locally except queue state)
- Not trying to beat YouTube's algorithm (leverages it via sidebar scraping)

## v1 Scope (MVP)

- Search results grid to select first video
- Auto-playing queue built from YouTube's "Up Next" sidebar
- Fullscreen-only playback
- Keyboard controls (play/pause, seek, skip, speed, zoom, mute, frame step)
- Focus slider for topic drift control
- Auto-select highest resolution for display
- Optional session resume
- Age-restricted content via logged-in Google account

## User Flow

### App Launch

1. App opens fullscreen with dark background and centered search box
2. If previous session exists, "Resume" button appears alongside search box
3. User clicks Resume or types a search query

### Search & Selection

4. User types query, hits Enter
5. Results grid appears (YouTube search results scraped from page)
6. User clicks one video - grid disappears, playback begins immediately

### Continuous Playback

7. Video plays fullscreen, no UI visible
8. As video approaches end (~10s remaining), app scrapes "Up Next" sidebar
9. Focus slider logic filters/selects next video
10. Seamless transition to next video
11. Repeat indefinitely

### User Intervention

- Any keyboard input briefly shows minimal overlay (current video title, queue position)
- N/P keys navigate queue
- Esc exits to search screen (queue preserved)

### Session End

- Esc returns to search screen
- Close app saves queue state to disk
- Reopen app shows Resume option

## Technical Architecture

### Stack

- **Electron** - App shell, window management, keyboard handling
- **Chromium webview** - Embedded YouTube.com
- **Local JSON file** - Queue state persistence

### Main Process (Node.js)

- Launches fullscreen BrowserWindow
- Registers global keyboard shortcuts
- Manages app lifecycle
- Reads/writes session state to `~/.youtube-and-chill/session.json`

### Renderer Process (Webview)

- Loads YouTube.com
- Injects JavaScript to:
  - Scrape search results into selectable grid
  - Extract "Up Next" sidebar suggestions
  - Auto-advance when video ends
  - Force highest quality on video load
  - Intercept keyboard events
  - Apply CSS zoom transforms at cursor position

### IPC Communication

- Renderer to Main: "video ended", "queue updated", "user skipped"
- Main to Renderer: "play next", "seek", "change speed", "zoom"

### File Structure

```
youtube-and-chill/
├── main.js           # Electron main process
├── preload.js        # Secure bridge to webview
├── renderer/
│   ├── inject.js     # YouTube page manipulation
│   └── overlay.js    # Minimal UI overlay
└── session.json      # Persisted queue state
```

## Keyboard Controls

| Key | Action |
|-----|--------|
| Space | Play/pause |
| ← | Skip back 10 seconds |
| → | Skip forward 10 seconds |
| N | Next video |
| P | Previous video (in queue history) |
| `[` | Decrease playback speed (0.25x steps) |
| `]` | Increase playback speed (0.25x steps) |
| `,` | Previous frame (while paused) |
| `.` | Next frame (while paused) |
| M | Mute/unmute |
| Scroll wheel | Zoom in/out at cursor position |
| Tab | Toggle focus slider overlay |
| Esc | Exit to search screen |

### Overlay Behavior

- Normally hidden - just video
- Any key press triggers overlay fade-in (except Esc)
- Shows: video title, channel, playback speed (if not 1x), queue position
- Auto-fades after 2-3 seconds of no input
- Semi-transparent dark bar at bottom, white text

### Zoom Behavior

- Scroll up = zoom in, centered on cursor position
- Scroll down = zoom out toward 1x
- Max zoom ~3x
- Resets to 1x on video change

## Queue Algorithm

### Queue Building

- When current video has ~10 seconds remaining, scrape YouTube's "Up Next" sidebar
- Sidebar typically shows 10-20 suggestions
- Apply focus slider logic to select next video
- Add selection to queue, preload metadata

### Focus Slider

| Setting | Behavior |
|---------|----------|
| **Discovery** (left) | Accept YouTube's top "Up Next" pick - maximum drift |
| **Balanced** (middle) | Pick from top 5, prefer videos matching original search keywords |
| **Focused** (right) | Only accept videos matching original search terms; fall back to fresh search if none |

### Queue Structure

- History of played videos (for P key navigation)
- Upcoming video (next 1)
- Original search term for focus filtering

### Edge Cases

- Video unavailable/deleted: auto-skip to next
- Sidebar fails to load: retry once, fall back to search-based queue
- End of related content: prompt for new search

## Data Persistence

### Session File

Location: `~/.youtube-and-chill/session.json`

```json
{
  "originalSearch": "lo-fi hip hop",
  "currentVideo": {
    "id": "jfKfPfyJRdk",
    "title": "lofi hip hop radio...",
    "channel": "Lofi Girl"
  },
  "history": [
    { "id": "...", "title": "...", "channel": "..." }
  ],
  "settings": {
    "focusSlider": 0.5,
    "playbackSpeed": 1.0
  }
}
```

### Save Triggers

- On every video advancement
- On clean app exit
- Not on force-quit (acceptable minor data loss)

### Not Saved

- Zoom level (resets each video)
- Mute state (defaults unmuted)
- Video timestamp (resumes from video start)

## Future Features (v2+)

### Thumbs Up/Down Preference Learning

- `T` key cycles: neutral, thumbs up, thumbs down
- Thumbs down: skip + add channel/keywords to soft blocklist
- Thumbs up: increase weight for channel/keywords in queue selection
- Simple heuristic weighting, no ML
- Data stored in `~/.youtube-and-chill/preferences.json`

### Potential Ideas (Not Committed)

- Channel blocklist management UI
- Multiple profiles for different moods
- Queue preview overlay
- Browsable watch history
- Playback statistics
- Remote control via phone/web

### Explicitly Out of Scope

- Downloading/saving videos
- Playlist import
- Social features
- ML/AI recommendations
