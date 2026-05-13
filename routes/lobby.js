import express from 'express';
import { authMiddleware } from '../utils/auth.js';
import { db } from '../utils/database.js';
import { ChessGame } from '../utils/chess.js';
import { gameInstances } from './games.js';
import { userConnections } from '../server.js';

const router = express.Router();

router.post('/create', authMiddleware, (req, res) => {
  console.log('[LOBBY] Creating match for user:', req.user.username);
  const match = db.createMatch(req.user.id, false);
  console.log('[LOBBY] Match created:', match.id);
  res.json({ match });
});

router.get('/available', authMiddleware, (req, res) => {
  console.log('[LOBBY] Getting available matches for user:', req.user.username);
  const matches = db.getAllMatches();
  console.log('[LOBBY] Available matches:', matches.length);
  res.json({ matches });
});

router.post('/:matchId/join', authMiddleware, (req, res) => {
  const { matchId } = req.params;
  console.log('[LOBBY] User', req.user.username, 'joining match:', matchId);
  const match = db.getMatch(matchId);

  if (!match) {
    console.log('[LOBBY] Match not found:', matchId);
    return res.status(404).json({ error: 'Match not found' });
  }

  if (match.status !== 'waiting') {
    console.log('[LOBBY] Match not available:', match.status);
    return res.status(400).json({ error: 'Match is not available' });
  }

  const updatedMatch = db.joinMatch(matchId, req.user.id);
  if (!updatedMatch) {
    console.log('[LOBBY] Could not join match');
    return res.status(400).json({ error: 'Could not join match' });
  }

  console.log('[LOBBY] Successfully joined match:', matchId);

  // If match is full, create a game
  if (updatedMatch.players.length === 2) {
    const colors = Math.random() > 0.5;
    const whiteId = colors ? updatedMatch.players[0] : updatedMatch.players[1];
    const blackId = colors ? updatedMatch.players[1] : updatedMatch.players[0];

    const game = db.createGame(whiteId, blackId);
    const chessGame = new ChessGame();
    
    gameInstances.set(game.id, {
      chess: chessGame,
      game: game,
      players: {
        [whiteId]: 'white',
        [blackId]: 'black'
      }
    });

    db.updateMatch(matchId, { gameId: game.id, status: 'playing' });

    // Notify the creator that the match is ready
    const creatorWs = userConnections.get(updatedMatch.players[0]);
    if (creatorWs && creatorWs.readyState === 1) {
      creatorWs.send(JSON.stringify({
        type: 'match_ready',
        gameId: game.id,
        yourColor: whiteId === updatedMatch.players[0] ? 'white' : 'black'
      }));
    }

    res.json({
      success: true,
      gameId: game.id,
      yourColor: whiteId === req.user.id ? 'white' : 'black'
    });
  } else {
    res.json({
      success: true,
      match: updatedMatch,
      message: 'Waiting for opponent...'
    });
  }
});

router.get('/:matchId', authMiddleware, (req, res) => {
  const { matchId } = req.params;
  const match = db.getMatch(matchId);

  if (!match) {
    return res.status(404).json({ error: 'Match not found' });
  }

  res.json({ match });
});

export default router;
