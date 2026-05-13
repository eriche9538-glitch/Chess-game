import express from 'express';
import cors from 'cors';
import { WebSocketServer } from 'ws';
import { createServer } from 'http';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

import authRoutes from './routes/auth.js';
import gamesRoutes from './routes/games.js';
import lobbyRoutes from './routes/lobby.js';
import { verifySession } from './utils/auth.js';
import { gameInstances } from './routes/games.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const app = express();
const server = createServer(app);
const wss = new WebSocketServer({ server });

const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());

if (process.env.NODE_ENV === 'production') {
  app.use(express.static(join(__dirname, 'dist')));
} else {
  app.use(express.static(join(__dirname, 'public')));
}

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/games', gamesRoutes);
app.use('/api/lobby', lobbyRoutes);

// WebSocket connections map
const wsConnections = new Map(); // gameId -> [ws1, ws2]
const userConnections = new Map(); // userId -> ws

// WebSocket handler
wss.on('connection', (ws) => {
  let currentGameId = null;
  let currentUserId = null;

  ws.on('message', (message) => {
    try {
      const data = JSON.parse(message);

      switch (data.type) {
        case 'join_lobby': {
          const { token } = data;
          const session = verifySession(token);
          
          if (!session) {
            ws.send(JSON.stringify({ error: 'Invalid token' }));
            return;
          }

          currentUserId = session.userId;
          userConnections.set(session.userId, ws);

          ws.send(JSON.stringify({
            type: 'joined_lobby',
            message: 'Connected to lobby'
          }));

          break;
        }

        case 'join_game': {
          const { gameId, token } = data;
          const session = verifySession(token);
          
          if (!session) {
            ws.send(JSON.stringify({ error: 'Invalid token' }));
            return;
          }

          currentGameId = gameId;
          currentUserId = session.userId;

          userConnections.set(session.userId, ws);

          if (!wsConnections.has(gameId)) {
            wsConnections.set(gameId, []);
          }
          wsConnections.get(gameId).push(ws);

          ws.send(JSON.stringify({
            type: 'joined_game',
            gameId,
            message: 'Connected to game'
          }));

          // Notify other player
          const gameWs = wsConnections.get(gameId);
          if (gameWs.length > 1) {
            gameWs.forEach(client => {
              if (client !== ws && client.readyState === 1) {
                client.send(JSON.stringify({
                  type: 'opponent_connected',
                  message: 'Opponent is now online'
                }));
              }
            });
          }

          break;
        }

        case 'move': {
          const { gameId, from, to } = data;
          const gameInstance = gameInstances.get(gameId);

          if (!gameInstance) {
            ws.send(JSON.stringify({ error: 'Game not found' }));
            return;
          }

          const playerColor = gameInstance.players[currentUserId];
          if (gameInstance.chess.currentPlayer !== playerColor) {
            ws.send(JSON.stringify({ error: 'Not your turn' }));
            return;
          }

          const valid = gameInstance.chess.makeMove(from, to);
          if (!valid) {
            ws.send(JSON.stringify({ error: 'Invalid move' }));
            return;
          }

          const state = gameInstance.chess.getGameState();

          // Broadcast to all players in game
          const gameWs = wsConnections.get(gameId);
          const moveData = {
            type: 'move_made',
            from,
            to,
            state,
            player: playerColor
          };

          gameWs?.forEach(client => {
            if (client.readyState === 1) {
              client.send(JSON.stringify(moveData));
            }
          });

          break;
        }

        case 'get_valid_moves': {
          const { gameId, square } = data;
          const gameInstance = gameInstances.get(gameId);

          if (!gameInstance) {
            ws.send(JSON.stringify({ error: 'Game not found' }));
            return;
          }

          const moves = gameInstance.chess.getValidMoves(square);
          ws.send(JSON.stringify({
            type: 'valid_moves',
            square,
            moves
          }));

          break;
        }

        case 'resign': {
          const { gameId } = data;
          const gameInstance = gameInstances.get(gameId);

          if (gameInstance) {
            const playerColor = gameInstance.players[currentUserId];
            const winner = playerColor === 'white' ? 'black' : 'white';
            
            gameInstance.game.status = 'completed';
            gameInstance.game.result = `${winner}_win`;

            const gameWs = wsConnections.get(gameId);
            gameWs?.forEach(client => {
              if (client.readyState === 1) {
                client.send(JSON.stringify({
                  type: 'game_ended',
                  result: `${winner}_win`,
                  reason: 'opponent_resigned'
                }));
              }
            });
          }

          break;
        }

        case 'draw_offer': {
          const { gameId } = data;
          const gameWs = wsConnections.get(gameId);

          gameWs?.forEach(client => {
            if (client !== ws && client.readyState === 1) {
              client.send(JSON.stringify({
                type: 'draw_offered'
              }));
            }
          });

          break;
        }

        case 'accept_draw': {
          const { gameId } = data;
          const gameInstance = gameInstances.get(gameId);

          if (gameInstance) {
            gameInstance.game.status = 'completed';
            gameInstance.game.result = 'draw';

            const gameWs = wsConnections.get(gameId);
            gameWs?.forEach(client => {
              if (client.readyState === 1) {
                client.send(JSON.stringify({
                  type: 'game_ended',
                  result: 'draw'
                }));
              }
            });
          }

          break;
        }
      }
    } catch (error) {
      console.error('WebSocket error:', error);
    }
  });

  ws.on('close', () => {
    if (currentGameId && wsConnections.has(currentGameId)) {
      const gameWs = wsConnections.get(currentGameId);
      const index = gameWs.indexOf(ws);
      if (index > -1) {
        gameWs.splice(index, 1);
      }

      if (gameWs.length === 0) {
        wsConnections.delete(currentGameId);
      }

      // Notify remaining player
      gameWs?.forEach(client => {
        if (client.readyState === 1) {
          client.send(JSON.stringify({
            type: 'opponent_disconnected',
            message: 'Opponent has disconnected'
          }));
        }
      });
    }

    if (currentUserId) {
      userConnections.delete(currentUserId);
    }
  });

  ws.on('error', (error) => {
    console.error('WebSocket error:', error);
  });
});

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

if (process.env.NODE_ENV === 'production') {
  app.get('*', (req, res) => {
    res.sendFile(join(__dirname, 'dist', 'index.html'));
  });
}

server.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});

export { userConnections };
