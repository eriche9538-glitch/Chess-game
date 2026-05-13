import { api } from './api.js';
import { board } from './board.js';
import { Chess } from 'chess.js';

export class ChessApp {
  constructor() {
    this.currentUser = null;
    this.currentGameId = null;
    this.currentMatch = null;
    this.ws = null;
    this.userColor = null;
    this.currentPlayer = 'white';
    this.currentFEN = null;
    this.chess = new Chess();
    this.pollInterval = null;
    this.waitingPollInterval = null;
    this.backendHost = import.meta.env.DEV ? 'localhost:3000' : window.location.host;

    this.initializeEventListeners();
    this.checkAuthStatus();
  }

  initializeEventListeners() {
    document.getElementById('loginTab').addEventListener('click', () => this.switchAuthTab('login'));
    document.getElementById('registerTab').addEventListener('click', () => this.switchAuthTab('register'));
    document.getElementById('authForm').addEventListener('submit', (e) => this.handleAuth(e));
    document.getElementById('logoutBtn').addEventListener('click', () => this.logout());
    document.getElementById('createMatchBtn').addEventListener('click', () => this.createMatch());
    document.getElementById('resignBtn').addEventListener('click', () => this.resignGame());
    document.getElementById('drawBtn').addEventListener('click', () => this.offerDraw());
    document.getElementById('backToDashboardBtn').addEventListener('click', () => this.backToDashboard());
    document.getElementById('cancelWaitBtn').addEventListener('click', () => this.cancelWait());

    board.handleSquareClick = (squareName) => this.handleSquareClick(squareName);
    document.addEventListener('moveSelected', (e) => this.makeMove(e.detail.from, e.detail.to));

    setInterval(() => this.refreshAvailableMatches(), 3000);
  }

  switchAuthTab(tab) {
    const loginTab = document.getElementById('loginTab');
    const registerTab = document.getElementById('registerTab');
    const buttonText = document.getElementById('authButtonText');

    if (tab === 'login') {
      loginTab.classList.add('active');
      registerTab.classList.remove('active');
      buttonText.textContent = 'Login';
      document.getElementById('authForm').dataset.mode = 'login';
    } else {
      registerTab.classList.add('active');
      loginTab.classList.remove('active');
      buttonText.textContent = 'Register';
      document.getElementById('authForm').dataset.mode = 'register';
    }
  }

  async handleAuth(e) {
    e.preventDefault();
    const username = document.getElementById('username').value;
    const password = document.getElementById('password').value;
    const mode = document.getElementById('authForm').dataset.mode || 'login';
    const errorEl = document.getElementById('authError');

    try {
      let result;
      if (mode === 'register') {
        result = await api.register(username, password);
      } else {
        result = await api.login(username, password);
      }

      api.setToken(result.token);
      this.currentUser = result.user;
      this.showScreen('dashboard');
      document.getElementById('currentUsername').textContent = this.currentUser.username;
      document.getElementById('authForm').reset();
      errorEl.textContent = '';
      this.refreshAvailableMatches();
    } catch (error) {
      errorEl.textContent = error.message;
    }
  }

  logout() {
    api.clearToken();
    this.currentUser = null;
    this.closeWebSocket();
    this.showScreen('auth');
    document.getElementById('authForm').reset();
    this.switchAuthTab('login');
  }

  async checkAuthStatus() {
    if (api.token || localStorage.getItem('chess_token')) {
      try {
        const result = await api.getCurrentUser();
        this.currentUser = result.user;
        document.getElementById('currentUsername').textContent = this.currentUser.username;
        this.showScreen('dashboard');
        this.refreshAvailableMatches();
      } catch (error) {
        this.showScreen('auth');
      }
    } else {
      this.showScreen('auth');
    }
  }

  showScreen(screenName) {
    document.querySelectorAll('.screen').forEach(screen => screen.classList.add('hidden'));
    document.getElementById(`${screenName}Screen`).classList.remove('hidden');
  }

  async createMatch() {
    try {
      const result = await api.createMatch();
      this.currentMatch = result.match;
      this.showScreen('waiting');
      document.getElementById('waitingMessage').textContent = `Match ID: ${result.match.id}\nWaiting for opponent...`;
      this.connectWebSocketForLobby();
      this.pollForMatchStatus(result.match.id);
    } catch (error) {
      alert('Error creating match: ' + error.message);
    }
  }

