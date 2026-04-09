import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { networkInterfaces } from 'os';
import { GameServer } from './core/GameServer.js';
import * as sumoBrawl from './games/sumo-brawl/index.js';
import * as coinRush from './games/coin-rush/index.js';
import * as captureTheFlag from './games/capture-the-flag/index.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

function getLocalIP() {
  const nets = networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const net of nets[name]) {
      if (net.family === 'IPv4' && !net.internal) return net.address;
    }
  }
  return 'localhost';
}

const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer, { cors: { origin: '*' } });
app.use(express.static(join(__dirname, '..', 'client')));

const LOCAL_IP = getLocalIP();
const PORT = process.env.PORT || 3001;

const gameServer = new GameServer(io, {}, {
  ...sumoBrawl,
  localIP: LOCAL_IP,
  port: PORT
});

gameServer.registerGame('sumo-brawl', sumoBrawl);
gameServer.registerGame('coin-rush', coinRush);
gameServer.registerGame('capture-the-flag', captureTheFlag);
gameServer.init();

io.on('connection', socket => gameServer.handleConnection(socket));

httpServer.listen(PORT, '0.0.0.0', () => {
  console.log(`Game server running`);
  console.log(`Local:  http://localhost:${PORT}`);
  console.log(`Network: http://${LOCAL_IP}:${PORT}`);
});
