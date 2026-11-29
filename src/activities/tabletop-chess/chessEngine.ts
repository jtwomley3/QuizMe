export type PieceColor = 'w' | 'b';
export type PieceType = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';

export interface ChessPiece {
  color: PieceColor;
  type: PieceType;
}

export interface SquareCoord {
  row: number; // 0 = rank 8 (Black home), 7 = rank 1 (White home)
  col: number; // 0 = file a, 7 = file h
}

export interface ChessMove {
  from: SquareCoord;
  to: SquareCoord;
  piece: ChessPiece;
  captured?: ChessPiece;
  promotion?: Exclude<PieceType, 'p' | 'k'>;
  isCastle?: 'kingside' | 'queenside';
  isEnPassant?: boolean;
}

export interface CastlingRights {
  wK: boolean;
  wQ: boolean;
  bK: boolean;
  bQ: boolean;
}

export type GameStatus =
  | 'playing'
  | 'check'
  | 'checkmate'
  | 'stalemate'
  | 'draw-insufficient'
  | 'draw-50move'
  | 'draw-repetition';

export interface ChessState {
  board: (ChessPiece | null)[][];
  turn: PieceColor;
  castling: CastlingRights;
  enPassantTarget: SquareCoord | null;
  halfMoveClock: number;
  fullMoveNumber: number;
  capturedByWhite: PieceType[];
  capturedByBlack: PieceType[];
  lastMove: ChessMove | null;
  positionCounts: Record<string, number>;
  status: GameStatus;
  winner: PieceColor | null;
}

export const PIECE_SYMBOLS: Record<PieceColor, Record<PieceType, string>> = {
  w: { k: '♔', q: '♕', r: '♖', b: '♗', n: '♘', p: '♙' },
  b: { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' },
};

export const PIECE_VALUES: Record<PieceType, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0,
};

export function oppositeColor(color: PieceColor): PieceColor {
  return color === 'w' ? 'b' : 'w';
}

function cloneBoard(board: (ChessPiece | null)[][]): (ChessPiece | null)[][] {
  return board.map((row) => row.map((cell) => (cell ? { ...cell } : null)));
}

function inBounds(r: number, c: number): boolean {
  return r >= 0 && r < 8 && c >= 0 && c < 8;
}

export function positionSignature(
  board: (ChessPiece | null)[][],
  turn: PieceColor,
  castling: CastlingRights,
  enPassantTarget: SquareCoord | null,
): string {
  const rows = board
    .map((r) => r.map((p) => (p ? `${p.color}${p.type}` : '.')).join(''))
    .join('/');
  const cStr = `${castling.wK ? 'K' : ''}${castling.wQ ? 'Q' : ''}${castling.bK ? 'k' : ''}${castling.bQ ? 'q' : ''}`;
  const ep = enPassantTarget ? `${enPassantTarget.row},${enPassantTarget.col}` : '-';
  return `${rows}|${turn}|${cStr}|${ep}`;
}

export function createInitialChessState(): ChessState {
  const backRank: PieceType[] = ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'];
  const board: (ChessPiece | null)[][] = Array.from({ length: 8 }, () => Array(8).fill(null));

  for (let c = 0; c < 8; c++) {
    board[0][c] = { color: 'b', type: backRank[c] };
    board[1][c] = { color: 'b', type: 'p' };
    board[6][c] = { color: 'w', type: 'p' };
    board[7][c] = { color: 'w', type: backRank[c] };
  }

  const castling: CastlingRights = { wK: true, wQ: true, bK: true, bQ: true };
  const sig = positionSignature(board, 'w', castling, null);

  return {
    board,
    turn: 'w',
    castling,
    enPassantTarget: null,
    halfMoveClock: 0,
    fullMoveNumber: 1,
    capturedByWhite: [],
    capturedByBlack: [],
    lastMove: null,
    positionCounts: { [sig]: 1 },
    status: 'playing',
    winner: null,
  };
}

export function findKing(board: (ChessPiece | null)[][], color: PieceColor): SquareCoord | null {
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (p && p.color === color && p.type === 'k') return { row: r, col: c };
    }
  }
  return null;
}

