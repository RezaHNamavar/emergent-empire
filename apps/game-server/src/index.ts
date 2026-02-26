import { WebSocketServer, WebSocket } from 'ws';
import http from 'http';
import jwt from 'jsonwebtoken';
import { v4 as uuidv4 } from 'uuid';
import type {
  GameId,
  PlayerId,
  ClientMessage,
  GameSettings,
} from '@emergent-empire/shared-types';
import { DEFAULT_SETTINGS } from '@emergent-empire/shared-types';
import { GameRoom } from './GameRoom.js';

const PORT = parseInt(process.env.GAME_SERVER_PORT ?? '3001', 10);
const JWT_SECRET = process.env.JWT_SECRET ?? 'dev-secret-change-in-production';

// ─── In-Memory State ──────────────────────────────────────────────

const gameRooms = new Map<GameId, GameRoom>();
const playerSessions = new Map<WebSocket, { userId: string; playerId?: PlayerId; gameId?: GameId }>();

// ─── HTTP Server + REST endpoints ─────────────────────────────────

const server = http.createServer((req, res) => {
  // CORS
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  const url = new URL(req.url ?? '/', `http://localhost:${PORT}`);
  const path = url.pathname;

  // ─── Auth: Simple token generation for dev ─────────
  if (path === '/api/auth/token' && req.method === 'POST') {
    let body = '';
    req.on('data', (chunk) => { body += chunk; });
    req.on('end', () => {
      try {
        const { username } = JSON.parse(body);
        const userId = uuidv4();
        const token = jwt.sign({ userId, username }, JWT_SECRET, { expiresIn: '24h' });
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ token, userId, username }));
      } catch {
        res.writeHead(400);
        res.end(JSON.stringify({ error: 'Invalid request' }));
      }
    });
    return;
  }

  // ─── List Games ────────────────────────────────────
  if (path === '/api/games' && req.method === 'GET') {
    const games = Array.from(gameRooms.values()).map((room) => ({
      gameId: room.gameId,
      status: room.getStatus(),
      players: room.getPlayerCount(),
    }));
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(games));
    return;
  }

  // ─── Create Game ───────────────────────────────────
  if (path === '/api/games' && req.method === 'POST') {
    let body = '';
    req.on('data', (chunk) => { body += chunk; });
    req.on('end', () => {
      try {
        const settings: Partial<GameSettings> = body ? JSON.parse(body) : {};
        const gameId = `game_${uuidv4().slice(0, 8)}` as GameId;
        const room = new GameRoom(gameId, {
          ...settings,
          seed: settings.seed ?? uuidv4(),
        });
        room.setOnGameOver((id, state) => {
          console.log(`Game ${id} completed. Winner: ${state.winnerId}`);
        });
        gameRooms.set(gameId, room);
        res.writeHead(201, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ gameId }));
      } catch {
        res.writeHead(400);
        res.end(JSON.stringify({ error: 'Invalid request' }));
      }
    });
    return;
  }

  // ─── Start Game ─────────────────────────────────────
  if (path.match(/^\/api\/games\/[^/]+\/start$/) && req.method === 'POST') {
    const gameId = path.split('/')[3] as GameId;
    const room = gameRooms.get(gameId);
    if (!room) {
      res.writeHead(404);
      res.end(JSON.stringify({ error: 'Game not found' }));
      return;
    }
    const started = room.startGame();
    if (started) {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ status: 'started' }));
    } else {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Cannot start game (need at least 2 players)' }));
    }
    return;
  }

  // ─── Get Game State ────────────────────────────────
  if (path.startsWith('/api/games/') && !path.includes('/start') && req.method === 'GET') {
    const gameId = path.split('/')[3] as GameId;
    const room = gameRooms.get(gameId);
    if (!room) {
      res.writeHead(404);
      res.end(JSON.stringify({ error: 'Game not found' }));
      return;
    }
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
      gameId: room.gameId,
      status: room.getStatus(),
      players: room.getPlayers().map((p) => ({
        playerId: p.playerId,
        alias: p.alias,
        isAI: p.isAI,
      })),
    }));
    return;
  }

  // ─── 404 ───────────────────────────────────────────
  res.writeHead(404);
  res.end(JSON.stringify({ error: 'Not found' }));
});

// ─── WebSocket Server ─────────────────────────────────────────────

const wss = new WebSocketServer({ server });

wss.on('connection', (ws: WebSocket) => {
  console.log('New WebSocket connection');

  ws.on('message', (data) => {
    try {
      const msg: ClientMessage = JSON.parse(data.toString());
      handleMessage(ws, msg);
    } catch (err) {
      ws.send(JSON.stringify({ type: 'error', message: 'Invalid message format' }));
    }
  });

  ws.on('close', () => {
    const session = playerSessions.get(ws);
    if (session) {
      console.log(`Player disconnected: ${session.userId}`);
      playerSessions.delete(ws);
    }
  });
});

function handleMessage(ws: WebSocket, msg: ClientMessage): void {
  switch (msg.type) {
    case 'authenticate': {
      try {
        const payload = jwt.verify(msg.token, JWT_SECRET) as { userId: string; username: string };
        playerSessions.set(ws, { userId: payload.userId });
        ws.send(JSON.stringify({ type: 'authenticated', userId: payload.userId, username: payload.username }));
      } catch {
        ws.send(JSON.stringify({ type: 'error', message: 'Invalid token' }));
      }
      break;
    }

    case 'join_game': {
      const session = playerSessions.get(ws);
      if (!session) {
        ws.send(JSON.stringify({ type: 'error', message: 'Not authenticated' }));
        return;
      }

      const room = gameRooms.get(msg.gameId);
      if (!room) {
        ws.send(JSON.stringify({ type: 'error', message: 'Game not found' }));
        return;
      }

      const playerId = room.addPlayer(session.userId, session.userId.slice(0, 8), ws);
      if (!playerId) {
        ws.send(JSON.stringify({ type: 'error', message: 'Cannot join game' }));
        return;
      }

      session.playerId = playerId;
      session.gameId = msg.gameId;

      // Send game info
      ws.send(JSON.stringify({
        type: 'joined_game',
        gameId: msg.gameId,
        playerId,
      }));
      break;
    }

    case 'submit_orders': {
      const session = playerSessions.get(ws);
      if (!session?.playerId || !session.gameId) return;

      const room = gameRooms.get(session.gameId);
      room?.submitOrders(session.playerId, msg.orders);
      break;
    }

    case 'ready': {
      const session = playerSessions.get(ws);
      if (!session?.playerId || !session.gameId) return;

      const room = gameRooms.get(session.gameId);
      room?.markReady(session.playerId);
      break;
    }

    case 'chat': {
      const session = playerSessions.get(ws);
      if (!session?.playerId || !session.gameId) return;

      const room = gameRooms.get(session.gameId);
      room?.handleChat(session.playerId, msg.to, msg.content);
      break;
    }

    default: {
      // Handle start_game via WebSocket too
      const anyMsg = msg as any;
      if (anyMsg.type === 'start_game') {
        const session = playerSessions.get(ws);
        if (!session?.gameId) return;
        const room = gameRooms.get(session.gameId);
        room?.startGame();
      }
      break;
    }
  }
}

// ─── Start ────────────────────────────────────────────────────────

server.listen(PORT, () => {
  console.log(`Emergent Empire Game Server running on :${PORT}`);
  console.log(`  WebSocket: ws://localhost:${PORT}`);
  console.log(`  REST API:  http://localhost:${PORT}/api`);
});

export { gameRooms, GameRoom };
