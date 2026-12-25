# System Architecture - Krikbuzz Live

## High-Level Diagram
Client (React + Vite Static Site)
  |-- HTTPS REST (/api/*) --> Node.js + Express API
  |-- WSS (/ws) ------------> Native WebSocket Server
                                |-- MongoDB Atlas (Users, Matches, Deliveries, Predictions, ChatMessages)
                                |-- Gemini AI API (with deterministic local fallback)

## Data Model (MongoDB / Mongoose)
- User: name, email (unique), passwordHash, role (fan | admin), points, createdAt
- Match: title, teamA, teamB, status (live | completed), score, wickets, overs, balls, striker, nonStriker, bowler, recentBalls, updatedAt
- Delivery: matchId, overNumber, ballNumber, runs, isWicket, extras, commentary, timestamp
- Prediction: matchId, userId, overNumber, predictedRuns, actualRuns, pointsAwarded, settled
- ChatMessage: matchId, userId, userName, text, deleted, createdAt

## Key Architectural Trade-offs
1. Native WebSockets (/ws) vs HTTP Polling: Chosen ws attached to the Express HTTP server for sub-second ball-by-ball and chat broadcasts without HTTP polling overhead, plus optional Redis Pub/Sub scaling.
2. Gemini API + Deterministic Fallback: Pairing Gemini with a local match-state fallback ensures /api/ai/ask always responds reliably even without an API key or under rate limits.
3. MongoDB Atlas Document Model: Storing embedded live match state alongside indexed Delivery and Prediction collections keeps live scorecard reads fast while preserving ball-by-ball history.
