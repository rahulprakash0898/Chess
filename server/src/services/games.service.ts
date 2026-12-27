import { CreateOrUpdateGameDto } from '@/dtos/games.dto';
import { HttpException } from '@/exceptions/HttpException';
import gameModel from '@/models/games.model';
import { isEmpty } from 'class-validator';

class GameService {
  public games = gameModel;

  public async createGame(gameData: CreateOrUpdateGameDto, userId: string) {
    if (isEmpty(gameData)) throw new HttpException(400, 'gameData is empty');

    const findGame = await this.games.findOne({ gameId: gameData.gameId, userId: userId });
    if (findGame) throw new HttpException(409, `This game ${gameData.gameId} already exists`);

    const createGameData = await this.games.create({ ...gameData, userId: userId });
    return createGameData;
  }

  public async getAllGamesOfUser(userId: string) {
    if (isEmpty(userId)) throw new HttpException(400, 'userId is empty');

    const findGames = await this.games.find({ userId: userId }).select('gameId');
    return findGames;
  }

  public async getGameById(id: string, userId: string) {
    if (isEmpty(id)) throw new HttpException(400, 'gameId is empty');

    const findGame = await this.games.findById(id);
    if (!findGame) throw new HttpException(404, `This game does not exist`);
    if (findGame.userId.toString() !== userId.toString()) {
      throw new HttpException(403, 'You are not authorized to access this game');
    }
    return findGame;
  }

  public async updateGame(id: string, gameData: CreateOrUpdateGameDto, userId: string) {
    if (isEmpty(gameData)) throw new HttpException(400, 'gameData is empty');

    const findGame = await this.games.findById(id);
    if (!findGame) throw new HttpException(404, `This game ${gameData.gameId} does not exist`);
    if (findGame.userId.toString() !== userId.toString()) {
      throw new HttpException(403, 'You are not authorized to update this game');
    }

    const updateGameById = await this.games.findOneAndUpdate({ _id: id, userId }, gameData, { new: true });
    return updateGameById;
  }

  public async deleteGame(id: string, userId: string) {
    if (isEmpty(id)) throw new HttpException(400, 'gameId is empty');

    const findGame = await this.games.findById(id);
    if (!findGame) throw new HttpException(404, `This game does not exist`);
    if (findGame.userId.toString() !== userId.toString()) {
      throw new HttpException(403, 'You are not authorized to delete this game');
    }

    const deleteGameById = await this.games.findOneAndDelete({ _id: id, userId });
    return deleteGameById;
  }
}

export default GameService;
