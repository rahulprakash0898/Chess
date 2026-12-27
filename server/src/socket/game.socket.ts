import { CREDENTIALS, ORIGIN, SECRET_KEY } from '@config';
import { DataStoredInToken } from '@interfaces/auth.interface';
import onlineGameModel from '@models/onlineGames.model';
import userModel from '@models/users.model';
import { Chess } from 'chess.js';
import crypto from 'crypto';
import http from 'http';
import { verify } from 'jsonwebtoken';
import { Server, Socket } from 'socket.io';

interface SocketUser {
  _id: string;
  userName: string;
}

interface JoinGamePayload {
  gameId: string;
}

interface MakeMovePayload {
  gameId: string;
  from: string;
  to: string;
  promotion?: 'q' | 'r' | 'b' | 'n';
}

interface SocketAck {
  ok: boolean;
  error?: string;
  data?: unknown;
}

const SQUARE_REGEX = /^[a-h][1-8]$/;
const PROMOTION_PIECES = new Set(['q', 'r', 'b', 'n']);
const ROOM_CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ROOM_CODE_LENGTH = 6;

function generateRoomCode(): string {
  let code = '';
  for (let i = 0; i < ROOM_CODE_LENGTH; i++) {
    code += ROOM_CODE_CHARS[crypto.randomInt(0, ROOM_CODE_CHARS.length)];
  }
  return code;
}

function parseCookies(cookieHeader?: string): Record<string, string> {
  const cookies: Record<string, string> = {};
  if (!cookieHeader) return cookies;

  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const rawVal = part.slice(idx + 1).trim();
    if (!key) continue;
    try {
      cookies[key] = decodeURIComponent(rawVal);
    } catch {
      cookies[key] = rawVal;
    }
  }
  return cookies;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function getPlayerInfo(player: unknown): { _id: string; userName: string } | null {
  if (!player) return null;
  if (typeof player === 'object' && player !== null && '_id' in player) {
    const p = player as { _id: { toString(): string }; userName?: string };
    return {
      _id: p._id.toString(),
      userName: p.userName || 'Unknown',
    };
  }
  return null;
}

export class GameSocketServer {
  private io: Server;
  private gameQueues = new Map<string, Promise<unknown>>();

  constructor(httpServer: http.Server) {
    this.io = new Server(httpServer, {
      cors: {
        origin: ORIGIN || true,
        credentials: CREDENTIALS,
      },
    });

    this.initializeAuthMiddleware();
    this.initializeConnectionHandler();
  }

  private enqueueGameTask<T>(gameId: string, task: () => Promise<T>): Promise<T> {
    const prev = this.gameQueues.get(gameId) ?? Promise.resolve();
    const current = prev.catch(() => undefined).then(task);
    this.gameQueues.set(gameId, current);
    current.finally(() => {
      if (this.gameQueues.get(gameId) === current) {
        this.gameQueues.delete(gameId);
      }
    });
    return current;
  }

  private initializeAuthMiddleware() {
    this.io.use(async (socket, next) => {
      try {
        const cookies = parseCookies(socket.handshake.headers.cookie);
        const token = cookies['Authorization'];
        if (!token) {
          return next(new Error('Authentication token missing'));
        }

        const decoded = verify(token, SECRET_KEY) as DataStoredInToken;
        const user = await userModel.findById(decoded._id).select('_id userName');
        if (!user) {
          return next(new Error('Wrong authentication token'));
        }

        socket.data.user = {
          _id: user._id.toString(),
          userName: user.userName,
        } as SocketUser;
        socket.data.activeGameIds = new Set<string>();
        next();
      } catch {
        next(new Error('Wrong authentication token'));
      }
    });
  }

  private buildGameStatePayload(game: {
    gameId: string;
    whitePlayer: unknown;
    blackPlayer?: unknown;
    pgn: string;
    status: string;
    result?: string;
    winner?: string | null;
  }) {
    const chess = new Chess();
    if (game.pgn) {
      chess.loadPgn(game.pgn);
    }

    const history = chess.history({ verbose: true });
    const lastMove = history.length > 0 ? history[history.length - 1] : null;

    return {
      gameId: game.gameId,
      fen: chess.fen(),
      pgn: chess.pgn(),
      turn: chess.turn(),
      inCheck: chess.inCheck(),
      isCheckmate: chess.isCheckmate(),
      isStalemate: chess.isStalemate(),
      isDraw: chess.isDraw(),
      isGameOver: chess.isGameOver() || game.status === 'finished',
      status: game.status,
      result: game.result || '',
      winner: game.winner ?? null,
      whitePlayer: getPlayerInfo(game.whitePlayer),
      blackPlayer: getPlayerInfo(game.blackPlayer),
      lastMove: lastMove ? { from: lastMove.from, to: lastMove.to } : null,
    };
  }

