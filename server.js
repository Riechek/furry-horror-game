const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');
const os = require('os');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { pingTimeout: 60000, pingInterval: 25000 });
app.use(express.static(path.join(__dirname, 'public')));

// ========== КАРТЫ ==========
const MAPS = {
    campus: {
        name: '🏛️ Институт МИТУ-МАСИ',
        w: 2400, h: 1800,
        walls: [
            { x: 0, y: 0, w: 2400, h: 10 }, { x: 0, y: 1790, w: 2400, h: 10 },
            { x: 0, y: 0, w: 10, h: 1800 }, { x: 2390, y: 0, w: 10, h: 1800 },
            { x: 10, y: 800, w: 390, h: 20 }, { x: 600, y: 800, w: 500, h: 20 }, { x: 1300, y: 800, w: 500, h: 20 }, { x: 2000, y: 800, w: 390, h: 20 },
            { x: 10, y: 980, w: 390, h: 20 }, { x: 600, y: 980, w: 500, h: 20 }, { x: 1300, y: 980, w: 500, h: 20 }, { x: 2000, y: 980, w: 390, h: 20 },
            { x: 1100, y: 10, w: 20, h: 290 }, { x: 1100, y: 500, w: 20, h: 300 },
            { x: 1280, y: 10, w: 20, h: 290 }, { x: 1280, y: 500, w: 20, h: 300 },
            { x: 1100, y: 1000, w: 20, h: 300 }, { x: 1100, y: 1500, w: 20, h: 290 },
            { x: 1280, y: 1000, w: 20, h: 300 }, { x: 1280, y: 1500, w: 20, h: 290 },
            { x: 400, y: 10, w: 20, h: 200 }, { x: 400, y: 400, w: 20, h: 400 },
            { x: 1980, y: 10, w: 20, h: 200 }, { x: 1980, y: 400, w: 20, h: 400 },
            { x: 400, y: 1200, w: 20, h: 200 }, { x: 400, y: 1600, w: 20, h: 190 },
            { x: 1980, y: 1200, w: 20, h: 200 }, { x: 1980, y: 1600, w: 20, h: 190 },
            { x: 1170, y: 860, w: 20, h: 20 }, { x: 1210, y: 860, w: 20, h: 20 },
            { x: 1170, y: 920, w: 20, h: 20 }, { x: 1210, y: 920, w: 20, h: 20 },
        ],
        lockers: [
            { x: 150, y: 150, w: 50, h: 30 }, { x: 300, y: 150, w: 50, h: 30 },
            { x: 150, y: 600, w: 50, h: 30 }, { x: 300, y: 600, w: 50, h: 30 },
            { x: 850, y: 350, w: 50, h: 30 },
            { x: 1500, y: 150, w: 50, h: 30 }, { x: 1700, y: 150, w: 50, h: 30 },
            { x: 1500, y: 600, w: 50, h: 30 }, { x: 1700, y: 600, w: 50, h: 30 },
            { x: 2150, y: 350, w: 50, h: 30 },
            { x: 150, y: 1150, w: 50, h: 30 }, { x: 300, y: 1150, w: 50, h: 30 },
            { x: 150, y: 1600, w: 50, h: 30 }, { x: 300, y: 1600, w: 50, h: 30 },
            { x: 850, y: 1350, w: 50, h: 30 },
            { x: 1500, y: 1150, w: 50, h: 30 }, { x: 1700, y: 1150, w: 50, h: 30 },
            { x: 1500, y: 1600, w: 50, h: 30 }, { x: 1700, y: 1600, w: 50, h: 30 },
            { x: 2150, y: 1350, w: 50, h: 30 },
        ],
        generators: [
            { id: 0, x: 200, y: 350, w: 40, h: 40, progress: 0, fixed: false, name: 'Кофемашина в деканате' },
            { id: 1, x: 800, y: 200, w: 40, h: 40, progress: 0, fixed: false, name: 'Сервер в лабе 305' },
            { id: 2, x: 1600, y: 350, w: 40, h: 40, progress: 0, fixed: false, name: 'Принтер на кафедре' },
            { id: 3, x: 2200, y: 200, w: 40, h: 40, progress: 0, fixed: false, name: 'Дошик-автомат' },
            { id: 4, x: 200, y: 1350, w: 40, h: 40, progress: 0, fixed: false, name: 'Вентиляция' },
            { id: 5, x: 800, y: 1600, w: 40, h: 40, progress: 0, fixed: false, name: 'Кулер' },
            { id: 6, x: 1600, y: 1350, w: 40, h: 40, progress: 0, fixed: false, name: 'Бойлер' },
            { id: 7, x: 2200, y: 1600, w: 40, h: 40, progress: 0, fixed: false, name: 'Кондиционер' },
        ],
        spawns: [
            { x: 200, y: 200 }, { x: 600, y: 200 }, { x: 900, y: 400 },
            { x: 1500, y: 200 }, { x: 1800, y: 200 }, { x: 2200, y: 400 },
            { x: 200, y: 1200 }, { x: 600, y: 1200 }, { x: 900, y: 1400 },
            { x: 1500, y: 1200 }, { x: 1800, y: 1200 }, { x: 2200, y: 1400 },
            { x: 1200, y: 900 }, { x: 1200, y: 300 }, { x: 1200, y: 1500 },
            { x: 500, y: 900 }, { x: 1900, y: 900 },
        ]
    },
    test: {
        name: '🧪 Тестовая карта',
        w: 800, h: 600,
        walls: [
            { x: 0, y: 0, w: 800, h: 10 }, { x: 0, y: 590, w: 800, h: 10 },
            { x: 0, y: 0, w: 10, h: 600 }, { x: 790, y: 0, w: 10, h: 600 },
            { x: 200, y: 10, w: 10, h: 150 }, { x: 200, y: 250, w: 10, h: 150 },
            { x: 400, y: 10, w: 10, h: 150 }, { x: 400, y: 250, w: 10, h: 150 },
            { x: 600, y: 10, w: 10, h: 150 }, { x: 600, y: 250, w: 10, h: 150 },
            { x: 10, y: 300, w: 150, h: 10 }, { x: 250, y: 300, w: 100, h: 10 },
            { x: 450, y: 300, w: 100, h: 10 }, { x: 650, y: 300, w: 140, h: 10 },
        ],
        lockers: [
            { x: 100, y: 100, w: 50, h: 30 }, { x: 300, y: 100, w: 50, h: 30 },
            { x: 500, y: 100, w: 50, h: 30 }, { x: 700, y: 100, w: 50, h: 30 },
            { x: 100, y: 450, w: 50, h: 30 }, { x: 300, y: 450, w: 50, h: 30 },
        ],
        generators: [
            { id: 0, x: 150, y: 150, w: 40, h: 40, progress: 0, fixed: false, name: 'Генератор 1' },
            { id: 1, x: 350, y: 150, w: 40, h: 40, progress: 0, fixed: false, name: 'Генератор 2' },
            { id: 2, x: 550, y: 150, w: 40, h: 40, progress: 0, fixed: false, name: 'Генератор 3' },
            { id: 3, x: 150, y: 450, w: 40, h: 40, progress: 0, fixed: false, name: 'Генератор 4' },
            { id: 4, x: 350, y: 450, w: 40, h: 40, progress: 0, fixed: false, name: 'Генератор 5' },
        ],
        spawns: [
            { x: 100, y: 100 }, { x: 300, y: 100 }, { x: 500, y: 100 }, { x: 700, y: 100 },
            { x: 100, y: 500 }, { x: 300, y: 500 }, { x: 500, y: 500 }, { x: 700, y: 500 },
        ]
    }
};

