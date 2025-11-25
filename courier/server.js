const express = require('express');
const crypto = require('crypto');

const app = express();
app.use(express.json());

const SHARED_SECRET = process.env.SHARED_SECRET || 'super_secret_shared_key';

async function sendWebhook(callbackUrl, payload) {
  const body = JSON.stringify(payload);
  const signature = crypto.createHmac('sha256', SHARED_SECRET)
                          .update(body, 'utf8')
                          .digest('hex');

  try {
    const res = await fetch(callbackUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Signature': signature
      },
      body
    });
    return res;
  } catch (err) {
    console.error('Failed to send webhook', err.message);
    throw err;
  }
}

app.post('/order', async (req, res) => {
  const order = req.body;
  if (!order || !order.id || !order.callbackUrl) {
    return res.status(400).json({ error: 'id and callbackUrl required' });
  }

  console.log('Přijata objednávka', order.id);
  res.sendStatus(202);

  const steps = [
    { delay: 3000, status: 'Restaurace připravuje' },
    { delay: 7000, status: 'Rozváží se' },
    { delay: 12000, status: 'Doručeno' }
  ];

  for (const step of steps) {
    setTimeout(async () => {
      const payload = {
        id: order.id,
        status: step.status,
        event_id: order.id + '-' + step.status.replace(/\s+/g, '_') + '-' + Date.now()
      };

      try {
        await sendWebhook(order.callbackUrl, payload);
        console.log(`${order.id}: ${step.status} (webhook sent)`);
      } catch (err) {
        console.error(`${order.id}: Failed to send webhook for ${step.status}`);
      }
    }, step.delay);
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Courier running on http://localhost:${PORT}`));
