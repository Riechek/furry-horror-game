const socket = io();
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const minimap = document.getElementById('minimap');
const mctx = minimap.getContext('2d');
const joinBtn = document.getElementById('joinBtn');
const nameInput = document.getElementById('playerName');
const roleDisplay = document.getElementById('roleDisplay');
const overlay = document.getElementById('overlay');
const lobby = document.getElementById('lobby');
const playerList = document.getElementById('playerList');
const startBtn = document.getElementById('startBtn');
const hostHint = document.getElementById('hostHint');
const mapSelect = document.getElementById('mapSelect');
const chatInput = document.getElementById('chatInput');
const chatMessages = document.getElementById('chatMessages');

let VIEW_W = window.innerWidth, VIEW_H = window.innerHeight;
canvas.width = VIEW_W; canvas.height = VIEW_H;

let MAP_W = 2400, MAP_H = 1800;
const MINI_W = 200, MINI_H = 150;
const HIDE_RANGE = 90, CHECK_RANGE = 80;

let players = {}, myId = null, map = null;
let generators = [], lockers = [], hooks = [], traps = [];
let pressed = new Set();
let gameState = 'lobby', hostId = null;
let fogCanvas = null, fogCtx = null;
const camera = { x: 0, y: 0, shake: 0 };
let maniacClasses = {}, studentClasses = {};
let currentMapKey = 'campus';
let deanVisionActive = false, deanVisionTimer = 0;

let particles = [];
let bloodDecals = [];
let slashes = [];
let mousePos = { x: VIEW_W / 2, y: VIEW_H / 2 };
let chatHistory = [];
const CHAT_MESSAGE_LIFETIME = 8000;

let floor1Pattern = null;
let floor2Pattern = null;

let isAdmin = false;
let adminWallhack = false;

function createFloorPatterns() {
    const c1 = document.createElement('canvas');
    c1.width = 64; c1.height = 64;
    const x1 = c1.getContext('2d');
    x1.fillStyle = '#121622';
    x1.fillRect(0, 0, 64, 64);
    x1.fillStyle = '#161b29';
    x1.fillRect(1, 1, 30, 30);
    x1.fillRect(33, 33, 30, 30);
    x1.strokeStyle = '#0b0e17';
    x1.lineWidth = 1;
    x1.strokeRect(0.5, 0.5, 31, 31);
    x1.strokeRect(32.5, 32.5, 31, 31);
    x1.fillStyle = 'rgba(255,255,255,0.02)';
    x1.fillRect(10, 14, 3, 3);
    x1.fillRect(45, 50, 4, 2);
    floor1Pattern = ctx.createPattern(c1, 'repeat');

    const c2 = document.createElement('canvas');
    c2.width = 64; c2.height = 64;
    const x2 = c2.getContext('2d');
    x2.fillStyle = '#181426';
    x2.fillRect(0, 0, 64, 64);
    x2.fillStyle = '#1d182e';
    x2.fillRect(0, 0, 64, 15);
    x2.fillRect(0, 32, 64, 15);
    x2.strokeStyle = '#100d1a';
    x2.beginPath();
    x2.moveTo(0, 16); x2.lineTo(64, 16);
    x2.moveTo(0, 32); x2.lineTo(64, 32);
    x2.moveTo(0, 48); x2.lineTo(64, 48);
    x2.moveTo(32, 0); x2.lineTo(32, 16);
    x2.moveTo(16, 16); x2.lineTo(16, 32);
    x2.moveTo(48, 32); x2.lineTo(48, 48);
    x2.stroke();
    floor2Pattern = ctx.createPattern(c2, 'repeat');
}
createFloorPatterns();

window.addEventListener('resize', () => {
    VIEW_W = window.innerWidth; VIEW_H = window.innerHeight;
    canvas.width = VIEW_W; canvas.height = VIEW_H;
    if (fogCanvas) { fogCanvas.width = VIEW_W; fogCanvas.height = VIEW_H; fogCtx = fogCanvas.getContext('2d'); }
});

const CODE_TO_KEY = {
    'KeyW': 'w', 'KeyA': 'a', 'KeyS': 's', 'KeyD': 'd',
    'ArrowUp': 'arrowup', 'ArrowDown': 'arrowdown', 'ArrowLeft': 'arrowleft', 'ArrowRight': 'arrowright',
    'KeyE': 'e', 'KeyQ': 'q', 'KeyF': 'f'
};

function join() {
    const name = nameInput.value.trim() || 'Студент';
    document.getElementById('ui').style.display = 'none';
    socket.emit('joinGame', name);
    setTimeout(() => canvas.focus(), 100);
}
joinBtn.addEventListener('click', join);
nameInput.addEventListener('keydown', e => { if (e.key === 'Enter') join(); });

socket.on('connect', () => { myId = socket.id; });
socket.on('init', d => {
    map = d.map; MAP_W = map.w; MAP_H = map.h;
    generators = d.map.generators; lockers = d.map.lockers; hooks = d.map.hooks || [];
    players = d.players; gameState = d.gameState; hostId = d.hostId;
    maniacClasses = d.maniacClasses; studentClasses = d.studentClasses; currentMapKey = d.map.key;
    updateRole();
    if (gameState === 'lobby') showLobby(); else lobby.style.display = 'none';
});

socket.on('newPlayer', p => { players[p.id] = p; updateLobby(); });
socket.on('playerDisconnected', id => { delete players[id]; updateLobby(); });
socket.on('state', d => {
    players = d.players;
    generators = d.generators;
    hooks = d.hooks || [];
    traps = d.traps || [];
});
socket.on('lobbyUpdate', d => { players = d.players; hostId = d.hostId; currentMapKey = d.mapKey; updateLobby(); });
socket.on('mapChanged', d => {
    map = d.map; MAP_W = map.w; MAP_H = map.h;
    generators = d.map.generators; lockers = d.map.lockers; hooks = d.map.hooks || [];
    currentMapKey = d.mapKey; updateLobby();
});

socket.on('playerHide', d => { if (players[d.id]) players[d.id].hiding = true; });
socket.on('playerUnhide', d => { if (players[d.id]) players[d.id].hiding = false; });
socket.on('lockerFound', d => { camera.shake = 10; flash(`🔍 Маньяк вытащил ${d.name} из шкафа!`); });
socket.on('lockerBusy', () => flash('⚠️ Шкафчик занят!'));
socket.on('noLockerNearby', () => flash('⚠️ Нет шкафчика рядом!'));
socket.on('trapPlaced', d => { traps.push(d); });
socket.on('trapTriggered', d => { camera.shake = 12; flash(`⚠️ ${players[d.id]?.name || 'Студент'} попал в капкан!`); });
socket.on('deanVision', d => { deanVisionActive = true; deanVisionTimer = d.duration; camera.shake = 6; });
socket.on('abilityUsed', d => flash(`✨ ${d.name}`));
socket.on('floorChanged', d => flash(`🪜 Переход на ${d.floor}-й этаж`));