  private emitError(socket: Socket, message: string, callback?: (ack: SocketAck) => void) {
    socket.emit('game_error', { message });
    if (typeof callback === 'function') {
      callback({ ok: false, error: message });
    }
  }

  private async userHasOtherSocketInRoom(gameId: string, userId: string, excludeSocketId: string): Promise<boolean> {
    const socketsInRoom = await this.io.in(gameId).fetchSockets();
    return socketsInRoom.some(s => s.id !== excludeSocketId && s.data.user?._id === userId);
  }

  private initializeConnectionHandler() {
    this.io.on('connection', socket => {
      const user = socket.data.user as SocketUser;

      socket.on('create_game', async (_rawPayload: unknown, callback?: (ack: SocketAck) => void) => {
        try {
          let createdGame = null;
          for (let attempt = 0; attempt < 5; attempt++) {
            const gameId = generateRoomCode();
            try {
              createdGame = await onlineGameModel.create({
                gameId,
                whitePlayer: user._id,
                pgn: '',
                status: 'waiting',
              });
              break;
            } catch (err: unknown) {
              const mongoErr = err as { code?: number };
              if (mongoErr?.code === 11000) continue;
              throw err;
            }
          }

          if (!createdGame) {
            return this.emitError(socket, 'Unable to generate a unique room code. Please try again.', callback);
          }

          const populatedGame = await onlineGameModel
            .findById(createdGame._id)
            .populate('whitePlayer', 'userName')
            .populate('blackPlayer', 'userName');

          if (!populatedGame) {
            return this.emitError(socket, 'Game not found', callback);
          }

          await socket.join(populatedGame.gameId);
          (socket.data.activeGameIds as Set<string>).add(populatedGame.gameId);

          const gameState = this.buildGameStatePayload(populatedGame);
          const responseData = { playerColor: 'w' as const, gameState };

          socket.emit('joined_game', responseData);
          socket.emit('game_state', gameState);
          if (typeof callback === 'function') {
            callback({ ok: true, data: responseData });
          }
        } catch (error) {
          console.error('Error in create_game:', error);
          this.emitError(socket, 'Failed to create game', callback);
        }
      });

      socket.on('join_game', async (rawPayload: unknown, callback?: (ack: SocketAck) => void) => {
        try {
          if (!isPlainObject(rawPayload) || typeof rawPayload.gameId !== 'string') {
            return this.emitError(socket, 'Invalid join_game payload', callback);
          }

          const gameId = rawPayload.gameId.trim().toUpperCase();
          if (!gameId || gameId.length > 64) {
            return this.emitError(socket, 'Room code must be between 1 and 64 characters', callback);
          }

          let game = await onlineGameModel.findOne({ gameId });
          if (!game) {
            return this.emitError(socket, 'Room not found. Please check the room code.', callback);
          }

          let playerColor: 'w' | 'b';
          let blackJustJoined = false;

          if (game.whitePlayer.toString() === user._id) {
            playerColor = 'w';
          } else if (game.blackPlayer && game.blackPlayer.toString() === user._id) {
            playerColor = 'b';
          } else if (!game.blackPlayer) {
            const claimed = await onlineGameModel.findOneAndUpdate(
              {
                gameId,
                whitePlayer: { $ne: user._id },
                blackPlayer: null,
              },
              {
                $set: {
                  blackPlayer: user._id,
                  status: 'active',
                },
              },
              { new: true },
            );

            if (!claimed) {
              return this.emitError(socket, 'Room is full (maximum 2 players)', callback);
            }

            game = claimed;
            playerColor = 'b';
            blackJustJoined = true;
          } else {
            return this.emitError(socket, 'Room is full (maximum 2 players)', callback);
          }

          const populatedGame = await onlineGameModel
            .findById(game._id)
            .populate('whitePlayer', 'userName')
            .populate('blackPlayer', 'userName');

          if (!populatedGame) {
            return this.emitError(socket, 'Game not found', callback);
          }

          const hadOtherSocket = await this.userHasOtherSocketInRoom(gameId, user._id, socket.id);

          await socket.join(gameId);
          (socket.data.activeGameIds as Set<string>).add(gameId);

          const gameState = this.buildGameStatePayload(populatedGame);
          const responseData = { playerColor, gameState };

          socket.emit('joined_game', responseData);
          if (typeof callback === 'function') {
            callback({ ok: true, data: responseData });
          }

          if (blackJustJoined) {
            this.io.to(gameId).emit('game_state', gameState);
          } else {
            socket.emit('game_state', gameState);
          }

          if (!hadOtherSocket) {
            socket.to(gameId).emit('opponent_joined', {
              userName: user.userName,
              color: playerColor,
            });
          }
        } catch (error) {
          console.error('Error in join_game:', error);
          this.emitError(socket, 'Failed to join game', callback);
        }
      });

      socket.on('make_move', async (rawPayload: unknown, callback?: (ack: SocketAck) => void) => {
        try {
          if (
            !isPlainObject(rawPayload) ||
            typeof rawPayload.gameId !== 'string' ||
            typeof rawPayload.from !== 'string' ||
            typeof rawPayload.to !== 'string'
          ) {
            return this.emitError(socket, 'Invalid make_move payload', callback);
          }

          const gameId = rawPayload.gameId.trim().toUpperCase();
          const from = rawPayload.from.trim();
          const to = rawPayload.to.trim();
          const promotion = rawPayload.promotion;

          if (!gameId || !SQUARE_REGEX.test(from) || !SQUARE_REGEX.test(to)) {
            return this.emitError(socket, 'Invalid move coordinates', callback);
          }

          if (promotion !== undefined && (typeof promotion !== 'string' || !PROMOTION_PIECES.has(promotion))) {
            return this.emitError(socket, 'Invalid promotion piece', callback);
          }

          const payload: MakeMovePayload = {
            gameId,
            from,
            to,
            promotion: promotion as 'q' | 'r' | 'b' | 'n' | undefined,
          };

          await this.enqueueGameTask(gameId, async () => {
            const game = await onlineGameModel
              .findOne({ gameId })
              .populate('whitePlayer', 'userName')
              .populate('blackPlayer', 'userName');

            if (!game) {
              return this.emitError(socket, 'Game not found', callback);
            }

            const whiteId = getPlayerInfo(game.whitePlayer)?._id;
            const blackId = getPlayerInfo(game.blackPlayer)?._id;

            let playerColor: 'w' | 'b' | null = null;
            if (whiteId === user._id) playerColor = 'w';
            else if (blackId === user._id) playerColor = 'b';

            if (!playerColor) {
              return this.emitError(socket, 'You are not a player in this game', callback);
            }

            if (!blackId || game.status === 'waiting') {
              return this.emitError(socket, 'Waiting for opponent to join', callback);
            }

            const chess = new Chess();
            if (game.pgn) {
              chess.loadPgn(game.pgn);
            }

            if (game.status === 'finished' || chess.isGameOver()) {
              return this.emitError(socket, 'Game is already over', callback);
            }

            if (chess.turn() !== playerColor) {
              return this.emitError(socket, 'It is not your turn', callback);
            }

            let moveResult;
            try {
              moveResult = chess.move({
                from: payload.from,
                to: payload.to,
                promotion: payload.promotion,
              });
            } catch {
              return this.emitError(socket, 'Illegal move', callback);
            }

            if (!moveResult) {
              return this.emitError(socket, 'Illegal move', callback);
            }

            let status: 'active' | 'finished' = 'active';
            let result = '';
            let winner: 'w' | 'b' | 'draw' | null = null;

            if (chess.isCheckmate()) {
              status = 'finished';
              winner = moveResult.color;
              result = 'checkmate';
            } else if (chess.isStalemate()) {
              status = 'finished';
              winner = 'draw';
              result = 'stalemate';
            } else if (chess.isThreefoldRepetition()) {
              status = 'finished';
              winner = 'draw';
              result = 'threefold_repetition';
            } else if (chess.isInsufficientMaterial()) {
              status = 'finished';
              winner = 'draw';
              result = 'insufficient_material';
            } else if (chess.isDraw()) {
              status = 'finished';
              winner = 'draw';
              result = 'draw';
            }

            game.pgn = chess.pgn();
            game.status = status;
            game.result = result;
            game.winner = winner;
            await game.save();

            const nextState = this.buildGameStatePayload(game);
            this.io.to(gameId).emit('game_state', nextState);

            if (typeof callback === 'function') {
              callback({ ok: true, data: nextState });
            }
          });
        } catch (error) {
          console.error('Error in make_move:', error);
          this.emitError(socket, 'Failed to process move', callback);
        }
      });

      socket.on('leave_game', async (rawPayload: unknown) => {
        try {
          if (!isPlainObject(rawPayload) || typeof rawPayload.gameId !== 'string') return;
          const gameId = rawPayload.gameId.trim().toUpperCase();
          if (!gameId) return;

          await socket.leave(gameId);
          (socket.data.activeGameIds as Set<string>).delete(gameId);

          const hasOtherSocket = await this.userHasOtherSocketInRoom(gameId, user._id, socket.id);
          if (!hasOtherSocket) {
            socket.to(gameId).emit('opponent_left', { userName: user.userName });
          }
        } catch (error) {
          console.error('Error in leave_game:', error);
        }
      });

      socket.on('disconnecting', async () => {
        try {
          const activeGameIds = Array.from(socket.data.activeGameIds as Set<string>);
          for (const gameId of activeGameIds) {
            const hasOtherSocket = await this.userHasOtherSocketInRoom(gameId, user._id, socket.id);
            if (!hasOtherSocket) {
              socket.to(gameId).emit('opponent_left', { userName: user.userName });
            }
          }
        } catch (error) {
          console.error('Error in disconnecting:', error);
        }
      });
    });
  }
}
