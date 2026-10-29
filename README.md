# LoomClone (frontend only)

A Loom-inspired screen + camera recorder UI built with React 19, TypeScript, Vite, Tailwind CSS v4, Lucide icons and TanStack Router (file-based routing, used instead of React Router).

## Run locally (Antigravity / any editor)

```bash
npm install
npm run dev
```

Open the URL Vite prints. Screen capture requires `localhost` or HTTPS and a desktop Chromium/Firefox browser.

## Structure

```
src/
  routes/            pages (file-based routes)
    login.tsx, signup.tsx
    _shell.tsx       sidebar layout wrapping the app pages
    _shell.dashboard.tsx, _shell.record.tsx, _shell.videos.index.tsx,
    _shell.videos.$videoId.tsx, _shell.shared.tsx, _shell.favorites.tsx, _shell.settings.tsx
  components/        app-shell, video-card, video-library, auth-form, logo
  lib/
    use-recorder.ts  real MediaRecorder + getDisplayMedia/getUserMedia hook
    video-store.tsx  in-memory library (swap for a cloud store later)
    videos.ts        types, helpers, clearly labelled SAMPLE_VIDEOS
  styles.css         design tokens
```

## What's real vs. placeholder

- Recording, pause/resume/stop, playback preview and download use real browser APIs.
- Recordings live in memory for the current tab only (lost on reload).
- Sample videos are marked "Sample" and have no media files.
- Login/sign up are UI only; public share links need cloud storage (not connected).
- Screen + Cam mode shows a live webcam bubble; the saved file contains the screen + mic. Canvas compositing is a next step in `use-recorder.ts`.
