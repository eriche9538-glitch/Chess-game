// Chess game logic - handles board state, move validation, and game rules
export class ChessGame {
  constructor() {
    this.board = this.initializeBoard();
    this.currentPlayer = 'white';
    this.moveHistory = [];
    this.gameStatus = 'active'; // active, checkmate, stalemate, draw
    this.castlingRights = {
      white: { kingside: true, queenside: true },
      black: { kingside: true, queenside: true }
    };
    this.enPassantTarget = null;
    this.halfMoveClock = 0;
    this.fullMoveNumber = 1;
  }

  initializeBoard() {
    const board = Array(8).fill(null).map(() => Array(8).fill(null));
    
    // Setup pieces
    const piecesSetup = [
      [0, ['♖', '♘', '♗', '♕', '♔', '♗', '♘', '♖']], // white back rank
      [1, ['♙', '♙', '♙', '♙', '♙', '♙', '♙', '♙']], // white pawns
      [6, ['♟', '♟', '♟', '♟', '♟', '♟', '♟', '♟']], // black pawns
      [7, ['♜', '♞', '♝', '♛', '♚', '♝', '♞', '♜']]  // black back rank
    ];
    
    piecesSetup.forEach(([row, pieces]) => {
      pieces.forEach((piece, col) => {
        board[row][col] = { 
          symbol: piece, 
          color: row < 2 ? 'white' : 'black',
          type: this.getType(piece),
          moved: false
        };
      });
    });
    
    return board;
  }

  getType(symbol) {
    const types = {
      '♔': 'king', '♕': 'queen', '♖': 'rook', '♗': 'bishop', '♘': 'knight', '♙': 'pawn',
      '♚': 'king', '♛': 'queen', '♜': 'rook', '♝': 'bishop', '♞': 'knight', '♟': 'pawn'
    };
    return types[symbol];
  }

  fromIndex(row, col) {
    return String.fromCharCode(97 + col) + (8 - row);
  }

  toIndex(notation) {
    const col = notation.charCodeAt(0) - 97;
    const row = 8 - parseInt(notation[1]);
    return [row, col];
  }

  isValidMove(from, to) {
    const [fromRow, fromCol] = this.toIndex(from);
    const [toRow, toCol] = this.toIndex(to);

    const piece = this.board[fromRow][fromCol];
    if (!piece || piece.color !== this.currentPlayer) return false;

    const target = this.board[toRow][toCol];
    if (target && target.color === piece.color) return false;

    // Check if move is legal based on piece type
    let isLegal = false;
    switch (piece.type) {
      case 'pawn':
        isLegal = this.isValidPawnMove(fromRow, fromCol, toRow, toCol, piece);
        break;
      case 'rook':
        isLegal = this.isValidRookMove(fromRow, fromCol, toRow, toCol);
        break;
      case 'knight':
        isLegal = this.isValidKnightMove(fromRow, fromCol, toRow, toCol);
        break;
      case 'bishop':
        isLegal = this.isValidBishopMove(fromRow, fromCol, toRow, toCol);
        break;
      case 'queen':
        isLegal = this.isValidQueenMove(fromRow, fromCol, toRow, toCol);
        break;
      case 'king':
        isLegal = this.isValidKingMove(fromRow, fromCol, toRow, toCol);
        break;
      default:
        return false;
    }

    if (!isLegal) return false;

    // Simulate the move to check if it would leave king in check
    const originalTarget = this.board[toRow][toCol];
    const originalType = piece.type;
    let capturedEnPassant = null;
    
    this.board[toRow][toCol] = piece;
    this.board[fromRow][fromCol] = null;

    // Handle en passant capture in simulation
    if (piece.type === 'pawn' && Math.abs(fromCol - toCol) === 1 && !originalTarget) {
      const captureRow = piece.color === 'white' ? toRow + 1 : toRow - 1;
      if (this.board[captureRow] && this.board[captureRow][toCol] && 
          this.board[captureRow][toCol].type === 'pawn' && 
          this.board[captureRow][toCol].color !== piece.color) {
        capturedEnPassant = this.board[captureRow][toCol];
        this.board[captureRow][toCol] = null;
      }
    }

    // Handle pawn promotion in simulation
    if (piece.type === 'pawn' && (toRow === 0 || toRow === 7)) {
      piece.type = 'queen';
    }

    const inCheck = this.isInCheck(this.currentPlayer);

    // Undo the move
    this.board[fromRow][fromCol] = piece;
    this.board[toRow][toCol] = originalTarget;
    piece.type = originalType;
    
    // Restore captured en passant piece
    if (capturedEnPassant) {
      const captureRow = piece.color === 'white' ? toRow + 1 : toRow - 1;
      this.board[captureRow][toCol] = capturedEnPassant;
    }

    return !inCheck;
  }

