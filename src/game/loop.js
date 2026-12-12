const { STUDENT_CLASSES } = require('./classes');
const { collides, convertToFurry, checkWin } = require('./logic');
const { REPAIR_RANGE, REPAIR_RATE, INTERACT_RANGE } = require('../config/constants');

const SPEC_SPEED = 6.5;

function gameTick(players, traps, currentMap, io, endGame, gameState) {
    const now = Date.now();

    for (const id in players) {
        const p = players[id];
        if (p.offline) continue;
        if (p.abilityCooldown > 0) p.abilityCooldown -= 33;
        if (p.stairCooldown > 0) p.stairCooldown -= 33;

       // ЗРИТЕЛЬ: слежка + свободный полёт (WASD срывает слежку)
        if (p.role === 'spectator') {
            const k = p.keys;
            const moving = k['w'] || k['a'] || k['s'] || k['d'] || k['arrowup'] || k['arrowdown'] || k['arrowleft'] || k['arrowright'];
            if (p.spectateTargetId && moving) { p.spectateTargetId = null; io.to(id).emit('spectateFree', {}); }
            if (p.spectateTargetId) {
                const t = players[p.spectateTargetId];
                if (t && !t.offline && t.role !== 'spectator') { p.x = t.x; p.y = t.y; p.floor = t.floor || 1; }
                else p.spectateTargetId = null;
            } else {
                let dx = 0, dy = 0;
                if (k['w'] || k['arrowup']) dy -= SPEC_SPEED;
                if (k['s'] || k['arrowdown']) dy += SPEC_SPEED;
                if (k['a'] || k['arrowleft']) dx -= SPEC_SPEED;
                if (k['d'] || k['arrowright']) dx += SPEC_SPEED;
                p.x = Math.max(20, Math.min(currentMap.w - 20, p.x + dx));
                p.y = Math.max(20, Math.min(currentMap.h - 20, p.y + dy));
            }
            continue;
        }

        if (p.role === 'student' && p.healthState === 'hooked') {
            p.hookTimer -= 33;
            if (p.hookTimer <= 0) convertToFurry(p, currentMap, io);
            continue;
        }

        if (p.role === 'student' && p.healthState === 'carried') {
            const carrier = players[p.carriedBy];
            if (carrier && !carrier.offline) {
                p.x = carrier.x; p.y = carrier.y - 12; p.floor = carrier.floor;
            } else { p.healthState = 'dying'; p.carriedBy = null; }
            continue;
        }

        if (p.hiding) continue;

        let curSpeed = p.baseSpeed;
        if (p.adminSpeed) curSpeed *= 2;
        if (p.role === 'maniac') {
            if (p.wipeUntil > now) curSpeed *= 0.45;
            else if (p.carryingId) curSpeed *= 0.82;
        } else if (p.role === 'student') {
            if (p.boostUntil > now) curSpeed *= 1.55;
            else if (p.healthState === 'dying') curSpeed = 1.1;
            else if (p.slowUntil > now) curSpeed = 1.4;
        }
        p.speed = curSpeed;

        const k = p.keys;
        let dx = 0, dy = 0;
        if (k['w'] || k['arrowup']) dy -= curSpeed;
        if (k['s'] || k['arrowdown']) dy += curSpeed;
        if (k['a'] || k['arrowleft']) dx -= curSpeed;
        if (k['d'] || k['arrowright']) dx += curSpeed;
        if (dx || dy) {
            if (!collides(p.x + dx, p.y, p.floor, currentMap)) p.x += dx;
            if (!collides(p.x, p.y + dy, p.floor, currentMap)) p.y += dy;
        }

        if (p.stairCooldown <= 0 && currentMap.stairs) {
            for (const st of currentMap.stairs) {
                if ((st.floor || 1) === p.floor &&
                    p.x > st.x && p.x < st.x + st.w &&
                    p.y > st.y && p.y < st.y + st.h) {
                    p.floor = st.targetFloor; p.x = st.targetX; p.y = st.targetY;
                    p.stairCooldown = 1500;
                    io.to(id).emit('floorChanged', { floor: p.floor });
                    break;
                }
            }
        }

        for (const trap of traps) {
            if (trap.active && (trap.floor || 1) === p.floor && p.role === 'student' && Math.hypot(p.x - trap.x, p.y - trap.y) < 22) {
                trap.active = false; p.slowUntil = now + 3500;
                io.emit('trapTriggered', { id, trap });
            }
        }

        if (p.role === 'student' && k['e'] && (p.healthState === 'healthy' || p.healthState === 'injured')) {
            let didAction = false;
            for (const otherId in players) {
                const other = players[otherId];
                if (otherId !== id && other.role === 'student' && other.healthState === 'hooked' && other.floor === p.floor) {
                    if (Math.hypot(p.x - other.x, p.y - other.y) < INTERACT_RANGE) {
                        other.unhookProgress += 2.2; didAction = true;
                        if (other.unhookProgress >= 100) {
                            other.unhookProgress = 0; other.healthState = 'injured';
                            if (other.hookId !== null && currentMap.hooks[other.hookId]) currentMap.hooks[other.hookId].victimId = null;
                            other.hookId = null;
                            io.emit('playerUnhooked', { id: other.id, name: other.name, rescuer: p.name });
                        }
                        break;
                    }
                }
            }
            if (!didAction) {
                for (const otherId in players) {
                    const other = players[otherId];
                    if (otherId !== id && other.role === 'student' && (other.healthState === 'injured' || other.healthState === 'dying') && other.floor === p.floor) {
                        if (Math.hypot(p.x - other.x, p.y - other.y) < INTERACT_RANGE) {
                            other.recoverProgress += 1.4; didAction = true;
                            if (other.recoverProgress >= 100) {
                                other.recoverProgress = 0;
                                other.healthState = other.healthState === 'dying' ? 'injured' : 'healthy';
                                io.emit('playerHealed', { id: other.id, name: other.name });
                            }
                            break;
                        }
                    }
                }
            }
            if (!didAction) {
                const cls = STUDENT_CLASSES[p.studentClass] || STUDENT_CLASSES.botan;
                const rate = REPAIR_RATE * (cls.repairBonus || 1.0);
                for (const g of currentMap.generators) {
                    if (!g.fixed && (g.floor || 1) === p.floor && Math.hypot(p.x - (g.x + g.w / 2), p.y - (g.y + g.h / 2)) < REPAIR_RANGE) {
                        g.progress = Math.min(100, g.progress + rate);
                        if (g.progress >= 100) { g.fixed = true; io.emit('genFixed', { name: g.name }); }
                        break;
                    }
                }
            }
        }
    }
    io.emit('state', { players, generators: currentMap.generators, hooks: currentMap.hooks, traps });
    checkWin(gameState, currentMap, players, endGame);
}

module.exports = gameTick;