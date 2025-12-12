# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm install    # Install dependencies
npm start      # Run the Electron app
```

## Architecture

YouTube and Chill is an Electron app that provides a TV-like continuous YouTube streaming experience. The app embeds YouTube.com in a webview and uses JavaScript injection to scrape search results, related videos, and control playback.

### Main Process (main.js)

Orchestrates the application:
- Creates fullscreen BrowserWindow with webview support
- Manages application state (current video, history, settings)
- Handles IPC communication with renderer
- Coordinates between scraper, queue manager, and session manager

### Core Modules

- **youtube-scraper.js**: Hidden BrowserWindow that loads YouTube pages and executes JavaScript to scrape search results and "Up Next" sidebar suggestions
- **queue-manager.js**: Determines next video based on focus level (discovery vs focused mode) by filtering scraped suggestions against original search terms
- **session-manager.js**: Persists state to `~/.youtube-and-chill/session.json` for resume capability

### Renderer (renderer/)

Two views that load in the main BrowserWindow:
- **index.html/search.js**: Search screen with query input and results grid
- **player.html/player.js**: Video player with YouTube embed webview, handles keyboard controls and zoom

### IPC Communication

```
Renderer → Main (via ytcAPI.send):
  - 'user-action': search, select-video, resume, next, previous, exit, focus-change
  - 'video-ended': triggers auto-advance

Main → Renderer (via webContents.send):
  - 'show-results': search results array
  - 'show-resume': session available
  - 'load-video': video object to play
  - 'update-info': overlay data
```

### Preload (preload.js)

Exposes `window.ytcAPI` with whitelisted IPC channels for secure main↔renderer communication.

## Key Implementation Details

- **Video scraping**: Uses `executeJavaScript()` on hidden BrowserWindow to parse YouTube's DOM for video data
- **Quality selection**: Injects script into embed to call `player.setPlaybackQualityRange()` for highest quality
- **Video end detection**: Polls video element via interval checking `currentTime >= duration - 1`
- **Zoom**: CSS transform with cursor-relative transform-origin
- **Focus slider**: Values 0-1 control how strictly next video must match original search (0=discovery, 1=strict)