const MANIAC_CLASSES = {
    furry: { name: '🐺 Обычный Фурри', desc: 'Стандартный маньяк', speed: 5.5, cooldown: 0 },
    dean: { name: '👨‍🏫 Декан', desc: 'Рентген 3 сек', speed: 5.0, cooldown: 30000 },
    pe_teacher: { name: '💪 Физрук', desc: 'Рывок', speed: 5.2, cooldown: 15000 },
    professor: { name: '🧪 Злой Профессор', desc: 'Ловушка', speed: 4.8, cooldown: 20000 }
};

const STUDENT_CLASSES = {
    botan: { name: '🤓 Ботан', desc: 'Чинит быстрее', speed: 2.8, repairBonus: 1.3 },
    sport: { name: '🏃 Спортсмен', desc: 'Бегает быстрее', speed: 3.5, repairBonus: 1.0 },
    stealth: { name: '🥷 Тихоня', desc: 'Стандартный', speed: 3.0, repairBonus: 1.0 },
    hacker: { name: '💻 Хакер', desc: 'Стандартный', speed: 3.0, repairBonus: 1.0 }
};

const players = {};
const traps = [];
const PLAYER_R = 12, CATCH_DIST = 26, REPAIR_RANGE = 70, REPAIR_RATE = 0.5, HIDE_RANGE = 100, CHECK_RANGE = 80;

