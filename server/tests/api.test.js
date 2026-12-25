process.env.NODE_ENV = 'test';
process.env.MONGO_URI = 'mongodb://127.0.0.1:27017/krikbuzz_live_test';
process.env.JWT_SECRET = 'test_secret_key_2026';

jest.setTimeout(20000);

const request = require('supertest');
const mongoose = require('mongoose');
const WebSocket = require('ws');
const { app, server } = require('../server');
const connectDB = require('../config/db');
const bootstrapAdmin = require('../utils/bootstrapAdmin');
const { ensureDemoMatch } = require('../simulator/ballSimulator');
const { initWebSocket } = require('../websocket/wsServer');

let wsBaseUrl;
let fanToken;
let adminToken;

beforeAll(async () => {
  await connectDB();
  await mongoose.connection.db.dropDatabase();
  await bootstrapAdmin();
  await ensureDemoMatch();
  initWebSocket(server);

  await new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const port = server.address().port;
      wsBaseUrl = `ws://127.0.0.1:${port}/ws`;
      resolve();
    });
  });
});

afterAll(async () => {
  if (mongoose.connection.readyState === 1 && mongoose.connection.db) {
    await mongoose.connection.db.dropDatabase();
  }
  await mongoose.disconnect();
  if (server.listening) {
    await new Promise((resolve) => server.close(resolve));
  }
});

describe('Krikbuzz Live Contract & Core Evaluation Tests', () => {
  test('M0: GET /api/health returns {"status":"ok"}', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  test('M1: Signup forces fan role, prevents duplicate email, and Login returns JWT', async () => {
    const signupRes = await request(app).post('/api/auth/signup').send({
      name: 'Test Fan',
      email: 'fan@test.com',
      password: 'password123',
      role: 'admin',
    });

    expect(signupRes.status).toBe(201);
    expect(signupRes.body.token).toBeDefined();
    expect(signupRes.body.user.role).toBe('fan');
    expect(signupRes.body.user.passwordHash).toBeUndefined();
    fanToken = signupRes.body.token;

    const dupRes = await request(app).post('/api/auth/signup').send({
      name: 'Test Fan',
      email: 'fan@test.com',
      password: 'password123',
    });
    expect(dupRes.status).toBe(409);

    const adminRes = await request(app).post('/api/auth/login').send({
      email: process.env.ADMIN_EMAIL || 'admin@krikbuzz.live',
      password: process.env.ADMIN_PASSWORD || 'Admin@12345',
    });
    expect(adminRes.status).toBe(200);
    expect(adminRes.body.user.role).toBe('admin');
    adminToken = adminRes.body.token;
  });

  test('M1/M2: Only admin can trigger simulate; ball persists with seq=1', async () => {
    const fanSim = await request(app)
      .post('/api/matches/demo/simulate')
      .set('Authorization', `Bearer ${fanToken}`);
    expect(fanSim.status).toBe(403);

    const adminSim = await request(app)
      .post('/api/matches/demo/simulate')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminSim.status).toBe(201);
    expect(adminSim.body.ball.seq).toBe(1);

    const ballsRes = await request(app).get('/api/matches/demo/balls?since=0');
    expect(ballsRes.status).toBe(200);
    expect(ballsRes.body.balls.length).toBe(1);
    expect(ballsRes.body.balls[0].seq).toBe(1);
  });

  test('M3: WebSocket reconnect with since=0 replays missed ball in order', async () => {
    const received = await new Promise((resolve, reject) => {
      const ws = new WebSocket(`${wsBaseUrl}?matchId=demo&since=0`);
      const timer = setTimeout(() => {
        ws.close();
        reject(new Error('WS replay timeout'));
      }, 4000);

      ws.on('message', (raw) => {
        const msg = JSON.parse(raw.toString());
        if (msg.type === 'ball') {
          clearTimeout(timer);
          ws.close();
          resolve(msg);
        }
      });
    });

    expect(received.type).toBe('ball');
    expect(received.seq).toBe(1);
  });

  test('M4: Predictions lock on started overs, prevent duplicates, and return leaderboard', async () => {
    const lockedRes = await request(app)
      .post('/api/matches/demo/predictions')
      .set('Authorization', `Bearer ${fanToken}`)
      .send({ innings: 1, over: 1, bucket: '6-10' });
    expect(lockedRes.status).toBe(400);

    const okRes = await request(app)
      .post('/api/matches/demo/predictions')
      .set('Authorization', `Bearer ${fanToken}`)
      .send({ innings: 1, over: 2, bucket: '6-10' });
    expect(okRes.status).toBe(201);

    const dupRes = await request(app)
      .post('/api/matches/demo/predictions')
      .set('Authorization', `Bearer ${fanToken}`)
      .send({ innings: 1, over: 2, bucket: '0-5' });
    expect(dupRes.status).toBe(409);

    const lbRes = await request(app).get('/api/matches/demo/leaderboard');
    expect(lbRes.status).toBe(200);
    expect(Array.isArray(lbRes.body.leaderboard)).toBe(true);
  });

  test('M5: Fan chat accepts clean messages and blocks abuse with HTTP 422', async () => {
    const cleanRes = await request(app)
      .post('/api/matches/demo/chat')
      .set('Authorization', `Bearer ${fanToken}`)
      .send({ text: 'Great bowling spell!' });
    expect(cleanRes.status).toBe(201);

    const toxicRes = await request(app)
      .post('/api/matches/demo/chat')
      .set('Authorization', `Bearer ${fanToken}`)
      .send({ text: 'You are a fucking idiot' });
    expect(toxicRes.status).toBe(422);
  });

  test('M6: Ask the Match answers from DB stats and refuses unsupported questions', async () => {
    const validAsk = await request(app)
      .post('/api/matches/demo/ask')
      .send({ question: 'What is the current score?' });
    expect(validAsk.status).toBe(200);
    expect(typeof validAsk.body.answer).toBe('string');

    const refusedAsk = await request(app)
      .post('/api/matches/demo/ask')
      .send({ question: 'What will the weather forecast be tomorrow?' });
    expect(refusedAsk.status).toBe(200);
    expect(refusedAsk.body.answer.toLowerCase()).toContain('recorded match statistics');
  });
});
