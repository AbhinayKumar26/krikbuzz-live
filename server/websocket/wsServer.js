const { WebSocketServer } = require('ws');
const url = require('url');
const Ball = require('../models/Ball');
const { getRedisClients } = require('../config/redis');

let wss = null;
// Map<matchId, Set<wsClient>>
const matchClients = new Map();

const CHANNEL_PREFIX = 'krikbuzz:match:';

const formatBallEvent = (ball, scoreboard = null) => ({
  type: 'ball',
  seq: ball.seq,
  matchId: ball.matchId,
  innings: ball.innings,
  over: ball.over,
  ballNumber: ball.ballNumber,
  battingTeam: ball.battingTeam,
  bowlingTeam: ball.bowlingTeam,
  batter: ball.batter,
  nonStriker: ball.nonStriker,
  bowler: ball.bowler,
  runs: ball.runs,
  extras: ball.extras,
  extraType: ball.extraType,
  totalRuns: ball.totalRuns,
  wicket: ball.wicket,
  wicketType: ball.wicketType,
  dismissedBatter: ball.dismissedBatter,
  isLegal: ball.isLegal,
  commentary: ball.commentary || '',
  timestamp: ball.timestamp,
  scoreboard,
});

const safeSend = (ws, payload) => {
  if (ws.readyState === 1) {
    ws.send(typeof payload === 'string' ? payload : JSON.stringify(payload));
  }
};

const deliverToLocalClients = (matchId, eventObj) => {
  const clients = matchClients.get(matchId);
  if (!clients || clients.size === 0) return;

  const serialized = JSON.stringify(eventObj);

  for (const ws of clients) {
    if (ws.readyState !== 1) continue;

    // Agar client abhi replay kar raha hai, toh live ball ko buffer mein daalo
    if (eventObj.type === 'ball' && ws.isReplaying) {
      ws.liveBuffer.push(eventObj);
      continue;
    }

    // Duplicate prevention
    if (eventObj.type === 'ball' && eventObj.seq <= ws.lastSentSeq) {
      continue;
    }

    if (eventObj.type === 'ball') {
      ws.lastSentSeq = eventObj.seq;
    }
    safeSend(ws, serialized);
  }
};

const publishEvent = async (matchId, eventObj) => {
  const { pubClient } = getRedisClients();
  if (pubClient && pubClient.status === 'ready') {
    await pubClient.publish(`${CHANNEL_PREFIX}${matchId}`, JSON.stringify(eventObj));
  } else {
    deliverToLocalClients(matchId, eventObj);
  }
};

const broadcastBall = async (ball, scoreboard) => {
  const eventObj = formatBallEvent(ball, scoreboard);
  await publishEvent(ball.matchId, eventObj);
};

const broadcastCustomEvent = async (matchId, eventObj) => {
  await publishEvent(matchId, eventObj);
};

const initWebSocket = (httpServer) => {
  wss = new WebSocketServer({ server: httpServer, path: '/ws' });

  // Subscribe to Redis Pub/Sub if available
  const { subClient } = getRedisClients();
  if (subClient) {
    subClient.psubscribe(`${CHANNEL_PREFIX}*`, (err) => {
      if (err) console.error('[WS] Redis psubscribe error:', err.message);
      else console.log('[WS] Subscribed to Redis Pub/Sub channels');
    });
    subClient.on('pmessage', (pattern, channel, message) => {
      const matchId = channel.replace(CHANNEL_PREFIX, '');
      try {
        const eventObj = JSON.parse(message);
        deliverToLocalClients(matchId, eventObj);
      } catch (e) {
        console.error('[WS] Invalid Redis message:', e.message);
      }
    });
  }

  wss.on('connection', async (ws, req) => {
    const parsed = url.parse(req.url, true);
    const matchId = parsed.query.matchId || 'demo';
    const sinceParam = parsed.query.since;
    const since = sinceParam !== undefined ? parseInt(sinceParam, 10) : null;

    ws.matchId = matchId;
    ws.isAlive = true;
    ws.isReplaying = since !== null && !Number.isNaN(since);
    ws.liveBuffer = [];
    ws.lastSentSeq = ws.isReplaying ? since : 0;

    if (!matchClients.has(matchId)) {
      matchClients.set(matchId, new Set());
    }
    matchClients.get(matchId).add(ws);

    ws.on('pong', () => {
      ws.isAlive = true;
    });

    ws.on('close', () => {
      const set = matchClients.get(matchId);
      if (set) {
        set.delete(ws);
        if (set.size === 0) matchClients.delete(matchId);
      }
    });

    ws.on('error', () => {
      ws.terminate();
    });

    // Synchronized Replay-to-Live Handoff
    if (ws.isReplaying) {
      try {
        const missedBalls = await Ball.find({
          matchId,
          seq: { $gt: since },
        })
          .sort({ seq: 1 })
          .lean();

        for (const ball of missedBalls) {
          if (ws.readyState !== 1) break;
          if (ball.seq > ws.lastSentSeq) {
            safeSend(ws, formatBallEvent(ball));
            ws.lastSentSeq = ball.seq;
          }
        }

        // Drain liveBuffer in ascending seq order without duplicates
        ws.liveBuffer.sort((a, b) => a.seq - b.seq);
        for (const bufferedEvent of ws.liveBuffer) {
          if (ws.readyState !== 1) break;
          if (bufferedEvent.seq > ws.lastSentSeq) {
            safeSend(ws, bufferedEvent);
            ws.lastSentSeq = bufferedEvent.seq;
          }
        }
      } catch (err) {
        console.error('[WS] Replay error:', err.message);
      } finally {
        ws.liveBuffer = [];
        ws.isReplaying = false;
      }
    }
  });

  // Heartbeat every 30s to clean up dead connections
  const heartbeat = setInterval(() => {
    wss.clients.forEach((ws) => {
      if (ws.isAlive === false) return ws.terminate();
      ws.isAlive = false;
      ws.ping();
    });
  }, 30000);

  wss.on('close', () => clearInterval(heartbeat));
  console.log('[WS] WebSocket server attached at /ws');
  return wss;
};

module.exports = {
  initWebSocket,
  broadcastBall,
  broadcastCustomEvent,
};