let gameState = 'lobby', hostId = null, gameOverTimer = null;
let currentMapKey = 'campus';
let currentMap = null;

function collides(x, y, walls) {
    const W = walls || (currentMap && currentMap.walls);
    if (!W) return false;
    const l = x - PLAYER_R, r = x + PLAYER_R, t = y - PLAYER_R, b = y + PLAYER_R;
    for (const w of W) if (r > w.x && l < w.x + w.w && b > w.y && t < w.y + w.h) return true;
    return false;
}
function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }

function validateMap(map) {
    let ok = true;
    for (const g of map.generators) {
        if (collides(g.x + g.w/2, g.y + g.h/2, map.walls)) {
            console.warn(`⚠️  [${map.name}] Генератор "${g.name}" (${g.x},${g.y}) в стене!`); ok = false;
        }
    }
    for (const l of map.lockers) {
        if (collides(l.x + l.w/2, l.y + l.h/2, map.walls)) {
            console.warn(`⚠️  [${map.name}] Шкаф (${l.x},${l.y}) в стене!`); ok = false;
        }
    }
    for (const s of map.spawns) {
        if (collides(s.x, s.y, map.walls)) {
            console.warn(`⚠️  [${map.name}] Спавн (${s.x},${s.y}) в стене!`); ok = false;
        }
    }
    if (ok) console.log(`✅ Карта "${map.name}" валидна: ${map.generators.length} ген., ${map.lockers.length} шкафов, ${map.spawns.length} спавнов`);
    return ok;
}

function initGenerators(map) {
    for (const g of map.generators) {
        if (g.progress === undefined) g.progress = 0;
        if (g.fixed === undefined) g.fixed = false;
    }
}

function resetToLobby() {
    traps.length = 0;
    initGenerators(currentMap);
    for (const g of currentMap.generators) { g.progress = 0; g.fixed = false; }
    for (const l of currentMap.lockers) l.occupiedBy = null;
    for (const id in players) {
        const p = players[id];
        if (p.role === 'furry') p.role = 'student';
        const cls = STUDENT_CLASSES[p.studentClass] || STUDENT_CLASSES.botan;
        p.speed = cls.speed;
        const s = currentMap.spawns[Math.floor(Math.random() * currentMap.spawns.length)];
        p.x = s.x; p.y = s.y;
        p.offline = false; p.alive = true; p.keys = {};
        p.hiding = false; p.hidingIn = null; p.abilityCooldown = 0;
    }
    gameState = 'lobby';
    io.emit('backToLobby', { players, hostId, mapKey: currentMapKey });
    console.log('🔄 Возврат в лобби');
}

function checkWin() {
    const students = Object.values(players).filter(p => p.role === 'student' && !p.offline);
    const bad = Object.values(players).filter(p => (p.role === 'maniac' || p.role === 'furry') && !p.offline);
    if (currentMap.generators.every(g => g.fixed) && students.length > 0) endGame('survivors');
    else if (students.length === 0 && bad.length > 0) endGame('maniac');
}

function endGame(winner) {
    gameState = 'gameover';
    io.emit('gameOver', { winner });
    console.log('💀 Раунд окончен:', winner);
    if (gameOverTimer) clearTimeout(gameOverTimer);
    gameOverTimer = setTimeout(resetToLobby, 10000);
}

function applyManiacClass(p) {
    const cls = MANIAC_CLASSES[p.maniacClass] || MANIAC_CLASSES.furry;
    p.speed = cls.speed;
}

