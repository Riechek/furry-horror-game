const { MANIAC_CLASSES, STUDENT_CLASSES } = require('../game/classes');
const { initMapObjects, resetStudentState, applyManiacClass, collides, convertToFurry } = require('../game/logic');
const { INTERACT_RANGE, CHECK_RANGE, HIDE_RANGE, ATTACK_RANGE, HOOK_MAX_TIME, CHAT_RADIUS } = require('../config/constants');

function setupSocketHandlers(io, players, traps, state) {
    function removePlayerCompletely(targetId) {
        const p = players[targetId];
        if (!p) return;
        if (p.hidingIn) p.hidingIn.occupiedBy = null;
        if (p.hookId !== null && state.currentMap.hooks[p.hookId]) {
            state.currentMap.hooks[p.hookId].victimId = null;
        }
        delete players[targetId];
        if (state.hostId === targetId) {
            const remaining = Object.keys(players);
            state.hostId = remaining.length > 0 ? remaining[0] : null;
            if (state.hostId && players[state.hostId]) {
                players[state.hostId].isHost = true;
            }
        }
        io.emit('playerDisconnected', targetId);
        io.emit('lobbyUpdate', { players, hostId: state.hostId, mapKey: state.currentMapKey });
    }

    function transferHostTo(newHostId) {
        if (!players[newHostId]) return;
        for (const id in players) {
            players[id].isHost = (id === newHostId);
        }
        state.hostId = newHostId;
        io.emit('lobbyUpdate', { players, hostId: state.hostId, mapKey: state.currentMapKey });
    }

    io.on('connection', (socket) => {
        socket.isAdmin = false;

        socket.on('joinGame', (name) => {
            const colors = ['#2ecc71', '#3498db', '#f1c40f', '#9b59b6', '#1abc9c', '#e84393'];
            players[socket.id] = {
                id: socket.id,
                x: 150, y: 150, floor: 1, angle: 0, role: 'student',
                name: (name || 'Студент').slice(0, 15),
                color: colors[Object.keys(players).length % colors.length],
                keys: {}, alive: true, offline: false, hiding: false, hidingIn: null,
                maniacClass: 'furry', studentClass: 'botan', abilityCooldown: 0
            };
            resetStudentState(players[socket.id]);
            if (!state.hostId) { state.hostId = socket.id; players[socket.id].isHost = true; }
            socket.emit('init', {
                map: { key: state.currentMapKey, ...state.currentMap },
                players, gameState: state.gameState, hostId: state.hostId,
                maniacClasses: MANIAC_CLASSES,
                studentClasses: STUDENT_CLASSES
            });
            socket.broadcast.emit('newPlayer', players[socket.id]);
            io.emit('lobbyUpdate', { players, hostId: state.hostId, mapKey: state.currentMapKey });
        });

        socket.on('selectMap', (mapKey) => {
            if (socket.id !== state.hostId || state.gameState !== 'lobby') return;
            if (state.MAPS[mapKey]) {
                state.currentMapKey = mapKey;
                state.currentMap = JSON.parse(JSON.stringify(state.MAPS[mapKey]));
                initMapObjects(state.currentMap);
                io.emit('mapChanged', { mapKey, map: state.currentMap });
                io.emit('lobbyUpdate', { players, hostId: state.hostId, mapKey: state.currentMapKey });
            }
        });

        socket.on('setManiacClass', ({ targetId, maniacClass }) => {
            if (socket.id !== state.hostId || state.gameState !== 'lobby') return;
            if (players[targetId] && MANIAC_CLASSES[maniacClass]) {
                players[targetId].maniacClass = maniacClass;
                io.emit('lobbyUpdate', { players, hostId: state.hostId, mapKey: state.currentMapKey });
            }
        });

        socket.on('setStudentClass', ({ studentClass }) => {
            if (players[socket.id] && STUDENT_CLASSES[studentClass]) {
                players[socket.id].studentClass = studentClass;
                io.emit('lobbyUpdate', { players, hostId: state.hostId, mapKey: state.currentMapKey });
            }
        });

        socket.on('assignRole', ({ targetId, role }) => {
            if (socket.id !== state.hostId || state.gameState !== 'lobby') return;
            if (players[targetId]) {
                players[targetId].role = role;
                if (role === 'maniac') applyManiacClass(players[targetId]);
                else resetStudentState(players[targetId]);
                io.emit('lobbyUpdate', { players, hostId: state.hostId, mapKey: state.currentMapKey });
            }
        });

        socket.on('transferHost', (targetId) => {
            if (socket.id !== state.hostId && !socket.isAdmin) return;
            if (!players[targetId]) return;
            transferHostTo(targetId);
            io.emit('hostTransferred', { name: players[targetId].name });
        });

        socket.on('kickPlayer', (targetId) => {
            if (socket.id !== state.hostId && !socket.isAdmin) return;
            if (!players[targetId] || targetId === socket.id) return;
            const kickedName = players[targetId].name;
            const targetSocket = io.sockets.sockets.get(targetId);
            if (targetSocket) {
                targetSocket.emit('kicked', 'Вы были кикнуты хостом из комнаты.');
                targetSocket.disconnect(true);
            }
            removePlayerCompletely(targetId);
            io.emit('playerKickedMsg', { name: kickedName });
        });

        socket.on('adminAuth', (password) => {
            if (password === "ILoveMLP") {
                socket.isAdmin = true;
                socket.emit('adminAuthResult', { ok: true });
            } else {
                socket.emit('adminAuthResult', { ok: false });
            }
        });

        socket.on('adminAction', ({ action, targetId, value }) => {
            if (!socket.isAdmin) return;
            const me = players[socket.id];
            const target = targetId ? players[targetId] : null;

            switch (action) {
                case 'takeHost':
                    transferHostTo(socket.id);
                    break;
                case 'transferHost':
                    if (target) transferHostTo(target.id);
                    break;
                case 'kick':
                    if (target && target.id !== socket.id) {
                        const tSock = io.sockets.sockets.get(target.id);
                        if (tSock) {
                            tSock.emit('kicked', 'Вы были исключены администратором.');
                            tSock.disconnect(true);
                        }
                        removePlayerCompletely(target.id);
                    }
                    break;
                case 'speedBoost':
                    if (me) {
                        me.adminSpeed = !me.adminSpeed;
                        me.speed = me.adminSpeed ? me.baseSpeed * 2 : me.baseSpeed;
                        socket.emit('adminNotify', me.adminSpeed ? '⚡ Супер-скорость ВКЛ' : '🐢 Скорость нормальная');
                    }
                    break;
                case 'resetCooldown':
                    if (me) {
                        me.abilityCooldown = 0;
                        me.attackCooldown = 0;
                        socket.emit('adminNotify', '❄️ Кулдауны сброшены');
                    }
                    break;
                case 'setFloor':
                    if (me && (value === 1 || value === 2)) {
                        me.floor = value;
                        socket.emit('adminNotify', `🪜 Переход на ${value}-й этаж`);
                    }
                    break;
                case 'tpToPlayer':
                    if (me && target) {
                        me.x = target.x;
                        me.y = target.y;
                        me.floor = target.floor || 1;
                        socket.emit('adminNotify', `🌀 Телепорт к ${target.name}`);
                    }
                    break;
                case 'tpPlayerToMe':
                    if (me && target) {
                        target.x = me.x;
                        target.y = me.y;
                        target.floor = me.floor || 1;
                        socket.emit('adminNotify', `🧲 ${target.name} притянут к вам`);
                    }
                    break;
                case 'fixAllGens':
                    if (state.currentMap && state.currentMap.generators) {
                        for (const g of state.currentMap.generators) {
                            g.progress = 100;
                            g.fixed = true;
                        }
                        io.emit('genFixed', { name: 'Все генераторы (Админ)' });
                    }
                    break;
                case 'healPlayer':
                    if (target) {
                        if (target.hookId !== null && state.currentMap.hooks[target.hookId]) {
                            state.currentMap.hooks[target.hookId].victimId = null;
                        }
                        target.hookId = null;
                        target.carriedBy = null;
                        target.hiding = false;
                        target.healthState = 'healthy';
                        target.recoverProgress = 0;
                        target.unhookProgress = 0;
                        target.hookTimer = HOOK_MAX_TIME;
                        io.emit('playerHealed', { id: target.id, name: target.name });
                    }
                    break;
                case 'downPlayer':
                    if (target && target.role === 'student') {
                        target.healthState = 'dying';
                        target.recoverProgress = 0;
                        io.emit('playerHit', { id: target.id, state: 'dying', x: target.x, y: target.y, floor: target.floor });
                    }
                    break;
                case 'convertPlayer':
                    if (target && target.role === 'student') {
                        convertToFurry(target, state.currentMap, io);
                    }
                    break;
                case 'setRoleNow':
                    if (target && (value === 'maniac' || value === 'student' || value === 'furry')) {
                        target.role = value;
                        if (value === 'maniac') applyManiacClass(target);
                        else if (value === 'furry') convertToFurry(target, state.currentMap, io);
                        else resetStudentState(target);
                        io.emit('lobbyUpdate', { players, hostId: state.hostId, mapKey: state.currentMapKey });
                    }
                    break;
                case 'forceWin':
                    if (state.gameState === 'playing' && (value === 'survivors' || value === 'maniac')) {
                        state.gameState = 'gameover';
                        io.emit('gameOver', { winner: value });
                        setTimeout(() => {
                            state.gameState = 'lobby';
                            io.emit('backToLobby', { players, hostId: state.hostId, mapKey: state.currentMapKey });
                        }, 10000);
                    }
                    break;
                case 'backToLobby':
                    state.gameState = 'lobby';
                    io.emit('backToLobby', { players, hostId: state.hostId, mapKey: state.currentMapKey });
                    break;
            }
        });

        socket.on('startGame', () => {
            if (socket.id !== state.hostId || state.gameState !== 'lobby') return;
            traps.length = 0;
            initMapObjects(state.currentMap);
            for (const id in players) {
                const p = players[id];
                const s = state.currentMap.spawns[Math.floor(Math.random() * state.currentMap.spawns.length)];
                p.x = s.x; p.y = s.y; p.floor = s.floor || 1;
                p.hiding = false; p.hidingIn = null; p.keys = {}; p.abilityCooldown = 0;
                p.adminSpeed = false;
                if (p.role === 'maniac') applyManiacClass(p);
                else resetStudentState(p);
            }
            state.gameState = 'playing';
            io.emit('gameStart', { players, generators: state.currentMap.generators, hooks: state.currentMap.hooks, traps });
        });

        socket.on('mouseMove', (angle) => {
            if (players[socket.id]) players[socket.id].angle = angle;
        });

        socket.on('attack', () => {
            const p = players[socket.id];
            if (!p || state.gameState !== 'playing') return;
            if (p.role !== 'maniac' && p.role !== 'furry') return;
            const now = Date.now();
            if (p.attackCooldown > now) return;
            p.attackCooldown = now + 900;
            io.emit('maniacSlash', { id: socket.id, x: p.x, y: p.y, floor: p.floor, angle: p.angle });
            for (const id in players) {
                const target = players[id];
                if (id === socket.id || target.offline || target.role !== 'student') continue;
                if (target.hiding || target.healthState === 'hooked' || target.healthState === 'carried') continue;
                if (target.floor !== p.floor) continue;
                const d = Math.hypot(target.x - p.x, target.y - p.y);
                if (d <= ATTACK_RANGE) {
                    const angleToTarget = Math.atan2(target.y - p.y, target.x - p.x);
                    let diff = Math.abs(angleToTarget - p.angle);
                    if (diff > Math.PI) diff = 2 * Math.PI - diff;
                    if (diff <= 1.25) {
                        p.wipeUntil = now + 2000;
                        p.attackCooldown = now + 2200;
                        if (target.healthState === 'healthy') {
                            target.healthState = 'injured';
                            target.boostUntil = now + 2200;
                            io.emit('playerHit', { id: target.id, state: 'injured', x: target.x, y: target.y, floor: target.floor });
                        } else if (target.healthState === 'injured') {
                            target.healthState = 'dying';
                            target.recoverProgress = 0;
                            io.emit('playerHit', { id: target.id, state: 'dying', x: target.x, y: target.y, floor: target.floor });
                        }
                        break;
                    }
                }
            }
        });

        socket.on('keyDown', (k) => {
            if (!players[socket.id]) return;
            const p = players[socket.id];

            if (k === 'q' && p.role === 'student' && (p.healthState === 'healthy' || p.healthState === 'injured')) {
                if (p.hiding) {
                    if (p.hidingIn) p.hidingIn.occupiedBy = null;
                    p.hiding = false; p.hidingIn = null; p.keys = {};
                    io.emit('playerUnhide', { id: socket.id });
                } else {
                    let found = false;
                    for (const locker of state.currentMap.lockers) {
                        if ((locker.floor || 1) !== p.floor) continue;
                        const lx = locker.x + locker.w / 2, ly = locker.y + locker.h / 2;
                        if (Math.hypot(p.x - lx, p.y - ly) < HIDE_RANGE) {
                            if (locker.occupiedBy && locker.occupiedBy !== socket.id) {
                                io.to(socket.id).emit('lockerBusy'); found = true; break;
                            }
                            p.hiding = true; p.hidingIn = locker; locker.occupiedBy = socket.id; p.keys = {};
                            io.emit('playerHide', { id: socket.id, locker }); found = true; break;
                        }
                    }
                    if (!found) io.to(socket.id).emit('noLockerNearby');
                }
                return;
            }

            if (k === 'e' && p.role === 'maniac') {
                if (p.carryingId) {
                    const victim = players[p.carryingId];
                    let hooked = false;
                    for (const hook of state.currentMap.hooks) {
                        if ((hook.floor || 1) !== p.floor || hook.victimId) continue;
                        if (Math.hypot(p.x - hook.x, p.y - hook.y) < INTERACT_RANGE) {
                            if (victim) {
                                hook.victimId = victim.id;
                                victim.healthState = 'hooked';
                                victim.carriedBy = null;
                                victim.hookId = hook.id;
                                victim.x = hook.x;
                                victim.y = hook.y + 10;
                                victim.hookCount += 1;
                                if (victim.hookCount === 2) victim.hookTimer = Math.min(victim.hookTimer, HOOK_MAX_TIME / 2);
                                if (victim.hookCount >= 3) {
                                    convertToFurry(victim, state.currentMap, io);
                                } else {
                                    io.emit('playerHooked', { id: victim.id, name: victim.name, hookCount: victim.hookCount });
                                }
                            }
                            p.carryingId = null;
                            hooked = true;
                            break;
                        }
                    }
                    if (!hooked && victim) {
                        victim.healthState = 'dying';
                        victim.carriedBy = null;
                        victim.x = p.x; victim.y = p.y;
                    }
                    p.carryingId = null;
                    return;
                }
                for (const id in players) {
                    const target = players[id];
                    if (target.role === 'student' && target.healthState === 'dying' && target.floor === p.floor) {
                        if (Math.hypot(p.x - target.x, p.y - target.y) < INTERACT_RANGE) {
                            p.carryingId = target.id;
                            target.healthState = 'carried';
                            target.carriedBy = socket.id;
                            io.emit('playerCarried', { id: target.id, name: target.name });
                            return;
                        }
                    }
                }
                for (const locker of state.currentMap.lockers) {
                    if ((locker.floor || 1) !== p.floor) continue;
                    const lx = locker.x + locker.w / 2, ly = locker.y + locker.h / 2;
                    if (Math.hypot(p.x - lx, p.y - ly) < CHECK_RANGE) {
                        if (locker.occupiedBy) {
                            const other = players[locker.occupiedBy];
                            if (other && other.role === 'student') {
                                other.hiding = false; other.hidingIn = null; locker.occupiedBy = null;
                                p.carryingId = other.id;
                                other.healthState = 'carried';
                                other.carriedBy = socket.id;
                                io.emit('lockerFound', { id: other.id, name: other.name });
                                io.emit('playerUnhide', { id: other.id });
                            }
                        }
                        return;
                    }
                }
                return;
            }

            if (k === 'f' && p.role === 'maniac' && p.abilityCooldown <= 0) {
                const cls = MANIAC_CLASSES[p.maniacClass] || MANIAC_CLASSES.furry;
                if (p.maniacClass === 'dean') {
                    io.emit('deanVision', { duration: 3000 });
                    p.abilityCooldown = cls.cooldown;
                    io.to(socket.id).emit('abilityUsed', { name: 'Рентген Декана' });
                } else if (p.maniacClass === 'pe_teacher') {
                    const dx = Math.cos(p.angle), dy = Math.sin(p.angle);
                    for (let step = 0; step < 200; step += 20) {
                        const nx = p.x + dx * 20, ny = p.y + dy * 20;
                        if (!collides(nx, ny, p.floor, state.currentMap)) { p.x = nx; p.y = ny; } else break;
                    }
                    p.abilityCooldown = cls.cooldown;
                    io.to(socket.id).emit('abilityUsed', { name: 'Рывок Физрука' });
                } else if (p.maniacClass === 'professor') {
                    traps.push({ x: p.x, y: p.y, floor: p.floor, active: true });
                    p.abilityCooldown = cls.cooldown;
                    io.emit('trapPlaced', { x: p.x, y: p.y, floor: p.floor });
                    io.to(socket.id).emit('abilityUsed', { name: 'Ловушка Профессора' });
                }
                return;
            }

            p.keys[k] = true;
        });

        socket.on('keyUp', (k) => { if (players[socket.id]) players[socket.id].keys[k] = false; });

        socket.on('chatMessage', (data) => {
            if (!players[socket.id] || state.gameState !== 'playing') return;
            const text = (data.text || '').slice(0, 100);
            if (!text) return;
            const sender = players[socket.id];
            const message = {
                id: socket.id,
                name: sender.name,
                color: sender.color,
                text,
                x: sender.x,
                y: sender.y,
                floor: sender.floor,
                timestamp: Date.now()
            };
            for (const id in players) {
                const p = players[id];
                if (p.offline || p.hiding) continue;
                if (p.floor !== sender.floor) continue;
                if (id === socket.id) {
                    socket.emit('chatMessage', message);
                } else {
                    const dist = Math.hypot(p.x - sender.x, p.y - sender.y);
                    if (dist <= CHAT_RADIUS) {
                        io.to(id).emit('chatMessage', message);
                    }
                }
            }
        });

        socket.on('disconnect', () => {
            const p = players[socket.id];
            if (p) {
                if (p.hidingIn) p.hidingIn.occupiedBy = null;
                if (p.hookId !== null && state.currentMap.hooks[p.hookId]) state.currentMap.hooks[p.hookId].victimId = null;
                p.offline = true;
                setTimeout(() => {
                    if (players[socket.id] && players[socket.id].offline) {
                        removePlayerCompletely(socket.id);
                    }
                }, 15000);
            }
        });
    });
}

module.exports = setupSocketHandlers;