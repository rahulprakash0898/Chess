import Tile from "@components/Tile/Tile";
import {
  Color,
  GRID_CENTER,
  GRID_SIZE,
  PieceType,
  Position,
} from "@helpers/Constants";
import { GameContext } from "@src/contexts/GameContext";
import { Pawn } from "@src/models/Pawn";
import { Chess, Square } from "chess.js";
import { useContext, useRef, useState } from "react";
import "./Chessboard.css";
import GameOverModal from "./GameOverModal";
import PawnPromotionModal from "./PawnPromotionModal";
import StartNewGameModal from "./StartNewGameModal";

function posToSquare(pos: Position): Square {
  return `${String.fromCharCode(97 + pos.x)}${pos.y + 1}` as Square;
}

function squareToPos(square: string): Position {
  return {
    x: square.charCodeAt(0) - 97,
    y: parseInt(square[1], 10) - 1,
  };
}

const PROMOTION_MAP: Record<string, "q" | "r" | "b" | "n"> = {
  [PieceType.QUEEN]: "q",
  [PieceType.ROOK]: "r",
  [PieceType.BISHOP]: "b",
  [PieceType.KNIGHT]: "n",
};

const Chessboard = () => {
  const chessboardRef = useRef<HTMLDivElement>(null);
  const chessboardWrapperRef = useRef<HTMLDivElement>(null);
  // Active chess piece info
  const [activeChessPiece, setActiveChessPiece] = useState<HTMLElement | null>(
    null
  );
  const [activePiecePos, setActivePiecePos] = useState<Position>({
    x: -1,
    y: -1,
  });

  const {
    board,
    setBoard,
    deleteGameOnFinish,
    showGameOverModal,
    setShowGameOverModal,
    gameMode,
    playerColor,
    onlineState,
    makeOnlineMove,
  } = useContext(GameContext);
  const [possibleMoves, setPossibleMoves] = useState<Position[]>([]);

  // Destination position to pass on to the modal
  const [showPawnPromotionModal, setShowPawnPromotionModal] = useState(false);
  const [promotionPiecePosition, setPromotionPiecePosition] =
    useState<Position>({ x: -1, y: -1 });
  const [pendingOnlinePromotion, setPendingOnlinePromotion] = useState<{
    from: string;
    to: string;
  } | null>(null);

  const isFlipped = gameMode === "online" && playerColor === Color.BLACK;

  const yValues = isFlipped
    ? [0, 1, 2, 3, 4, 5, 6, 7]
    : [7, 6, 5, 4, 3, 2, 1, 0];
  const xValues = isFlipped
    ? [7, 6, 5, 4, 3, 2, 1, 0]
    : [0, 1, 2, 3, 4, 5, 6, 7];

  // Initialize board with pieces
  const boardElements = [];
  for (const j of yValues) {
    for (const i of xValues) {
      const piece = board.getPieceAt({ x: i, y: j });
      const image = piece ? piece.image : undefined;
      const withinReachOfActivePiece = possibleMoves.some(
        (pos) => pos.x === i && pos.y === j
      );
      const hasEnemyPiece = piece && piece.color !== board.playerTurn;
      boardElements.push(
        <Tile
          key={`${i}-${j}`}
          number={i + j}
          image={image}
          withinReachOfActivePiece={withinReachOfActivePiece}
          hasEnemyPiece={hasEnemyPiece}
        />
      );
    }
  }

  const resetPieceStyle = (element: HTMLElement | null) => {
    if (element) {
      element.style.position = "relative";
      element.style.removeProperty("top");
      element.style.removeProperty("left");
      element.style.removeProperty("z-index");
    }
  };

  const updateChessPieceLocation = (
    element: HTMLElement,
    posX: number,
    posY: number
  ) => {
    const chessboard = chessboardRef.current;
    const chessboardWrapper = chessboardWrapperRef.current;

    if (
      chessboard &&
      chessboardWrapper &&
      element &&
      element.classList.contains("chess-piece")
    ) {
      const minX = -30; // To Handle piece around edges
      const minY = -30;
      const maxX = chessboard.clientWidth - 75;
      const maxY = chessboard.clientHeight - 80;

      const pieceLeftPosition =
        posX - GRID_CENTER - chessboardWrapper.offsetLeft;
      const pieceTopPosition = posY - GRID_CENTER - chessboardWrapper.offsetTop;

      element.style.position = "absolute";
      element.style.zIndex = "10";

      // Check if the piece is being dragged outside the chessboard
      if (
        pieceLeftPosition < minX ||
        pieceLeftPosition > maxX ||
        pieceTopPosition < minY ||
        pieceTopPosition > maxY
      ) {
        const event = new MouseEvent("mouseup", {
          view: window,
          bubbles: true,
          cancelable: true,
        });
        chessboard.dispatchEvent(event);
        setActiveChessPiece(null);

        return;
      }

      element.style.top = `${pieceTopPosition}px`;
      element.style.left = `${pieceLeftPosition}px`;
    }
  };

  // Function to calculate co-ordinates of mouse pointers
  const calculateCurrentPos = (mouseX: number, mouseY: number): Position => {
    const chessboardWrapper = chessboardWrapperRef.current;

    if (chessboardWrapper) {
      const col = Math.floor((mouseX - chessboardWrapper.offsetLeft) / GRID_SIZE);
      const rowFromTop = Math.floor(
        (mouseY - chessboardWrapper.offsetTop) / GRID_SIZE
      );
      const x = isFlipped ? 7 - col : col;
      const y = isFlipped ? rowFromTop : 7 - rowFromTop;
      return { x, y };
    }
    return { x: 0, y: 0 };
  };

  const buildOnlineChess = (): Chess | null => {
    if (!onlineState) return null;
    const chess = new Chess();
    if (onlineState.pgn) {
      chess.loadPgn(onlineState.pgn);
    } else if (onlineState.fen) {
      chess.load(onlineState.fen);
    }
    return chess;
  };

  const grabPiece = (e: React.MouseEvent<HTMLDivElement, MouseEvent>) => {
    const grabbedElement = e.target as HTMLDivElement;
    if (!grabbedElement.classList.contains("chess-piece")) return;

    const currentPiecePos = calculateCurrentPos(e.pageX, e.pageY);
    const currentPiece = board.getPieceAt(currentPiecePos);
    if (!currentPiece) return;

    if (gameMode === "online") {
      if (
        !onlineState ||
        onlineState.isGameOver ||
        onlineState.status !== "active" ||
        !playerColor ||
        onlineState.turn !== playerColor ||
        currentPiece.color !== playerColor
      ) {
        return;
      }

      const chess = buildOnlineChess();
      if (!chess) return;

      const moves = chess.moves({
        square: posToSquare(currentPiecePos),
        verbose: true,
      });
      setPossibleMoves(moves.map((m) => squareToPos(m.to)));
    } else {
      const possibleMoves = currentPiece.getPossibleMoves(board);
      setPossibleMoves(possibleMoves);
    }

    setActivePiecePos(currentPiecePos);
    setActiveChessPiece(grabbedElement);
    updateChessPieceLocation(grabbedElement, e.pageX, e.pageY);
  };

  const movePiece = (e: React.MouseEvent<HTMLDivElement, MouseEvent>) => {
    if (activeChessPiece)
      updateChessPieceLocation(activeChessPiece, e.pageX, e.pageY);
  };

  const dropPiece = (e: React.MouseEvent<HTMLDivElement, MouseEvent>) => {
    activeChessPiece?.style.removeProperty("z-index");

    const destPos = calculateCurrentPos(e.pageX, e.pageY);
    const currentPiece = board.getPieceAt(activePiecePos);

    if (gameMode === "online") {
      resetPieceStyle(activeChessPiece);
      if (currentPiece && board.isTileValid(destPos)) {
        const chess = buildOnlineChess();
        if (chess) {
          const fromSq = posToSquare(activePiecePos);
          const toSq = posToSquare(destPos);
          const legalMoves = chess
            .moves({ square: fromSq, verbose: true })
            .filter((m) => m.to === toSq);

          if (legalMoves.length > 0) {
            const isPromotion = legalMoves.some((m) => Boolean(m.promotion));
            if (isPromotion) {
              cleanUp();
              setPendingOnlinePromotion({ from: fromSq, to: toSq });
              setShowPawnPromotionModal(true);
              return;
            }
            makeOnlineMove(fromSq, toSq);
          }
        }
      }
      cleanUp();
      return;
    }

    if (currentPiece) {
      const isValidMove = currentPiece.isValidMove(destPos, board);

      if (isValidMove) {
        board.movePiece(activePiecePos, destPos);
        if (board.isGameOver()) {
          cleanUp();
          deleteGameOnFinish();
          setShowGameOverModal(true);
          return;
        }
        if (board.isPawnPromotionAllowed(currentPiece, destPos)) {
          cleanUp();
          setPromotionPiecePosition(destPos);
          setShowPawnPromotionModal(true);
          return;
        }
        board.togglePlayerTurn();
        setBoard(board.clone());
      } else {
        resetPieceStyle(activeChessPiece);
      }
    }
    cleanUp();
  };

  const cleanUp = () => {
    setPossibleMoves([]);
    setActivePiecePos({ x: -1, y: -1 });
    setActiveChessPiece(null);
  };

  const onPawnPromotion = (pieceType: PieceType) => {
    if (gameMode === "online" && pendingOnlinePromotion) {
      const promo = PROMOTION_MAP[pieceType] || "q";
      makeOnlineMove(
        pendingOnlinePromotion.from,
        pendingOnlinePromotion.to,
        promo
      );
      setPendingOnlinePromotion(null);
      return;
    }

    const piece = board.getPieceAt(promotionPiecePosition);
    if (piece && piece instanceof Pawn) {
      board.promotePawn(piece, pieceType);
      board.togglePlayerTurn();
      setBoard(board.clone());
      setPromotionPiecePosition({ x: -1, y: -1 });
    }
  };

  return (
    <div className="chessboard-wrapper" ref={chessboardWrapperRef}>
      <PawnPromotionModal
        show={showPawnPromotionModal}
        setShow={setShowPawnPromotionModal}
        onPawnPromotion={onPawnPromotion}
      />
      <GameOverModal show={showGameOverModal} setShow={setShowGameOverModal} />
      <StartNewGameModal />
      <div
        onMouseUp={(e) => dropPiece(e)}
        onMouseMove={(e) => {
          movePiece(e);
        }}
        onMouseDown={(e) => grabPiece(e)}
        ref={chessboardRef}
        id="chessboard"
      >
        {boardElements}
      </div>
    </div>
  );
};

export default Chessboard;
