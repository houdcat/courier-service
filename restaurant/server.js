const express = require('express');
const http = require('http');
const crypto = require('crypto');
const WebSocket = require('ws');
const path = require('path');

const app = express();

const SHARED_SECRET = process.env.SHARED_SECRET || 'super_secret_shared_key';

app.use(express.json({
  verify: (req, res, buf) => { req.rawBody = buf; }
}));

const orders = {};
const processedEvents = new Set();

app.use(express.static(path.join(__dirname, 'public')));

app.get('/orders', (req, res) => {
  res.json(orders);
});

app.post('/update', (req, res) => {
  const sigHeader = (req.get('X-Signature') || '').trim();
  if (!sigHeader) {
    console.log('Missing X-Signature header');
    return res.sendStatus(401);
  }

  const expected = crypto.createHmac('sha256', SHARED_SECRET)
                         .update(req.rawBody, 'utf8')
                         .digest('hex');

  try {
    const sigBuf = Buffer.from(sigHeader, 'hex');
    const expBuf = Buffer.from(expected, 'hex');
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      console.log('Invalid signature - rejecting');
      return res.sendStatus(401);
    }
  } catch (e) {
    console.log('Signature comparison error', e.message);
    return res.sendStatus(401);
  }

  const { id, status, event_id } = req.body;
  if (!event_id) {
    console.log('Missing event_id - rejecting');
    return res.sendStatus(400);
  }

  if (processedEvents.has(event_id)) {
    console.log('Duplicate event ignored:', event_id);
    return res.sendStatus(200);
  }

  processedEvents.add(event_id);
  orders[id] = status;
  console.log('Order update:', id, '→', status);

  broadcastOrders();

  res.sendStatus(200);
});

const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

function broadcastOrders() {
  const payload = JSON.stringify(orders);
  wss.clients.forEach(c => {
    if (c.readyState === WebSocket.OPEN) c.send(payload);
  });
}

const PORT = process.env.PORT || 3001;
server.listen(PORT, () => console.log('Restaurant running on http://localhost:' + PORT));
