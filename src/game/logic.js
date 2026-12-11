const { STUDENT_CLASSES, MANIAC_CLASSES } = require('./classes');
const { PLAYER_R, HOOK_MAX_TIME } = require('../config/constants');

function collides(x, y, floor, currentMap) {
    const W = currentMap.walls;
    if (!W) return false;
    const l = x - PLAYER_R, r = x + PLAYER_R, t = y - PLAYER_R, b = y + PLAYER_R;
    for (const w of W) {
        if ((w.floor || 1) !== floor) continue;
        if (r > w.x && l < w.x + w.w && b > w.y && t < w.y + w.h) return true;
    }
    return false;
}

function initMapObjects(map) {
    for (const g of map.generators) { g.progress = 0; g.fixed = false; }
    for (const l of map.lockers) l.occupiedBy = null;
    for (const h of map.hooks) h.victimId = null;
}

function resetStudentState(p) {
    const cls = STUDENT_CLASSES[p.studentClass] || STUDENT_CLASSES.botan;
    p.baseSpeed = cls.speed;
    p.speed = cls.speed;
    p.healthState = 'healthy';
    p.hookCount = 0;
    p.hookTimer = HOOK_MAX_TIME;
    p.recoverProgress = 0;
    p.unhookProgress = 0;
    p.boostUntil = 0;
    p.carryingId = null;
    p.carriedBy = null;
    p.hookId = null;
    p.stairCooldown = 0;
}

function applyManiacClass(p) {
    const cls = MANIAC_CLASSES[p.maniacClass] || MANIAC_CLASSES.furry;
    p.baseSpeed = cls.speed;
    p.speed = cls.speed;
    p.carryingId = null;
    p.attackCooldown = 0;
    p.wipeUntil = 0;
}

function convertToFurry(p, currentMap, io) {
    if (p.hookId !== null && currentMap.hooks[p.hookId]) {
        currentMap.hooks[p.hookId].victimId = null;
    }
    p.role = 'furry';
    p.color = '#e67e22';
    p.healthState = 'healthy';
    p.hookId = null;
    p.carriedBy = null;
    p.baseSpeed = 3.8;
    p.speed = 3.8;
    io.emit('converted', { id: p.id, name: p.name });
}

function checkWin(gameState, currentMap, players, endGame) {
    if (gameState !== 'playing') return;
    const activeStudents = Object.values(players).filter(p => p.role === 'student' && !p.offline);
    const bad = Object.values(players).filter(p => (p.role === 'maniac' || p.role === 'furry') && !p.offline);
    if (currentMap.generators.every(g => g.fixed) && activeStudents.length > 0) {
        endGame('survivors');
    } else if (activeStudents.length === 0 && bad.length > 0) {
        endGame('maniac');
    }
}

module.exports = {
    collides,
    initMapObjects,
    resetStudentState,
    applyManiacClass,
    convertToFurry,
    checkWin
};