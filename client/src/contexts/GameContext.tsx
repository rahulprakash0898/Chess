import {
  Color,
  ConnectionStatus,
  GameMode,
  OnlineGameState,
  OpponentStatus,
  PieceType,
  Position,
  SavedGame,
} from "@helpers/Constants";
import { Board } from "@src/models/Board";
import { Piece } from "@src/models/Piece";
import axios from "axios";
import { Chess } from "chess.js";
import React, {
  createContext,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { toast } from "react-toastify";
import { io, Socket } from "socket.io-client";

type GameContextType = {
  board: Board;
  gameMode: GameMode;
  setGameMode: React.Dispatch<React.SetStateAction<GameMode>>;
  openStartGameModal: boolean;
  setOpenStartGameModal: React.Dispatch<React.SetStateAction<boolean>>;
  savedGames: SavedGame[];
  showGameOverModal: boolean;
  setShowGameOverModal: React.Dispatch<React.SetStateAction<boolean>>;
  setBoard: React.Dispatch<React.SetStateAction<Board>>;
  startNewGame: () => void;
  saveCurrentGame: () => void;
  updateGameId: (gameId: string, cb?: () => void) => void;
  deleteSavedGame: (gameData: SavedGame) => void;
  loadGame: (gameData: SavedGame) => void;
  deleteGameOnFinish: () => void;
  onlineGameId: string | null;
  playerColor: Color | null;
  connectionStatus: ConnectionStatus;
  opponentStatus: OpponentStatus;
  onlineState: OnlineGameState | null;
  onlineError: string | null;
  createOnlineGame: (cb?: (gameId: string) => void) => void;
  joinOnlineGame: (gameId: string, cb?: () => void) => void;
  leaveOnlineGame: () => void;
  makeOnlineMove: (
    from: string,
    to: string,
    promotion?: "q" | "r" | "b" | "n"
  ) => void;
};

const initialContext: GameContextType = {
  board: new Board(),
  gameMode: "local",
  setGameMode: () => {},
  openStartGameModal: true,
  setOpenStartGameModal: () => {},
  savedGames: [],
  showGameOverModal: false,
  setShowGameOverModal: () => {},
  setBoard: () => {},
  saveCurrentGame: () => {},
  startNewGame: () => {},
  updateGameId: () => {},
  deleteSavedGame: () => {},
  loadGame: () => {},
  deleteGameOnFinish: () => {},
  onlineGameId: null,
  playerColor: null,
  connectionStatus: "disconnected",
  opponentStatus: "waiting",
  onlineState: null,
  onlineError: null,
  createOnlineGame: () => {},
  joinOnlineGame: () => {},
  leaveOnlineGame: () => {},
  makeOnlineMove: () => {},
};

const CHESS_JS_TO_PIECE_TYPE: Record<string, PieceType> = {
  p: PieceType.PAWN,
  r: PieceType.ROOK,
  n: PieceType.KNIGHT,
  b: PieceType.BISHOP,
  q: PieceType.QUEEN,
  k: PieceType.KING,
};

function buildBoardFromChess(chess: Chess, gameId: string): Board {
  const helperBoard = new Board(gameId);
  const grid: (Piece | undefined)[][] = Array.from({ length: 8 }, () =>
    Array.from({ length: 8 }, () => undefined)
  );

  const rawBoard = chess.board();
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const cell = rawBoard[row][col];
      if (!cell) continue;
      const pos: Position = { x: col, y: 7 - row };
      const pieceType = CHESS_JS_TO_PIECE_TYPE[cell.type];
      const color = cell.color === "w" ? Color.WHITE : Color.BLACK;
      grid[pos.x][pos.y] = helperBoard.createPieceByType(pieceType, pos, color);
    }
  }

  const fallenPieces: Piece[] = [];
  for (const move of chess.history({ verbose: true })) {
    if (move.captured) {
      const capturedType = CHESS_JS_TO_PIECE_TYPE[move.captured];
      const capturedColor = move.color === "w" ? Color.BLACK : Color.WHITE;
      fallenPieces.push(
        helperBoard.createPieceByType(
          capturedType,
          { x: 0, y: 0 },
          capturedColor
        )
      );
    }
  }

  const turn = chess.turn() === "w" ? Color.WHITE : Color.BLACK;
  return new Board(gameId, grid, fallenPieces, turn);
}

