const http = require('http');
const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
dotenv.config();

const { initWebSocketServer } = require('./services/websocket');
const webhookRouter = require('./routes/webhook');

const app = express();
app.use(cors());
app.use(express.json());
app.use('/webhook', webhookRouter);
app.get('/health', (req, res) => res.json({ status: 'ok', timestamp: new Date().toISOString() }));

const server = http.createServer(app);
initWebSocketServer(server);
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Server listening on http://localhost:${PORT}`);
  console.log(`WebSocket ready on ws://localhost:${PORT}`);
  console.log(`Webhook endpoint: http://localhost:${PORT}/webhook`);
  console.log(`Run ngrok to expose this server: ngrok http ${PORT}`);
});
