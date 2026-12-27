# Chess Game Client

React + TypeScript + Vite frontend for the Chess application.

## Folder Structure

```text
client
├── helpers
│   ├── Constants.ts
│   └── Utils.ts
├── public/assets/images
├── src
│   ├── components
│   │   ├── Chessboard
│   │   ├── FallenPiecesRack
│   │   ├── GameOptionsBoard
│   │   ├── Header
│   │   ├── Modal
│   │   ├── SavedGames
│   │   ├── Tile
│   │   └── Turn
│   ├── contexts
│   │   ├── GameContext.tsx
│   │   └── UserContext.tsx
│   ├── models
│   └── pages
│       ├── ChessGame
│       ├── Login
│       └── SignUp
├── package.json
└── vite.config.ts
```

- `public/assets/images`: Piece and page image assets.
- `src/components`: UI components including the board, modals, turn indicator, captured pieces rack, and game options panel.
- `src/contexts`: `UserContext` for auth state and `GameContext` for local game state and Socket.IO online multiplayer state.
- `src/models`: Local mode board and piece classes (`Board`, `Piece`, `Pawn`, `Rook`, `Knight`, `Bishop`, `Queen`, `King`).
- `src/pages`: `Login`, `SignUp`, and `ChessGame` pages.
- `vite.config.ts`: Proxies `/api` and `/socket.io` (`ws: true`) to `http://localhost:5000`.

## Running the Client

```bash
npm install
npm run dev
```

The app will be available at `http://localhost:5173`.
