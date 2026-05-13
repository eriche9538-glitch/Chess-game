export class ChessBoard {
  constructor() {
    this.boardElement = document.getElementById('chessBoard');
    this.selectedSquare = null;
    this.validMoves = [];
    this.lastMove = null;
    this.currentBoard = null;
  }

  parseFEN(fen) {
    const board = [];
    const placement = fen.split(' ')[0];
    const rows = placement.split('/');

    rows.forEach(row => {
      const boardRow = [];
      for (let i = 0; i < row.length; i++) {
        const char = row[i];
        if (isNaN(char)) {
          boardRow.push(char);
        } else {
          for (let j = 0; j < parseInt(char); j++) {
            boardRow.push(null);
          }
        }
      }
      board.push(boardRow);
    });

    return board;
  }

  render(fen, userColor = 'white') {
    this.boardElement.innerHTML = '';
    const board = this.parseFEN(fen);
    this.currentBoard = board;

    const rows = userColor === 'white' ? board.slice().reverse() : board;

    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 8; col++) {
        const square = document.createElement('div');
        const piece = rows[row][col];
        const actualRow = userColor === 'white' ? 7 - row : row;
        const squareName = String.fromCharCode(97 + col) + (8 - actualRow);

        square.className = 'square';
        square.id = `square-${squareName}`;
        square.dataset.square = squareName;

        const isLight = (actualRow + col) % 2 === 0;
        square.classList.add(isLight ? 'light' : 'dark');

        if (piece) {
          square.textContent = piece;
          square.classList.add('piece');
        }

        square.addEventListener('click', () => this.handleSquareClick(squareName));
        this.boardElement.appendChild(square);
      }
    }
  }

  handleSquareClick(squareName) {
    // Overridden by app logic
  }

  getPieceAt(squareName) {
    if (!this.currentBoard) return null;

    const col = squareName.charCodeAt(0) - 97;
    const row = 8 - parseInt(squareName[1]);
    const piece = this.currentBoard[row][col];
    if (!piece) return null;

    const isBlack = ['♚','♛','♜','♝','♞','♟'].includes(piece);
    return {
      symbol: piece,
      color: isBlack ? 'black' : 'white'
    };
  }

  selectSquare(squareName) {
    this.deselectSquare();
    this.selectedSquare = squareName;
    document.getElementById(`square-${squareName}`)?.classList.add('selected');
  }

  deselectSquare() {
    if (this.selectedSquare) {
      document.getElementById(`square-${this.selectedSquare}`)?.classList.remove('selected');
      this.clearValidMoves();
    }
    this.selectedSquare = null;
  }

  showValidMoves(moves) {
    this.clearValidMoves();
    this.validMoves = moves;
    moves.forEach(move => document.getElementById(`square-${move}`)?.classList.add('valid-move'));
  }

  clearValidMoves() {
    this.validMoves.forEach(move => document.getElementById(`square-${move}`)?.classList.remove('valid-move'));
    this.validMoves = [];
  }

  highlightLastMove(from, to) {
    if (this.lastMove) {
      document.getElementById(`square-${this.lastMove.from}`)?.classList.remove('last-move');
      document.getElementById(`square-${this.lastMove.to}`)?.classList.remove('last-move');
    }
    document.getElementById(`square-${from}`)?.classList.add('last-move');
    document.getElementById(`square-${to}`)?.classList.add('last-move');
    this.lastMove = { from, to };
  }

  showSelectedSquareInfo(square, validMoves) {
    const squareSpan = document.getElementById('selectedSquare');
    const movesList = document.getElementById('validMovesList');
    document.getElementById('selectedSquareInfo')?.classList.remove('hidden');
    squareSpan.textContent = square;
    movesList.innerHTML = '';

    validMoves.forEach(move => {
      const moveEl = document.createElement('div');
      moveEl.textContent = move;
      moveEl.addEventListener('click', () => {
        const evt = new CustomEvent('moveSelected', { detail: { from: square, to: move } });
        document.dispatchEvent(evt);
      });
      movesList.appendChild(moveEl);
    });
  }

  hideSelectedSquareInfo() {
    document.getElementById('selectedSquareInfo')?.classList.add('hidden');
  }

  updateMoveHistory(moves) {
    const movesList = document.getElementById('movesList');
    movesList.innerHTML = '';

    moves.forEach((move, index) => {
      const moveEl = document.createElement('div');
      moveEl.className = 'move-item';
      moveEl.textContent = `${index + 1}. ${move.from} → ${move.to}`;
      movesList.appendChild(moveEl);
    });
    movesList.scrollTop = movesList.scrollHeight;
  }
}

export const board = new ChessBoard();
