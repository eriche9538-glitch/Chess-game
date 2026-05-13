class APIClient {
  constructor() {
    this.baseURL = '/api';
    this.token = localStorage.getItem('chess_token');
  }

  async request(endpoint, options = {}) {
    const url = `${this.baseURL}${endpoint}`;
    const headers = {
      'Content-Type': 'application/json',
      ...options.headers
    };

    const currentToken = this.token || localStorage.getItem('chess_token');
    if (currentToken) {
      headers.Authorization = `Bearer ${currentToken}`;
      this.token = currentToken;
    }

    const response = await fetch(url, {
      ...options,
      headers
    });

    if (!response.ok) {
      let errorMessage = 'Request failed';
      try {
        const errorData = await response.json();
        errorMessage = errorData.error || errorMessage;
      } catch (err) {
        const text = await response.text();
        errorMessage = text || errorMessage;
      }
      throw new Error(errorMessage);
    }

    return response.json();
  }

  setToken(token) {
    this.token = token;
    if (token) {
      localStorage.setItem('chess_token', token);
    } else {
      localStorage.removeItem('chess_token');
    }
  }

  clearToken() {
    this.setToken(null);
  }

  async register(username, password) {
    return this.request('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ username, password })
    });
  }

  async login(username, password) {
    return this.request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password })
    });
  }

  async getCurrentUser() {
    return this.request('/auth/me', { method: 'GET' });
  }

  async createMatch() {
    return this.request('/lobby/create', { method: 'POST' });
  }

  async getAvailableMatches() {
    return this.request('/lobby/available', { method: 'GET' });
  }

  async joinMatch(matchId) {
    return this.request(`/lobby/${matchId}/join`, { method: 'POST' });
  }

  async getMatch(matchId) {
    return this.request(`/lobby/${matchId}`, { method: 'GET' });
  }

  async createGame(opponentId) {
    return this.request('/games/create', {
      method: 'POST',
      body: JSON.stringify({ opponentId })
    });
  }

  async getGame(gameId) {
    return this.request(`/games/${gameId}`, { method: 'GET' });
  }

  async makeMove(gameId, from, to) {
    return this.request(`/games/${gameId}/move`, {
      method: 'POST',
      body: JSON.stringify({ from, to })
    });
  }
}

export const api = new APIClient();