socket.on('maniacSlash', d => {
    slashes.push({ x: d.x, y: d.y, floor: d.floor, angle: d.angle, life: 14, maxLife: 14 });
    if (players[myId] && (players[myId].floor || 1) === d.floor) {
        const dist = Math.hypot(players[myId].x - d.x, players[myId].y - d.y);
        if (dist < 250) camera.shake = Math.max(camera.shake, 8);
    }
});
socket.on('playerHit', d => {
    spawnBlood(d.x, d.y, d.floor, 26);
    camera.shake = 16;
    if (d.state === 'injured') flash(`🩸 ${players[d.id]?.name || 'Студент'} ранен и ускорился!`);
    if (d.state === 'dying') flash(`💀 ${players[d.id]?.name || 'Студент'} при смерти!`);
});
socket.on('playerCarried', d => flash(`🐺 Маньяк несёт ${d.name} на крюк!`));
socket.on('playerHooked', d => { camera.shake = 12; flash(`🪝 ${d.name} повешен на крюк (${d.hookCount}/3)!`); });
socket.on('playerUnhooked', d => flash(`❤️ ${d.rescuer} снял ${d.name} с крюка!`));
socket.on('playerHealed', d => flash(`🩹 ${d.name} вылечен!`));
socket.on('genFixed', d => { camera.shake = 10; flash(`⚡ Починено: ${d.name}!`); });
socket.on('converted', d => { camera.shake = 14; flash(`🐾 ${d.name} обратился в фурри!`); });

socket.on('hostTransferred', d => flash(`👑 Новый хост: ${d.name}`));
socket.on('playerKickedMsg', d => flash(`🚫 Игрок ${d.name} кикнут из комнаты`));
socket.on('kicked', reason => {
    alert(reason);
    location.reload();
});
socket.on('adminAuthResult', d => {
    if (d.ok) {
        isAdmin = true;
        document.getElementById('adminAuthBox').style.display = 'none';
        document.getElementById('adminControls').style.display = 'flex';
        renderAdminPlayers();
        flash('🛡️ Доступ администратора разрешён');
    } else {
        flash('❌ Неверный пароль!');
    }
});
socket.on('adminNotify', msg => flash(msg));

socket.on('chatMessage', (data) => {
    const now = Date.now();
    chatHistory.push({ ...data, timestamp: now });
    chatHistory = chatHistory.filter(m => now - m.timestamp < CHAT_MESSAGE_LIFETIME);
    renderChat();
});

socket.on('gameStart', d => {
    players = d.players; generators = d.generators; hooks = d.hooks || []; traps = d.traps || [];
    bloodDecals = []; particles = []; chatHistory = [];
    gameState = 'playing'; lobby.style.display = 'none'; overlay.style.display = 'none';
    updateRole(); setTimeout(() => canvas.focus(), 50);
});

socket.on('gameOver', d => {
    gameState = 'gameover'; overlay.style.display = 'flex'; let secs = 10;
    const render = () => overlay.innerHTML = `
        <div style="color:${d.winner === 'survivors' ? '#2ed573' : '#ff4757'}">
            ${d.winner === 'survivors' ? '🎉 СТУДЕНТЫ СБЕЖАЛИ!' : '💀 ВСЕ ОБРАЩЕНЫ В ФУРРИ!'}
        </div>
        <div style="font-size:20px; margin-top:24px; color:#f1c40f;">Возврат в лобби через ${secs} сек...</div>`;
    render();
    if (window.countdownInt) clearInterval(window.countdownInt);
    window.countdownInt = setInterval(() => {
        secs--;
        if (secs <= 0) { clearInterval(window.countdownInt); window.countdownInt = null; }
        else render();
    }, 1000);
});

socket.on('backToLobby', d => {
    players = d.players; hostId = d.hostId; currentMapKey = d.mapKey;
    gameState = 'lobby'; overlay.style.display = 'none'; deanVisionActive = false; chatHistory = [];
    showLobby();
});

