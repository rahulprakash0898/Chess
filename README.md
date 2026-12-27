# Chess

A full-stack Chess web application built with the MERN stack (MongoDB, Express, React, Node.js), TypeScript, and Socket.IO.

Author: Rahul Prakash

## Features

- **Local Two-Player Mode**: Play two-player chess in a single browser. Supports standard piece movement, captures, pawn promotion with piece choice, and saving/resuming games in MongoDB.
- **Online Two-Player Mode**:
  - **Create Game**: Generates a unique 6-character room code (excluding ambiguous characters like `0`/`O` and `1`/`I`) and assigns the creator as White, with a **Copy** button and waiting status until an opponent joins.
  - **Join Game**: Join an existing room by entering the room code as Black. Non-existent or full rooms return an error; joining never creates a new room.
  - **Authoritative Server Validation**: Every move and turn is validated on the server with `chess.js` (rebuilt from stored PGN) before broadcasting the updated state to both players.
  - **Board Flip & Status**: Automatically flips the board for the Black player and displays connection status, opponent joined/left notifications, check alerts, and game results.
  - **Reconnect & Persistence**: Online games (players and PGN) are persisted in MongoDB so page refreshes, socket reconnects, or server restarts restore the match. Multi-tab handling avoids false opponent-left alerts when only one tab closes.
- **Saved Games**: Logged-in users can create, save, resume, and delete their own local games (authenticated and owner-restricted).
- **Authentication**: Sign up (full name, unique email, username, password, and client-side confirm password check) and log in (username and password) with JWT `Authorization` cookies used for both HTTP API and Socket.IO authentication.

### Chess Rules by Mode

- **Online Mode** (server-validated via `chess.js`): Full chess rules including check, checkmate, stalemate, draws (threefold repetition, insufficient material, 50-move rule), castling, en passant, and pawn promotion with piece choice.
- **Local Mode** (client-side custom piece classes): Standard piece movement, captures, and pawn promotion with piece choice. Does not enforce check/pin legality, castling, en passant, or stalemate/draw rules; the game ends when a king is captured.

## Tech Stack

- **Client**: React 18, TypeScript, Vite, React Router, Axios, React Toastify, `socket.io-client`, `chess.js`
- **Server**: Node.js, Express, TypeScript, Mongoose (MongoDB), Socket.IO, `chess.js`, `jsonwebtoken`, `bcrypt`, `class-validator`

## Folder Structure

```text
.
├── client/          # React + Vite + TypeScript frontend
├── server/          # Express + TypeScript + Mongoose + Socket.IO backend
└── README.md
```

## Setup

### Prerequisites

- Node.js (v18+ recommended) and npm
- Docker (or a local MongoDB instance)

### 1. Install Dependencies

```bash
cd server
npm install

cd ../client
npm install
```

### 2. Start MongoDB with Docker

```bash
docker run -d --name chess-mongo -p 27017:27017 mongo:7
```

To start an existing container later:

```bash
docker start chess-mongo
```

### 3. Configure Server Environment Variables

Create `server/.env.development.local` with placeholder values replaced as needed:

```env
NODE_ENV=development
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/chess
SECRET_KEY=your_jwt_secret_key
ORIGIN=http://localhost:5173
CREDENTIALS=true
LOG_FORMAT=dev
```

### 4. Run Server and Client

In one terminal (server):

```bash
cd server
npm run dev
```

In a second terminal (client):

```bash
cd client
npm run dev
```

The client runs on `http://localhost:5173` and proxies `/api` and `/socket.io` requests to `http://localhost:5000`.

## How to Play Online

1. Sign up and log in with two different accounts in two separate browser sessions (e.g., normal and incognito windows).
2. In the first session, select **Online Mode** and click **Create Game**. Copy the generated 6-character room code.
3. In the second session, select **Online Mode**, enter the room code, and click **Join Game**.
4. White moves first; Black's board is flipped automatically. If either player refreshes, they automatically rejoin the room with the latest game state.

## Known Limitations

- Local mode does not enforce check, castling, en passant, or draw/stalemate rules.
- Online mode requires two separate user accounts (the same user cannot play both White and Black).
- Online mode does not currently include draw offers, resignation, or move timers/clocks.

## Credits

Original local chess game by Neeraj Patil. Online multiplayer and account improvements by Rahul Prakash.
