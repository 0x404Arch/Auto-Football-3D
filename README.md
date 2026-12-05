# AutoFootball 3D

A real-time, physics-driven 3D football game built with Next.js, React Three Fiber, and Three.js. Play against a local AI opponent, join random matchmaking, or host and join private rooms.

![Demo](public/assets/Demo.png)

## Features

- Physics-based player movement, stamina, sprinting, ball collisions, goals, and wall rebounds
- Player vs. CPU matches with **Newbie**, **Pro**, and **Expert** AI difficulties
- Random matchmaking and private room flows for multiplayer
- Match formats based on time (**60 / 90 / 120 seconds**) or goals (**3 / 5 / 7 goals**)
- Four weather presets: clear day, sunset, rainy night, and snow
- Weather-dependent lighting, fog, particles, and ball/player handling
- Keyboard and touch controls
- Match pause, restart, quit, audio mute, and optional browser speech commentary
- Kickoff, goal, overtime, post-hit, possession, and full-time commentary
- Persistent player leaderboard with match and goal statistics
- Responsive broadcast-style scoreboard and match HUD

## Play

### Player vs. CPU

Choose **Player vs CPU** from the main menu, select a weather and match limit, then start the match. The CPU difficulty is available in the match setup panel.

### Multiplayer

The app supports:

- **Random Match**: join a matchmaking queue
- **Private Room**: create a room or enter a room code

The client connects to Socket.IO through the same origin and listens for match snapshots and events. A compatible Socket.IO host must provide the multiplayer, room, matchmaking, and pause/restart events used by the client.

### Controls

| Action | Keyboard | Touch |
| --- | --- | --- |
| Move | `W` / `A` / `S` / `D` or arrow keys | Virtual joystick |
| Sprint | `Shift` | Sprint button |
| Pass / tap kick | Quick-tap `Space` | Quick-tap Kick |
| Shoot / charged kick | Hold `Space`, then release | Hold, then release Kick |
| Pause | `Esc` or `P` | HUD pause button |

## Tech Stack

- Next.js 16 App Router
- Three.js
- React Three Fiber
- TypeScript
- Tailwind CSS
- Socket.IO client
- Web Audio API
- Browser Speech Synthesis API
- Lucide React and Motion

## Getting Started

### Prerequisites

- Node.js 20.9 or newer
- npm

### Install and run

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

For a production build:

```bash
npm run build
npm start
```

Run static checks with:

```bash
npm run lint
```

## Match Rules

Matches can end by:

- The selected time limit, with overtime if the score is tied
- Reaching the selected goal limit

In overtime, the first goal wins. The current implementation starts overtime when a timed match finishes with an equal score.

## Leaderboard

The leaderboard helper in `server/leaderboard.ts` reads and writes `data/leaderboard.json`. Each entry includes wins, losses, goals for and against, best goal difference, points, matches played, and the last match mode.

The browser submits and retrieves leaderboard data through `/api/leaderboard`. This repository provides the leaderboard persistence helpers, but does not currently include the corresponding Next.js API route or an included multiplayer server process.

## Project Structure

```text
app/                 Next.js App Router pages and global styles
components/          Menu, HUD, leaderboard, touch controls, and game client
scene/               Three.js arena, stadium, player models, and weather
shared/              Shared match types and fixed-timestep physics
audio/               Sound and spoken-match commentary engines
server/              Leaderboard storage and ranking helpers
data/                Persisted leaderboard JSON
public/assets/       Kick, run, wall, and goal-cheer audio
```

## Development Notes

- Local `pvc` matches run the shared 60 Hz fixed-timestep physics loop in the browser.
- Multiplayer matches use the client as a networked view and send input/kick commands over Socket.IO.
- The 3D scene supports a software-WebGL fallback notice and restores the match view when WebGL context is lost or restored.
- Player names are saved in `localStorage` and are limited to 18 characters by the leaderboard sanitizer.

---