# 4-Player Game Engine

A modular, extensible game engine for building real-time multiplayer games playable in the browser on local networks. Built with **Three.js** (3D), **Socket.IO** (networking), and **Express** (HTTP).

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                        GAME ENGINE                           │
├──────────────────────┬──────────────────────────────────────┤
│       SERVER         │              CLIENT                  │
├──────────────────────┤──────────────────────────────────────┤
│ GameServer           │ GameClient                           │
│  ├─ State Machine    │  ├─ Socket Wrapper                   │
│  ├─ Player Manager   │  ├─ Renderer Interface               │
│  ├─ Timer Manager    │  ├─ AudioManager                     │
│  └─ Network Router   │  ├─ UIManager                        │
│                      │  └─ InputManager                     │
├──────────────────────┤──────────────────────────────────────┤
│ Systems              │ Renderers                            │
│  ├─ BoundarySystem   │  ├─ ThreeRenderer (default)          │
│  └─ PhysicsSystem    │  └─ (custom renderer)                │
├──────────────────────┤──────────────────────────────────────┤
│ Game Plugins         │ Game Assets                          │
│  └─ games/sumo-brawl │  └─ games/sumo-brawl                 │
└──────────────────────┴──────────────────────────────────────┘
```

## Quick Start

```bash
npm install
npm run dev
```

Open `http://localhost:3000` in your browser. On your local network, use `http://<your-ip>:3000`.

## Project Structure

```
├── shared/
│   └── constants.js          # Shared constants, event names, utils
├── server/
│   ├── index.js              # Entry point (Express + Socket.IO)
│   ├── core/
│   │   └── GameServer.js     # Core engine: state machine, players, network
│   ├── systems/
│   │   ├── BoundarySystem.js # Platform boundary checks (circle, square, etc.)
│   │   └── PhysicsSystem.js  # Collision, movement, powerup logic
│   └── games/
│       └── sumo-brawl/       # Sumo Brawl game plugin
│           └── index.js      # Arenas, powerups, styles, game rules
├── client/
│   ├── index.html            # HTML entry point
│   ├── main.js               # Client entry point
│   ├── core/
│   │   └── GameClient.js     # Core client: socket events, game loop
│   ├── renderers/
│   │   └── ThreeRenderer.js  # Three.js 3D renderer
│   ├── audio/
│   │   └── AudioManager.js   # Web Audio API sound effects
│   ├── ui/
│   │   └── UIManager.js      # DOM-based UI (lobby, HUD, overlays)
│   ├── input/
│   │   └── InputManager.js   # Keyboard + mobile joystick
│   └── styles/               # Modular CSS
├── docs/
│   └── ENGINE.md             # This file
└── package.json
```

## Creating a New Game

### 1. Create a Game Plugin

Create `server/games/my-game/index.js`:

```javascript
import { isOutsidePlatform } from '../../systems/BoundarySystem.js';
import { integrateMovement, resolveCollisions, updatePowerups } from '../../systems/PhysicsSystem.js';

export const playerNames = ['Alpha', 'Beta', 'Gamma', 'Delta'];
export const playerStyles = ['sphere', 'cube', 'capsule', 'diamond', 'mushroom'];
export const powerupTypes = ['speed', 'shield', 'giant', 'knockback'];

export const arenas = {
  circle: { id: 'circle', name: 'Circle', desc: 'Round arena', radius: 18, shape: 'circle' }
};

export function getSpawnPosition(slot, arena) {
  const angle = (slot / 4) * Math.PI * 2 - Math.PI / 2;
  return { x: Math.cos(angle) * 6, z: Math.sin(angle) * 6 };
}

export function spawnPowerupPosition(arena) {
  const a = Math.random() * Math.PI * 2;
  const r = Math.random() * (arena.radius || 18) * 0.6;
  return { x: Math.cos(a) * r, z: Math.sin(a) * r };
}

export function update(server) {
  const dt = 1 / 60;
  const arena = server.selectedArena();
  const { players, powerups } = server;

  integrateMovement(players, dt);

  Object.values(players).forEach(p => {
    if (!p.alive) return;
    if (isOutsidePlatform(p.x, p.z, arena)) {
      p.alive = false; p.vx = 0; p.vz = 0;
      // Award points, etc.
      server.io.emit('playerEliminated', { playerId: p.id, pusherId: null });
      server.checkRoundEnd();
    }
  });

  resolveCollisions(players);
  updatePowerups(players, powerups, (pid, type, puid) => {
    server.io.emit('powerupCollected', { playerId: pid, type, powerupId: puid });
  });
}

export function processInput(p, data) {
  const speed = 120 * p.speedMult;
  if (data.keys.includes('w')) p.vz -= speed * 0.016;
  if (data.keys.includes('s')) p.vz += speed * 0.016;
  if (data.keys.includes('a')) p.vx -= speed * 0.016;
  if (data.keys.includes('d')) p.vx += speed * 0.016;
  const max = 55 * p.speedMult;
  const cur = Math.hypot(p.vx, p.vz);
  if (cur > max) { p.vx = (p.vx / cur) * max; p.vz = (p.vz / cur) * max; }
}

export function processJoystick(p, data) {
  const speed = 120 * p.speedMult;
  p.vx += data.x * speed * 0.016;
  p.vz += data.y * speed * 0.016;
  const max = 55 * p.speedMult;
  const cur = Math.hypot(p.vx, p.vz);
  if (cur > max) { p.vx = (p.vx / cur) * max; p.vz = (p.vz / cur) * max; }
}

export function processDash(p) {
  const cur = Math.hypot(p.vx, p.vz);
  if (cur > 1) {
    const f = 30 * p.knockbackMult;
    p.vx = (p.vx / cur) * f;
    p.vz = (p.vz / cur) * f;
  }
}
```

