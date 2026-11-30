import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  LayoutChangeEvent,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { router } from 'expo-router';
import {
  ChipRow,
  PlayCard,
  ScreenShell,
  TactileButton,
} from '../../src/components/DuolingoUI';
import {
  ChessMove,
  ChessState,
  PIECE_SYMBOLS,
  PieceColor,
  PieceType,
  SquareCoord,
  createInitialChessState,
  findKing,
  getLegalMovesForSquare,
  getMaterialAdvantage,
  isKingInCheck,
  makeChessMove,
} from '../../src/activities/tabletop-chess/chessEngine';
import { useProfiles } from '../../src/storage/ProfileContext';
import { Colors, Radii, Spacing, Typography } from '../../src/theme';
import { hapticError, hapticSuccess, hapticTap } from '../../src/utils/haptics';

type ClockOption = 'off' | '300' | '600' | '900';
type Phase = 'setup' | 'play';

function formatClock(sec: number): string {
  const clamped = Math.max(0, sec);
  const m = Math.floor(clamped / 60);
  const s = clamped % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export default function TabletopChessScreen() {
  const { profiles, activeProfile, logChessMatch } = useProfiles();
  const { width: winWidth, height: winHeight } = useWindowDimensions();

  const playerChoices = useMemo(() => {
    const list = profiles.map((p) => ({ id: p.name, label: `${p.avatar} ${p.name}` }));
    list.push({ id: 'Guest', label: '👤 Guest' });
    return list;
  }, [profiles]);

  const [whitePlayer, setWhitePlayer] = useState(activeProfile?.name ?? 'Player 1');
  const [blackPlayer, setBlackPlayer] = useState(
    profiles.find((p) => p.id !== activeProfile?.id)?.name ?? 'Guest',
  );
  const [clockOption, setClockOption] = useState<ClockOption>('off');
  const [showLegalHints, setShowLegalHints] = useState<'on' | 'off'>('on');
  const [phase, setPhase] = useState<Phase>('setup');

  // Active game state
  const [game, setGame] = useState<ChessState>(createInitialChessState);
  const [undoStack, setUndoStack] = useState<ChessState[]>([]);
  const [selected, setSelected] = useState<SquareCoord | null>(null);
  const [pendingPromoMoves, setPendingPromoMoves] = useState<ChessMove[] | null>(null);
  const [whiteClock, setWhiteClock] = useState(600);
  const [blackClock, setBlackClock] = useState(600);
  const [overrideOutcome, setOverrideOutcome] = useState<{
    winner: 'white' | 'black' | 'draw';
    reason: string;
  } | null>(null);
  const [boardArea, setBoardArea] = useState<{ width: number; height: number } | null>(null);
  const loggedRef = useRef(false);

  const isGameOver =
    overrideOutcome !== null ||
    game.status === 'checkmate' ||
    game.status === 'stalemate' ||
    game.status === 'draw-insufficient' ||
    game.status === 'draw-50move' ||
    game.status === 'draw-repetition';

  // Keep the screen awake while a chess match is actively in progress
  useEffect(() => {
    const keepAwakeTag = 'tabletop-chess';
    if (phase === 'play' && !isGameOver) {
      activateKeepAwakeAsync(keepAwakeTag).catch(() => {});
    } else {
      deactivateKeepAwake(keepAwakeTag).catch(() => {});
    }
    return () => {
      deactivateKeepAwake(keepAwakeTag).catch(() => {});
    };
  }, [phase, isGameOver]);

  // Record finished chess games automatically
  useEffect(() => {
    if (phase !== 'play' || !isGameOver || loggedRef.current) return;
    loggedRef.current = true;

    let winner: 'white' | 'black' | 'draw' = 'draw';
    let reason = 'Draw';
    if (overrideOutcome) {
      winner = overrideOutcome.winner;
      reason = overrideOutcome.reason;
    } else if (game.status === 'checkmate') {
      winner = game.winner === 'w' ? 'white' : 'black';
      reason = 'Checkmate';
    } else if (game.status === 'stalemate') {
      reason = 'Stalemate';
    } else if (game.status === 'draw-insufficient') {
      reason = 'Insufficient material';
    } else if (game.status === 'draw-50move') {
      reason = '50-move rule';
    } else if (game.status === 'draw-repetition') {
      reason = 'Threefold repetition';
    }

    logChessMatch({
      whiteName: whitePlayer,
      blackName: blackPlayer,
      winner,
      reason,
      movesCount: game.fullMoveNumber,
    });
  }, [phase, isGameOver, overrideOutcome, game, whitePlayer, blackPlayer, logChessMatch]);

  // Optional chess clock countdown
  useEffect(() => {
    if (phase !== 'play' || clockOption === 'off' || isGameOver) return;
    const timer = setInterval(() => {
      if (game.turn === 'w') {
        setWhiteClock((s) => {
          if (s <= 1) {
            setOverrideOutcome({ winner: 'black', reason: 'White ran out of time' });
            return 0;
          }
          return s - 1;
        });
      } else {
        setBlackClock((s) => {
          if (s <= 1) {
            setOverrideOutcome({ winner: 'white', reason: 'Black ran out of time' });
            return 0;
          }
          return s - 1;
        });
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [phase, clockOption, isGameOver, game.turn]);

  const startNewGame = () => {
    setGame(createInitialChessState());
    setUndoStack([]);
    setSelected(null);
    setPendingPromoMoves(null);
    setOverrideOutcome(null);
    loggedRef.current = false;
    const initialSec = clockOption === 'off' ? 0 : Number(clockOption);
    setWhiteClock(initialSec);
    setBlackClock(initialSec);
    setPhase('play');
  };

  const legalMovesFromSelected = useMemo(() => {
    if (!selected || isGameOver) return [];
    return getLegalMovesForSquare(game, selected.row, selected.col);
  }, [game, selected, isGameOver]);

  const executeMove = (move: ChessMove) => {
    setUndoStack((prev) => [...prev, game]);
    const next = makeChessMove(game, move);
    setGame(next);
    setSelected(null);
    setPendingPromoMoves(null);
    if (next.status === 'checkmate') hapticSuccess();
    else if (next.status === 'check') hapticError();
    else hapticTap();
  };

  const handleSquarePress = (row: number, col: number) => {
    if (isGameOver) return;

    // Check if tapping a legal destination for the currently selected piece
    if (selected) {
      const matching = legalMovesFromSelected.filter(
        (m) => m.to.row === row && m.to.col === col,
      );
      if (matching.length > 0) {
        if (matching.length > 1 && matching[0].promotion) {
          // Pawn promotion — open player-oriented picker
          setPendingPromoMoves(matching);
          return;
        }
        executeMove(matching[0]);
        return;
      }
    }

    // Otherwise select own piece
    const piece = game.board[row][col];
    if (piece && piece.color === game.turn) {
      hapticTap();
      if (selected && selected.row === row && selected.col === col) {
        setSelected(null);
      } else {
        setSelected({ row, col });
      }
    } else {
      setSelected(null);
    }
  };

  const handleUndo = () => {
    if (undoStack.length === 0 || isGameOver) return;
    hapticTap();
    setGame(undoStack[undoStack.length - 1]);
    setUndoStack((prev) => prev.slice(0, -1));
    setSelected(null);
  };

  const checkedKingCoord = useMemo(() => {
    if (isKingInCheck(game.board, game.turn)) {
      return findKing(game.board, game.turn);
    }
    return null;
  }, [game]);

  const material = useMemo(() => getMaterialAdvantage(game.board), [game.board]);

  // Adapt board dynamically to the exact available space (great on both phones and large tablets)
  const isTablet = Math.min(winWidth, winHeight) >= 600;
  const availWidth = boardArea ? boardArea.width : winWidth - 16;
  const availHeight = boardArea ? boardArea.height : winHeight - 200;
  const frameBorderTotal = 6;
  const maxBoardPx = Math.max(240, Math.min(availWidth, availHeight) - frameBorderTotal - 4);
  const sqSize = Math.floor(maxBoardPx / 8);
  const boardFrameSize = sqSize * 8 + frameBorderTotal;

  const handleBoardAreaLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (width > 0 && height > 0) {
      setBoardArea((prev) =>
        prev && Math.abs(prev.width - width) < 2 && Math.abs(prev.height - height) < 2
          ? prev
          : { width, height },
      );
    }
  };

  const outcomeBannerText = () => {
    if (overrideOutcome) {
      if (overrideOutcome.winner === 'draw') return `🤝 Draw — ${overrideOutcome.reason}`;
      const winName = overrideOutcome.winner === 'white' ? whitePlayer : blackPlayer;
      return `🏆 ${winName} Wins! (${overrideOutcome.reason})`;
    }
    if (game.status === 'checkmate') {
      const winName = game.winner === 'w' ? whitePlayer : blackPlayer;
      return `👑 Checkmate! ${winName} Wins!`;
    }
    if (game.status === 'stalemate') return '🤝 Stalemate — Draw!';
    if (game.status === 'draw-insufficient') return '🤝 Draw — Insufficient Material';
    if (game.status === 'draw-50move') return '🤝 Draw — 50-Move Rule';
    if (game.status === 'draw-repetition') return '🤝 Draw — Threefold Repetition';
    return '';
  };

  if (phase === 'setup') {
    return (
      <ScreenShell title="Tabletop Chess" emoji="♟️">
        <ScrollView contentContainerStyle={styles.setupWrap} showsVerticalScrollIndicator={false}>
          <PlayCard style={styles.sectionCard}>
            <Text style={Typography.h3}>Face-to-Face Tabletop Board</Text>
            <Text style={styles.desc}>
              Lay your phone or tablet flat between two players! Black’s pieces, captured tray, and
              timer are rotated 180° so both players see their own army right-side-up—just like a
              real chessboard.
            </Text>

            <Text style={styles.label}>WHITE PLAYER (BOTTOM SIDE)</Text>
            <ChipRow<string>
              value={whitePlayer}
              onChange={setWhitePlayer}
              accentColor={Colors.green}
              accentShadow={Colors.greenDark}
              options={playerChoices}
            />

            <Text style={styles.label}>BLACK PLAYER (TOP SIDE — ROTATED 180°)</Text>
            <ChipRow<string>
              value={blackPlayer}
              onChange={setBlackPlayer}
              accentColor={Colors.ink}
              accentShadow="#0F1720"
              options={playerChoices}
            />

            <Text style={styles.label}>CHESS CLOCK</Text>
            <ChipRow<ClockOption>
              value={clockOption}
              onChange={setClockOption}
              accentColor={Colors.blue}
              accentShadow={Colors.blueDark}
              options={[
                { id: 'off', label: 'No Timer' },
                { id: '300', label: '5 min' },
                { id: '600', label: '10 min' },
                { id: '900', label: '15 min' },
              ]}
            />

            <Text style={styles.label}>SHOW LEGAL MOVE DOTS</Text>
            <ChipRow<'on' | 'off'>
              value={showLegalHints}
              onChange={setShowLegalHints}
              accentColor={Colors.purple}
              accentShadow={Colors.purpleDark}
              options={[
                { id: 'on', label: 'Helpful Dots ON' },
                { id: 'off', label: 'Classic (OFF)' },
              ]}
            />
          </PlayCard>

          <TactileButton
            title="Start Tabletop Match"
            emoji="♟️"
            size="lg"
            color={Colors.ink}
            shadowColor="#0F1720"
            onPress={startNewGame}
          />
        </ScrollView>
      </ScreenShell>
    );
  }

  const renderPlayerHud = (color: PieceColor) => {
    const isBlack = color === 'b';
    const isTurn = !isGameOver && game.turn === color;
    const playerName = isBlack ? blackPlayer : whitePlayer;
    const captured = isBlack ? game.capturedByBlack : game.capturedByWhite;
    const adv = isBlack ? material.black : material.white;
    const clockSec = isBlack ? blackClock : whiteClock;
    const inCheckNow = isTurn && game.status === 'check';

    return (
      <View
        style={[
          styles.hudBar,
          { maxWidth: Math.max(boardFrameSize, 420) },
          isTablet && styles.hudBarTablet,
          isBlack && styles.rotated180,
          isTurn && styles.hudBarActive,
          inCheckNow && styles.hudBarCheck,
        ]}
      >
        <View style={styles.hudLeft}>
          <View style={styles.hudNameRow}>
            <View
              style={[
                styles.sideDot,
                { backgroundColor: isBlack ? Colors.ink : Colors.white },
              ]}
            />
            <Text style={[styles.hudName, isTablet && styles.hudNameTablet]} numberOfLines={1}>
              {playerName} ({isBlack ? 'Black' : 'White'})
            </Text>
            {inCheckNow ? <Text style={styles.checkBadge}>CHECK!</Text> : null}
            {isTurn && !inCheckNow ? <Text style={styles.turnBadge}>YOUR TURN</Text> : null}
          </View>
          <Text style={[styles.capturedRow, isTablet && styles.capturedRowTablet]} numberOfLines={1}>
            {captured.map((t) => PIECE_SYMBOLS[isBlack ? 'w' : 'b'][t]).join('') || 'No captures yet'}
            {adv > 0 ? `  +${adv}` : ''}
          </Text>
        </View>

        <View style={styles.hudRight}>
          {clockOption !== 'off' ? (
            <View style={[styles.clockPill, isTurn && styles.clockPillActive]}>
              <Text style={[styles.clockText, isTurn && { color: Colors.white }]}>
                {formatClock(clockSec)}
              </Text>
            </View>
          ) : null}
          {!isGameOver ? (
            <Pressable
              onPress={() =>
                setOverrideOutcome({
                  winner: isBlack ? 'white' : 'black',
                  reason: `${playerName} resigned`,
                })
              }
              style={styles.miniActionBtn}
            >
              <Text style={styles.miniActionText}>🏳️</Text>
            </Pressable>
          ) : null}
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.tableSafe} edges={['top', 'bottom', 'left', 'right']}>
      {/* Top Utility Strip (Exit / Undo / Draw) */}
      <View style={styles.utilityBar}>
        <Pressable
          onPress={() => {
            hapticTap();
            router.back();
          }}
          style={styles.utilBtn}
        >
          <Text style={styles.utilBtnText}>← Exit</Text>
        </Pressable>

        <View style={styles.utilCenter}>
          <Pressable
            onPress={handleUndo}
            disabled={undoStack.length === 0 || isGameOver}
            style={[styles.utilBtn, (undoStack.length === 0 || isGameOver) && { opacity: 0.4 }]}
          >
            <Text style={styles.utilBtnText}>↩ Undo</Text>
          </Pressable>
          <Pressable
            onPress={() => {
              if (isGameOver) startNewGame();
              else setOverrideOutcome({ winner: 'draw', reason: 'Agreed draw' });
            }}
            style={styles.utilBtn}
          >
            <Text style={styles.utilBtnText}>{isGameOver ? '🔁 Rematch' : '🤝 Draw'}</Text>
          </Pressable>
        </View>
      </View>

      {/* BLACK PLAYER HUD (ROTATED 180° FOR OPPOSITE SIDE OF DEVICE) */}
      {renderPlayerHud('b')}

      {/* CENTER CHESSBOARD */}
      <View style={styles.boardCenterWrap} onLayout={handleBoardAreaLayout}>
        <View
          style={[
            styles.boardFrame,
            { width: boardFrameSize, height: boardFrameSize },
          ]}
        >
          {game.board.map((row, r) => (
            <View key={r} style={styles.chessRow}>
              {row.map((piece, c) => {
                const isLight = (r + c) % 2 === 0;
                const isSelected = selected?.row === r && selected?.col === c;
                const isLastFrom =
                  game.lastMove?.from.row === r && game.lastMove?.from.col === c;
                const isLastTo =
                  game.lastMove?.to.row === r && game.lastMove?.to.col === c;
                const isCheckedKing =
                  checkedKingCoord?.row === r && checkedKingCoord?.col === c;
                const legalTarget = legalMovesFromSelected.find(
                  (m) => m.to.row === r && m.to.col === c,
                );

                let bg = isLight ? '#F2ECD8' : '#6AA84F';
                if (isLastFrom || isLastTo) bg = isLight ? '#F7E78C' : '#BACB42';
                if (isSelected) bg = '#5BC0EB';
                if (isCheckedKing) bg = '#FF5C5C';

                return (
                  <Pressable
                    key={c}
                    onPress={() => handleSquarePress(r, c)}
                    style={[
                      styles.square,
                      { width: sqSize, height: sqSize, backgroundColor: bg },
                    ]}
                  >
                    {piece ? (
                      <View
                        style={[
                          styles.pieceDisc,
                          {
                            width: sqSize * 0.84,
                            height: sqSize * 0.84,
                            borderRadius: sqSize * 0.42,
                            borderWidth: sqSize >= 64 ? 2.5 : 1.5,
                            backgroundColor:
                              piece.color === 'w'
                                ? 'rgba(255,255,255,0.92)'
                                : 'rgba(28,36,46,0.92)',
                            borderColor:
                              piece.color === 'w' ? '#334155' : '#E2E8F0',
                          },
                          // Rotate Black's pieces 180° so Player 2 sees them right-side-up!
                          piece.color === 'b' && styles.rotated180,
                        ]}
                      >
                        <Text
                          style={[
                            styles.pieceGlyph,
                            {
                              fontSize: Math.round(sqSize * 0.58),
                              color: piece.color === 'w' ? '#1E293B' : '#FFFFFF',
                            },
                          ]}
                        >
                          {PIECE_SYMBOLS[piece.color][piece.type]}
                        </Text>
                      </View>
                    ) : null}

                    {showLegalHints === 'on' && legalTarget ? (
                      piece ? (
                        <View
                          pointerEvents="none"
                          style={[
                            styles.captureRing,
                            {
                              width: sqSize * 0.9,
                              height: sqSize * 0.9,
                              borderRadius: sqSize * 0.45,
                              borderWidth: Math.max(3, Math.round(sqSize * 0.08)),
                            },
                          ]}
                        />
                      ) : (
                        <View
                          pointerEvents="none"
                          style={[
                            styles.moveDot,
                            {
                              width: sqSize * 0.3,
                              height: sqSize * 0.3,
                              borderRadius: sqSize * 0.15,
                            },
                          ]}
                        />
                      )
                    ) : null}
                  </Pressable>
                );
              })}
            </View>
          ))}
        </View>

        {/* Game Over Overlay */}
        {isGameOver ? (
          <View style={styles.gameOverCard}>
            <Text style={styles.gameOverTitle}>{outcomeBannerText()}</Text>
            <View style={styles.gameOverBtns}>
              <TactileButton title="Rematch" emoji="🔁" size="sm" onPress={startNewGame} style={{ flex: 1 }} />
              <TactileButton
                title="Setup"
                size="sm"
                outline
                onPress={() => setPhase('setup')}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        ) : null}
      </View>

      {/* WHITE PLAYER HUD (BOTTOM SIDE — 0°) */}
      {renderPlayerHud('w')}

      {/* PAWN PROMOTION MODAL (ROTATES 180° IF BLACK IS PROMOTING!) */}
      <Modal visible={Boolean(pendingPromoMoves)} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <PlayCard
            style={[
              styles.promoCard,
              pendingPromoMoves?.[0]?.piece.color === 'b' && styles.rotated180,
            ]}
          >
            <Text style={Typography.h3}>Promote Pawn!</Text>
            <View style={styles.promoRow}>
              {(['q', 'r', 'b', 'n'] as Exclude<PieceType, 'p' | 'k'>[]).map((pt) => {
                const match = pendingPromoMoves?.find((m) => m.promotion === pt);
                if (!match) return null;
                return (
                  <Pressable
                    key={pt}
                    onPress={() => executeMove(match)}
                    style={styles.promoBtn}
                  >
                    <Text style={styles.promoGlyph}>
                      {PIECE_SYMBOLS[match.piece.color][pt]}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </PlayCard>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  setupWrap: { padding: Spacing.md, gap: 14, paddingBottom: 36 },
  sectionCard: { gap: 12 },
  desc: { fontSize: 14, fontWeight: '600', color: Colors.inkSecondary, lineHeight: 20 },
  label: { ...Typography.label, color: Colors.inkSecondary, marginTop: 2 },
  tableSafe: {
    flex: 1,
    backgroundColor: '#1E293B',
    paddingHorizontal: 8,
    paddingVertical: 4,
    gap: 6,
  },
  utilityBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 2,
  },
  utilCenter: {
    flexDirection: 'row',
    gap: 8,
  },
  utilBtn: {
    backgroundColor: '#334155',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radii.pill,
    borderWidth: 1.5,
    borderColor: '#475569',
  },
  utilBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: Colors.white,
  },
  rotated180: {
    transform: [{ rotate: '180deg' }],
  },
  hudBar: {
    width: '100%',
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#2B394C',
    borderRadius: Radii.md,
    borderWidth: 2,
    borderColor: '#475569',
    paddingHorizontal: 12,
    paddingVertical: 7,
    gap: 8,
  },
  hudBarTablet: {
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  hudBarActive: {
    borderColor: Colors.green,
    backgroundColor: '#244235',
  },
  hudBarCheck: {
    borderColor: Colors.red,
    backgroundColor: '#4F242A',
  },
  hudLeft: { flex: 1 },
  hudNameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  sideDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 1.5,
    borderColor: Colors.borderDark,
  },
  hudName: { fontSize: 15, fontWeight: '800', color: Colors.white, flexShrink: 1 },
  hudNameTablet: { fontSize: 18 },
  turnBadge: {
    fontSize: 10,
    fontWeight: '900',
    color: Colors.ink,
    backgroundColor: Colors.green,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: Radii.pill,
  },
  checkBadge: {
    fontSize: 10,
    fontWeight: '900',
    color: Colors.white,
    backgroundColor: Colors.red,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: Radii.pill,
  },
  capturedRow: {
    fontSize: 13,
    fontWeight: '700',
    color: '#CBD5E1',
    marginTop: 2,
  },
  capturedRowTablet: {
    fontSize: 16,
  },
  hudRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  clockPill: {
    backgroundColor: '#1E293B',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderWidth: 1.5,
    borderColor: '#475569',
  },
  clockPillActive: {
    backgroundColor: Colors.blue,
    borderColor: Colors.blueDark,
  },
  clockText: {
    fontSize: 15,
    fontWeight: '900',
    color: '#E2E8F0',
  },
  miniActionBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#334155',
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniActionText: { fontSize: 15 },
  boardCenterWrap: {
    flex: 1,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  boardFrame: {
    borderWidth: 3,
    borderColor: '#94A3B8',
    borderRadius: 8,
    overflow: 'hidden',
  },
  chessRow: {
    flexDirection: 'row',
  },
  square: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  pieceDisc: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
  },
  pieceGlyph: {
    fontWeight: '700',
    includeFontPadding: false,
  },
  moveDot: {
    position: 'absolute',
    backgroundColor: 'rgba(20, 30, 45, 0.35)',
  },
  captureRing: {
    position: 'absolute',
    borderWidth: 3.5,
    borderColor: 'rgba(234, 43, 43, 0.78)',
  },
  gameOverCard: {
    position: 'absolute',
    width: '88%',
    maxWidth: 380,
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    borderWidth: 3,
    borderColor: Colors.goldDark,
    padding: 16,
    gap: 12,
    elevation: 6,
  },
  gameOverTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: Colors.ink,
    textAlign: 'center',
  },
  gameOverBtns: {
    flexDirection: 'row',
    gap: 10,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  promoCard: {
    width: '100%',
    maxWidth: 320,
    alignItems: 'center',
    gap: 14,
  },
  promoRow: {
    flexDirection: 'row',
    gap: 10,
  },
  promoBtn: {
    width: 60,
    height: 60,
    borderRadius: Radii.md,
    backgroundColor: Colors.surfaceAlt,
    borderWidth: 2,
    borderBottomWidth: 4,
    borderColor: Colors.borderDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  promoGlyph: {
    fontSize: 34,
  },
});
