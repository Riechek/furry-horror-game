const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');
const os = require('os');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { pingTimeout: 60000, pingInterval: 25000 });
app.use(express.static(path.join(__dirname, 'public')));

const MAP_W = 2400, MAP_H = 1800;

const WALLS = [
    { x: 0, y: 0, w: MAP_W, h: 10 }, { x: 0, y: MAP_H - 10, w: MAP_W, h: 10 },
    { x: 0, y: 0, w: 10, h: MAP_H }, { x: MAP_W - 10, y: 0, w: 10, h: MAP_H },
    { x: 400, y: 10, w: 10, h: 350 }, { x: 400, y: 500, w: 10, h: 400 }, { x: 400, y: 1050, w: 10, h: 740 },
    { x: 900, y: 10, w: 10, h: 350 }, { x: 900, y: 500, w: 10, h: 400 }, { x: 900, y: 1050, w: 10, h: 740 },
    { x: 1400, y: 10, w: 10, h: 350 }, { x: 1400, y: 500, w: 10, h: 400 }, { x: 1400, y: 1050, w: 10, h: 740 },
    { x: 1900, y: 10, w: 10, h: 350 }, { x: 1900, y: 500, w: 10, h: 400 }, { x: 1900, y: 1050, w: 10, h: 740 },
    { x: 10, y: 400, w: 300, h: 10 }, { x: 500, y: 400, w: 300, h: 10 }, { x: 1000, y: 400, w: 300, h: 10 }, { x: 1500, y: 400, w: 300, h: 10 }, { x: 2000, y: 400, w: 390, h: 10 },
    { x: 10, y: 900, w: 300, h: 10 }, { x: 500, y: 900, w: 300, h: 10 }, { x: 1000, y: 900, w: 300, h: 10 }, { x: 1500, y: 900, w: 300, h: 10 }, { x: 2000, y: 900, w: 390, h: 10 },
    { x: 10, y: 1400, w: 300, h: 10 }, { x: 500, y: 1400, w: 300, h: 10 }, { x: 1000, y: 1400, w: 300, h: 10 }, { x: 1500, y: 1400, w: 300, h: 10 }, { x: 2000, y: 1400, w: 390, h: 10 },
];

const LOCKERS = [
    { x: 200, y: 200, w: 50, h: 30 }, { x: 600, y: 200, w: 50, h: 30 }, { x: 1100, y: 200, w: 50, h: 30 }, { x: 1600, y: 200, w: 50, h: 30 }, { x: 2100, y: 200, w: 50, h: 30 },
    { x: 200, y: 700, w: 50, h: 30 }, { x: 600, y: 700, w: 50, h: 30 }, { x: 1100, y: 700, w: 50, h: 30 }, { x: 1600, y: 700, w: 50, h: 30 }, { x: 2100, y: 700, w: 50, h: 30 },
    { x: 200, y: 1200, w: 50, h: 30 }, { x: 600, y: 1200, w: 50, h: 30 }, { x: 1100, y: 1200, w: 50, h: 30 }, { x: 1600, y: 1200, w: 50, h: 30 }, { x: 2100, y: 1200, w: 50, h: 30 },
    { x: 200, y: 1600, w: 50, h: 30 }, { x: 600, y: 1600, w: 50, h: 30 }, { x: 1100, y: 1600, w: 50, h: 30 }, { x: 1600, y: 1600, w: 50, h: 30 }, { x: 2100, y: 1600, w: 50, h: 30 },
];

const GENERATORS = [
    { id: 0, x: 300, y: 300, w: 40, h: 40, progress: 0, fixed: false, name: 'Кофемашина' },
    { id: 1, x: 800, y: 300, w: 40, h: 40, progress: 0, fixed: false, name: 'Сервер' },
    { id: 2, x: 1300, y: 300, w: 40, h: 40, progress: 0, fixed: false, name: 'Принтер' },
    { id: 3, x: 1800, y: 700, w: 40, h: 40, progress: 0, fixed: false, name: 'Дошик-автомат' },
    { id: 4, x: 300, y: 1100, w: 40, h: 40, progress: 0, fixed: false, name: 'Вентиляция' },
    { id: 5, x: 800, y: 1500, w: 40, h: 40, progress: 0, fixed: false, name: 'Кондиционер' },
    { id: 6, x: 1300, y: 1500, w: 40, h: 40, progress: 0, fixed: false, name: 'Бойлер' },
];

