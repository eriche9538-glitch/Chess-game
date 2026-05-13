import express from 'express';
import { authMiddleware } from '../utils/auth.js';
import { db } from '../utils/database.js';
import { ChessGame } from '../utils/chess.js';

const router = express.Router();

// Store active game instances in memory
export const gameInstances = new Map();

router.post('/create', authMiddleware, (req, res) => {
  const { opponentId } = req.body;
  if (!opponentId) {
    return res.status(400).json({ error: 'Opponent ID required' });
  }

  const opponent = db.getUserById(opponentId);
  if (!opponent) {
    return res.status(400).json({ error: 'Opponent not found' });
  }

  // Randomly assign colors
  const colors = Math.random() > 0.5;
  const whiteId = colors ? req.user.id : opponentId;
  const blackId = colors ? opponentId : req.user.id;

  const game = db.createGame(whiteId, blackId);
  
  // Create chess game instance
  const chessGame = new ChessGame();
  gameInstances.set(game.id, {
    chess: chessGame,
    game: game,
    players: {
      [whiteId]: 'white',
      [blackId]: 'black'
    }
  });

  res.json({ game, colors: colors ? 'white' : 'black' });
});

router.get('/:gameId', authMiddleware, (req, res) => {
  const { gameId } = req.params;
  const game = db.getGame(gameId);
  
  if (!game) {
    return res.status(404).json({ error: 'Game not found' });
  }

  if (game.whiteId !== req.user.id && game.blackId !== req.user.id) {
    return res.status(403).json({ error: 'You are not part of this game' });
  }

  const gameInstance = gameInstances.get(gameId);
  const state = gameInstance?.chess.getGameState() || {};

  res.json({
    game,
    state,
    yourColor: game.whiteId === req.user.id ? 'white' : 'black'
  });
});

router.post('/:gameId/move', authMiddleware, (req, res) => {
  const { gameId } = req.params;
  const { from, to } = req.body;

  console.log('[GAMES] Move attempt - Game:', gameId, 'User:', req.user.username, 'Move:', from, 'to', to);

  if (!from || !to) {
    console.log('[GAMES] Move failed: missing from/to');
    return res.status(400).json({ error: 'From and to squares required' });
  }

  const game = db.getGame(gameId);
  if (!game) {
    console.log('[GAMES] Move failed: game not found');
    return res.status(404).json({ error: 'Game not found' });
  }

  if (game.status !== 'active') {
    console.log('[GAMES] Move failed: game not active, status:', game.status);
    return res.status(400).json({ error: 'Game is not active' });
  }

  const gameInstance = gameInstances.get(gameId);
  if (!gameInstance) {
    console.log('[GAMES] Move failed: game instance not found');
    return res.status(500).json({ error: 'Game instance not found' });
  }

  const playerColor = gameInstance.players[req.user.id];
  if (!playerColor) {
    console.log('[GAMES] Move failed: user not part of game');
    return res.status(403).json({ error: 'You are not part of this game' });
  }

  if (gameInstance.chess.currentPlayer !== playerColor) {
    console.log('[GAMES] Move failed: not user turn, current:', gameInstance.chess.currentPlayer, 'user:', playerColor);
    return res.status(400).json({ error: 'It is not your turn' });
  }

  console.log('[GAMES] Validating move...');
  const validMove = gameInstance.chess.makeMove(from, to);
  if (!validMove) {
    console.log('[GAMES] Move validation failed');
    return res.status(400).json({ error: 'Invalid move' });
  }

  console.log('[GAMES] Move successful');
  game.moves.push({ from, to, player: playerColor, timestamp: new Date() });
  game.currentTurn = gameInstance.chess.currentPlayer;

  // Check for game end conditions
  if (gameInstance.chess.isInCheck(gameInstance.chess.currentPlayer)) {
    // TODO: Check for checkmate
  }

  res.json({
    success: true,
    state: gameInstance.chess.getGameState()
  });
});

router.get('/:gameId/state', authMiddleware, (req, res) => {
  const { gameId } = req.params;
  const gameInstance = gameInstances.get(gameId);
  
  if (!gameInstance) {
    return res.status(404).json({ error: 'Game not found' });
  }

  res.json({
    state: gameInstance.chess.getGameState()
  });
});

export default router;
