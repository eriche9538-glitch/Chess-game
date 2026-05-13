# ♟ Chess Game

A real-time, multiplayer Chess.com clone built with Node.js, WebSocket, and vanilla JavaScript. Play chess locally with 2 browsers or prepare for Cloudflare Workers deployment.

## Features

- **User Authentication**: Register and login with local accounts
- **Lobby System**: Create matches and join available games
- **Real-time Gameplay**: WebSocket-powered live board updates
- **Chess Rules**: Full chess implementation with piece movement validation
- **Turn-based Moves**: Players alternate turns with real-time synchronization
- **Clean UI**: Modern, monotone interface with responsive design
- **In-Memory Storage**: For local development (easily upgradeable to D1)

## Tech Stack

- **Backend**: Node.js with Express.js
- **Real-time**: WebSocket for live updates
- **Frontend**: Vanilla JavaScript, HTML5, CSS3
- **Database**: In-memory (ready for Cloudflare D1)

## Project Structure

```
chess-game/
├── server.js                 # Main Express server + WebSocket handler
├── routes/
│   ├── auth.js              # Authentication endpoints
│   ├── games.js             # Game API endpoints
│   └── lobby.js             # Lobby/Match endpoints
├── utils/
│   ├── chess.js             # Chess game logic & validation
│   ├── database.js          # In-memory database simulation
│   └── auth.js              # Authentication utilities
├── public/
│   ├── index.html           # Main HTML file
│   ├── styles.css           # UI styling (monotone)
│   └── js/
│       ├── api.js           # HTTP API client
│       ├── board.js         # Chess board UI handler
│       └── app.js           # Main app orchestration
└── package.json             # Dependencies
```

## Setup & Run

### 1. Install Dependencies
```bash
npm install
```

### 2. Start the Server
```bash
npm start
```

The server will run on `http://localhost:3000`

### 3. Play Locally

#### Browser 1:
1. Go to `http://localhost:3000`
2. Register a new account (e.g., username: `player1`, password: `password1`)
3. Click "Create Match"
4. Copy the Match ID or wait for opponent

#### Browser 2:
1. Go to `http://localhost:3000`
2. Register another account (e.g., username: `player2`, password: `password2`)
3. Click on an available match from the list
4. Start playing!

## How to Play

1. **Select a piece** by clicking on it to see valid moves (highlighted in green)
2. **Click the target square** to move your piece
3. **Take turns** - the UI shows whose turn it is
4. **Game actions**:
   - Resign: End the game and lose
   - Offer Draw: Suggest a draw to your opponent
   - Back: Return to dashboard

## Game Features Implemented

- ✅ All chess piece movements (Pawn, Knight, Bishop, Rook, Queen, King)
- ✅ Move validation
- ✅ Path clearing (pieces can't jump over others)
- ✅ Check detection
- ✅ Turn rotation
- ✅ Move history
- ✅ Real-time synchronization between players

## Future: Cloudflare Workers Migration

When ready to deploy to Cloudflare Workers, the structure is designed to work with:

1. **Wrangler**: Deploy with `wrangler deploy`
2. **D1 Database**: Replace `utils/database.js` with D1 calls
3. **Durable Objects**: Handle game state persistence
4. **KV Storage**: Store session tokens and cached data

### Prepared for Migration

The code is structured to easily migrate:
- Database operations are isolated in `utils/database.js`
- Authentication is modular in `utils/auth.js`
- No Node.js-specific APIs in core logic
- Chess engine is pure JavaScript

## Development Mode

For auto-restart on file changes:
```bash
npm run dev
```

## API Endpoints

### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - Login user
- `GET /api/auth/me` - Get current user

### Lobby
- `POST /api/lobby/create` - Create new match
- `GET /api/lobby/available` - Get available matches
- `POST /api/lobby/:matchId/join` - Join a match

### Games
- `POST /api/games/create` - Create a game with opponent
- `GET /api/games/:gameId` - Get game state
- `POST /api/games/:gameId/move` - Make a move
- `GET /api/games/:gameId/state` - Get current board state

### WebSocket Events

**Client → Server:**
- `join_game` - Connect to a game
- `move` - Make a move
- `get_valid_moves` - Request valid moves for a square
- `resign` - Resign from game
- `draw_offer` - Offer a draw
- `accept_draw` - Accept draw offer

**Server → Client:**
- `joined_game` - Successfully joined game
- `opponent_connected` - Opponent is online
- `move_made` - Move executed by opponent
- `valid_moves` - List of valid moves
- `game_ended` - Game has ended
- `draw_offered` - Opponent offered draw
- `opponent_disconnected` - Opponent went offline

## Notes

- Passwords are stored in plain text for local development
- Use HTTPS in production
- Add proper password hashing before deployment
- Consider adding rate limiting for production
- Implement proper error handling for disconnections

## License

MIT
