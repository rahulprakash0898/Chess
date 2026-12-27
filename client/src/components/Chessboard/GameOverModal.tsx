import { Color } from "@helpers/Constants";
import { GameContext } from "@src/contexts/GameContext";
import { useContext } from "react";
import { Modal } from "../Modal/Modal";

interface GameOverModalProps {
  show: boolean;
  setShow: React.Dispatch<React.SetStateAction<boolean>>;
}

const RESULT_LABELS: Record<string, string> = {
  checkmate: "Checkmate",
  stalemate: "Draw by Stalemate",
  threefold_repetition: "Draw by Threefold Repetition",
  insufficient_material: "Draw by Insufficient Material",
  draw: "Draw",
};

const GameOverModal = ({ show, setShow }: GameOverModalProps) => {
  const { board, startNewGame, gameMode, onlineState } =
    useContext(GameContext);

  let title = `${board.playerTurn === Color.BLACK ? "Black" : "White"} Won`;
  let subtitle = "";
  let imageSrc = `assets/images/king_${board.playerTurn}.png`;

  if (gameMode === "online" && onlineState) {
    if (onlineState.winner === "w") {
      title = "White Won";
      imageSrc = "assets/images/king_w.png";
    } else if (onlineState.winner === "b") {
      title = "Black Won";
      imageSrc = "assets/images/king_b.png";
    } else {
      title = "Game Drawn";
      imageSrc = "assets/images/king_w.png";
    }
    subtitle = RESULT_LABELS[onlineState.result] || onlineState.result || "";
  }

  return (
    <Modal show={show} className="game-over-modal">
      <img src={imageSrc} alt="King" />
      <h2>{title}</h2>
      {subtitle && <p className="game-over-subtitle">{subtitle}</p>}
      <button
        onClick={() => {
          startNewGame();
          setShow(false);
        }}
        className="new-game-button"
      >
        Start New Game
      </button>
    </Modal>
  );
};

export default GameOverModal;