### 2. Register the Plugin

Edit `server/index.js`:

```javascript
import * as myGame from './games/my-game/index.js';

const gameServer = new GameServer(io, {
  maxPlayers: 4,
  minPlayers: 2,
  winningScore: 5
}, {
  ...myGame,
  localIP: LOCAL_IP,
  port: PORT
}).init();
```

### 3. Customize Client

- **3D Models**: Extend `ThreeRenderer.js` or create your own renderer
- **Audio**: Extend `AudioManager.js` with custom sounds
- **UI**: Modify `UIManager.js` and CSS files
- **Input**: Add new input methods in `InputManager.js`

## Game Server API

### `GameServer(io, config, gamePlugin)`

| Method | Description |
|--------|-------------|
| `.init()` | Initialize the server, set default platform |
| `.handleConnection(socket)` | Wire up socket event handlers |
| `.startCountdown()` | Begin 3-2-1-GO countdown |
| `.startGame()` | Start the game round |
| `.checkRoundEnd()` | Check if round is over, handle scoring |
| `.clearTimers()` | Clear all active timers |

### Game Plugin Exports

| Export | Type | Required | Description |
|--------|------|----------|-------------|
| `playerNames` | `string[]` | Yes | Names for 4 player slots |
| `playerStyles` | `string[]` | Yes | Available player visual styles |
| `powerupTypes` | `string[]` | Yes | Available powerup types |
| `arenas` | `object` | Yes | Arena definitions keyed by ID |
| `getSpawnPosition(slot, arena)` | `function` | Yes | Return `{x, z}` spawn for slot |
| `spawnPowerupPosition(arena)` | `function` | Yes | Return `{x, z}` for powerup |
| `update(server)` | `function` | Yes | Called every tick (60fps) |
| `processInput(player, data)` | `function` | Yes | Handle keyboard input |
| `processJoystick(player, data)` | `function` | Yes | Handle mobile joystick |
| `processDash(player)` | `function` | Yes | Handle dash action |

## Configuration

### Default Config (`shared/constants.js`)

```javascript
{
  maxPlayers: 4,           // Max players per game
  minPlayers: 2,           // Min players to start
  winningScore: 5,         // Points to win the match
  countdownSeconds: 3,     // Countdown duration
  tickRate: 60,            // Server tick rate (fps)
  inputThrottleMs: 50,     // Input rate limit
  roundEndDelayMs: 4000,   // Delay between rounds
  matchEndDelayMs: 10000,  // Delay after match ends
  powerupMaxActive: 5,     // Max powerups on field
  powerupSpawnIntervalMs: 5000,
  powerupDurationSec: 8
}
```

## Network Protocol

### Server → Client Events

| Event | Payload | Description |
|-------|---------|-------------|
| `serverInfo` | `{ localIP, port }` | Server network info |
| `platformList` | `Arena[]` | Available arenas |
| `selectedPlatform` | `string` | Current arena ID |
| `playerList` | `PlayerInfo[]` | Lobby player list |
| `joined` | `{ slot, name }` | Join confirmation |
| `canStart` | — | Min players reached |
| `error` | `string` | Error message |
| `countdown` | `number` | Countdown value (3,2,1,0) |
| `gameStart` | `{ players, powerups, platform }` | Round started |
| `stateUpdate` | `Player[]` | 60fps state sync |
| `powerupSpawned` | `Powerup` | New powerup appeared |
| `powerupCollected` | `{ playerId, type, powerupId }` | Powerup collected |
| `playerEliminated` | `{ playerId, pusherId }` | Player fell off |
| `roundEnd` | `{ players, survivor }` | Round finished |
| `matchEnd` | `{ winner, players }` | Match finished |
| `backToLobby` | — | Return to lobby |

### Client → Server Events

| Event | Payload | Description |
|-------|---------|-------------|
| `join` | — | Join the game |
| `selectPlatform` | `string` | Choose arena |
| `selectStyle` | `string` | Choose player style |
| `startGame` | — | Start the game (host) |
| `input` | `{ keys: string[] }` | Keyboard input |
| `joystick` | `{ x: number, y: number }` | Mobile joystick |
| `dash` | — | Dash action |

## Built-in Arena Shapes

| Shape | Description | Boundary Check |
|-------|-------------|----------------|
| `circle` | Round platform | Distance from center > radius |
| `square` | Square platform | |x| or |z| > half-size |
| `cross` | Plus-shaped platform | Not in horizontal or vertical arm |
| `diamond` | Diamond/rhombus | |x| + |z| > radius |
| `hexagon` | Six-sided platform | Hexagonal distance check |

## Built-in Player Styles

| Style | Shape | Description |
|-------|-------|-------------|
| `sphere` | Sphere | Classic round player |
| `cube` | Box | Cube with edge highlights |
| `capsule` | Cylinder + spheres | Pill-shaped player |
| `diamond` | Octahedron | Diamond-shaped player |
| `mushroom` | Stem + cap | Mushroom-shaped player |

## Built-in Powerups

| Type | Effect | Duration |
|------|--------|----------|
| `speed` | 1.8x movement speed | 8s |
| `shield` | Visual shield effect | 8s |
| `giant` | 1.8x size, 2.5x mass | 8s |
| `knockback` | 2.5x knockback force | 8s |
