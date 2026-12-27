import { OnlineGame } from '@/interfaces/onlineGames.interface';
import { Document, model, Schema } from 'mongoose';

const onlineGameSchema: Schema = new Schema(
  {
    gameId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    whitePlayer: {
      type: Schema.Types.ObjectId,
      required: true,
      ref: 'User',
    },
    blackPlayer: {
      type: Schema.Types.ObjectId,
      default: null,
      ref: 'User',
    },
    pgn: {
      type: String,
      default: '',
    },
    status: {
      type: String,
      enum: ['waiting', 'active', 'finished'],
      default: 'waiting',
    },
    result: {
      type: String,
      default: '',
    },
    winner: {
      type: String,
      enum: ['w', 'b', 'draw', null],
      default: null,
    },
  },
  {
    timestamps: true,
  },
);

const onlineGameModel = model<OnlineGame & Document>('OnlineGame', onlineGameSchema);

export default onlineGameModel;
