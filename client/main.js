import { GameClient } from './core/GameClient.js';
import { ThreeRenderer } from './renderers/ThreeRenderer.js';
import { AudioManager } from './audio/AudioManager.js';
import { UIManager } from './ui/UIManager.js';
import { InputManager } from './input/InputManager.js';

const socket = io({ transports: ['websocket', 'polling'] });

const renderer = new ThreeRenderer();
const audio = new AudioManager();
const ui = new UIManager();
const client = new GameClient(socket, renderer, audio, ui);
const input = new InputManager(client);

client.setInputManager(input);
client.init();
input.init();
