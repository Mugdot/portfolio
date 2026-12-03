# MD Productions — Portfolio

The home page is a CRT TV on the floor of a dark room under one spotlight (three.js, model in `assets/tv/`). One second after it appears, the camera moves into the screen, the TV powers on, a logo plays with a jingle, and a menu appears:

- **PLAY**: plays the showreel on the TV
- **ARCHIVE**: Videos, Music, Experience, Games (each one is its own page)

A soundtrack (`media/audio/soundtrack.mp3`, set under `soundtrack` in `content.js`) loops on every page. It fades in after the first click or key press, fades out before any video or track plays, and is credited in the footers and on the home menu.

Plain HTML/CSS/JS with no build step, so it runs free on GitHub Pages. All sounds are generated in the browser, so there are no audio files to manage.

## Files

| File | What it is |
| --- | --- |
| `content.js` | **The only file you edit.** Your name, bio, links, skills, showreel, videos, tracks, experience and games |
| `index.html` | The dark-room TV intro and menu |
| `videos.html`, `music.html`, `experience.html`, `games.html` | Archive pages |
| `media/videos`, `media/audio`, `media/thumbs` | Your files |

## Adding your work

1. Put files in `media/videos/` (mp4, H.264), `media/audio/` (mp3) and `media/thumbs/` (jpg/png).
2. Add an entry for each in `content.js`. There are commented examples for every section.
3. Set `showreel.file` to the video you want on the TV when someone presses PLAY.

> **File size:** GitHub refuses files over **100 MB** and works best when the repo stays under ~1 GB.
> Export at 1080p H.264 (about 8–12 Mbps). For long films, host on YouTube/Vimeo and link them.

## Preview locally

```powershell
python serve.py
```

Then open http://localhost:8765. `serve.py` (unlike `python -m http.server`) lets you drag along video and song timelines, the same as on GitHub Pages. Opening `index.html` directly from disk also works, but the music page's level meter only reacts to real audio when served.

## Publish on GitHub Pages

```powershell
gh repo create portfolio --public --source . --push
gh api -X POST repos/{owner}/portfolio/pages -f "source[branch]=main" -f "source[path]=/"
```

The site goes live at `https://<your-username>.github.io/portfolio/`.