export function isSquareAttacked(
  board: (ChessPiece | null)[][],
  row: number,
  col: number,
  byColor: PieceColor,
): boolean {
  // Pawn attacks: a white pawn attacks upward (row - 1), so if checking attack BY white, look at row + 1
  const pawnSourceRow = byColor === 'w' ? row + 1 : row - 1;
  if (inBounds(pawnSourceRow, col - 1)) {
    const p = board[pawnSourceRow][col - 1];
    if (p && p.color === byColor && p.type === 'p') return true;
  }
  if (inBounds(pawnSourceRow, col + 1)) {
    const p = board[pawnSourceRow][col + 1];
    if (p && p.color === byColor && p.type === 'p') return true;
  }

  // Knights
  const knightDeltas = [
    [-2, -1], [-2, 1], [-1, -2], [-1, 2],
    [1, -2], [1, 2], [2, -1], [2, 1],
  ];
  for (const [dr, dc] of knightDeltas) {
    const nr = row + dr;
    const nc = col + dc;
    if (inBounds(nr, nc)) {
      const p = board[nr][nc];
      if (p && p.color === byColor && p.type === 'n') return true;
    }
  }

  // King
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const nr = row + dr;
      const nc = col + dc;
      if (inBounds(nr, nc)) {
        const p = board[nr][nc];
        if (p && p.color === byColor && p.type === 'k') return true;
      }
    }
  }

  // Orthogonal sliders (Rook / Queen)
  const orthoDirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  for (const [dr, dc] of orthoDirs) {
    let nr = row + dr;
    let nc = col + dc;
    while (inBounds(nr, nc)) {
      const p = board[nr][nc];
      if (p) {
        if (p.color === byColor && (p.type === 'r' || p.type === 'q')) return true;
        break;
      }
      nr += dr;
      nc += dc;
    }
  }

  // Diagonal sliders (Bishop / Queen)
  const diagDirs = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
  for (const [dr, dc] of diagDirs) {
    let nr = row + dr;
    let nc = col + dc;
    while (inBounds(nr, nc)) {
      const p = board[nr][nc];
      if (p) {
        if (p.color === byColor && (p.type === 'b' || p.type === 'q')) return true;
        break;
      }
      nr += dr;
      nc += dc;
    }
  }

  return false;
}

export function isKingInCheck(board: (ChessPiece | null)[][], color: PieceColor): boolean {
  const king = findKing(board, color);
  if (!king) return false;
  return isSquareAttacked(board, king.row, king.col, oppositeColor(color));
}

function applyMoveToBoard(board: (ChessPiece | null)[][], move: ChessMove): (ChessPiece | null)[][] {
  const next = cloneBoard(board);
  const movingPiece: ChessPiece = move.promotion
    ? { color: move.piece.color, type: move.promotion }
    : { ...move.piece };

  next[move.from.row][move.from.col] = null;
  next[move.to.row][move.to.col] = movingPiece;

  if (move.isEnPassant) {
    const capturedPawnRow = move.piece.color === 'w' ? move.to.row + 1 : move.to.row - 1;
    next[capturedPawnRow][move.to.col] = null;
  }

  if (move.isCastle === 'kingside') {
    const r = move.from.row;
    next[r][5] = next[r][7];
    next[r][7] = null;
  } else if (move.isCastle === 'queenside') {
    const r = move.from.row;
    next[r][3] = next[r][0];
    next[r][0] = null;
  }

  return next;
}

