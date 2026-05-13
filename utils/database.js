// In-memory database - will be replaced with D1 for Cloudflare Workers
export class Database {
  constructor() {
    this.users = new Map();
    this.games = new Map();
    this.matches = new Map();
  }

  // User operations
  createUser(username, password) {
    if (this.users.has(username)) return null;
    const user = {
      id: `user_${Date.now()}`,
      username,
      password, // In production, hash this!
      createdAt: new Date(),
      stats: { wins: 0, losses: 0, draws: 0 }
    };
    this.users.set(username, user);
    return user;
  }

  getUser(username) {
    return this.users.get(username);
  }

  getUserById(id) {
    for (const user of this.users.values()) {
      if (user.id === id) return user;
    }
    return null;
  }

  // Game operations
  createGame(whiteId, blackId) {
    const gameId = `game_${Date.now()}`;
    const game = {
      id: gameId,
      whiteId,
      blackId,
      status: 'active', // active, completed
      result: null, // white_win, black_win, draw
      createdAt: new Date(),
      startedAt: null,
      completedAt: null,
      moves: [],
      currentTurn: 'white'
    };
    this.games.set(gameId, game);
    return game;
  }

  getGame(gameId) {
    return this.games.get(gameId);
  }

  updateGame(gameId, updates) {
    const game = this.games.get(gameId);
    if (game) {
      Object.assign(game, updates);
    }
    return game;
  }

  // Match/Lobby operations
  createMatch(creatorId, isPrivate = false) {
    const matchId = `match_${Date.now()}`;
    const match = {
      id: matchId,
      creatorId,
      status: 'waiting', // waiting, playing, completed
      isPrivate,
      players: [creatorId],
      gameId: null,
      createdAt: new Date()
    };
    this.matches.set(matchId, match);
    return match;
  }

  getMatch(matchId) {
    return this.matches.get(matchId);
  }

  getAllMatches() {
    return Array.from(this.matches.values()).filter(m => m.status === 'waiting' && !m.isPrivate);
  }

  joinMatch(matchId, playerId) {
    const match = this.matches.get(matchId);
    if (!match || match.players.includes(playerId)) return null;
    if (match.players.length >= 2) return null;
    
    match.players.push(playerId);
    if (match.players.length === 2) {
      match.status = 'playing';
    }
    return match;
  }

  updateMatch(matchId, updates) {
    const match = this.matches.get(matchId);
    if (match) {
      Object.assign(match, updates);
    }
    return match;
  }
}

export const db = new Database();