function renderChat() {
    const now = Date.now();
    chatHistory = chatHistory.filter(m => now - m.timestamp < CHAT_MESSAGE_LIFETIME);
    chatMessages.innerHTML = chatHistory.map(m => {
        const opacity = 1 - (now - m.timestamp) / CHAT_MESSAGE_LIFETIME;
        const me = m.id === myId ? ' (ты)' : '';
        return `<div style="opacity: ${opacity}; margin: 3px 0; font-size: 13px; color: ${m.color}; background: rgba(0,0,0,0.65); padding: 3px 8px; border-radius: 4px; border-left: 2px solid ${m.color};"><b>${m.name}${me}</b>: ${escapeHtml(m.text)}</div>`;
    }).join('');
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

window.addEventListener('mousemove', e => {
    mousePos.x = e.clientX;
    mousePos.y = e.clientY;
    const me = players[myId];
    if (me && gameState === 'playing' && document.activeElement !== chatInput) {
        const wx = mousePos.x + camera.x;
        const wy = mousePos.y + camera.y;
        const angle = Math.atan2(wy - me.y, wx - me.x);
        me.angle = angle;
        socket.emit('mouseMove', angle);
    }
});

canvas.addEventListener('mousedown', e => {
    canvas.focus();
    if (e.button === 0 && gameState === 'playing') {
        socket.emit('attack');
    }
});

function handleKey(e, isDown) {
    if (document.activeElement === nameInput) return;
    const code = e.code;
    if (CODE_TO_KEY[code]) {
        e.preventDefault();
        const k = CODE_TO_KEY[code];
        if (isDown) { if (pressed.has(k)) return; pressed.add(k); socket.emit('keyDown', k); }
        else { pressed.delete(k); socket.emit('keyUp', k); }
    }
}

window.addEventListener('keydown', e => {
    if (e.code === 'Backquote' || e.code === 'F9') {
        e.preventDefault();
        toggleAdminPanel();
        return;
    }
    if (document.activeElement === document.getElementById('adminPassInput')) {
        if (e.code === 'Enter') submitAdminPass();
        return;
    }
    if (document.activeElement === chatInput) {
        if (e.code === 'Enter') {
            const text = chatInput.value.trim();
            if (text) {
                socket.emit('chatMessage', { text });
                chatInput.value = '';
            }
            chatInput.style.display = 'none';
            canvas.focus();
        } else if (e.code === 'Escape') {
            chatInput.value = '';
            chatInput.style.display = 'none';
            canvas.focus();
        }
        return;
    }
    if (e.code === 'Enter' && document.activeElement !== nameInput && gameState === 'playing') {
        e.preventDefault();
        chatInput.style.display = 'block';
        chatInput.focus();
        return;
    }
    handleKey(e, true);
});
window.addEventListener('keyup', e => handleKey(e, false));
canvas.addEventListener('blur', () => { pressed.forEach(k => socket.emit('keyUp', k)); pressed.clear(); });

function showLobby() { lobby.style.display = 'block'; updateMapSelect(); updateLobby(); }

function updateMapSelect() {
    mapSelect.innerHTML = '';
    const maps = { campus: '🏛️ Институт МИТУ-МАСИ (2 этажа)', test: '🧪 Тестовая карта (2 этажа)' };
    for (const [key, name] of Object.entries(maps)) {
        const btn = document.createElement('button');
        btn.className = 'map-btn' + (currentMapKey === key ? ' selected' : '');
        btn.innerText = name;
        btn.onclick = () => socket.emit('selectMap', key);
        if (myId !== hostId) { btn.style.opacity = '0.5'; btn.style.cursor = 'not-allowed'; }
        mapSelect.appendChild(btn);
    }
}

function updateLobby() {
    playerList.innerHTML = '';
    const iAmHost = myId === hostId;
    for (const id in players) {
        const p = players[id];
        const row = document.createElement('div');
        row.className = 'player-row';
        const isMe = id === myId;
        row.style.background = p.role === 'maniac' ? 'rgba(255, 71, 87, 0.16)' : p.role === 'furry' ? 'rgba(255, 165, 2, 0.16)' : 'rgba(30, 41, 59, 0.65)';
        let html = `<div><span class="name" style="color:${p.color}">${p.name}${isMe ? ' (ты)' : ''}${p.isHost ? ' 👑' : ''}</span> <span class="role">${p.role === 'maniac' ? '🐺 МАНЬЯК' : p.role === 'furry' ? '🐾 ФУРРИ' : '🎒 Студент'}</span></div><div>`;
        if (p.role === 'maniac') {
            html += '<div class="class-select">';
            for (const [key, cls] of Object.entries(maniacClasses)) {
                html += `<button class="class-btn${p.maniacClass === key ? ' selected' : ''}" onclick="setManiacClass('${id}','${key}')" title="${cls.desc}">${cls.name}</button>`;
            }
            html += '</div>';
        } else if (p.role === 'student' && isMe) {
            html += '<div class="class-select">';
            for (const [key, cls] of Object.entries(studentClasses)) {
                html += `<button class="class-btn${p.studentClass === key ? ' selected' : ''}" onclick="setStudentClass('${key}')" title="${cls.desc}">${cls.name}</button>`;
            }
            html += '</div>';
        }
        if (iAmHost) {
            html += `<button class="blue" onclick="setRole('${id}','maniac')">🐺 Маньяк</button> <button onclick="setRole('${id}','student')">🎒 Студент</button>`;
            if (!isMe) {
                html += ` <button style="background:#d97706;" onclick="transferHost('${id}')" title="Передать хоста">👑 Хост</button>`;
                html += ` <button style="background:#b91c1c;" onclick="kickPlayer('${id}')" title="Выгнать игрока">🚫 Кик</button>`;
            }
        }
        html += '</div>';
        row.innerHTML = html;
        playerList.appendChild(row);
    }
    startBtn.style.display = iAmHost ? 'inline-block' : 'none';
    hostHint.innerText = !hostId ? 'Нет хоста' : iAmHost ? 'Ты хост — настрой роли и жми Старт' : 'Ждём хоста...';
    updateMapSelect();
}

window.setRole = (targetId, role) => socket.emit('assignRole', { targetId, role });
window.setManiacClass = (targetId, maniacClass) => socket.emit('setManiacClass', { targetId, maniacClass });
window.setStudentClass = (studentClass) => socket.emit('setStudentClass', { studentClass });
startBtn.addEventListener('click', () => socket.emit('startGame'));

window.transferHost = (targetId) => {
    if (confirm('Передать права хоста этому игроку?')) {
        socket.emit('transferHost', targetId);
    }
};

window.kickPlayer = (targetId) => {
    if (confirm('Кикнуть этого игрока из комнаты?')) {
        socket.emit('kickPlayer', targetId);
    }
};

window.toggleAdminPanel = () => {
    const panel = document.getElementById('adminPanel');
    const isHidden = panel.style.display === 'none' || !panel.style.display;
    panel.style.display = isHidden ? 'block' : 'none';
    if (isHidden) {
        if (isAdmin) renderAdminPlayers();
        else document.getElementById('adminPassInput').focus();
    } else {
        canvas.focus();
    }
};

window.submitAdminPass = () => {
    const val = document.getElementById('adminPassInput').value;
    socket.emit('adminAuth', val);
};

window.adminCmd = (action, targetId = null, value = null) => {
    socket.emit('adminAction', { action, targetId, value });
    setTimeout(renderAdminPlayers, 150);
};

window.toggleWallhack = () => {
    adminWallhack = !adminWallhack;
    flash(adminWallhack ? '👁️ Валлхак ВКЛ' : '🌑 Валлхак ВЫКЛ');
};

function renderAdminPlayers() {
    const list = document.getElementById('adminPlayerList');
    if (!list) return;
    list.innerHTML = '';
    for (const id in players) {
        const p = players[id];
        const row = document.createElement('div');
        row.style.cssText = 'background:#1e293b; padding:8px 10px; border-radius:6px; display:flex; flex-direction:column; gap:6px;';
        row.innerHTML = `
            <div style="display:flex; justify-content:space-between; font-size:13px;">
                <b style="color:${p.color}">${p.name} ${id === myId ? '(ты)' : ''} ${p.isHost ? '👑' : ''}</b>
                <span>${p.role} | ${p.floor || 1} эт. | ${p.healthState || 'ok'}</span>
            </div>
            <div style="display:flex; flex-wrap:wrap; gap:5px;">
                <button style="padding:4px 8px; font-size:11px;" onclick="adminCmd('tpToPlayer','${id}')">🌀 К нему</button>
                <button style="padding:4px 8px; font-size:11px;" onclick="adminCmd('tpPlayerToMe','${id}')">🧲 Ко мне</button>
                <button style="padding:4px 8px; font-size:11px;" onclick="adminCmd('healPlayer','${id}')">🩹 Вылечить</button>
                <button style="padding:4px 8px; font-size:11px;" onclick="adminCmd('downPlayer','${id}')">💀 Повалить</button>
                <button style="padding:4px 8px; font-size:11px;" onclick="adminCmd('convertPlayer','${id}')">🐾 В фурри</button>
                <button style="padding:4px 8px; font-size:11px; background:#d97706;" onclick="adminCmd('transferHost','${id}')">👑 Хост</button>
                ${id !== myId ? `<button style="padding:4px 8px; font-size:11px; background:#b91c1c;" onclick="adminCmd('kick','${id}')">🚫 Кик</button>` : ''}
            </div>
        `;
        list.appendChild(row);
    }
}

function updateRole() {
    const p = players[myId]; if (!p) return;
    let label = { maniac: '🐺 Маньяк', student: '🎒 Студент', furry: '🐾 Фурри' }[p.role];
    if (p.role === 'maniac' && maniacClasses[p.maniacClass]) label += ' (' + maniacClasses[p.maniacClass].name + ')';
    if (p.role === 'student' && studentClasses[p.studentClass]) label += ' (' + studentClasses[p.studentClass].name + ')';
    roleDisplay.innerText = `${p.name} | ${label}`;
    roleDisplay.style.color = p.role === 'maniac' ? '#ff4757' : p.role === 'furry' ? '#ffa502' : '#2ed573';
}

let flashMsg = '', flashT = 0;
function flash(m) { flashMsg = m; flashT = 140; }

function spawnBlood(x, y, floor, count = 8) {
    for (let i = 0; i < count; i++) {
        bloodDecals.push({
            x: x + (Math.random() - 0.5) * 32,
            y: y + (Math.random() - 0.5) * 32,
            r: 2 + Math.random() * 5.5,
            floor,
            alpha: 0.75 + Math.random() * 0.25
        });
    }
    if (bloodDecals.length > 350) bloodDecals.splice(0, 40);
}

function spawnSpark(x, y, floor) {
    particles.push({
        x, y, floor,
        vx: (Math.random() - 0.5) * 5,
        vy: (Math.random() - 0.5) * 5,
        life: 16 + Math.random() * 10,
        color: Math.random() < 0.5 ? '#feca57' : '#ff9f43',
        size: 2 + Math.random() * 2
    });
}

function updateCamera(player) {
    const targetX = Math.max(0, Math.min(MAP_W - VIEW_W, player.x - VIEW_W / 2));
    const targetY = Math.max(0, Math.min(MAP_H - VIEW_H, player.y - VIEW_H / 2));
    camera.x += (targetX - camera.x) * 0.18;
    camera.y += (targetY - camera.y) * 0.18;
    if (camera.shake > 0) {
        camera.shake *= 0.85;
        if (camera.shake < 0.3) camera.shake = 0;
    }
}

function castRay(ox, oy, angle, maxDist, walls) {
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    let minT = maxDist;
    for (let i = 0; i < walls.length; i++) {
        const w = walls[i];
        if (ox + maxDist < w.x || ox - maxDist > w.x + w.w || oy + maxDist < w.y || oy - maxDist > w.y + w.h) continue;
        const t1 = (w.x - ox) / dx;
        const t2 = (w.x + w.w - ox) / dx;
        const t3 = (w.y - oy) / dy;
        const t4 = (w.y + w.h - oy) / dy;
        const tmin = Math.max(Math.min(t1, t2), Math.min(t3, t4));
        const tmax = Math.min(Math.max(t1, t2), Math.max(t3, t4));
        if (tmax >= 0 && tmin <= tmax && tmin >= 0 && tmin < minT) {
            minT = tmin;
        }
    }
    return { x: ox + dx * minT, y: oy + dy * minT };
}

function buildRayPolygon(ox, oy, startAngle, endAngle, rayCount, maxDist, walls) {
    const pts = [];
    const step = (endAngle - startAngle) / rayCount;
    for (let i = 0; i <= rayCount; i++) {
        const a = startAngle + step * i;
        pts.push(castRay(ox, oy, a, maxDist, walls));
    }
    return pts;
}

function drawFogOfWar(myPlayer, floorWalls) {
    const isHunter = myPlayer.role === 'maniac' || myPlayer.role === 'furry';
    const baseRadius = isHunter ? 290 : 165;
    const coneLen = isHunter ? 560 : 410;
    const coneHalfAngle = isHunter ? 0.62 : 0.52;
    if (!fogCanvas) {
        fogCanvas = document.createElement('canvas');
        fogCanvas.width = VIEW_W; fogCanvas.height = VIEW_H;
        fogCtx = fogCanvas.getContext('2d');
    }
    fogCtx.globalCompositeOperation = 'source-over';
    fogCtx.fillStyle = 'rgba(4, 6, 12, 0.96)';
    fogCtx.fillRect(0, 0, VIEW_W, VIEW_H);
    const cx = myPlayer.x - camera.x;
    const cy = myPlayer.y - camera.y;
    const angle = myPlayer.angle || 0;
    const aroundPts = buildRayPolygon(myPlayer.x, myPlayer.y, 0, Math.PI * 2, 72, baseRadius, floorWalls);
    const conePts = buildRayPolygon(myPlayer.x, myPlayer.y, angle - coneHalfAngle, angle + coneHalfAngle, 54, coneLen, floorWalls);
    fogCtx.globalCompositeOperation = 'destination-out';
    const grad = fogCtx.createRadialGradient(cx, cy, baseRadius * 0.15, cx, cy, baseRadius);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.75, 'rgba(255,255,255,0.85)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    fogCtx.fillStyle = grad;
    fogCtx.beginPath();
    fogCtx.moveTo(cx, cy);
    for (const p of aroundPts) fogCtx.lineTo(p.x - camera.x, p.y - camera.y);
    fogCtx.closePath();
    fogCtx.fill();
    const coneGrad = fogCtx.createRadialGradient(cx, cy, 15, cx, cy, coneLen);
    coneGrad.addColorStop(0, 'rgba(255,255,255,1)');
    coneGrad.addColorStop(0.7, 'rgba(255,255,255,0.75)');
    coneGrad.addColorStop(1, 'rgba(255,255,255,0)');
    fogCtx.fillStyle = coneGrad;
    fogCtx.beginPath();
    fogCtx.moveTo(cx, cy);
    for (const p of conePts) fogCtx.lineTo(p.x - camera.x, p.y - camera.y);
    fogCtx.closePath();
    fogCtx.fill();
    fogCtx.globalCompositeOperation = 'source-over';
    ctx.drawImage(fogCanvas, 0, 0);
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const beamGrad = ctx.createRadialGradient(cx, cy, 10, cx, cy, coneLen * 0.9);
    if (isHunter) {
        beamGrad.addColorStop(0, 'rgba(255, 71, 87, 0.22)');
        beamGrad.addColorStop(1, 'rgba(255, 71, 87, 0)');
    } else {
        beamGrad.addColorStop(0, 'rgba(255, 244, 214, 0.20)');
        beamGrad.addColorStop(1, 'rgba(255, 244, 214, 0)');
    }
    ctx.fillStyle = beamGrad;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    for (const p of conePts) ctx.lineTo(p.x - camera.x, p.y - camera.y);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
}

function drawMinimap(myPlayer) {
    const myFloor = myPlayer.floor || 1;
    mctx.fillStyle = 'rgba(8, 12, 20, 0.92)';
    mctx.fillRect(0, 0, MINI_W, MINI_H);
    const sx = MINI_W / MAP_W, sy = MINI_H / MAP_H;
    mctx.strokeStyle = 'rgba(46, 213, 115, 0.08)';
    mctx.lineWidth = 1;
    for (let x = 0; x < MINI_W; x += 25) { mctx.beginPath(); mctx.moveTo(x, 0); mctx.lineTo(x, MINI_H); mctx.stroke(); }
    for (let y = 0; y < MINI_H; y += 25) { mctx.beginPath(); mctx.moveTo(0, y); mctx.lineTo(MINI_W, y); mctx.stroke(); }
    mctx.fillStyle = '#475569';
    for (const w of map.walls) {
        if ((w.floor || 1) === myFloor) mctx.fillRect(w.x * sx, w.y * sy, Math.max(1.5, w.w * sx), Math.max(1.5, w.h * sy));
    }
    if (map.stairs) {
        mctx.fillStyle = '#f1c40f';
        for (const st of map.stairs) {
            if ((st.floor || 1) === myFloor) mctx.fillRect(st.x * sx, st.y * sy, st.w * sx, st.h * sy);
        }
    }
    for (const g of generators) {
        if ((g.floor || 1) !== myFloor) continue;
        mctx.fillStyle = g.fixed ? '#2ed573' : '#ffa502';
        mctx.beginPath(); mctx.arc(g.x * sx + 2, g.y * sy + 2, 3, 0, Math.PI * 2); mctx.fill();
    }
    mctx.strokeStyle = 'rgba(255,255,255,0.25)'; mctx.lineWidth = 1;
    mctx.strokeRect(camera.x * sx, camera.y * sy, VIEW_W * sx, VIEW_H * sy);
    mctx.fillStyle = myPlayer.color;
    mctx.beginPath(); mctx.arc(myPlayer.x * sx, myPlayer.y * sy, 4, 0, Math.PI * 2); mctx.fill();
}

function hasLineOfSight(a, b) {
    if ((a.floor || 1) !== (b.floor || 1)) return false;
    const steps = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 10);
    for (let i = 1; i < steps; i++) {
        const t = i / steps, x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t;
        for (const w of map.walls) {
            if ((w.floor || 1) !== (a.floor || 1)) continue;
            if (x > w.x && x < w.x + w.w && y > w.y && y < w.y + w.h) return false;
        }
    }
    return true;
}

