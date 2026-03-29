const https = require('http');

const simulateMetaMessage = (messageText) => {
  const data = JSON.stringify({
    entry: [{
      changes: [{
        value: {
          messages: [{
            from: '1234567890',
            text: { body: messageText }
          }],
          metadata: { display_phone_number: '9876543210' }
        }
      }]
    }]
  });

  const options = {
    hostname: 'localhost',
    port: 3000,
    path: '/api/webhooks/meta',
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Content-Length': data.length
    }
  };

  const req = https.request(options, (res) => {
    console.log(`Meta Webhook Response: ${res.statusCode}`);
  });

  req.on('error', (error) => console.error(error));
  req.write(data);
  req.end();
};

const simulateEmail = (from, text) => {
  const boundary = '--------------------------' + Date.now();
  const data = 
    `--${boundary}\r\n` +
    `Content-Disposition: form-data; name="from"\r\n\r\n${from}\r\n` +
    `--${boundary}\r\n` +
    `Content-Disposition: form-data; name="subject"\r\n\r\nInquiry\r\n` +
    `--${boundary}\r\n` +
    `Content-Disposition: form-data; name="text"\r\n\r\n${text}\r\n` +
    `--${boundary}--\r\n`;

  const options = {
    hostname: 'localhost',
    port: 3000,
    path: '/api/webhooks/email',
    method: 'POST',
    headers: {
      'Content-Type': `multipart/form-data; boundary=${boundary}`,
      'Content-Length': Buffer.byteLength(data)
    }
  };

  const req = https.request(options, (res) => {
    console.log(`Email Webhook Response: ${res.statusCode}`);
  });

  req.on('error', (error) => console.error(error));
  req.write(data);
  req.end();
};

console.log('🚀 Starting simulations...');
simulateMetaMessage('Hello from WhatsApp! I have a question about pricing.');
setTimeout(() => simulateEmail('test-customer@example.com', 'I sent an email about my order.'), 2000);
