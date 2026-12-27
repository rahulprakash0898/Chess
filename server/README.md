# Chess Game Server

Express + TypeScript + Mongoose + Socket.IO backend for the Chess application.

## Folder Structure

```text
server
├── src
│   ├── app.ts
│   ├── server.ts
│   ├── config
│   ├── controllers
│   ├── databases
│   ├── dtos
│   ├── exceptions
│   ├── interfaces
│   ├── middlewares
│   ├── models
│   ├── routes
│   ├── services
│   ├── socket
│   └── utils
├── package.json
└── tsconfig.json
```

- `src/controllers`, `src/routes`, `src/services`: HTTP REST endpoints for authentication (`/api/auth`) and saved local games (`/api/games`).
- `src/socket/game.socket.ts`: Authenticated Socket.IO server (`create_game`, `join_game`, `make_move`, `leave_game`) with authoritative `chess.js` move validation.
- `src/models`: Mongoose schemas for users, saved local games, and online games.
- `src/dtos` & `src/middlewares`: Request validation, JWT cookie authentication, and error handling.

## Environment Variables

Create `server/.env.development.local`:

```env
NODE_ENV=development
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/chess
SECRET_KEY=your_jwt_secret_key
ORIGIN=http://localhost:5173
CREDENTIALS=true
LOG_FORMAT=dev
```

## Running the Server

```bash
npm install
npm run dev
```

The server listens on `http://localhost:5000` (or the configured `PORT`).