function generatePseudoMovesFrom(state: ChessState, row: number, col: number): ChessMove[] {
  const piece = state.board[row][col];
  if (!piece || piece.color !== state.turn) return [];

  const moves: ChessMove[] = [];
  const enemy = oppositeColor(piece.color);
  const from = { row, col };

  if (piece.type === 'p') {
    const dir = piece.color === 'w' ? -1 : 1;
    const startRow = piece.color === 'w' ? 6 : 1;
    const promoRow = piece.color === 'w' ? 0 : 7;

    const addPawnMove = (to: SquareCoord, captured?: ChessPiece, isEnPassant?: boolean) => {
      if (to.row === promoRow) {
        const promos: Exclude<PieceType, 'p' | 'k'>[] = ['q', 'r', 'b', 'n'];
        for (const promo of promos) {
          moves.push({ from, to, piece, captured, promotion: promo, isEnPassant });
        }
      } else {
        moves.push({ from, to, piece, captured, isEnPassant });
      }
    };

    // Single push
    const r1 = row + dir;
    if (inBounds(r1, col) && !state.board[r1][col]) {
      addPawnMove({ row: r1, col });
      // Double push
      const r2 = row + dir * 2;
      if (row === startRow && inBounds(r2, col) && !state.board[r2][col]) {
        moves.push({ from, to: { row: r2, col }, piece });
      }
    }

    // Diagonal captures & en passant
    for (const dc of [-1, 1]) {
      const nc = col + dc;
      if (!inBounds(r1, nc)) continue;
      const target = state.board[r1][nc];
      if (target && target.color === enemy) {
        addPawnMove({ row: r1, col: nc }, target);
      } else if (
        state.enPassantTarget &&
        state.enPassantTarget.row === r1 &&
        state.enPassantTarget.col === nc
      ) {
        const epPawn = state.board[row][nc];
        if (epPawn && epPawn.color === enemy && epPawn.type === 'p') {
          addPawnMove({ row: r1, col: nc }, epPawn, true);
        }
      }
    }
  } else if (piece.type === 'n') {
    const deltas = [
      [-2, -1], [-2, 1], [-1, -2], [-1, 2],
      [1, -2], [1, 2], [2, -1], [2, 1],
    ];
    for (const [dr, dc] of deltas) {
      const nr = row + dr;
      const nc = col + dc;
      if (!inBounds(nr, nc)) continue;
      const target = state.board[nr][nc];
      if (!target || target.color === enemy) {
        moves.push({ from, to: { row: nr, col: nc }, piece, captured: target ?? undefined });
      }
    }
  } else if (piece.type === 'b' || piece.type === 'r' || piece.type === 'q') {
    const dirs: [number, number][] = [];
    if (piece.type === 'b' || piece.type === 'q') {
      dirs.push([-1, -1], [-1, 1], [1, -1], [1, 1]);
    }
    if (piece.type === 'r' || piece.type === 'q') {
      dirs.push([-1, 0], [1, 0], [0, -1], [0, 1]);
    }
    for (const [dr, dc] of dirs) {
      let nr = row + dr;
      let nc = col + dc;
      while (inBounds(nr, nc)) {
        const target = state.board[nr][nc];
        if (!target) {
          moves.push({ from, to: { row: nr, col: nc }, piece });
        } else {
          if (target.color === enemy) {
            moves.push({ from, to: { row: nr, col: nc }, piece, captured: target });
          }
          break;
        }
        nr += dr;
        nc += dc;
      }
    }
  } else if (piece.type === 'k') {
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        const nr = row + dr;
        const nc = col + dc;
        if (!inBounds(nr, nc)) continue;
        const target = state.board[nr][nc];
        if (!target || target.color === enemy) {
          moves.push({ from, to: { row: nr, col: nc }, piece, captured: target ?? undefined });
        }
      }
    }

    // Castling
    const homeRow = piece.color === 'w' ? 7 : 0;
    if (row === homeRow && col === 4 && !isSquareAttacked(state.board, homeRow, 4, enemy)) {
      const canK = piece.color === 'w' ? state.castling.wK : state.castling.bK;
      const canQ = piece.color === 'w' ? state.castling.wQ : state.castling.bQ;

      if (
        canK &&
        !state.board[homeRow][5] &&
        !state.board[homeRow][6] &&
        state.board[homeRow][7]?.type === 'r' &&
        state.board[homeRow][7]?.color === piece.color &&
        !isSquareAttacked(state.board, homeRow, 5, enemy) &&
        !isSquareAttacked(state.board, homeRow, 6, enemy)
      ) {
        moves.push({ from, to: { row: homeRow, col: 6 }, piece, isCastle: 'kingside' });
      }

      if (
        canQ &&
        !state.board[homeRow][3] &&
        !state.board[homeRow][2] &&
        !state.board[homeRow][1] &&
        state.board[homeRow][0]?.type === 'r' &&
        state.board[homeRow][0]?.color === piece.color &&
        !isSquareAttacked(state.board, homeRow, 3, enemy) &&
        !isSquareAttacked(state.board, homeRow, 2, enemy)
      ) {
        moves.push({ from, to: { row: homeRow, col: 2 }, piece, isCastle: 'queenside' });
      }
    }
  }

  return moves;
}

export function getLegalMovesForSquare(state: ChessState, row: number, col: number): ChessMove[] {
  const pseudo = generatePseudoMovesFrom(state, row, col);
  return pseudo.filter((move) => {
    const nextBoard = applyMoveToBoard(state.board, move);
    return !isKingInCheck(nextBoard, state.turn);
  });
}

export function getAllLegalMoves(state: ChessState): ChessMove[] {
  const all: ChessMove[] = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = state.board[r][c];
      if (p && p.color === state.turn) {
        all.push(...getLegalMovesForSquare(state, r, c));
      }
    }
  }
  return all;
}