function drawCharacter(p, isMe, myPlayer, myFloor) {
    const angle = p.angle || 0;
    const isDying = p.healthState === 'dying';
    const isHooked = p.healthState === 'hooked';
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.beginPath();
    ctx.ellipse(0, 12, 16, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    if (p.role === 'maniac') {
        const pulse = 22 + Math.sin(Date.now() / 100) * 5;
        const aura = ctx.createRadialGradient(0, 0, 8, 0, 0, pulse + 12);
        aura.addColorStop(0, 'rgba(255, 71, 87, 0.45)');
        aura.addColorStop(1, 'rgba(255, 71, 87, 0)');
        ctx.fillStyle = aura;
        ctx.beginPath(); ctx.arc(0, 0, pulse + 12, 0, Math.PI * 2); ctx.fill();
    } else if (p.role === 'furry') {
        ctx.strokeStyle = 'rgba(255, 165, 2, 0.7)';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(0, 0, 19, 0, Math.PI * 2); ctx.stroke();
    } else if (myPlayer && myPlayer.role === 'student' && !isMe) {
        ctx.strokeStyle = 'rgba(46, 213, 115, 0.55)';
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(0, 0, 18, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.save();
    ctx.rotate(angle);
    if (isDying) {
        const pulse = 22 + Math.sin(Date.now() / 160) * 4;
        ctx.strokeStyle = 'rgba(255, 71, 87, 0.65)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, pulse, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#1e293b';
        ctx.strokeStyle = '#0a0d14';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(-22, -7, 14, 6, 3);
        ctx.roundRect(-20, 2, 13, 6, 3);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.roundRect(-2, -16, 6, 12, 3);
        ctx.roundRect(1, 5, 6, 12, 3);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.roundRect(-11, -9, 20, 18, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath();
        ctx.arc(13, 1, 8.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(14, -3.5); ctx.lineTo(17, -1);
        ctx.moveTo(17, -3.5); ctx.lineTo(14, -1);
        ctx.moveTo(14, 2.5); ctx.lineTo(17, 5);
        ctx.moveTo(17, 2.5); ctx.lineTo(14, 5);
        ctx.stroke();
    } else {
        ctx.fillStyle = p.role === 'maniac' ? '#b31222' : p.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, 11, 17, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#0a0d14';
        ctx.lineWidth = 2;
        ctx.stroke();
        if (p.role === 'student') {
            ctx.fillStyle = '#cbd5e1';
            ctx.fillRect(6, 9, 10, 4);
            ctx.fillStyle = '#fef08a';
            ctx.fillRect(15, 9, 2, 4);
        }
        if (p.role === 'maniac') {
            ctx.strokeStyle = '#e2e8f0';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(8, 12); ctx.lineTo(20, 10);
            ctx.moveTo(8, 15); ctx.lineTo(21, 15);
            ctx.stroke();
        }
        ctx.fillStyle = p.role === 'maniac' ? '#ff4757' : '#f8fafc';
        ctx.beginPath();
        ctx.arc(2, 0, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#0a0d14';
        ctx.lineWidth = 1.8;
        ctx.stroke();
        if (p.role === 'maniac' || p.role === 'furry') {
            ctx.fillStyle = p.role === 'maniac' ? '#ff4757' : '#ffa502';
            ctx.beginPath();
            ctx.moveTo(-2, -7); ctx.lineTo(-9, -15); ctx.lineTo(4, -9);
            ctx.moveTo(-2, 7); ctx.lineTo(-9, 15); ctx.lineTo(4, 9);
            ctx.fill();
            ctx.fillStyle = '#fff200';
            ctx.shadowColor = '#ff4757';
            ctx.shadowBlur = 8;
            ctx.beginPath();
            ctx.arc(9, -3.5, 2, 0, Math.PI * 2);
            ctx.arc(9, 3.5, 2, 0, Math.PI * 2);
            ctx.fill();
            ctx.shadowBlur = 0;
        }
    }
    ctx.restore();
    let roleBadge = '';
    if (p.role === 'maniac') roleBadge = '🐺';
    else if (p.role === 'furry') roleBadge = '🐾';
    else if (isHooked) roleBadge = '🪝';
    else if (isDying) roleBadge = '💀';
    else if (p.healthState === 'injured') roleBadge = '🩸';
    if (roleBadge) {
        ctx.font = '15px Arial';
        ctx.textAlign = 'center';
        ctx.fillText(roleBadge, 0, -34);
    }
    ctx.font = 'bold 12px "Courier New", monospace';
    ctx.textAlign = 'center';
    const label = `${p.name}${deanVisionActive && (p.floor || 1) !== myFloor ? ` [${p.floor || 1} эт.]` : ''}`;
    ctx.fillStyle = 'rgba(0,0,0,0.75)';
    const textW = ctx.measureText(label).width;
    ctx.fillRect(-textW / 2 - 4, -29, textW + 8, 15);
    ctx.fillStyle = p.role === 'maniac' ? '#ff6b81' : '#f8fafc';
    ctx.fillText(label, 0, -18);
    if (isHooked) {
        const pct = Math.max(0, p.hookTimer / 45000);
        ctx.fillStyle = 'rgba(0,0,0,0.8)'; ctx.fillRect(-24, 20, 48, 6);
        ctx.fillStyle = '#ff4757'; ctx.fillRect(-23, 21, 46 * pct, 4);
        if (p.unhookProgress > 0) {
            ctx.fillStyle = '#2ed573'; ctx.fillRect(-23, 28, 46 * (p.unhookProgress / 100), 4);
        }
    } else if (p.recoverProgress > 0) {
        ctx.fillStyle = 'rgba(0,0,0,0.8)'; ctx.fillRect(-24, 20, 48, 6);
        ctx.fillStyle = '#2ed573'; ctx.fillRect(-23, 21, 46 * (p.recoverProgress / 100), 4);
    }
    ctx.restore();
}

function draw() {
    const myPlayer = players[myId];
    const myFloor = myPlayer ? (myPlayer.floor || 1) : 1;
    ctx.fillStyle = '#07090f';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    if (!map) {
        ctx.fillStyle = '#ff4757'; ctx.font = 'bold 24px "Courier New", monospace'; ctx.textAlign = 'center';
        ctx.fillText('ПОДКЛЮЧЕНИЕ К СЕРВЕРУ ИНСТИТУТА...', VIEW_W / 2, VIEW_H / 2);
        requestAnimationFrame(draw); return;
    }
    if (myPlayer) updateCamera(myPlayer);
    const shakeX = camera.shake ? (Math.random() - 0.5) * camera.shake : 0;
    const shakeY = camera.shake ? (Math.random() - 0.5) * camera.shake : 0;
    ctx.save();
    ctx.translate(-camera.x + shakeX, -camera.y + shakeY);
    ctx.fillStyle = myFloor === 1 ? (floor1Pattern || '#141824') : (floor2Pattern || '#1a162b');
    ctx.fillRect(0, 0, MAP_W, MAP_H);
    for (const b of bloodDecals) {
        if (b.floor !== myFloor) continue;
        ctx.fillStyle = `rgba(165, 22, 22, ${b.alpha})`;
        ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
    }
    if (map.stairs) {
        for (const st of map.stairs) {
            if ((st.floor || 1) !== myFloor) continue;
            ctx.fillStyle = 'rgba(241, 196, 15, 0.12)';
            ctx.fillRect(st.x, st.y, st.w, st.h);
            ctx.strokeStyle = '#f1c40f'; ctx.lineWidth = 2;
            ctx.strokeRect(st.x, st.y, st.w, st.h);
            for (let sy = st.y + 12; sy < st.y + st.h - 8; sy += 12) {
                ctx.beginPath(); ctx.moveTo(st.x + 8, sy); ctx.lineTo(st.x + st.w - 8, sy); ctx.stroke();
            }
            ctx.fillStyle = '#f1c40f'; ctx.font = 'bold 12px "Courier New", monospace'; ctx.textAlign = 'center';
            ctx.fillText(`🪜 ${st.label}`, st.x + st.w / 2, st.y - 8);
        }
    }
    const floorWalls = map.walls.filter(w => (w.floor || 1) === myFloor);
    for (const w of floorWalls) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
        ctx.fillRect(w.x + 7, w.y + 7, w.w, w.h);
        ctx.fillStyle = myFloor === 1 ? '#263244' : '#352b4d';
        ctx.fillRect(w.x, w.y, w.w, w.h);
        ctx.fillStyle = myFloor === 1 ? '#3b4d66' : '#4e4070';
        ctx.fillRect(w.x, w.y, w.w, Math.min(5, w.h));
        ctx.strokeStyle = '#111622'; ctx.lineWidth = 1.5;
        ctx.strokeRect(w.x, w.y, w.w, w.h);
    }
    for (const h of hooks) {
        if ((h.floor || 1) !== myFloor) continue;
        const isOccupied = Boolean(h.victimId);
        if (myPlayer && myPlayer.role === 'maniac' && myPlayer.carryingId && !isOccupied) {
            ctx.strokeStyle = 'rgba(255, 71, 87, 0.85)';
            ctx.lineWidth = 3;
            ctx.beginPath(); ctx.arc(h.x, h.y, 26 + Math.sin(Date.now() / 140) * 5, 0, Math.PI * 2); ctx.stroke();
        }
        ctx.fillStyle = isOccupied ? 'rgba(255, 71, 87, 0.35)' : 'rgba(148, 163, 184, 0.25)';
        ctx.beginPath(); ctx.arc(h.x, h.y, 16, 0, Math.PI * 2); ctx.fill();
        ctx.font = '20px Arial'; ctx.textAlign = 'center';
        ctx.fillText('🪝', h.x, h.y + 7);
    }
    for (const l of lockers) {
        if ((l.floor || 1) !== myFloor) continue;
        ctx.fillStyle = 'rgba(0,0,0,0.5)';
        ctx.fillRect(l.x + 4, l.y + 4, l.w, l.h);
        ctx.fillStyle = l.occupiedBy ? '#4a3b2c' : '#334155';
        ctx.fillRect(l.x, l.y, l.w, l.h);
        ctx.strokeStyle = '#64748b'; ctx.lineWidth = 1.5;
        ctx.strokeRect(l.x, l.y, l.w, l.h);
        ctx.beginPath();
        ctx.moveTo(l.x + l.w / 2, l.y + 2);
        ctx.lineTo(l.x + l.w / 2, l.y + l.h - 2);
        ctx.stroke();
        if (myPlayer && myPlayer.role === 'student' && !myPlayer.hiding) {
            const d = Math.hypot(myPlayer.x - (l.x + l.w / 2), myPlayer.y - (l.y + l.h / 2));
            if (d < HIDE_RANGE) {
                ctx.strokeStyle = l.occupiedBy ? '#ff4757' : '#f1c40f'; ctx.lineWidth = 2;
                ctx.strokeRect(l.x - 4, l.y - 4, l.w + 8, l.h + 8);
                ctx.fillStyle = ctx.strokeStyle; ctx.font = 'bold 12px "Courier New", monospace'; ctx.textAlign = 'center';
                ctx.fillText(l.occupiedBy ? 'ЗАНЯТО' : '[Q] СПРЯТАТЬСЯ', l.x + l.w / 2, l.y - 9);
            }
        }
        if (myPlayer && myPlayer.role === 'maniac') {
            const d = Math.hypot(myPlayer.x - (l.x + l.w / 2), myPlayer.y - (l.y + l.h / 2));
            if (d < CHECK_RANGE) {
                ctx.strokeStyle = '#ff4757'; ctx.lineWidth = 2;
                ctx.strokeRect(l.x - 4, l.y - 4, l.w + 8, l.h + 8);
                ctx.fillStyle = '#ff4757'; ctx.font = 'bold 12px "Courier New", monospace'; ctx.textAlign = 'center';
                ctx.fillText('[E] ПРОВЕРИТЬ', l.x + l.w / 2, l.y - 9);
            }
        }
    }
    for (const t of traps) {
        if (t.active && (t.floor || 1) === myFloor) {
            ctx.fillStyle = 'rgba(231, 76, 60, 0.35)';
            ctx.beginPath(); ctx.arc(t.x, t.y, 18, 0, Math.PI * 2); ctx.fill();
            ctx.font = '18px Arial'; ctx.textAlign = 'center';
            ctx.fillText('🪤', t.x, t.y + 6);
        }
    }
    for (const g of generators) {
        if ((g.floor || 1) !== myFloor) continue;
        const pulse = g.fixed ? 65 : 45 + Math.sin(Date.now() / 200) * 8;
        const glow = ctx.createRadialGradient(g.x + 20, g.y + 20, 4, g.x + 20, g.y + 20, pulse);
        glow.addColorStop(0, g.fixed ? 'rgba(46, 213, 115, 0.45)' : 'rgba(255, 165, 2, 0.35)');
        glow.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = glow;
        ctx.fillRect(g.x - 45, g.y - 45, 130, 130);
        ctx.fillStyle = g.fixed ? '#16a34a' : '#d97706';
        ctx.fillRect(g.x, g.y, g.w, g.h);
        ctx.strokeStyle = g.fixed ? '#86efac' : '#fde047'; ctx.lineWidth = 2;
        ctx.strokeRect(g.x, g.y, g.w, g.h);
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(g.x + 8, g.y + 8, g.w - 16, g.h - 16);
        ctx.fillStyle = g.fixed ? '#2ed573' : '#f59e0b';
        ctx.beginPath();
        ctx.arc(g.x + g.w / 2, g.y + g.h / 2, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f8fafc'; ctx.font = 'bold 11px "Courier New", monospace'; ctx.textAlign = 'center';
        ctx.fillText(g.fixed ? '⚡ ГОТОВ' : Math.floor(g.progress) + '%', g.x + g.w / 2, g.y + g.h + 15);
        if (!g.fixed) {
            ctx.fillStyle = 'rgba(0,0,0,0.8)'; ctx.fillRect(g.x - 2, g.y - 11, g.w + 4, 6);
            ctx.fillStyle = '#2ed573'; ctx.fillRect(g.x - 1, g.y - 10, (g.w + 2) * (g.progress / 100), 4);
            if (g.progress > 0 && Math.random() < 0.35) spawnSpark(g.x + 20, g.y + 20, myFloor);
        }
    }
    for (let i = slashes.length - 1; i >= 0; i--) {
        const s = slashes[i];
        if (s.floor === myFloor) {
            const alpha = s.life / (s.maxLife || 14);
            ctx.save();
            ctx.strokeStyle = `rgba(255, 71, 87, ${alpha})`;
            ctx.shadowColor = '#ff4757';
            ctx.shadowBlur = 15;
            ctx.lineWidth = 8 * alpha;
            ctx.beginPath();
            ctx.arc(s.x, s.y, 58, s.angle - 1.15, s.angle + 1.15);
            ctx.stroke();
            ctx.restore();
        }
        s.life--;
        if (s.life <= 0) slashes.splice(i, 1);
    }
    const VIEW_RADIUS = myPlayer ? ((myPlayer.role === 'maniac' || myPlayer.role === 'furry') ? 560 : 410) : 9999;
    for (const id in players) {
        const p = players[id];
        if (p.hiding || p.offline) continue;
        const pFloor = p.floor || 1;
        const isHookedOrDying = p.role === 'student' && (p.healthState === 'hooked' || p.healthState === 'dying');
        const showThroughWalls = adminWallhack || deanVisionActive || (isHookedOrDying && pFloor === myFloor);
        if (pFloor !== myFloor && !adminWallhack && !deanVisionActive) continue;
        const d = myPlayer ? Math.hypot(p.x - myPlayer.x, p.y - myPlayer.y) : 0;
        if (id !== myId && !showThroughWalls && d > VIEW_RADIUS + 40) continue;
        if (id !== myId && !showThroughWalls && !hasLineOfSight(myPlayer, p)) continue;
        if (p.role === 'student' && (p.healthState === 'injured' || p.healthState === 'dying') && p.studentClass !== 'stealth') {
            if (Math.random() < 0.1) spawnBlood(p.x, p.y, pFloor, 1);
        }
        drawCharacter(p, id === myId, myPlayer, myFloor);
    }
    for (let i = particles.length - 1; i >= 0; i--) {
        const pt = particles[i];
        if (pt.floor === myFloor) {
            ctx.fillStyle = pt.color;
            ctx.fillRect(pt.x, pt.y, pt.size || 3, pt.size || 3);
        }
        pt.x += pt.vx; pt.y += pt.vy; pt.life--;
        if (pt.life <= 0) particles.splice(i, 1);
    }
    ctx.restore();
    if (myPlayer && gameState === 'playing' && !adminWallhack) {
        drawFogOfWar(myPlayer, floorWalls);
    }
    if (deanVisionActive && myPlayer && gameState === 'playing') {
        ctx.save();
        ctx.translate(-camera.x + shakeX, -camera.y + shakeY);
        for (const id in players) {
            const p = players[id];
            if (id === myId || p.offline || p.role === 'maniac') continue;
            const pFloor = p.floor || 1;
            const pulse = 24 + Math.sin(Date.now() / 110) * 6;
            const glow = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, pulse + 16);
            glow.addColorStop(0, 'rgba(255, 71, 87, 0.95)');
            glow.addColorStop(0.5, 'rgba(255, 165, 2, 0.55)');
            glow.addColorStop(1, 'rgba(255, 71, 87, 0)');
            ctx.fillStyle = glow;
            ctx.beginPath();
            ctx.arc(p.x, p.y, pulse + 16, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#ff4757';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.arc(p.x, p.y, 15, 0, Math.PI * 2);
            ctx.stroke();
            const statusText = p.hiding ? ' [В ШКАФУ!]' : pFloor !== myFloor ? ` [${pFloor} ЭТ.]` : '';
            const label = `👁️ ${p.name}${statusText}`;
            ctx.font = 'bold 13px "Courier New", monospace';
            ctx.textAlign = 'center';
            const textW = ctx.measureText(label).width;
            ctx.fillStyle = 'rgba(0, 0, 0, 0.85)';
            ctx.fillRect(p.x - textW / 2 - 5, p.y - 34, textW + 10, 17);
            ctx.fillStyle = p.hiding ? '#f1c40f' : '#ff6b81';
            ctx.fillText(label, p.x, p.y - 21);
        }
        ctx.restore();
    }
    if (myPlayer && myPlayer.role === 'student' && gameState === 'playing') {
        const maniac = Object.values(players).find(p => p.role === 'maniac' && !p.offline && (p.floor || 1) === myFloor);
        if (maniac) {
            const d = Math.hypot(maniac.x - myPlayer.x, maniac.y - myPlayer.y);
            if (d < 460) {
                const heartbeat = Math.pow(Math.sin(Date.now() / (100 + d * 0.25)), 4);
                const intensity = (1 - d / 460) * (0.3 + heartbeat * 0.35);
                const vig = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_W * 0.2, VIEW_W / 2, VIEW_H / 2, VIEW_W * 0.65);
                vig.addColorStop(0, 'rgba(255,0,0,0)');
                vig.addColorStop(1, `rgba(220, 20, 60, ${Math.max(0, intensity)})`);
                ctx.fillStyle = vig;
                ctx.fillRect(0, 0, VIEW_W, VIEW_H);
            }
        }
    }
    const showMinimap = myPlayer && gameState === 'playing' && myPlayer.role !== 'maniac';
    if (showMinimap) { minimap.style.display = 'block'; drawMinimap(myPlayer); } else minimap.style.display = 'none';
    if (myPlayer && gameState === 'playing') {
        ctx.fillStyle = 'rgba(10, 14, 23, 0.8)';
        ctx.fillRect(VIEW_W - 155, 15, 140, 36);
        ctx.strokeStyle = myFloor === 1 ? '#38bdf8' : '#a855f7';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(VIEW_W - 155, 15, 140, 36);
        ctx.fillStyle = '#f8fafc'; ctx.font = 'bold 14px "Courier New", monospace'; ctx.textAlign = 'center';
        ctx.fillText(`🏢 ${myFloor}-Й ЭТАЖ`, VIEW_W - 85, 38);
    }
    if (gameState === 'playing') {
        ctx.fillStyle = '#94a3b8'; ctx.font = '12px "Courier New", monospace'; ctx.textAlign = 'left';
        if (myPlayer && myPlayer.role === 'maniac') {
            ctx.fillText('ЛКМ — удар | E — поднять / крюк / шкаф | F — способность', 15, VIEW_H - 16);
        } else {
            ctx.fillText('WASD — бег | E (зажать) — чинить / спасать | Q — шкаф | Enter — чат', 15, VIEW_H - 16);
        }
        const fixedCount = generators.filter(g => g.fixed).length;
        ctx.fillStyle = fixedCount === generators.length ? '#2ed573' : '#f1c40f';
        ctx.font = 'bold 16px "Courier New", monospace';
        ctx.fillText(`⚡ ГЕНЕРАТОРЫ: ${fixedCount} / ${generators.length}`, 15, VIEW_H - 42);
        if (myPlayer && myPlayer.role === 'maniac') {
            ctx.textAlign = 'right';
            if (myPlayer.abilityCooldown > 0) {
                ctx.fillStyle = '#ff4757'; ctx.font = 'bold 15px "Courier New", monospace';
                ctx.fillText(`⏳ СПОСОБНОСТЬ [F]: ${Math.ceil(myPlayer.abilityCooldown / 1000)}с`, VIEW_W - 15, VIEW_H - 16);
            } else {
                ctx.fillStyle = '#2ed573'; ctx.font = 'bold 15px "Courier New", monospace';
                ctx.fillText('✨ СПОСОБНОСТЬ ГОТОВА [F]', VIEW_W - 15, VIEW_H - 16);
            }
        }
    }
    if (myPlayer && myPlayer.hiding) {
        ctx.fillStyle = '#2ed573'; ctx.font = 'bold 18px "Courier New", monospace'; ctx.textAlign = 'center';
        ctx.fillText('🙈 ТЫ В ШКАФЧИКЕ (НАЖМИ Q ЧТОБЫ ВЫЙТИ)', VIEW_W / 2, 75);
    }
    if (deanVisionActive) {
        ctx.fillStyle = 'rgba(255, 71, 87, 0.25)'; ctx.fillRect(0, 0, VIEW_W, 48);
        ctx.fillStyle = '#fff'; ctx.font = 'bold 18px "Courier New", monospace'; ctx.textAlign = 'center';
        ctx.fillText(`👁️ РЕНТГЕН ДЕКАНА: ${Math.ceil(deanVisionTimer / 1000)}с`, VIEW_W / 2, 32);
    }
    if (flashT > 0) {
        ctx.fillStyle = `rgba(255, 195, 18, ${Math.min(1, flashT / 35)})`;
        ctx.font = 'bold 20px "Courier New", monospace'; ctx.textAlign = 'center';
        ctx.fillText(flashMsg, VIEW_W / 2, 110);
        flashT--;
    }
    requestAnimationFrame(draw);
}

setInterval(() => {
    if (deanVisionActive) {
        deanVisionTimer -= 100;
        if (deanVisionTimer <= 0) deanVisionActive = false;
    }
}, 100);

draw();