const players = {};
const SPEED = { student: 3, maniac: 5.5, furry: 3.5 };
const PLAYER_R = 12, CATCH_DIST = 26, REPAIR_RANGE = 60, REPAIR_RATE = 0.5, HIDE_RANGE = 100, CHECK_RANGE = 80;

let gameState = 'lobby', hostId = null, gameOverTimer = null;

function collides(x, y) {
    const l = x - PLAYER_R, r = x + PLAYER_R, t = y - PLAYER_R, b = y + PLAYER_R;
    for (const w of WALLS) if (r > w.x && l < w.x + w.w && b > w.y && t < w.y + w.h) return true;
    return false;
}
function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }

function resetToLobby() {
    for (const g of GENERATORS) { g.progress = 0; g.fixed = false; }
    for (const id in players) {
        const p = players[id];
        if (p.role === 'furry') p.role = 'student';
        p.speed = SPEED[p.role] || SPEED.student;
        p.x = 100 + Math.random() * (MAP_W - 200);
        p.y = 100 + Math.random() * (MAP_H - 200);
        p.offline = false; p.alive = true; p.keys = {};
        p.hiding = false; p.hidingIn = null;
    }
    gameState = 'lobby';
    io.emit('backToLobby', { players, hostId });
}

function checkWin() {
    const students = Object.values(players).filter(p => p.role === 'student' && !p.offline);
    const bad = Object.values(players).filter(p => (p.role === 'maniac' || p.role === 'furry') && !p.offline);
    if (GENERATORS.every(g => g.fixed) && students.length > 0) endGame('survivors');
    else if (students.length === 0 && bad.length > 0) endGame('maniac');
}

function endGame(winner) {
    gameState = 'gameover';
    io.emit('gameOver', { winner });
    if (gameOverTimer) clearTimeout(gameOverTimer);
    gameOverTimer = setTimeout(resetToLobby, 10000);
}

io.on('connection', (socket) => {
    socket.on('joinGame', (name) => {
        const colors = ['#2ecc71', '#3498db', '#f1c40f', '#9b59b6', '#1abc9c', '#e67e22'];
        players[socket.id] = {
            x: 100 + Math.random() * (MAP_W - 200),
            y: 100 + Math.random() * (MAP_H - 200),
            role: 'student',
            name: (name || 'Студент').slice(0, 15),
            color: colors[Object.keys(players).length % colors.length],
            speed: SPEED.student, keys: {}, alive: true, offline: false,
            hiding: false, hidingIn: null,
        };
        socket.emit('init', { map: { w: MAP_W, h: MAP_H, walls: WALLS, lockers: LOCKERS, generators: GENERATORS }, players, gameState, hostId });
        socket.broadcast.emit('newPlayer', { id: socket.id, ...players[socket.id] });
        io.emit('lobbyUpdate', { players, hostId });
    });

    socket.on('becomeHost', () => {
        if (gameState !== 'lobby' || hostId) return;
        hostId = socket.id;
        players[socket.id].isHost = true;
        io.emit('lobbyUpdate', { players, hostId });
    });

    socket.on('assignRole', (data) => {
        if (socket.id !== hostId || gameState !== 'lobby') return;
        const { targetId, role } = data;
        if (players[targetId]) {
            players[targetId].role = role;
            players[targetId].speed = SPEED[role] || SPEED.student;
            io.emit('lobbyUpdate', { players, hostId });
        }
    });

    socket.on('startGame', () => {
        if (socket.id !== hostId || gameState !== 'lobby') return;
        for (const id in players) {
            const p = players[id];
            p.x = 100 + Math.random() * (MAP_W - 200);
            p.y = 100 + Math.random() * (MAP_H - 200);
            p.hiding = false; p.hidingIn = null; p.keys = {};
        }
        gameState = 'playing';
        io.emit('gameStart', { players, generators: GENERATORS });
    });

    socket.on('keyDown', (k) => {
        if (!players[socket.id]) return;
        const p = players[socket.id];
        
        // Обработка Q (прячется только студент)
        if (k === 'q' && p.role === 'student') {
            if (p.hiding) {
                p.hiding = false;
                p.hidingIn = null;
                p.keys = {};
                io.emit('playerUnhide', { id: socket.id });
            } else {
                let found = false;
                for (const locker of LOCKERS) {
                    const lx = locker.x + locker.w / 2, ly = locker.y + locker.h / 2;
                    if (dist(p, { x: lx, y: ly }) < HIDE_RANGE) {
                        p.hiding = true;
                        p.hidingIn = locker;
                        p.keys = {};
                        io.emit('playerHide', { id: socket.id, locker });
                        found = true;
                        break;
                    }
                }
                if (!found) io.to(socket.id).emit('noLockerNearby');
            }
            return; // не добавляем Q в keys
        }
        
        // Маньяк проверяет шкафчик
        if (k === 'e' && p.role === 'maniac') {
            let found = false;
            for (const locker of LOCKERS) {
                const lx = locker.x + locker.w / 2, ly = locker.y + locker.h / 2;
                if (dist(p, { x: lx, y: ly }) < CHECK_RANGE) {
                    for (const id in players) {
                        const other = players[id];
                        if (other.hiding && other.hidingIn === locker && other.role === 'student') {
                            other.hiding = false;
                            other.hidingIn = null;
                            other.role = 'furry';
                            other.color = '#e67e22';
                            other.speed = SPEED.furry;
                            io.emit('lockerFound', { id, name: other.name, locker });
                            io.emit('playerUnhide', { id });
                            found = true;
                            break;
                        }
                    }
                    break;
                }
            }
            if (!found) io.to(socket.id).emit('noLockerNearby');
            return;
        }
        
        p.keys[k] = true;
    });
    
    socket.on('keyUp', (k) => { 
        if (players[socket.id]) players[socket.id].keys[k] = false;
    });

    socket.on('disconnect', () => {
        const p = players[socket.id];
        if (p) {
            p.offline = true;
            setTimeout(() => {
                if (players[socket.id] && players[socket.id].offline) {
                    delete players[socket.id];
                    if (hostId === socket.id) {
                        hostId = null;
                        for (const id in players) { players[id].isHost = false; }
                    }
                    io.emit('playerDisconnected', socket.id);
                    io.emit('lobbyUpdate', { players, hostId });
                }
            }, 20000);
        }
    });
});

