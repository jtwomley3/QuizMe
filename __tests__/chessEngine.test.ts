import {
  ChessState,
  createInitialChessState,
  getAllLegalMoves,
  getLegalMovesForSquare,
  isInsufficientMaterial,
  makeChessMove,
} from '../src/activities/tabletop-chess/chessEngine';

function playCoords(
  state: ChessState,
  from: [number, number],
  to: [number, number],
  promotion?: 'q' | 'r' | 'b' | 'n',
): ChessState {
  const moves = getLegalMovesForSquare(state, from[0], from[1]);
  const found = moves.find(
    (m) =>
      m.to.row === to[0] &&
      m.to.col === to[1] &&
      (!promotion || m.promotion === promotion),
  );
  if (!found) {
    throw new Error(`Illegal move from ${from.join(',')} to ${to.join(',')}`);
  }
  return makeChessMove(state, found);
}

describe('Tabletop 2-Player Chess Engine', () => {
  it('starts with 20 legal opening moves for White', () => {
    const state = createInitialChessState();
    expect(state.turn).toBe('w');
    expect(getAllLegalMoves(state)).toHaveLength(20);
  });

  it('detects Fool’s Mate checkmate accurately', () => {
    let s = createInitialChessState();
    s = playCoords(s, [6, 5], [5, 5]); // f3
    s = playCoords(s, [1, 4], [3, 4]); // e5
    s = playCoords(s, [6, 6], [4, 6]); // g4
    s = playCoords(s, [0, 3], [4, 7]); // Qh4#
    expect(s.status).toBe('checkmate');
    expect(s.winner).toBe('b');
  });

  it('supports kingside castling when path is clear and safe', () => {
    let s = createInitialChessState();
    s = playCoords(s, [6, 4], [4, 4]); // e4
    s = playCoords(s, [1, 4], [3, 4]); // e5
    s = playCoords(s, [7, 6], [5, 5]); // Nf3
    s = playCoords(s, [0, 1], [2, 2]); // Nc6
    s = playCoords(s, [7, 5], [4, 2]); // Bc4
    s = playCoords(s, [0, 6], [2, 5]); // Nf6

    const kingMoves = getLegalMovesForSquare(s, 7, 4);
    const castle = kingMoves.find((m) => m.isCastle === 'kingside');
    expect(castle).toBeDefined();
    s = makeChessMove(s, castle!);
    expect(s.board[7][6]?.type).toBe('k');
    expect(s.board[7][5]?.type).toBe('r');
  });

  it('supports en passant capture', () => {
    let s = createInitialChessState();
    s = playCoords(s, [6, 4], [4, 4]); // e4
    s = playCoords(s, [1, 0], [2, 0]); // a6
    s = playCoords(s, [4, 4], [3, 4]); // e5
    s = playCoords(s, [1, 3], [3, 3]); // d5 (double push)

    const epMoves = getLegalMovesForSquare(s, 3, 4).filter((m) => m.isEnPassant);
    expect(epMoves).toHaveLength(1);
    s = makeChessMove(s, epMoves[0]);
    expect(s.board[2][3]?.type).toBe('p');
    expect(s.board[2][3]?.color).toBe('w');
    expect(s.board[3][3]).toBeNull(); // captured pawn removed
  });

  it('supports pawn promotion to Queen or Knight', () => {
    const s = createInitialChessState();
    // Clear board to King vs King + promoting white pawn on a7
    s.board = Array.from({ length: 8 }, () => Array(8).fill(null));
    s.board[7][4] = { color: 'w', type: 'k' };
    s.board[0][4] = { color: 'b', type: 'k' };
    s.board[1][0] = { color: 'w', type: 'p' };

    const moves = getLegalMovesForSquare(s, 1, 0);
    expect(moves.filter((m) => m.promotion)).toHaveLength(4);
    const next = playCoords(s, [1, 0], [0, 0], 'q');
    expect(next.board[0][0]?.type).toBe('q');
  });

  it('detects insufficient material (K vs K)', () => {
    const board = Array.from({ length: 8 }, () => Array(8).fill(null));
    board[7][4] = { color: 'w', type: 'k' };
    board[0][4] = { color: 'b', type: 'k' };
    expect(isInsufficientMaterial(board)).toBe(true);
  });
});
