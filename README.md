# Krikbuzz Live

Real-time cricket match centre featuring ball-by-ball live score updates via WebSockets, over-by-over predictions with a points leaderboard, live fan chat with moderation, admin match controls, and an AI match Q&A assistant.

## Live Links
- Backend API: https://krikbuzz-live-8mbm.onrender.com
- Health Check: https://krikbuzz-live-8mbm.onrender.com/api/health

## Local Setup
1. Clone repo: git clone https://github.com/AbhinayKumar26/krikbuzz-live.git
2. Copy .env.example to .env inside both server/ and client/.
3. Start backend (port 5000): cd server && npm install && npm start
4. Start frontend (port 5173): cd client && npm install && npm run dev

## Test Logins
- Admin: admin@krikbuzz.live / Admin@12345
- Fan: Register via /signup or log in via /login

## Feature Status
- Real-time ball-by-ball scorecard (/ws): Completed
- Continuous match simulator & Admin ball controls: Completed
- Over-by-over predictions & leaderboard: Completed
- Live fan chat & moderation: Completed
- Ask the Match AI assistant (Gemini + fallback): Completed
- JWT auth & role-based access: Completed

## AI Usage Log
- Gemini AI Integration (server/services/aiService.js): Powers contextual match Q&A using live scorecard state and recent deliveries, with a deterministic rule-based fallback.
- Development Assistance: Used AI for scaffolding, Jest contract tests, WebSocket load test script, and Render deployment setup.