  async refreshAvailableMatches() {
    try {
      const result = await api.getAvailableMatches();
      const matchesList = document.getElementById('matchesList');

      if (result.matches.length === 0) {
        matchesList.innerHTML = '<p class="empty-state">No available matches. Create one to get started!</p>';
      } else {
        matchesList.innerHTML = '';
        result.matches.forEach(match => {
          const card = document.createElement('div');
          card.className = 'match-card';
          card.innerHTML = `
            <div class="match-id">#${match.id.split('_')[1].substring(0, 8)}</div>
            <div class="match-creator">${match.creatorId === this.currentUser.id ? 'You' : 'Opponent'}</div>
            <div class="match-time">${new Date(match.createdAt).toLocaleTimeString()}</div>
          `;
          card.addEventListener('click', () => this.joinMatch(match.id));
          matchesList.appendChild(card);
        });
      }
    } catch (error) {
      console.error('Error refreshing matches:', error);
    }
  }

  async joinMatch(matchId) {
    try {
      const result = await api.joinMatch(matchId);
      if (result.gameId) {
        this.currentGameId = result.gameId;
        this.userColor = result.yourColor;
        this.startGame();
      } else {
        this.currentMatch = result.match;
        this.showScreen('waiting');
        document.getElementById('waitingMessage').textContent = `Waiting for opponent to join...\nMatch ID: ${matchId}`;
        this.connectWebSocketForLobby();
        this.pollForMatchStatus(matchId);
      }
    } catch (error) {
      alert('Error joining match: ' + error.message);
    }
  }

  pollForMatchStatus(matchId) {
    if (!matchId) {
      console.error('[APP] pollForMatchStatus missing matchId');
      return;
    }

    if (this.waitingPollInterval) clearInterval(this.waitingPollInterval);

    this.waitingPollInterval = setInterval(async () => {
      try {
        const result = await api.getMatch(matchId);
        if (result.match.gameId) {
          clearInterval(this.waitingPollInterval);
          this.currentGameId = result.match.gameId;
          const gameResult = await api.getGame(result.match.gameId);
          this.userColor = gameResult.yourColor;
          this.startGame();
        }
      } catch (error) {
        console.error('[APP] pollForMatchStatus error:', error);
        clearInterval(this.waitingPollInterval);
      }
    }, 500);
  }

  cancelWait() {
    if (this.waitingPollInterval) {
      clearInterval(this.waitingPollInterval);
    }
    this.closeWebSocket();
    this.showScreen('dashboard');
  }

  async startGame() {
    this.showScreen('game');
    await this.loadGameState();
    this.connectWebSocket();
    this.startGamePolling();
  }

  async loadGameState() {
    try {
      const result = await api.getGame(this.currentGameId);
      const state = result.state;
      this.currentFEN = state.board;
      this.chess.load(this.currentFEN);
      board.render(state.board, this.userColor || 'white');
      this.updateGameUI(state, result);
      if (state.moveHistory && state.moveHistory.length > 0) {
        board.updateMoveHistory(state.moveHistory);
      }
    } catch (error) {
      console.error('Error loading game:', error);
    }
  }

  updateGameUI(state, gameResult) {
    this.currentPlayer = state.currentPlayer;
    const isYourTurn = state.currentPlayer === this.userColor;
    document.getElementById('whitePlayer').textContent = gameResult.game.whiteId === this.currentUser.id ? 'You (White)' : 'Opponent (White)';
    document.getElementById('blackPlayer').textContent = gameResult.game.blackId === this.currentUser.id ? 'You (Black)' : 'Opponent (Black)';
    const turnDisplay = document.getElementById('currentTurnDisplay');
    turnDisplay.textContent = isYourTurn ? 'Your turn' : 'Opponent\'s turn';
    turnDisplay.style.color = isYourTurn ? '#4caf50' : '#ff9800';
    const statusEl = document.getElementById('gameStatus');
    if (state.inCheck) {
      statusEl.classList.add('check');
      statusEl.textContent = '♔ Check!';
    } else {
      statusEl.classList.remove('check');
      statusEl.textContent = '';
    }
  }

