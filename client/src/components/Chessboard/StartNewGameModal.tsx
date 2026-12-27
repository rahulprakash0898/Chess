import { GameMode } from "@helpers/Constants";
import { GameContext } from "@src/contexts/GameContext";
import { useContext, useState } from "react";
import { Modal } from "../Modal/Modal";

const StartNewGameModal = () => {
  const {
    openStartGameModal,
    updateGameId,
    createOnlineGame,
    joinOnlineGame,
    gameMode,
    onlineError,
  } = useContext(GameContext);

  const [selectedMode, setSelectedMode] = useState<GameMode>(gameMode);
  const [gameId, setGameId] = useState("");

  const handleLocalSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    updateGameId(gameId, () => setGameId(""));
  };

  const handleJoinSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    joinOnlineGame(gameId, () => setGameId(""));
  };

  return (
    <Modal className="start-new-game-modal" show={openStartGameModal}>
      <div className="start-modal-content">
        <div className="mode-toggle">
          <button
            type="button"
            className={`mode-btn ${selectedMode === "local" ? "active" : ""}`}
            onClick={() => setSelectedMode("local")}
          >
            Local Mode
          </button>
          <button
            type="button"
            className={`mode-btn ${selectedMode === "online" ? "active" : ""}`}
            onClick={() => setSelectedMode("online")}
          >
            Online Mode
          </button>
        </div>

        {selectedMode === "local" ? (
          <form onSubmit={handleLocalSubmit}>
            <h2>Enter Game ID to start a local game</h2>
            <div className="game-id-form">
              <input
                type="text"
                value={gameId}
                placeholder="Game ID"
                onChange={(e) => setGameId(e.target.value)}
              />
              <button type="submit" className="btn">
                Start
              </button>
            </div>
          </form>
        ) : (
          <div className="online-mode-options">
            <div className="online-option-section">
              <h2>Create a new online game</h2>
              <button
                type="button"
                className="btn create-online-btn"
                onClick={() => createOnlineGame()}
              >
                Create Game
              </button>
            </div>

            <div className="online-divider">or</div>

            <form onSubmit={handleJoinSubmit} className="online-option-section">
              <h2>Join with a room code</h2>
              <div className="game-id-form">
                <input
                  type="text"
                  value={gameId}
                  placeholder="6-char Room Code"
                  maxLength={12}
                  onChange={(e) => setGameId(e.target.value.toUpperCase())}
                />
                <button type="submit" className="btn">
                  Join Game
                </button>
              </div>
            </form>

            {onlineError && <p className="online-error-text">{onlineError}</p>}
          </div>
        )}
      </div>
    </Modal>
  );
};

export default StartNewGameModal;
