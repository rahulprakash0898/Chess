import { Color } from "@helpers/Constants";
import { GameContext } from "@src/contexts/GameContext";
import { useContext, useState } from "react";
import FallenPiecesRack from "../FallenPiecesRack/FallenPiecesRack";
import { SavedGames } from "../SavedGames/SavedGames";
import Turn from "../Turn/Turn";
import "./GameOptionsBoard.css";

enum VIEWS {
  GAME_STATS = "game-stats",
  NEW_GAME = "new-game-options",
}

const GameOptionsBoard = () => {
  const [selectedView, setSelectedView] = useState(VIEWS.GAME_STATS);
  const [copied, setCopied] = useState(false);
  const {
    board,
    gameMode,
    startNewGame,
    saveCurrentGame,
    onlineGameId,
    playerColor,
    connectionStatus,
    opponentStatus,
    onlineState,
    onlineError,
    leaveOnlineGame,
  } = useContext(GameContext);

  const handleCopyCode = async () => {
    if (!onlineGameId) return;
    try {
      await navigator.clipboard.writeText(onlineGameId);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored if clipboard permission unavailable
    }
  };

  const getOpponentStatusText = () => {
    if (!onlineState) return "Not in room";
    if (!onlineState.blackPlayer) return "Waiting for opponent...";
    if (opponentStatus === "left") return "Opponent left the room";
    return "Opponent connected";
  };

  return (
    <div className="game-options-board">
      <div className="game-options-tabs">
        <button
          className={`btn ${selectedView === VIEWS.GAME_STATS ? "active" : ""}`}
          onClick={() => setSelectedView(VIEWS.GAME_STATS)}
        >
          Game Stats
        </button>
        <button
          className={`btn ${selectedView === VIEWS.NEW_GAME ? "active" : ""}`}
          onClick={() => setSelectedView(VIEWS.NEW_GAME)}
        >
          {gameMode === "online" ? "Online / Menu" : "New / Save Game"}
        </button>
      </div>
      {selectedView === VIEWS.GAME_STATS && (
        <div className="stats">
          <div className="game-id">
            <span>{gameMode === "online" ? "Online Room:" : "Game ID:"}</span>
            <span>{gameMode === "online" ? onlineGameId : board.gameId}</span>
            {gameMode === "online" && onlineGameId && (
              <button
                type="button"
                className="copy-code-btn"
                onClick={handleCopyCode}
              >
                {copied ? "Copied!" : "Copy"}
              </button>
            )}
          </div>

          {gameMode === "online" && (
            <div className="online-status-panel">
              <div className="status-row">
                <span>Connection:</span>
                <span className={`conn-badge ${connectionStatus}`}>
                  {connectionStatus}
                </span>
              </div>
              <div className="status-row">
                <span>You:</span>
                <span>
                  {playerColor === Color.WHITE
                    ? "White"
                    : playerColor === Color.BLACK
                    ? "Black"
                    : "-"}
                </span>
              </div>
              {onlineState && (
                <>
                  <div className="status-row">
                    <span>White:</span>
                    <span>{onlineState.whitePlayer?.userName || "-"}</span>
                  </div>
                  <div className="status-row">
                    <span>Black:</span>
                    <span>
                      {onlineState.blackPlayer?.userName || "Waiting..."}
                    </span>
                  </div>
                </>
              )}
              <div className="status-row">
                <span>Opponent:</span>
                <span className={`opp-status ${opponentStatus}`}>
                  {getOpponentStatusText()}
                </span>
              </div>
              {onlineState?.inCheck && !onlineState.isGameOver && (
                <div className="check-banner">Check!</div>
              )}
              {onlineState?.isGameOver && (
                <div className="result-banner">
                  Result:{" "}
                  {onlineState.winner === "draw"
                    ? `Draw (${onlineState.result.replace("_", " ")})`
                    : `${
                        onlineState.winner === "w" ? "White" : "Black"
                      } Won (${onlineState.result})`}
                </div>
              )}
              {onlineError && (
                <div className="online-error-banner">{onlineError}</div>
              )}
            </div>
          )}

          <Turn />
          <FallenPiecesRack />
        </div>
      )}
      {selectedView === VIEWS.NEW_GAME && (
        <div className="new-game-options">
          <button
            onClick={() => {
              startNewGame();
            }}
            className="btn"
          >
            Start / Join Game
          </button>

          {gameMode === "online" ? (
            <button
              onClick={() => {
                leaveOnlineGame();
              }}
              className="btn"
            >
              Leave Online Room
            </button>
          ) : (
            <>
              <button
                onClick={() => {
                  saveCurrentGame();
                }}
                className="btn"
              >
                Save Game
              </button>
              <SavedGames />
            </>
          )}
        </div>
      )}
    </div>
  );
};

export default GameOptionsBoard;
