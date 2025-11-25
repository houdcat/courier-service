async function createOrder() {
  const id = 'obj_' + Date.now();
  const callbackUrl = process.env.CALLBACK_URL || 'http://localhost:3001/update';
  const res = await fetch('http://localhost:3000/order', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id, callbackUrl })
  });
  console.log('Sent order', id, '-> courier response', res.status);
}

createOrder().catch(err => console.error(err));