io.on('connection', (socket) => {
    console.log('connect:', socket.id);

    socket.on('joinGame', (name) => {
        const colors = ['#2ecc71', '#3498db', '#f1c40f', '#9b59b6', '#1abc9c', '#e67e22'];
        players[socket.id] = {
            x: 100, y: 100, role: 'student',
            name: (name || 'Студент').slice(0, 15),
            color: colors[Object.keys(players).length % colors.length],
            speed: STUDENT_CLASSES.botan.speed,
            keys: {}, alive: true, offline: false, hiding: false, hidingIn: null,
            maniacClass: 'furry', studentClass: 'botan', abilityCooldown: 0,
        };
        if (!hostId) { hostId = socket.id; players[socket.id].isHost = true; }
        socket.emit('init', { map: { key: currentMapKey, ...currentMap }, players, gameState, hostId, maniacClasses: MANIAC_CLASSES, studentClasses: STUDENT_CLASSES });
        socket.broadcast.emit('newPlayer', { id: socket.id, ...players[socket.id] });
        io.emit('lobbyUpdate', { players, hostId, mapKey: currentMapKey });
    });

    socket.on('selectMap', (mapKey) => {
        if (socket.id !== hostId || gameState !== 'lobby') return;
        if (MAPS[mapKey]) {
            currentMapKey = mapKey;
            currentMap = JSON.parse(JSON.stringify(MAPS[mapKey]));
            initGenerators(currentMap);
            for (const l of currentMap.lockers) l.occupiedBy = null;
            validateMap(currentMap);
            io.emit('mapChanged', { mapKey, map: currentMap });
            io.emit('lobbyUpdate', { players, hostId, mapKey: currentMapKey });
        }
    });

    socket.on('setManiacClass', (data) => {
        if (socket.id !== hostId || gameState !== 'lobby') return;
        const { targetId, maniacClass } = data;
        if (players[targetId] && MANIAC_CLASSES[maniacClass]) {
            players[targetId].maniacClass = maniacClass;
            io.emit('lobbyUpdate', { players, hostId, mapKey: currentMapKey });
        }
    });

    socket.on('setStudentClass', (data) => {
        const { studentClass } = data;
        if (players[socket.id] && STUDENT_CLASSES[studentClass]) {
            players[socket.id].studentClass = studentClass;
            io.emit('lobbyUpdate', { players, hostId, mapKey: currentMapKey });
        }
    });

    socket.on('assignRole', (data) => {
        if (socket.id !== hostId || gameState !== 'lobby') return;
        const { targetId, role } = data;
        if (players[targetId]) {
            players[targetId].role = role;
            if (role === 'maniac') applyManiacClass(players[targetId]);
            else {
                const cls = STUDENT_CLASSES[players[targetId].studentClass] || STUDENT_CLASSES.botan;
                players[targetId].speed = cls.speed;
            }
            io.emit('lobbyUpdate', { players, hostId, mapKey: currentMapKey });
        }
    });

    socket.on('startGame', () => {
        if (socket.id !== hostId || gameState !== 'lobby') return;
        traps.length = 0;
        initGenerators(currentMap);
        for (const g of currentMap.generators) { g.progress = 0; g.fixed = false; }
        for (const l of currentMap.lockers) l.occupiedBy = null;
        for (const id in players) {
            const p = players[id];
            const s = currentMap.spawns[Math.floor(Math.random() * currentMap.spawns.length)];
            p.x = s.x; p.y = s.y;
            p.hiding = false; p.hidingIn = null; p.keys = {}; p.abilityCooldown = 0;
            if (p.role === 'maniac') applyManiacClass(p);
            else {
                const cls = STUDENT_CLASSES[p.studentClass] || STUDENT_CLASSES.botan;
                p.speed = cls.speed;
            }
        }
        gameState = 'playing';
        io.emit('gameStart', { players, generators: currentMap.generators, traps });
        console.log('▶ Игра началась');
    });

    socket.on('keyDown', (k) => {
        if (!players[socket.id]) return;
        const p = players[socket.id];
        if (k === 'q' && p.role === 'student') {
            if (p.hiding) {
                if (p.hidingIn) p.hidingIn.occupiedBy = null;
                p.hiding = false; p.hidingIn = null; p.keys = {};
                io.emit('playerUnhide', { id: socket.id });
            } else {
                let found = false;
                for (const locker of currentMap.lockers) {
                    const lx = locker.x + locker.w / 2, ly = locker.y + locker.h / 2;
                    if (dist(p, { x: lx, y: ly }) < HIDE_RANGE) {
                        if (locker.occupiedBy && locker.occupiedBy !== socket.id) { io.to(socket.id).emit('lockerBusy'); found = true; break; }
                        p.hiding = true; p.hidingIn = locker; locker.occupiedBy = socket.id; p.keys = {};
                        io.emit('playerHide', { id: socket.id, locker }); found = true; break;
                    }
                }
                if (!found) io.to(socket.id).emit('noLockerNearby');
            }
            return;
        }
        if (k === 'e' && p.role === 'maniac') {
            let found = false;
            for (const locker of currentMap.lockers) {
                const lx = locker.x + locker.w / 2, ly = locker.y + locker.h / 2;
                if (dist(p, { x: lx, y: ly }) < CHECK_RANGE) {
                    if (locker.occupiedBy) {
                        const other = players[locker.occupiedBy];
                        if (other && other.role === 'student') {
                            other.hiding = false; other.hidingIn = null; locker.occupiedBy = null;
                            other.role = 'furry'; other.color = '#e67e22'; other.speed = 3.5;
                            io.emit('lockerFound', { id: locker.occupiedBy, name: other.name, locker });
                            io.emit('playerUnhide', { id: locker.occupiedBy });
                        }
                    }
                    found = true; break;
                }
            }
            if (!found) io.to(socket.id).emit('noLockerNearby');
            return;
        }
        if (k === 'f' && p.role === 'maniac' && p.abilityCooldown <= 0) {
            const cls = MANIAC_CLASSES[p.maniacClass] || MANIAC_CLASSES.furry;
            if (p.maniacClass === 'dean') {
                io.emit('deanVision', { duration: 3000 }); p.abilityCooldown = cls.cooldown;
                io.to(socket.id).emit('abilityUsed', { name: 'Рентген Декана' });
            } else if (p.maniacClass === 'pe_teacher') {
                const k2 = p.keys; let dx = 0, dy = 0;
                if (k2['w'] || k2['arrowup']) dy -= 1; if (k2['s'] || k2['arrowdown']) dy += 1;
                if (k2['a'] || k2['arrowleft']) dx -= 1; if (k2['d'] || k2['arrowright']) dx += 1;
                if (dx === 0 && dy === 0) dx = 1;
                const len = Math.hypot(dx, dy); dx /= len; dy /= len;
                const nx = p.x + dx * 200, ny = p.y + dy * 200;
                if (!collides(nx, ny)) { p.x = nx; p.y = ny; io.emit('state', { players, generators: currentMap.generators, traps }); }
                p.abilityCooldown = cls.cooldown;
                io.to(socket.id).emit('abilityUsed', { name: 'Рывок Физрука' });
            } else if (p.maniacClass === 'professor') {
                traps.push({ x: p.x, y: p.y, active: true }); p.abilityCooldown = cls.cooldown;
                io.emit('trapPlaced', { x: p.x, y: p.y });
                io.to(socket.id).emit('abilityUsed', { name: 'Ловушка Профессора' });
            }
            return;
        }
        p.keys[k] = true;
    });

    socket.on('keyUp', (k) => { if (players[socket.id]) players[socket.id].keys[k] = false; });

    socket.on('disconnect', () => {
        const p = players[socket.id];
        if (p) {
            if (p.hidingIn) p.hidingIn.occupiedBy = null;
            p.offline = true;
            setTimeout(() => {
                if (players[socket.id] && players[socket.id].offline) {
                    delete players[socket.id];
                    if (hostId === socket.id) { hostId = null; for (const id in players) players[id].isHost = false; }
                    io.emit('playerDisconnected', socket.id);
                    io.emit('lobbyUpdate', { players, hostId, mapKey: currentMapKey });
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
        if (p.abilityCooldown > 0) p.abilityCooldown -= 33;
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
        for (const trap of traps) {
            if (trap.active && p.role === 'student' && dist(p, trap) < 20) {
                p.speed = 1.5; trap.active = false;
                io.emit('trapTriggered', { id, trap });
                setTimeout(() => { if (players[id]) { const cls = STUDENT_CLASSES[players[id].studentClass] || STUDENT_CLASSES.botan; players[id].speed = cls.speed; } }, 3000);
            }
        }
        if (maniac && p.role === 'student' && !p.hiding && dist(maniac, p) < CATCH_DIST) {
            p.role = 'furry'; p.color = '#e67e22'; p.speed = 3.5;
            io.emit('converted', { id, name: p.name });
        }
        if (p.role === 'student' && k['e']) {
            const cls = STUDENT_CLASSES[p.studentClass] || STUDENT_CLASSES.botan;
            const rate = REPAIR_RATE * (cls.repairBonus || 1.0);
            for (const g of currentMap.generators) {
                if (!g.fixed && dist(p, { x: g.x + g.w/2, y: g.y + g.h/2 }) < REPAIR_RANGE) {
                    g.progress = Math.min(100, g.progress + rate);
                    if (g.progress >= 100) g.fixed = true;
                    moved = true;
                }
            }
        }
    }
    if (moved) io.emit('state', { players, generators: currentMap.generators, traps });
    checkWin();
}, 1000 / 30);

currentMap = JSON.parse(JSON.stringify(MAPS.campus));
initGenerators(currentMap);
for (const l of currentMap.lockers) l.occupiedBy = null;
validateMap(currentMap);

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
    if (ips.length) { console.log('📱 Для других:'); ips.forEach(ip => console.log(`   http://${ip}:${PORT}`)); }
    console.log('========================================\n');
});