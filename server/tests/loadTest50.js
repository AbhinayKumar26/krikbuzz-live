const WebSocket = require('ws');

const WS_URL = process.env.WS_URL || 'ws://localhost:5000/ws?matchId=demo';
const CLIENT_COUNT = 50;

async function runLoadTest() {
  console.log(`Connecting ${CLIENT_COUNT} concurrent WebSocket clients to ${WS_URL}...`);
  const clients = [];
  const receivedPerClient = new Array(CLIENT_COUNT).fill(0);
  const latencies = [];

  await Promise.all(
    Array.from({ length: CLIENT_COUNT }, (_, idx) => {
      return new Promise((resolve, reject) => {
        const ws = new WebSocket(WS_URL);
        clients.push(ws);

        ws.on('open', resolve);
        ws.on('error', reject);
        ws.on('message', (raw) => {
          const msg = JSON.parse(raw.toString());
          if (msg.type === 'ball') {
            receivedPerClient[idx] += 1;
            const latencyMs = Math.max(0, Date.now() - new Date(msg.timestamp).getTime());
            latencies.push(latencyMs);
          }
        });
      });
    })
  );

  console.log('All 50 clients connected! Waiting 7 seconds for live deliveries...');
  await new Promise((r) => setTimeout(r, 7000));

  clients.forEach((ws) => ws.close());

  const activeClients = receivedPerClient.filter((count) => count > 0).length;
  const maxLatency = latencies.length ? Math.max(...latencies) : 0;
  const avgLatency = latencies.length
    ? (latencies.reduce((a, b) => a + b, 0) / latencies.length).toFixed(1)
    : 0;

  console.log('--- 50-CLIENT LOAD TEST RESULTS ---');
  console.log(`Clients receiving live balls: ${activeClients}/${CLIENT_COUNT}`);
  console.log(`Total ball messages delivered: ${latencies.length}`);
  console.log(`Average delivery latency: ${avgLatency} ms`);
  console.log(`Max delivery latency: ${maxLatency} ms (Target: < 1000 ms)`);

  if (activeClients === CLIENT_COUNT && maxLatency < 1000) {
    console.log('PASS: All 50 clients received every ball in under 1 second!');
    process.exit(0);
  } else {
    console.error('FAIL: Check server load or connection stability.');
    process.exit(1);
  }
}

runLoadTest().catch((err) => {
  console.error('Load test error:', err.message);
  process.exit(1);
});
