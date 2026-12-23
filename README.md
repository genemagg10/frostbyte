# FrostByte

A kid-friendly 3D downhill chase in the browser. Carve the ridge, hit jumps, and stay ahead of a goofy yeti.

Play locally:

```bash
python3 -m http.server 8080
```

Then open `http://localhost:8080`.

## Controls

- Keyboard: arrows or WASD to carve, Space to jump, Space again in the air to flip
- Touch: drag to steer, tap JUMP, optional TILT
- Easy mode is on the title card

## Build a static folder

```bash
npm install
npm run build
```

The previous 2D game lives in `legacy/`.
