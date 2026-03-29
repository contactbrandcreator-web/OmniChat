const crypto = require('crypto');
const http = require('http');

const secret = 'd4ec1ce212345a1b7ef5893b09d56c4b';
const payload = JSON.stringify({
  entry: [{
    changes: [{
      value: {
        messages: [{
          from: '1234567890',
          text: { body: 'Hello from manual test' },
          type: 'text'
        }],
        metadata: { display_phone_number: '9876543210' }
      }
    }]
  }]
});

const hmac = crypto.createHmac('sha256', secret);
hmac.update(payload, 'utf8');
const signature = 'sha256=' + hmac.digest('hex');

console.log('--- HMAC Test ---');
console.log('Payload:', payload);
console.log('Secret:', secret);
console.log('Generated Signature:', signature);

const options = {
  hostname: 'localhost',
  port: 3000,
  path: '/api/webhooks/meta',
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'x-hub-signature-256': signature,
    'Content-Length': Buffer.byteLength(payload)
  }
};

const req = http.request(options, (res) => {
  let data = '';
  res.on('data', (chunk) => data += chunk);
  res.on('end', () => {
    console.log('Status Code:', res.statusCode);
    console.log('Response Body:', data);
  });
});

req.on('error', (error) => console.error('Error:', error.message));
req.write(payload);
req.end();
