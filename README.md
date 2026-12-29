# PDC7_AirBoard

Browser-based hand and pen gesture studio built with HTML5 Canvas, MediaPipe Hands, and HSV cluster object tracking. It combines air drawing with six hands-free mini-games and a dedicated gesture guide.

## Live Demo (Vercel)

Deployed on Vercel: (https://pdc-7-air-board-python.vercel.app)

## Features

- **Air Draw**: Draw in mid-air with 1x normal, 2x mirror, or 6x mandala symmetry, Neon Glow, Smooth Pen, and Spray styles, rainbow color cycling, undo, clear, skeleton toggle, and PNG export.
- **6 Gesture Games**:
  - **Cyber Slicer**: Slash glowing orbs with your finger while avoiding red bombs.
  - **Air Pong**: High-sensitivity paddle control against an AI opponent (first to 5).
  - **Bubble Pop**: 30-second timer challenge to pop rising neon bubbles.
  - **Brick Breaker**: Slide the paddle to clear all neon bricks.
  - **Star Catcher**: Catch falling gold stars and dodge red meteors.
  - **Flappy Hand**: Steer through moving laser gates.
- **Hand & Pen / Object Input**: Switch between MediaPipe 5-finger hand tracking and HSV cluster object scanning for colored caps, pens, or bright lights.
- **Gesture Guide Tab**: Built-in reference for all hand gestures and restart controls.

## Folder Structure

```text
PDC7_AirBoard/
├── index.html
├── css/
│   └── style.css
├── js/
│   ├── tracker.js
│   └── app.js
└── README.md
```

## Features

- **Air Draw**: Draw in mid-air with 1x normal, 2x mirror, or 6x mandala symmetry, Neon Glow, Smooth Pen, and Spray styles, rainbow color cycling, undo, clear, skeleton toggle, and PNG export.
- **6 Gesture Games**:
  - **Cyber Slicer**: Slash glowing orbs with your finger while avoiding red bombs.
  - **Air Pong**: High-sensitivity paddle control against an AI opponent (first to 5).
  - **Bubble Pop**: 30-second timer challenge to pop rising neon bubbles.
  - **Brick Breaker**: Slide the paddle to clear all neon bricks.
  - **Star Catcher**: Catch falling gold stars and dodge red meteors.
  - **Flappy Hand**: Steer through moving laser gates.
- **Hand & Pen / Object Input**: Switch between MediaPipe 5-finger hand tracking and HSV cluster object scanning for colored caps, pens, or bright lights.
- **Gesture Guide Tab**: Built-in reference for all hand gestures and restart controls.

## Tech Stack

- **Frontend:** HTML5, CSS3, Vanilla JavaScript (zero external frameworks)
- **Canvas & Graphics:** HTML5 Canvas 2D API
- **Hand Tracking:** MediaPipe Hands (`@mediapipe/hands` via CDN)
- **Object / Pen Tracking:** Custom HSV color-space & cluster density algorithm (`js/tracker.js`)
- **Camera Input:** WebRTC / `navigator.mediaDevices.getUserMedia`
- **Version Control & Hosting:** Git, GitHub, Vercel (static deployment)

## Dependencies

- `@mediapipe/hands` (loaded via CDN in `index.html`, no `package.json` required)
- Optional Python PC Controller (if used): `opencv-python`, `mediapipe`, `pyautogui`
