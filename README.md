# Collaborative Whiteboard

A real-time, multi-room collaborative whiteboard where multiple users can sketch together on the same canvas. Built with React, Node.js, WebSockets, and Redis, and fully containerized with Docker.

## Features

- **Real-time collaborative drawing** — strokes drawn by one client are broadcast instantly to every other client in the same room via WebSockets.
- **Multiple whiteboards** — any number of independent whiteboard rooms can be created; each room's drawing state and connections are fully isolated.
- **Persistence with optimized writes** — instead of writing every coordinate to the database (expensive at high draw frequency), only every 10th coordinate is persisted. On disconnect or reload, a line is drawn between persisted points to reconstruct the sketch without visual gaps.
- **Redis as the real-time buffer** — incoming coordinates are pushed to Redis first, which Node.js consumes and selectively flushes to persistent storage, decoupling drawing speed from database write speed.
- **Dockerized stack** — frontend, backend, Redis, and the database all run as separate services via Docker Compose for consistent local and production environments.

## Architecture

```
┌────────────┐     WebSocket      ┌────────────┐
│  React     │ ─────────────────▶ │  Node.js   │
│  (Canvas)  │ ◀───────────────── │  Server    │
└────────────┘   broadcast strokes└─────┬──────┘
                                        │
                         push every     │  sample every
                         coordinate     │  10th coordinate
                                        ▼
                                  ┌──────────┐      flush      ┌──────────┐
                                  │  Redis   │ ───────────────▶│ Database │
                                  └──────────┘                 └──────────┘
```

**Drawing flow:**
1. User draws on an HTML5 `<canvas>` in the React client.
2. Each point (x, y, room ID, stroke metadata) is emitted over a WebSocket connection to the Node.js server.
3. Node.js pushes the point to Redis and simultaneously broadcasts it to all other connected clients in the same room, so drawing appears live for everyone.
4. Node.js tracks a per-stroke counter and persists only every 10th coordinate to the database. This keeps database writes cheap even under heavy, high-frequency drawing input.
5. On client reconnect (or a new client joining an in-progress room), the server replays the persisted points and draws straight-line segments between them, so the sketch is visually continuous even though not every point was saved.

**Multi-room isolation:**
Each whiteboard is identified by a unique room ID. WebSocket connections are scoped to rooms (e.g. via socket namespaces/rooms), and Redis keys are prefixed by room ID, so state, broadcasts, and persistence for one whiteboard never leak into another.

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React, HTML5 Canvas |
| Backend | Node.js, WebSockets |
| Cache / real-time buffer | Redis |
| Persistence | Database (see `docker-compose.yml` for the configured service) |
| Infrastructure | Docker, Docker Compose |

## Why Redis + sampled persistence?

Drawing generates a very high volume of coordinate events (often tens per second per active user). Writing every single point straight to a relational/NoSQL database would create excessive write load and latency, especially with multiple concurrent users across multiple rooms.

By buffering points in Redis and only persisting every 10th coordinate:
- Live collaboration stays fast, since Redis and in-memory broadcast handle the high-frequency path.
- Database write volume is reduced by roughly 90%.
- The sketch can still be faithfully reconstructed after a disconnect, since line segments drawn between sparse persisted points closely approximate the original stroke.

## Getting Started

```bash
# Clone the repo
git clone <your-repo-url>
cd <project-folder>

# Start all services (frontend, backend, redis, database)
docker-compose up --build
```

The frontend will be available at `http://localhost:<frontend-port>` and the backend WebSocket server at `http://localhost:<backend-port>`.

> Update the ports/env vars below to match your actual `docker-compose.yml` and `.env` setup.

### Environment Variables

| Variable | Description |
|---|---|
| `REDIS_URL` | Connection string for the Redis instance |
| `DATABASE_URL` | Connection string for the persistence database |
| `WS_PORT` | Port the Node.js WebSocket server listens on |

## Project Structure

```
.
├── client/          # React frontend (canvas, drawing UI)
├── server/          # Node.js backend (WebSocket server, Redis client, persistence logic)
├── docker-compose.yml
└── README.md
```

## Future Improvements

- Undo/redo support per user
- Persist stroke color/width/tool metadata alongside coordinates
- Horizontal scaling of the WebSocket server with a Redis pub/sub adapter for multi-instance broadcast
- Export whiteboard as an image or PDF
