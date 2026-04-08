# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Sumo Brawl — a real-time 4-player browser multiplayer game engine built with Three.js, Socket.IO, and Express. Pure JavaScript (ES modules), no TypeScript.

## Commands

```bash
npm install           # Install dependencies
npm run dev           # Run client (Vite, port 3000) + server concurrently
npm run client        # Client only (Vite dev server, port 3000)
npm run server        # Server only (Node.js, default port 3000, or PORT env)
npm run build         # Production build → dist/
```

No test framework or linter is configured.

## Architecture

**Client-server with authoritative server.** The server runs the game loop at 60 FPS, processes all input, and broadcasts state. Clients are renderers that send input and display received state.

### Server (`server/`)
- `index.js` — Express + Socket.IO entry point. Registers the game plugin and handles connections.
- `core/GameServer.js` — Core engine: state machine (LOBBY → COUNTDOWN → PLAYING → ROUND_END → MATCH_END), player management, powerup spawning, round/match logic.
- `systems/BoundarySystem.js` — Arena boundary checks for 5 shapes (circle, square, cross, diamond, hexagon).
- `systems/PhysicsSystem.js` — Collision resolution, movement integration, powerup activation/deactivation.
- `games/sumo-brawl/index.js` — Game plugin defining arenas, player styles, powerup types, spawn logic, input handlers, and the per-tick update function.

### Client (`client/`)
- `main.js` — Bootstraps all client systems.
- `core/GameClient.js` — Socket.IO event listeners, state management, delegates to renderer/audio/ui/input.
- `renderers/ThreeRenderer.js` — Three.js 3D scene: player models, arena platforms, powerups, particles, camera, lighting.
- `audio/AudioManager.js` — Procedural sound synthesis via Web Audio API (no audio files).
- `ui/UIManager.js` — DOM-based UI: lobby, HUD, countdown, game over, QR code for mobile access.
- `input/InputManager.js` — Keyboard (WASD/arrows/space) and mobile touch joystick input.
- `styles/` — Modular CSS (base, lobby, hud, overlays, mobile).

### Shared (`shared/`)
- `constants.js` — Game states enum, Socket.IO event names, default config values, utility functions (lerp, clamp, distance).

## Game Plugin System

Games are plugins registered in `server/index.js`. A plugin exports: `playerNames`, `playerStyles`, `powerupTypes`, `arenas`, `getSpawnPosition()`, `spawnPowerupPosition()`, `update()`, `processInput()`, `processJoystick()`, `processDash()`, and optionally `init()`, `initPowerups()`, `serializePlayer()`. See `docs/ENGINE.md` for the full API reference.

## Key Conventions

- All event names are defined in `shared/constants.js` (`EVENTS` object) — use these constants, not string literals.
- Vite proxies `/socket.io` from port 3000 → 3001 in dev mode.
- Server binds to `0.0.0.0` for LAN access. The server auto-detects local IP for QR codes.
- Physics: friction 0.92/frame, collision restitution 0.7, player state serialized as `{id, slot, name, x, z, vx, vz, alive, score, powerup, powerupTimer, radius, mass, shielded, speedMult, knockbackMult, giant, pushes, style}`.
