import { S } from './state.js';
import * as net from './net.js';
import * as ui from './ui.js';
import * as input from './input.js';
import * as render from './render.js';

window.__game = () => ({ players: S.players, myId: S.myId, gameState: S.gameState, camera: S.camera });

ui.init();
net.init();
input.init();
render.init();
render.start();