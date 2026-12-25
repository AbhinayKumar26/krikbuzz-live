require('dotenv').config();
const http = require('http');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const connectDB = require('./config/db');
const { initRedis } = require('./config/redis');
const bootstrapAdmin = require('./utils/bootstrapAdmin');
const authRoutes = require('./routes/authRoutes');
const matchRoutes = require('./routes/matchRoutes');
const { startDemoSimulator, onBallEvent } = require('./simulator/ballSimulator');
const { initWebSocket, broadcastBall } = require('./websocket/wsServer');
const { scoreOverPredictions } = require('./services/predictionService');

const { generateBallCommentary } = require('./ai/commentaryService');
const { generateInningsSummary } = require('./ai/inningsSummaryService');



const app = express();
const server = http.createServer(app);

// Middleware
app.use(helmet());
app.use(
  cors({
    origin: process.env.CLIENT_URL || '*',
    credentials: true,
  })
);
app.use(express.json({ limit: '1mb' }));
if (process.env.NODE_ENV !== 'test') {
  app.use(morgan('dev'));
}

// Routes
app.get('/api/health', (req, res) => {
  res.status(200).json({ status: 'ok' });
});
app.use('/api/auth', authRoutes);
app.use('/api/matches', matchRoutes);

// Centralized Error Handler
app.use((err, req, res, next) => {
  console.error('[ERROR]', err.stack || err.message);
  const status = err.statusCode || 500;
  res.status(status).json({
    error: err.message || 'Internal Server Error',
  });
});

// Wire simulator events -> WebSocket broadcast & Prediction scoring
// Wire simulator events -> WebSocket broadcast, Predictions & AI
onBallEvent(({ ball, scoreboard, overCompleted, inningsEnded }) => {
  broadcastBall(ball, scoreboard);
  generateBallCommentary(ball);

  if (overCompleted) {
    scoreOverPredictions(overCompleted.matchId, overCompleted.innings, overCompleted.over);
  }
  if (inningsEnded) {
    scoreOverPredictions(inningsEnded.matchId, inningsEnded.innings, ball.over);
    generateInningsSummary(inningsEnded.matchId, inningsEnded.innings, inningsEnded.stats);
  }
});



// Start Server
const PORT = process.env.PORT || 5000;

const startServer = async () => {
  await connectDB();
  initRedis();
  initWebSocket(server);
  await bootstrapAdmin();
  await startDemoSimulator();
  server.listen(PORT, () => {
    console.log(`[SERVER] Krikbuzz Live API running on http://localhost:${PORT}`);
  });
};

if (process.env.NODE_ENV !== 'test') {
  startServer();
}

module.exports = { app, server };