export function isInsufficientMaterial(board: (ChessPiece | null)[][]): boolean {
  const minors: { color: PieceColor; type: PieceType; squareParity: number }[] = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p || p.type === 'k') continue;
      if (p.type === 'p' || p.type === 'r' || p.type === 'q') return false;
      minors.push({ color: p.color, type: p.type, squareParity: (r + c) % 2 });
    }
  }
  if (minors.length <= 1) return true; // K vs K, K+B vs K, K+N vs K
  if (
    minors.length === 2 &&
    minors[0].type === 'b' &&
    minors[1].type === 'b' &&
    minors[0].color !== minors[1].color &&
    minors[0].squareParity === minors[1].squareParity
  ) {
    return true; // K+B vs K+B on same color squares
  }
  return false;
}

export function makeChessMove(state: ChessState, move: ChessMove): ChessState {
  const nextBoard = applyMoveToBoard(state.board, move);
  const nextTurn = oppositeColor(state.turn);

  // Update castling rights
  const castling: CastlingRights = { ...state.castling };
  if (move.piece.type === 'k') {
    if (move.piece.color === 'w') {
      castling.wK = false;
      castling.wQ = false;
    } else {
      castling.bK = false;
      castling.bQ = false;
    }
  }
  if (move.from.row === 7 && move.from.col === 0) castling.wQ = false;
  if (move.from.row === 7 && move.from.col === 7) castling.wK = false;
  if (move.from.row === 0 && move.from.col === 0) castling.bQ = false;
  if (move.from.row === 0 && move.from.col === 7) castling.bK = false;
  if (move.to.row === 7 && move.to.col === 0) castling.wQ = false;
  if (move.to.row === 7 && move.to.col === 7) castling.wK = false;
  if (move.to.row === 0 && move.to.col === 0) castling.bQ = false;
  if (move.to.row === 0 && move.to.col === 7) castling.bK = false;

  // En passant target square
  let enPassantTarget: SquareCoord | null = null;
  if (move.piece.type === 'p' && Math.abs(move.to.row - move.from.row) === 2) {
    enPassantTarget = {
      row: (move.from.row + move.to.row) / 2,
      col: move.from.col,
    };
  }

  const capturedByWhite = [...state.capturedByWhite];
  const capturedByBlack = [...state.capturedByBlack];
  if (move.captured) {
    if (state.turn === 'w') capturedByWhite.push(move.captured.type);
    else capturedByBlack.push(move.captured.type);
  }

  const halfMoveClock =
    move.piece.type === 'p' || move.captured ? 0 : state.halfMoveClock + 1;
  const fullMoveNumber = state.turn === 'b' ? state.fullMoveNumber + 1 : state.fullMoveNumber;

  const sig = positionSignature(nextBoard, nextTurn, castling, enPassantTarget);
  const positionCounts = {
    ...state.positionCounts,
    [sig]: (state.positionCounts[sig] ?? 0) + 1,
  };

  const nextState: ChessState = {
    board: nextBoard,
    turn: nextTurn,
    castling,
    enPassantTarget,
    halfMoveClock,
    fullMoveNumber,
    capturedByWhite,
    capturedByBlack,
    lastMove: move,
    positionCounts,
    status: 'playing',
    winner: null,
  };

  const nextLegalMoves = getAllLegalMoves(nextState);
  const inCheck = isKingInCheck(nextBoard, nextTurn);

  if (nextLegalMoves.length === 0) {
    if (inCheck) {
      nextState.status = 'checkmate';
      nextState.winner = state.turn;
    } else {
      nextState.status = 'stalemate';
    }
  } else if (isInsufficientMaterial(nextBoard)) {
    nextState.status = 'draw-insufficient';
  } else if (halfMoveClock >= 100) {
    nextState.status = 'draw-50move';
  } else if (positionCounts[sig] >= 3) {
    nextState.status = 'draw-repetition';
  } else if (inCheck) {
    nextState.status = 'check';
  }

  return nextState;
}

export function getMaterialAdvantage(board: (ChessPiece | null)[][]): { white: number; black: number } {
  let w = 0;
  let b = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p) continue;
      if (p.color === 'w') w += PIECE_VALUES[p.type];
      else b += PIECE_VALUES[p.type];
    }
  }
  return { white: Math.max(0, w - b), black: Math.max(0, b - w) };
}