  connectWebSocket() {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${this.backendHost}`;
    this.ws = new WebSocket(wsUrl);

    this.ws.onopen = () => {
      if (this.currentGameId) {
        this.ws.send(JSON.stringify({
          type: 'join_game',
          gameId: this.currentGameId,
          token: api.token
        }));
      } else {
        this.ws.send(JSON.stringify({
          type: 'join_lobby',
          token: api.token
        }));
      }
    };

    this.ws.onmessage = async (event) => {
      const data = JSON.parse(event.data);
      switch (data.type) {
        case 'joined_lobby':
          break;
        case 'match_ready':
          clearInterval(this.waitingPollInterval);
          this.currentGameId = data.gameId;
          this.userColor = data.yourColor;
          this.startGame();
          break;
        case 'joined_game':
          break;
        case 'opponent_connected':
          break;
        case 'move_made':
          await this.loadGameState();
          board.highlightLastMove(data.from, data.to);
          break;
        case 'valid_moves':
          board.showValidMoves(data.moves);
          break;
        case 'game_ended':
          this.handleGameEnd(data.result, data.reason);
          break;
        case 'draw_offered':
          this.handleDrawOffer();
          break;
        case 'opponent_disconnected':
          alert('Opponent disconnected. Game ended.');
          this.backToDashboard();
          break;
      }
    };

    this.ws.onerror = (error) => {
      console.error('WebSocket error:', error);
    };

    this.ws.onclose = () => {
      console.log('WebSocket closed');
    };
  }

  closeWebSocket() {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.close();
    }
    this.ws = null;
  }

  connectWebSocketForLobby() {
    this.connectWebSocket();
  }

  startGamePolling() {
    if (this.pollInterval) clearInterval(this.pollInterval);
    this.pollInterval = setInterval(async () => {
      await this.loadGameState();
    }, 2000);
  }

  stopGamePolling() {
    if (this.pollInterval) {
      clearInterval(this.pollInterval);
    }
  }

  async handleSquareClick(squareName) {
    if (this.currentPlayer !== this.userColor) {
      return;
    }

    const piece = board.getPieceAt(squareName);
    if (!piece || piece.color !== this.userColor) {
      return;
    }

    if (!board.selectedSquare) {
      board.selectSquare(squareName);
      try {
        this.ws.send(JSON.stringify({
          type: 'get_valid_moves',
          gameId: this.currentGameId,
          square: squareName
        }));
        if (this.ws.readyState !== 1) {
          const validMoves = await this.getValidMovesHTTP(squareName);
          board.showValidMoves(validMoves);
          board.showSelectedSquareInfo(squareName, validMoves);
        }
      } catch (error) {
        console.error('Error getting valid moves:', error);
      }
    } else if (squareName === board.selectedSquare) {
      board.deselectSquare();
      board.hideSelectedSquareInfo();
    } else {
      const from = board.selectedSquare;
      const to = squareName;
      board.deselectSquare();
      board.hideSelectedSquareInfo();
      await this.makeMove(from, to);
    }
  }

  async getValidMovesHTTP(square) {
    try {
      this.chess.load(this.currentFEN);
      const moves = this.chess.moves({ square, verbose: true });
      return moves.map(move => move.to);
    } catch (error) {
      return [];
    }
  }

  async makeMove(from, to) {
    try {
      const result = await api.makeMove(this.currentGameId, from, to);
      if (result.success) {
        await this.loadGameState();
        this.ws.send(JSON.stringify({
          type: 'move',
          gameId: this.currentGameId,
          from,
          to
        }));
      }
    } catch (error) {
      alert('Invalid move: ' + error.message);
    }
  }

  async resignGame() {
    if (confirm('Are you sure you want to resign? You will lose this game.')) {
      this.ws.send(JSON.stringify({
        type: 'resign',
        gameId: this.currentGameId
      }));
    }
  }

  async offerDraw() {
    this.ws.send(JSON.stringify({
      type: 'draw_offer',
      gameId: this.currentGameId
    }));
    alert('Draw offer sent to opponent');
  }

  handleDrawOffer() {
    if (confirm('Your opponent has offered a draw. Do you accept?')) {
      this.ws.send(JSON.stringify({
        type: 'accept_draw',
        gameId: this.currentGameId
      }));
    }
  }

  handleGameEnd(result, reason) {
    let message = '';
    if (result === 'white_win') {
      message = this.userColor === 'white' ? 'You won! ♔' : 'You lost!';
    } else if (result === 'black_win') {
      message = this.userColor === 'black' ? 'You won! ♔' : 'You lost!';
    } else if (result === 'draw') {
      message = 'Game ended in a draw!';
    }
    if (reason === 'opponent_resigned') {
      message += ' (Opponent resigned)';
    }
    alert(message);
    this.backToDashboard();
  }

  backToDashboard() {
    this.stopGamePolling();
    this.closeWebSocket();
    this.currentGameId = null;
    board.deselectSquare();
    board.hideSelectedSquareInfo();
    document.getElementById('movesList').innerHTML = '';
    this.showScreen('dashboard');
    this.refreshAvailableMatches();
  }
}