setInterval(() => {
    if (gameState !== 'playing') return;
    let moved = false;
    const maniac = Object.values(players).find(p => p.role === 'maniac' && !p.offline);
    for (const id in players) {
        const p = players[id]; if (p.offline) continue;
        if (p.hiding) continue;
        const k = p.keys; let dx = 0, dy = 0;
        if (k['w'] || k['arrowup']) dy -= p.speed;
        if (k['s'] || k['arrowdown']) dy += p.speed;
        if (k['a'] || k['arrowleft']) dx -= p.speed;
        if (k['d'] || k['arrowright']) dx += p.speed;
        if (dx || dy) {
            if (!collides(p.x + dx, p.y)) p.x += dx;
            if (!collides(p.x, p.y + dy)) p.y += dy;
            moved = true;
        }
        if (maniac && p.role === 'student' && !p.hiding && dist(maniac, p) < CATCH_DIST) {
            p.role = 'furry'; p.color = '#e67e22'; p.speed = SPEED.furry;
            io.emit('converted', { id, name: p.name });
        }
        if (p.role === 'student' && k['e']) {
            for (const g of GENERATORS) {
                if (!g.fixed && dist(p, { x: g.x + g.w/2, y: g.y + g.h/2 }) < REPAIR_RANGE) {
                    g.progress = Math.min(100, g.progress + REPAIR_RATE);
                    if (g.progress >= 100) g.fixed = true; moved = true;
                }
            }
        }
    }
    if (moved) io.emit('state', { players, generators: GENERATORS });
    checkWin();
}, 1000 / 30);

function getIPs() {
    const ifaces = os.networkInterfaces(), res = [];
    for (const n in ifaces) for (const i of ifaces[n]) if (i.family === 'IPv4' && !i.internal) res.push(i.address);
    return res;
}

const PORT = 3000;
server.listen(PORT, () => {
    console.log('\n========================================');
    console.log('✅ СЕРВЕР ЗАПУЩЕН');
    console.log(`🌐 Локально:        http://localhost:${PORT}`);
    const ips = getIPs();
    if (ips.length) {
        console.log('📱 Для других:');
        ips.forEach(ip => console.log(`   http://${ip}:${PORT}`));
    }
    console.log('========================================\n');
});