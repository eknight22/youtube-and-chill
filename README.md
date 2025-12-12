# YouTube and Chill

A desktop app that transforms YouTube into a lean-back, TV-like continuous streaming experience.

## Features

- Search YouTube and select a starting video
- Continuous auto-playing queue built from related videos
- Fullscreen-only playback
- Keyboard-only controls
- Focus slider to control topic drift vs discovery
- Session persistence (resume where you left off)

## Keyboard Controls

| Key | Action |
|-----|--------|
| Space | Play/pause |
| Left/Right | Skip back/forward 10s |
| N / P | Next/previous video |
| [ / ] | Speed down/up |
| , / . | Frame step (when paused) |
| M | Mute/unmute |
| Scroll | Zoom at cursor |
| Tab | Toggle focus slider |
| Esc | Exit to search |

## Installation

```bash
npm install
npm start
```

## Development

Built with Electron. Uses a webview to embed YouTube.com and injects JavaScript to control playback and scrape related video suggestions.

## License

MIT