  isValidPawnMove(fromRow, fromCol, toRow, toCol, piece) {
    const direction = piece.color === 'white' ? -1 : 1;
    const startRow = piece.color === 'white' ? 1 : 6;

    if (fromCol === toCol) {
      if (this.board[toRow][toCol]) return false;
      
      if (toRow === fromRow + direction) return true;
      
      if (fromRow === startRow && toRow === fromRow + 2 * direction && !this.board[fromRow + direction][fromCol]) {
        return true;
      }
    } else if (Math.abs(fromCol - toCol) === 1 && toRow === fromRow + direction) {
      if (this.board[toRow][toCol]) return true;
      if (this.enPassantTarget === this.fromIndex(toRow, toCol)) return true;
    }
    return false;
  }

  isValidRookMove(fromRow, fromCol, toRow, toCol) {
    if (fromRow !== toRow && fromCol !== toCol) return false;
    return this.isPathClear(fromRow, fromCol, toRow, toCol);
  }

  isValidKnightMove(fromRow, fromCol, toRow, toCol) {
    const rowDiff = Math.abs(fromRow - toRow);
    const colDiff = Math.abs(fromCol - toCol);
    return (rowDiff === 2 && colDiff === 1) || (rowDiff === 1 && colDiff === 2);
  }

  isValidBishopMove(fromRow, fromCol, toRow, toCol) {
    if (Math.abs(fromRow - toRow) !== Math.abs(fromCol - toCol)) return false;
    return this.isPathClear(fromRow, fromCol, toRow, toCol);
  }

  isValidQueenMove(fromRow, fromCol, toRow, toCol) {
    return this.isValidRookMove(fromRow, fromCol, toRow, toCol) || 
           this.isValidBishopMove(fromRow, fromCol, toRow, toCol);
  }

  isValidKingMove(fromRow, fromCol, toRow, toCol) {
    return Math.abs(fromRow - toRow) <= 1 && Math.abs(fromCol - toCol) <= 1;
  }

  isPathClear(fromRow, fromCol, toRow, toCol) {
    const rowStep = toRow > fromRow ? 1 : toRow < fromRow ? -1 : 0;
    const colStep = toCol > fromCol ? 1 : toCol < fromCol ? -1 : 0;

    let row = fromRow + rowStep;
    let col = fromCol + colStep;

    while (row !== toRow || col !== toCol) {
      if (this.board[row][col]) return false;
      row += rowStep;
      col += colStep;
    }
    return true;
  }

  makeMove(from, to) {
    if (!this.isValidMove(from, to)) return false;

    const [fromRow, fromCol] = this.toIndex(from);
    const [toRow, toCol] = this.toIndex(to);
    const piece = this.board[fromRow][fromCol];
    const originalTarget = this.board[toRow][toCol];

    // Handle pawn promotion
    if (piece.type === 'pawn' && (toRow === 0 || toRow === 7)) {
      piece.type = 'queen';
    }

    this.board[toRow][toCol] = piece;
    this.board[fromRow][fromCol] = null;
    piece.moved = true;

    // Handle en passant capture
    if (piece.type === 'pawn' && Math.abs(fromCol - toCol) === 1 && !originalTarget) {
      const captureRow = piece.color === 'white' ? toRow + 1 : toRow - 1;
      this.board[captureRow][toCol] = null; // Remove captured pawn
    }

    this.moveHistory.push({ from, to, piece: piece.type });
    this.enPassantTarget = null;

    if (piece.type === 'pawn' && Math.abs(toRow - fromRow) === 2) {
      this.enPassantTarget = this.fromIndex(fromRow + (toRow - fromRow) / 2, toCol);
    }

    this.currentPlayer = this.currentPlayer === 'white' ? 'black' : 'white';
    this.halfMoveClock++;
    if (this.currentPlayer === 'white') this.fullMoveNumber++;

    return true;
  }

