import { GameMode } from "@helpers/Constants";
import { GameContext } from "@src/contexts/GameContext";
import { useContext, useState } from "react";
import { Modal } from "../Modal/Modal";

const StartNewGameModal = () => {
  const {
    openStartGameModal,
    updateGameId,
    joinOnlineGame,
    gameMode,
    onlineError,
  } = useContext(GameContext);

  const [selectedMode, setSelectedMode] = useState<GameMode>(gameMode);
  const [gameId, setGameId] = useState("");

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (selectedMode === "online") {
      joinOnlineGame(gameId, () => setGameId(""));
    } else {
      updateGameId(gameId, () => setGameId(""));
    }
  };

  return (
    <Modal className="start-new-game-modal" show={openStartGameModal}>
      <form onSubmit={(e) => handleSubmit(e)}>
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
        <h2>
          {selectedMode === "online"
            ? "Enter Room ID to create or join an online game"
            : "Enter Game ID to start a local game"}
        </h2>
        <div className="game-id-form">
          <input
            type="text"
            value={gameId}
            placeholder={
              selectedMode === "online" ? "Room / Game ID" : "Game ID"
            }
            onChange={(e) => setGameId(e.target.value)}
          />
          <button type="submit" className="btn">
            {selectedMode === "online" ? "Join" : "Start"}
          </button>
        </div>
        {selectedMode === "online" && onlineError && (
          <p className="online-error-text">{onlineError}</p>
        )}
      </form>
    </Modal>
  );
};

export default StartNewGameModal;