// Game Context to easily share board state between components
export const GameContext = createContext<GameContextType>(initialContext);

export const GameProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const savedOnlineId = localStorage.getItem("_onlineGameId");

  const [board, setBoard] = useState<Board>(new Board());
  const [gameMode, setGameMode] = useState<GameMode>(
    savedOnlineId ? "online" : "local"
  );
  const [openStartGameModal, setOpenStartGameModal] = useState(!savedOnlineId);
  const [savedGames, setSavedGames] = useState<SavedGame[]>([]);
  const [isGameFinished, setIsGameFinished] = useState(true);
  const [showGameOverModal, setShowGameOverModal] = useState(false);

  // Online multiplayer states
  const [onlineGameId, setOnlineGameId] = useState<string | null>(
    savedOnlineId
  );
  const [playerColor, setPlayerColor] = useState<Color | null>(null);
  const [connectionStatus, setConnectionStatus] =
    useState<ConnectionStatus>("disconnected");
  const [opponentStatus, setOpponentStatus] =
    useState<OpponentStatus>("waiting");
  const [onlineState, setOnlineState] = useState<OnlineGameState | null>(null);
  const [onlineError, setOnlineError] = useState<string | null>(null);

  const socketRef = useRef<Socket | null>(null);
  const activeOnlineGameIdRef = useRef<string | null>(savedOnlineId);

  let dbGameId = localStorage.getItem("_gameId");

  const syncOnlineBoard = useCallback((state: OnlineGameState) => {
    const chess = new Chess();
    if (state.pgn) {
      chess.loadPgn(state.pgn);
    } else if (state.fen) {
      chess.load(state.fen);
    }
    setBoard(buildBoardFromChess(chess, state.gameId));
    setOnlineState(state);
    setOpponentStatus(state.blackPlayer ? "joined" : "waiting");
    setOnlineError(null);
    if (state.isGameOver) {
      setShowGameOverModal(true);
    }
  }, []);

  const ensureSocket = useCallback(() => {
    if (socketRef.current) return socketRef.current;

    setConnectionStatus("connecting");
    const socket = io({
      withCredentials: true,
      reconnection: true,
    });

    socket.on("connect", () => {
      setConnectionStatus("connected");
      setOnlineError(null);
      const roomToRejoin = activeOnlineGameIdRef.current;
      if (roomToRejoin) {
        socket.emit(
          "join_game",
          { gameId: roomToRejoin },
          (ack?: {
            ok: boolean;
            error?: string;
            data?: { playerColor: Color; gameState: OnlineGameState };
          }) => {
            if (ack && !ack.ok) {
              activeOnlineGameIdRef.current = null;
              localStorage.removeItem("_onlineGameId");
              setOnlineGameId(null);
              setOnlineError(ack.error || "Unable to rejoin game");
              setOpenStartGameModal(true);
            }
          }
        );
      }
    });

    socket.on("disconnect", () => {
      setConnectionStatus("disconnected");
    });

    socket.on("connect_error", (err: Error) => {
      setConnectionStatus("disconnected");
      const msg = err.message || "Socket connection error";
      setOnlineError(msg);
    });

    socket.on(
      "joined_game",
      (data: { playerColor: Color; gameState: OnlineGameState }) => {
        setPlayerColor(data.playerColor);
        setOnlineGameId(data.gameState.gameId);
        activeOnlineGameIdRef.current = data.gameState.gameId;
        localStorage.setItem("_onlineGameId", data.gameState.gameId);
        setGameMode("online");
        setOpenStartGameModal(false);
        setShowGameOverModal(data.gameState.isGameOver);
        syncOnlineBoard(data.gameState);
      }
    );

    socket.on("game_state", (state: OnlineGameState) => {
      syncOnlineBoard(state);
    });

    socket.on(
      "opponent_joined",
      (data: { userName: string; color: Color }) => {
        setOpponentStatus("joined");
        toast.info(
          `${data.userName} joined as ${
            data.color === Color.WHITE ? "White" : "Black"
          }`
        );
      }
    );

    socket.on("opponent_left", (data: { userName: string }) => {
      setOpponentStatus("left");
      toast.warn(`${data.userName} left the game`);
    });

    socket.on("game_error", (data: { message: string }) => {
      setOnlineError(data.message);
      toast.error(data.message);
    });

    socketRef.current = socket;
    return socket;
  }, [syncOnlineBoard]);

  useEffect(() => {
    if (activeOnlineGameIdRef.current) {
      ensureSocket();
    }
    return () => {
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
    };
    // Only auto-connect on mount if a saved online game exists, and disconnect on unmount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchSavedGamesOfUser = async () => {
    const response = await axios.get("/api/games").catch((error) => {
      console.log(error.message);
    });

    if (response && response.data) {
      setSavedGames(response.data.data);
    }
  };

  // Load Saved games of the user
  useEffect(() => {
    fetchSavedGamesOfUser();
  }, []);

  const startNewGame = () => {
    if (gameMode === "online" && activeOnlineGameIdRef.current) {
      socketRef.current?.emit("leave_game", {
        gameId: activeOnlineGameIdRef.current,
      });
      activeOnlineGameIdRef.current = null;
      localStorage.removeItem("_onlineGameId");
      setOnlineGameId(null);
      setPlayerColor(null);
      setOnlineState(null);
      setOpponentStatus("waiting");
      setOnlineError(null);
    } else if (gameMode === "local" && !isGameFinished) {
      saveCurrentGame();
    }
    setShowGameOverModal(false);
    setOpenStartGameModal(true);
  };

  const updateGameId = async (gameId: string, cb?: () => void) => {
    if (activeOnlineGameIdRef.current) {
      socketRef.current?.emit("leave_game", {
        gameId: activeOnlineGameIdRef.current,
      });
      activeOnlineGameIdRef.current = null;
      localStorage.removeItem("_onlineGameId");
      setOnlineGameId(null);
      setPlayerColor(null);
      setOnlineState(null);
    }
    setGameMode("local");

    const board = new Board(gameId);

    // Create instance of game in the database
    const response = await axios
      .post("/api/games", board.saveGame())
      .catch((error) => {
        console.log(error.message);
        toast.error(error.response.data.message);
      });

    if (response && response.data) {
      toast.success("Game created successfully!");
      dbGameId = response.data.data._id;
      localStorage.setItem("_gameId", response.data.data._id);
      setBoard(board);
      setOpenStartGameModal(false);
      setShowGameOverModal(false);
      fetchSavedGamesOfUser();
      setIsGameFinished(false);
      cb && cb();
    }
  };

  const saveCurrentGame = async () => {
    if (gameMode === "online") {
      toast.info("Online games are saved automatically!");
      return;
    }

    // If Current Game is finished, don't save it
    if (isGameFinished) {
      toast.warn("You can't save a finished game!");
      return;
    }

    // Save Game progess in the database
    const response = await axios
      .put(`/api/games/${dbGameId}`, board.saveGame())
      .catch((error) => {
        toast.error(error.response.data.message);
      });

    if (response && response.data) {
      toast.success("Game saved successfully!");
      fetchSavedGamesOfUser();
    }
  };

  const loadGame = async (gameData: SavedGame) => {
    if (activeOnlineGameIdRef.current) {
      socketRef.current?.emit("leave_game", {
        gameId: activeOnlineGameIdRef.current,
      });
      activeOnlineGameIdRef.current = null;
      localStorage.removeItem("_onlineGameId");
      setOnlineGameId(null);
      setPlayerColor(null);
      setOnlineState(null);
    }
    setGameMode("local");

    // Load Game from the database
    const response = await axios
      .get(`/api/games/${gameData._id}`)
      .catch((error) => {
        toast.error(error.response.data.message);
      });

    if (response && response.data) {
      toast.success("Game loaded successfully!");
      const board = new Board(gameData.gameId);
      board.loadGame(response.data.data);
      dbGameId = gameData._id;
      localStorage.setItem("_gameId", gameData._id);
      setBoard(board);
      setOpenStartGameModal(false);
      setShowGameOverModal(false);
      setIsGameFinished(false);
    }
  };

  const deleteGame = async (gameData: SavedGame, onFinish: boolean = false) => {
    // Delete Game progess in the database
    const response = await axios
      .delete(`/api/games/${gameData._id}`)
      .catch((error) => {
        toast.error(error.response.data.message);
      });

    if (response && response.data) {
      !onFinish && toast.success("Game deleted successfully!");
      fetchSavedGamesOfUser();
    }
  };

  const deleteSavedGame = async (gameData: SavedGame) => {
    // Check if game is in progress
    if (gameData._id === dbGameId) {
      toast.warn("You can't delete a game that is in progress!");
      return;
    }

    // Delete Game from the database
    deleteGame(gameData);
  };

  // Remove current game from database after finishing it
  const deleteGameOnFinish = async () => {
    setIsGameFinished(true);
    deleteGame({ _id: dbGameId!, gameId: board.gameId }, true);
    dbGameId = null;
    localStorage.removeItem("_gameId");
    fetchSavedGamesOfUser();
  };

  const createOnlineGame = (cb?: (gameId: string) => void) => {
    if (activeOnlineGameIdRef.current) {
      socketRef.current?.emit("leave_game", {
        gameId: activeOnlineGameIdRef.current,
      });
      activeOnlineGameIdRef.current = null;
      localStorage.removeItem("_onlineGameId");
    }

    setGameMode("online");
    setOnlineError(null);
    const socket = ensureSocket();

    socket.emit(
      "create_game",
      {},
      (ack?: {
        ok: boolean;
        error?: string;
        data?: { gameState: OnlineGameState };
      }) => {
        if (ack?.ok && ack.data) {
          toast.success(`Room "${ack.data.gameState.gameId}" created!`);
          cb && cb(ack.data.gameState.gameId);
        } else if (ack && !ack.ok) {
          setOnlineError(ack.error || "Unable to create game");
        }
      }
    );
  };

  const joinOnlineGame = (gameId: string, cb?: () => void) => {
    const trimmed = gameId.trim().toUpperCase();
    if (!trimmed) {
      toast.error("Please enter a room code");
      return;
    }

    if (
      activeOnlineGameIdRef.current &&
      activeOnlineGameIdRef.current !== trimmed
    ) {
      socketRef.current?.emit("leave_game", {
        gameId: activeOnlineGameIdRef.current,
      });
    }

    setGameMode("online");
    setOnlineError(null);
    const socket = ensureSocket();
    activeOnlineGameIdRef.current = trimmed;

    socket.emit(
      "join_game",
      { gameId: trimmed },
      (ack?: { ok: boolean; error?: string }) => {
        if (ack?.ok) {
          toast.success(`Joined online game "${trimmed}"`);
          cb && cb();
        } else if (ack && !ack.ok) {
          activeOnlineGameIdRef.current = null;
          localStorage.removeItem("_onlineGameId");
          setOnlineError(ack.error || "Unable to join game");
        }
      }
    );
  };

  const leaveOnlineGame = () => {
    if (activeOnlineGameIdRef.current) {
      socketRef.current?.emit("leave_game", {
        gameId: activeOnlineGameIdRef.current,
      });
    }
    activeOnlineGameIdRef.current = null;
    localStorage.removeItem("_onlineGameId");
    setOnlineGameId(null);
    setPlayerColor(null);
    setOnlineState(null);
    setOpponentStatus("waiting");
    setOnlineError(null);
    setShowGameOverModal(false);
    setOpenStartGameModal(true);
  };

  const makeOnlineMove = (
    from: string,
    to: string,
    promotion?: "q" | "r" | "b" | "n"
  ) => {
    if (!onlineGameId || !socketRef.current) return;
    socketRef.current.emit(
      "make_move",
      { gameId: onlineGameId, from, to, promotion },
      (ack?: { ok: boolean; error?: string }) => {
        if (ack && !ack.ok && ack.error) {
          setOnlineError(ack.error);
        }
      }
    );
  };

  return (
    <GameContext.Provider
      value={{
        board,
        gameMode,
        setGameMode,
        openStartGameModal,
        setOpenStartGameModal,
        savedGames,
        showGameOverModal,
        setShowGameOverModal,
        deleteGameOnFinish,
        setBoard,
        startNewGame,
        updateGameId,
        saveCurrentGame,
        deleteSavedGame,
        loadGame,
        onlineGameId,
        playerColor,
        connectionStatus,
        opponentStatus,
        onlineState,
        onlineError,
        createOnlineGame,
        joinOnlineGame,
        leaveOnlineGame,
        makeOnlineMove,
      }}
    >
      {children}
    </GameContext.Provider>
  );
};
