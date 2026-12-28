# MAZ Face Studio v2

MAZ Face Studio v2 is a Persian, right-to-left, single-page facial animation studio for the character Kimia. It combines a live portrait stage with facial controls, webcam-driven expressions, an audio lane, and a timeline for recording and replaying performances. The app prepares performance data and available media for an external Colab rendering workflow; it does not render a finished video itself.

## Features

- **Live portrait stage:** Manipulate Kimia's face with a WebGL 2D mesh, direct-drag controls, optional control handles, and subtle live motion.
- **Emotion presets:** Choose from nine presets—neutral, smile, grin, wink, surprise, sad, angry, smirk, and laugh—with eased transitions.
- **Fine controls:** Adjust head pose, intensity, eyes, brows, mouth, jaw, and cheeks using grouped sliders, including separate left/right controls.
- **Webcam face tracking:** Use MediaPipe Face Landmarker to drive facial expressions from a webcam. You can also record webcam footage as a driving video for the export package.
- **Audio lane:** Upload an audio file or record microphone audio, view its waveform on the timeline, and preview jaw movement based on audio amplitude. This is an amplitude preview, not precise lip-sync.
- **Performance timeline:** Record and play back facial rig frames, seek through a performance, and add emotion beats on a BPM grid.
- **Export package:** Download performance JSON and available audio/video files individually, or as a ZIP with a Colab render guide and Kimia's source portrait. The guide describes the external rendering route; rendering is not performed by this app.

Webcam and microphone features require browser permission. Webcam access generally requires `localhost` or a secure (HTTPS) origin. Face tracking also loads the MediaPipe model from Google's hosted model URL.

## Tech stack

- React 19 and TypeScript
- Vite 8
- Tailwind CSS 4
- WebGL 2 for portrait mesh rendering
- MediaPipe Tasks Vision for webcam face tracking
- Browser media APIs for camera, microphone, and audio playback
- JSZip for ZIP export; Lucide React for icons

## Run locally

Requires Node.js and npm.

```sh
npm install --legacy-peer-deps
npm run dev
```

The legacy peer-dependency flag is needed with the current Vite and esbuild version ranges.
Vite serves the development app on port `3000` and binds to `0.0.0.0` (so it can be reached from other devices on the network).

Available package scripts:

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite development server. |
| `npm run build` | Build the production app into `dist/`. |
| `npm run preview` | Preview the production build locally. |
| `npm run lint` | Type-check with TypeScript (`tsc --noEmit`). |
| `npm run clean` | Remove `dist/` and `server.js`. |

## Project structure

```text
.
├── public/
│   ├── assets/aistudio/   # Kimia portrait/reference images and project brief
│   └── mediapipe-wasm/    # MediaPipe vision runtime files
├── src/
│   ├── components/        # Stage, controls, emotion pads, timeline, and export UI
│   ├── data/              # Emotion and rig presets
│   ├── engine/            # WebGL mesh renderer, webcam tracking, and audio handling
│   ├── types/             # Rig and timeline data types
│   ├── App.tsx            # Studio state and feature coordination
│   ├── index.css          # Global styles
│   └── main.tsx           # React entry point
├── index.html             # Persian RTL document shell
├── package.json           # Dependencies and npm scripts
├── tsconfig.json          # TypeScript configuration
└── vite.config.ts         # Vite, React, and Tailwind configuration
```
