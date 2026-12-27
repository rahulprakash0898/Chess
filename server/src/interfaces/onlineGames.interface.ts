export type OnlineGameStatus = 'waiting' | 'active' | 'finished';

export interface OnlineGame {
  _id?: string;
  gameId: string;
  whitePlayer: string;
  blackPlayer?: string | null;
  pgn: string;
  status: OnlineGameStatus;
  result?: string;
  winner?: 'w' | 'b' | 'draw' | null;
}
