const Redis = require('ioredis');

let pubClient = null;
let subClient = null;
let rateLimitClient = null;

const initRedis = () => {
  const url = process.env.REDIS_URL;
  if (!url) {
    console.log('[REDIS] REDIS_URL not set. Running in single-instance mode.');
    return null;
  }

  try {
    pubClient = new Redis(url, { maxRetriesPerRequest: 3 });
    subClient = new Redis(url, { maxRetriesPerRequest: 3 });
    rateLimitClient = new Redis(url, { maxRetriesPerRequest: 3 });

    pubClient.on('connect', () => console.log('[REDIS] Pub/Sub connected'));
    pubClient.on('error', (err) => console.error('[REDIS] Pub error:', err.message));
    subClient.on('error', (err) => console.error('[REDIS] Sub error:', err.message));
    rateLimitClient.on('error', (err) => console.error('[REDIS] RateLimit error:', err.message));

    return { pubClient, subClient, rateLimitClient };
  } catch (err) {
    console.error('[REDIS] Init failed:', err.message);
    return null;
  }
};

const getRedisClients = () => ({ pubClient, subClient, rateLimitClient });

module.exports = { initRedis, getRedisClients };