  isInCheck(player) {
    const kingPos = this.findKing(player);
    if (!kingPos) return false;

    const opponent = player === 'white' ? 'black' : 'white';
    return this.isSquareAttackedBy(kingPos[0], kingPos[1], opponent);
  }

  findKing(player) {
    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 8; col++) {
        const piece = this.board[row][col];
        if (piece && piece.type === 'king' && piece.color === player) {
          return [row, col];
        }
      }
    }
    return null;
  }

  isSquareAttackedBy(row, col, attackingPlayer) {
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const piece = this.board[r][c];
        if (piece && piece.color === attackingPlayer) {
          const from = this.fromIndex(r, c);
          const to = this.fromIndex(row, col);
          
          // Temporarily allow the attack check without piece-color blocking
          if (this.canPieceAttack(r, c, row, col, piece)) {
            return true;
          }
        }
      }
    }
    return false;
  }

  canPieceAttack(fromRow, fromCol, toRow, toCol, piece) {
    const rowDiff = toRow - fromRow;
    const colDiff = toCol - fromCol;

    switch (piece.type) {
      case 'pawn':
        const direction = piece.color === 'white' ? -1 : 1;
        return rowDiff === direction && Math.abs(colDiff) === 1;
      
      case 'knight':
        const rDiff = Math.abs(rowDiff);
        const cDiff = Math.abs(colDiff);
        return (rDiff === 2 && cDiff === 1) || (rDiff === 1 && cDiff === 2);
      
      case 'king':
        return Math.abs(rowDiff) <= 1 && Math.abs(colDiff) <= 1;
      
      case 'rook':
        if (fromRow !== toRow && fromCol !== toCol) return false;
        return this.isPathClear(fromRow, fromCol, toRow, toCol);
      
      case 'bishop':
        if (Math.abs(rowDiff) !== Math.abs(colDiff)) return false;
        return this.isPathClear(fromRow, fromCol, toRow, toCol);
      
      case 'queen':
        if (fromRow !== toRow && fromCol !== toCol && Math.abs(rowDiff) !== Math.abs(colDiff)) return false;
        return this.isPathClear(fromRow, fromCol, toRow, toCol);
      
      default:
        return false;
    }
  }

  getValidMoves(from) {
    const [row, col] = this.toIndex(from);
    const piece = this.board[row][col];
    if (!piece || piece.color !== this.currentPlayer) return [];

    const moves = [];
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const to = this.fromIndex(r, c);
        if (this.isValidMove(from, to)) {
          moves.push(to);
        }
      }
    }
    return moves;
  }

  getBoardFEN() {
    let fen = '';
    for (let row = 0; row < 8; row++) {
      let emptyCount = 0;
      for (let col = 0; col < 8; col++) {
        const piece = this.board[row][col];
        if (!piece) {
          emptyCount++;
        } else {
          if (emptyCount) {
            fen += emptyCount;
            emptyCount = 0;
          }
          fen += piece.symbol;
        }
      }
      if (emptyCount) fen += emptyCount;
      if (row < 7) fen += '/';
    }

    const activeColor = this.currentPlayer === 'white' ? 'w' : 'b';
    const castling = [];
    if (this.castlingRights.white.kingside) castling.push('K');
    if (this.castlingRights.white.queenside) castling.push('Q');
    if (this.castlingRights.black.kingside) castling.push('k');
    if (this.castlingRights.black.queenside) castling.push('q');
    const castlingRights = castling.length ? castling.join('') : '-';
    const enPassant = this.enPassantTarget || '-';

    return `${fen} ${activeColor} ${castlingRights} ${enPassant} ${this.halfMoveClock} ${this.fullMoveNumber}`;
  }

  getGameState() {
    return {
      board: this.getBoardFEN(),
      currentPlayer: this.currentPlayer,
      moveHistory: this.moveHistory,
      gameStatus: this.gameStatus,
      inCheck: this.isInCheck(this.currentPlayer)
    };
  }
}
