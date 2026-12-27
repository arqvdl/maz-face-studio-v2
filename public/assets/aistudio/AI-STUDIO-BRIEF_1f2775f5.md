# MAZ Face Studio v2 — rebuild brief for Google AI Studio

## Mission
Rebuild our existing facial-rig studio into a BETTER, much SIMPLER version. Do not start from zero conceptually: reuse every asset, lesson and proven route below. Output: a complete working web app (single-page), Persian RTL UI, dark studio look.

## What failed in v1 (fix these)
- UI far too complex: 35 sliders, panels everywhere. User rejected it.
- The grey rig head was a stylized blob; moving it did not visibly change the CHARACTER. User's exact demand: «با تکان دادن سر آدمک سر کرکتر و پوزیشن های چهره هم تغییر می‌کرد و صورت اون دچار تغییر میمیک میشد» — dragging the mannequin head must move Kimia's head position AND change her facial expression/mimic live, on her own face.

## Core experience (one screen, minimal)
1. Center stage: KIMIA's face itself (portrait image provided), large. It deforms live: head pitch/yaw/roll, gaze, brows, eyelids/blink/wink L-R, cheeks, nose scrunch, mouth smile/frown/open/asymmetric smirk, jaw. Implement with a 2D mesh warp over the portrait (WebGL or canvas triangulation with control points) + subtle parallax layers (hair/face/background) so head turns feel dimensional. Asymmetry everywhere.
2. Direct manipulation first: drag on the head = head pose; drag brows/eyes/mouth corners = those features; scroll/pinch = expression intensity. A small mannequin-head controller can sit in a corner as an alternative handle, synced both ways.
3. Emotion pads (big, few): neutral, smile, grin, wink, surprise, sad, angry/frown, smirk, laugh. Tap = animate to pose with natural easing + micro-motion (breathing, micro blinks, slight sway) so she never looks frozen.
4. Simple timeline strip at bottom: record performance (params per frame), play back, add emotion beats on a BPM grid. No dense keyframe editor.
5. Webcam mode: MediaPipe Face Landmarker drives Kimia's face live from the user's face; record driving video (MediaRecorder).
6. Voice lane: upload/record audio, waveform on timeline, jaw/mouth timing preview from amplitude (labelled preview, not final lip-sync).
7. Export package: performance JSON + recorded driving video + voice file + render instructions (below). QC checklist before export.
8. Advanced sliders exist but collapsed in one drawer, grouped (eyes/brows/mouth/head), L/R separate.

## Character: KIMIA only (single character, quality over quantity)
- Sheets: Kimia-Sheet-6Angle-1.jpg, Kimia-Sheet-6Angle-2.jpg (uploaded). Front portrait: Kimia-Source.jpg.
- Locks: dark brown/black straight bob to jaw/shoulders, full straight bangs, brown eyes, sharp black winged eyeliner, natural pink lips, fair skin, soft blush, small moles on nose/cheek, black ribbed turtleneck. Never drift identity.

## Proven render route (do not reinvent, present honestly in UI)
- LivePortrait on free Colab T4 PROVEN 2026-12-16: character portrait + real-face driving video -> identity preserved, expressions clear, skin natural. Notebook: Lili-LivePortrait-Colab-Test.ipynb in user's Drive (same pipeline, swap portrait to Kimia).
- LivePortrait does NOT take audio and does NOT accept a grey rig video (face detector needs a real face). Grey-rig export is only for future Wan VACE/HappyWan route.
- Precise lip-sync = performance video + voice -> MuseTalk (fast) or LatentSync (hero) on Colab. Persian accuracy unproven until tested; UI must say so.
- Bundled LivePortrait .pkl templates (wink/laugh/talking) are incompatible with current code (KeyError c_d_eyes_lst) — use driving videos.
- Install lesson: light install only (tyro, pykalman, onnxruntime-gpu, ffmpeg-python, lmdb, onnx); heavy pinned installs get SIGKILLed on Colab.

## User hardware / constraints
- PC: GTX 1650 4GB, i7 9th gen, 16GB RAM. Android phone too. App must be light and smooth.
- Persian RTL, Doran font preferred. One-screen, big touch targets, minimal text.
- No fake renders, no demo data presented as real. Honest labels for preview vs final.

## Deliverable
Complete app code, ready to run. Explain briefly: architecture, how the face warp works, how to add the Colab render step. Keep the UI radically simpler than v1.
