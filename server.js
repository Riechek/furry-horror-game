const { createServer, getIPs } = require('./src/network/server');
const setupSocketHandlers = require('./src/network/socket');
const gameTick = require('./src/game/loop');
const { initMapObjects, resetStudentState } = require('./src/game/logic');
const MAPS = require('./src/config/maps');
const { PORT, TICK_RATE } = require('./src/config/constants');

const { app, server, io } = createServer();

const players = {};
const traps = [];
const state = {
    gameState: 'lobby',
    hostId: null,
    gameOverTimer: null,
    currentMapKey: 'campus',
    currentMap: JSON.parse(JSON.stringify(MAPS.campus)),
    MAPS
};

initMapObjects(state.currentMap);
setupSocketHandlers(io, players, traps, state);

function endGame(winner) {
    state.gameState = 'gameover';
    io.emit('gameOver', { winner });
    if (state.gameOverTimer) clearTimeout(state.gameOverTimer);
    state.gameOverTimer = setTimeout(resetToLobby, 10000);
}

function resetToLobby() {
    traps.length = 0;
    initMapObjects(state.currentMap);
    for (const id in players) {
        const p = players[id];
        if (p.role === 'furry' || p.role === 'spectator') p.role = 'student';
        p.spectateTargetId = null;
        resetStudentState(p);
        const s = state.currentMap.spawns[Math.floor(Math.random() * state.currentMap.spawns.length)];
        p.x = s.x; p.y = s.y; p.floor = s.floor || 1;
        p.offline = false; p.alive = true; p.keys = {};
        p.hiding = false; p.hidingIn = null; p.abilityCooldown = 0; p.attackCooldown = 0;
    }
    state.gameState = 'lobby';
    io.emit('backToLobby', { players, hostId: state.hostId, mapKey: state.currentMapKey });
}

setInterval(() => {
    if (state.gameState === 'playing') {
        gameTick(players, traps, state.currentMap, io, endGame, state.gameState);
    }
}, 1000 / TICK_RATE);

server.listen(PORT, () => {
    console.log('\n========================================');
    console.log('✅ СЕРВЕР V1.0.1 ЗАПУЩЕН');
    console.log(`🌐 Локально:        http://localhost:${PORT}`);
    getIPs().forEach(ip => console.log(`📱 Для друзей:      http://${ip}:${PORT}`));
    console.log('========================================\n');
});