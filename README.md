# Street Fighter Next.js (Frontend + WebSocket Backend)

## Features
- **5 Dynamic Stages**: Sunset Dojo, Harbor Pier, Storm Temple, Cyber City, Volcano Magma
- **5 Fighters with Unique Specialties**: Ryu, Ken, Chun-Li, Guile, Akuma (hidden dropdown menu by default)
- **3 Game Modes**:
  - **1P vs CPU**
  - **2P Local** (Dual keyboard + USB/Bluetooth Gamepad support)
  - **Online Link** (Real-time Socket.IO WebSocket Rooms with `?room=...` invite URLs)
- **2 Rounds + Final Round 3 Tie-Breaker**, Combo Counter, Super Combo Meter, Web Audio Synth BGM/SFX, and Leaderboard.

## Run Locally (Next.js + WebSocket Server)
```bash
npm install
npm run dev
```
Open `http://localhost:3000`. Share your LAN IP (`http://<your-ip>:3000/?room=SF-XXXX`) for devices on the same Wi-Fi.

## Hosting Notes (Vercel vs WebSocket Node Host)
- **Vercel Serverless**: Hosts the Next.js frontend and `/api/room` HTTP endpoints, **but Vercel serverless functions do not support persistent WebSocket servers (`server.js`)**.
- **Full WebSocket Online Multiplayer**: Deploy this repo (`npm run build` + `npm start`) on **Render**, **Railway**, **Fly.io**, or a **Node.js VPS** so `server.js` runs both Next.js and Socket.IO WebSockets on one public HTTPS URL.
