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

let VIEW_W = window.innerWidth, VIEW_H = window.innerHeight;
canvas.width = VIEW_W; canvas.height = VIEW_H;

let MAP_W = 2400, MAP_H = 1800;
const MINI_W = 200, MINI_H = 150;
const HIDE_RANGE = 100, CHECK_RANGE = 80;

let players = {}, myId = null, map = null, generators = [], lockers = [], traps = [];
let pressed = new Set();
let gameState = 'lobby', hostId = null;
let fogCanvas = null, fogCtx = null;
const camera = { x: 0, y: 0 };
let maniacClasses = {}, studentClasses = {};
let currentMapKey = 'campus';
let deanVisionActive = false, deanVisionTimer = 0;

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
    generators = d.map.generators; lockers = d.map.lockers;
    players = d.players; gameState = d.gameState; hostId = d.hostId;
    maniacClasses = d.maniacClasses; studentClasses = d.studentClasses; currentMapKey = d.map.key;
    updateRole();
    if (gameState === 'lobby') showLobby(); else lobby.style.display = 'none';
    setTimeout(() => canvas.focus(), 100);
});
socket.on('newPlayer', p => { players[p.id] = p; updateLobby(); });
socket.on('playerDisconnected', id => { delete players[id]; updateLobby(); });
socket.on('state', d => { players = d.players; generators = d.generators; traps = d.traps || []; });
socket.on('lobbyUpdate', d => { players = d.players; hostId = d.hostId; currentMapKey = d.mapKey; updateLobby(); });
socket.on('mapChanged', d => { map = d.map; MAP_W = map.w; MAP_H = map.h; generators = d.map.generators; lockers = d.map.lockers; currentMapKey = d.mapKey; updateLobby(); });
socket.on('playerHide', d => { if (players[d.id]) players[d.id].hiding = true; });
socket.on('playerUnhide', d => { if (players[d.id]) players[d.id].hiding = false; });
socket.on('lockerFound', d => flash(`🔍 Маньяк нашёл ${d.name} в шкафу!`));
socket.on('lockerBusy', () => flash('⚠️ Шкафчик занят!'));
socket.on('noLockerNearby', () => flash('⚠️ Нет шкафчика рядом!'));
socket.on('trapPlaced', d => { traps.push({ x: d.x, y: d.y, active: true }); });
socket.on('trapTriggered', d => flash(`⚠️ ${players[d.id]?.name || 'Кто-то'} попал в ловушку!`));
socket.on('deanVision', d => { deanVisionActive = true; deanVisionTimer = d.duration; });
socket.on('abilityUsed', d => flash(`✨ ${d.name}`));
socket.on('gameStart', d => { players = d.players; generators = d.generators; traps = d.traps || []; gameState = 'playing'; lobby.style.display = 'none'; overlay.style.display = 'none'; updateRole(); setTimeout(() => canvas.focus(), 50); });
socket.on('converted', d => flash(`${d.name} → фурри! 🐾`));
socket.on('gameOver', d => {
    gameState = 'gameover'; overlay.style.display = 'flex'; let secs = 10;
    const render = () => overlay.innerHTML = `<div>${d.winner === 'survivors' ? '🎉 СБЕЖАЛИ!' : '💀 ФУРРИ ПОБЕДИЛ!'}</div><div style="font-size:24px; margin-top:30px; color:#f1c40f;">Возврат в лобби через ${secs} сек...</div>`;
    render();
    if (window.countdownInt) clearInterval(window.countdownInt);
    window.countdownInt = setInterval(() => { secs--; if (secs <= 0) { clearInterval(window.countdownInt); window.countdownInt = null; } else render(); }, 1000);
});
socket.on('backToLobby', d => { players = d.players; hostId = d.hostId; currentMapKey = d.mapKey; gameState = 'lobby'; overlay.style.display = 'none'; deanVisionActive = false; showLobby(); });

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
canvas.addEventListener('keydown', e => handleKey(e, true));
canvas.addEventListener('keyup', e => handleKey(e, false));
window.addEventListener('keydown', e => handleKey(e, true));
window.addEventListener('keyup', e => handleKey(e, false));
canvas.addEventListener('blur', () => { pressed.forEach(k => socket.emit('keyUp', k)); pressed.clear(); });
canvas.addEventListener('click', () => canvas.focus());

function showLobby() { lobby.style.display = 'block'; updateMapSelect(); updateLobby(); }

function updateMapSelect() {
    mapSelect.innerHTML = '';
    const maps = { campus: '🏛️ Институт МИТУ-МАСИ', test: '🧪 Тестовая карта' };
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
        row.style.background = p.role === 'maniac' ? '#4a1a1a' : p.role === 'furry' ? '#4a3a1a' : '#2c3e50';
        let html = `<div><span class="name" style="color:${p.color}">${p.name}${isMe ? ' (ты)' : ''}${p.isHost ? ' 👑' : ''}</span>
            <span class="role">${p.role === 'maniac' ? '🐺 МАНЬЯК' : p.role === 'furry' ? '🐾 ФУРРИ' : '🎒 Студент'}</span></div><div>`;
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
            html += `<button class="blue" onclick="setRole('${id}','maniac')">🐺 Маньяк</button>
                     <button onclick="setRole('${id}','student')">🎒 Студент</button>`;
        }
        html += '</div>';
        row.innerHTML = html;
        playerList.appendChild(row);
    }
    startBtn.style.display = iAmHost ? 'inline-block' : 'none';
    hostHint.innerText = !hostId ? 'Кто-то должен стать хостом' : iAmHost ? 'Ты хост — назначь роли, выбери карту и начни игру' : 'Ждём хоста...';
    updateMapSelect();
}
window.becomeHost = () => socket.emit('becomeHost');
window.setRole = (targetId, role) => socket.emit('assignRole', { targetId, role });
window.setManiacClass = (targetId, maniacClass) => socket.emit('setManiacClass', { targetId, maniacClass });
window.setStudentClass = (studentClass) => socket.emit('setStudentClass', { studentClass });
startBtn.addEventListener('click', () => socket.emit('startGame'));

function updateRole() {
    const p = players[myId]; if (!p) return;
    let label = { maniac: '🐺 Маньяк', student: '🎒 Студент', furry: '🐾 Фурри' }[p.role];
    if (p.role === 'maniac' && maniacClasses[p.maniacClass]) label += ' (' + maniacClasses[p.maniacClass].name + ')';
    if (p.role === 'student' && studentClasses[p.studentClass]) label += ' (' + studentClasses[p.studentClass].name + ')';
    roleDisplay.innerText = `${p.name} | ${label}`;
    roleDisplay.style.color = p.role === 'maniac' ? '#e74c3c' : p.role === 'furry' ? '#e67e22' : '#2ecc71';
}

let flashMsg = '', flashT = 0;
function flash(m) { flashMsg = m; flashT = 120; }

function updateCamera(player) {
    camera.x = Math.max(0, Math.min(MAP_W - VIEW_W, player.x - VIEW_W / 2));
    camera.y = Math.max(0, Math.min(MAP_H - VIEW_H, player.y - VIEW_H / 2));
}

function drawMinimap(myPlayer) {
    mctx.fillStyle = '#1a1a1a'; mctx.fillRect(0, 0, MINI_W, MINI_H);
    const sx = MINI_W / MAP_W, sy = MINI_H / MAP_H;
    mctx.fillStyle = '#34495e';
    for (const w of map.walls) mctx.fillRect(w.x * sx, w.y * sy, Math.max(1, w.w * sx), Math.max(1, w.h * sy));
    mctx.fillStyle = '#e74c3c';
    for (const t of traps) if (t.active) mctx.fillRect(t.x * sx - 2, t.y * sy - 2, 4, 4);
    mctx.strokeStyle = '#fff'; mctx.lineWidth = 1;
    mctx.strokeRect(camera.x * sx, camera.y * sy, VIEW_W * sx, VIEW_H * sy);
    mctx.fillStyle = myPlayer.color;
    mctx.beginPath(); mctx.arc(myPlayer.x * sx, myPlayer.y * sy, 4, 0, Math.PI * 2); mctx.fill();
}

function drawFogOfWar(myPlayer) {
    const VIEW_RADIUS = myPlayer.role === 'maniac' ? 380 : 180;
    if (!fogCanvas) { fogCanvas = document.createElement('canvas'); fogCanvas.width = VIEW_W; fogCanvas.height = VIEW_H; fogCtx = fogCanvas.getContext('2d'); }
    fogCtx.fillStyle = '#000'; fogCtx.fillRect(0, 0, VIEW_W, VIEW_H);
    fogCtx.globalCompositeOperation = 'destination-out';
    const cx = myPlayer.x - camera.x, cy = myPlayer.y - camera.y;
    const grad = fogCtx.createRadialGradient(cx, cy, VIEW_RADIUS * 0.3, cx, cy, VIEW_RADIUS);
    grad.addColorStop(0, 'rgba(255,255,255,1)'); grad.addColorStop(0.7, 'rgba(255,255,255,0.9)'); grad.addColorStop(1, 'rgba(255,255,255,0)');
    fogCtx.fillStyle = grad; fogCtx.beginPath(); fogCtx.arc(cx, cy, VIEW_RADIUS, 0, Math.PI * 2); fogCtx.fill();
    fogCtx.globalCompositeOperation = 'source-over';
    ctx.drawImage(fogCanvas, 0, 0);
}

function hasLineOfSight(a, b) {
    const steps = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 10);
    for (let i = 1; i < steps; i++) {
        const t = i / steps, x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t;
        for (const w of map.walls) if (x > w.x && x < w.x + w.w && y > w.y && y < w.y + w.h) return false;
    }
    return true;
}

function draw() {
    ctx.fillStyle = '#22283a'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    if (!map) { ctx.fillStyle = '#fff'; ctx.font = 'bold 32px Courier New'; ctx.textAlign = 'center'; ctx.fillText('Ожидание...', VIEW_W / 2, VIEW_H / 2); requestAnimationFrame(draw); return; }
    const myPlayer = players[myId];
    if (myPlayer) updateCamera(myPlayer);

    ctx.save(); ctx.translate(-camera.x, -camera.y);
    ctx.strokeStyle = '#2c3350'; ctx.lineWidth = 1;
    for (let x = 0; x < MAP_W; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, MAP_H); ctx.stroke(); }
    for (let y = 0; y < MAP_H; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(MAP_W, y); ctx.stroke(); }
    for (const w of map.walls) { ctx.fillStyle = '#34495e'; ctx.fillRect(w.x, w.y, w.w, w.h); }

    for (const l of lockers) {
        ctx.fillStyle = l.occupiedBy ? '#5d4e37' : '#7f8c8d'; ctx.fillRect(l.x, l.y, l.w, l.h);
        ctx.fillStyle = l.occupiedBy ? '#8b7355' : '#95a5a6'; ctx.fillRect(l.x + 2, l.y + 2, l.w - 4, l.h - 4);
        if (myPlayer && myPlayer.role === 'student' && !myPlayer.hiding) {
            const d = Math.hypot(myPlayer.x - (l.x + l.w/2), myPlayer.y - (l.y + l.h/2));
            if (d < HIDE_RANGE) {
                ctx.strokeStyle = l.occupiedBy ? '#e74c3c' : '#f1c40f'; ctx.lineWidth = 3; ctx.strokeRect(l.x - 3, l.y - 3, l.w + 6, l.h + 6);
                ctx.fillStyle = ctx.strokeStyle; ctx.font = 'bold 16px Courier New'; ctx.textAlign = 'center'; ctx.fillText(l.occupiedBy ? '✗' : 'Q', l.x + l.w/2, l.y - 10);
            }
        }
        if (myPlayer && myPlayer.role === 'maniac') {
            const d = Math.hypot(myPlayer.x - (l.x + l.w/2), myPlayer.y - (l.y + l.h/2));
            if (d < CHECK_RANGE) {
                ctx.strokeStyle = '#e74c3c'; ctx.lineWidth = 3; ctx.strokeRect(l.x - 3, l.y - 3, l.w + 6, l.h + 6);
                ctx.fillStyle = '#e74c3c'; ctx.font = 'bold 16px Courier New'; ctx.textAlign = 'center'; ctx.fillText('E', l.x + l.w/2, l.y - 10);
            }
        }
    }

    for (const t of traps) if (t.active) { ctx.fillStyle = '#e74c3c'; ctx.beginPath(); ctx.arc(t.x, t.y, 12, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#fff'; ctx.font = 'bold 14px Courier New'; ctx.textAlign = 'center'; ctx.fillText('⚠', t.x, t.y + 5); }

    for (const g of generators) {
        ctx.fillStyle = g.fixed ? '#27ae60' : '#f39c12'; ctx.fillRect(g.x, g.y, g.w, g.h);
        ctx.fillStyle = '#fff'; ctx.font = '12px Courier New'; ctx.textAlign = 'center'; ctx.fillText(g.fixed ? '✔' : Math.floor(g.progress) + '%', g.x + g.w / 2, g.y + g.h + 16);
        if (!g.fixed) { ctx.fillStyle = '#000'; ctx.fillRect(g.x, g.y - 10, g.w, 5); ctx.fillStyle = '#2ecc71'; ctx.fillRect(g.x, g.y - 10, g.w * g.progress / 100, 5); }
    }

    const VIEW_RADIUS = myPlayer ? (myPlayer.role === 'maniac' ? 380 : 180) : 9999;
    for (const id in players) {
        const p = players[id]; if (p.hiding) continue;
        const d = myPlayer ? Math.hypot(p.x - myPlayer.x, p.y - myPlayer.y) : 0;
        if (id !== myId && d > VIEW_RADIUS + 30) continue;
        if (id !== myId && !hasLineOfSight(myPlayer, p) && !deanVisionActive) continue;
        ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.beginPath(); ctx.ellipse(p.x, p.y + 14, 14, 7, 0, 0, 7); ctx.fill();
        ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, 14, 0, 7); ctx.fill();
        if (p.role === 'maniac') { ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.stroke(); }
        ctx.fillStyle = '#fff'; ctx.font = '13px Courier New'; ctx.textAlign = 'center'; ctx.fillText(p.name, p.x, p.y - 22);
        if (id === myId) { ctx.strokeStyle = '#fff'; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.arc(p.x, p.y, 18, 0, 7); ctx.stroke(); ctx.setLineDash([]); }
    }
    ctx.restore();

    if (myPlayer && gameState === 'playing') drawFogOfWar(myPlayer);

    const showMinimap = myPlayer && gameState === 'playing' && myPlayer.role !== 'maniac';
    if (showMinimap) { minimap.style.display = 'block'; drawMinimap(myPlayer); } else minimap.style.display = 'none';

    ctx.fillStyle = '#f1c40f'; ctx.font = '14px Courier New'; ctx.textAlign = 'left';
    ctx.fillText('WASD — движение', 15, VIEW_H - 70);
    ctx.fillText('E — чинить / проверить шкаф', 15, VIEW_H - 50);
    ctx.fillText('Q — прятаться / выйти', 15, VIEW_H - 30);
    ctx.fillText('F — способность маньяка', 15, VIEW_H - 10);
    ctx.fillStyle = '#2ecc71'; ctx.font = 'bold 16px Courier New';
    ctx.fillText(`Генераторы: ${generators.filter(g => g.fixed).length}/${generators.length}`, 15, VIEW_H - 95);

    if (myPlayer && myPlayer.role === 'maniac') {
        ctx.textAlign = 'right';
        if (myPlayer.abilityCooldown > 0) { ctx.fillStyle = '#e74c3c'; ctx.font = 'bold 16px Courier New'; ctx.fillText(`Способность: ${Math.ceil(myPlayer.abilityCooldown / 1000)}с`, VIEW_W - 15, VIEW_H - 10); }
        else { ctx.fillStyle = '#2ecc71'; ctx.font = 'bold 16px Courier New'; ctx.fillText('Способность готова [F]', VIEW_W - 15, VIEW_H - 10); }
    }

    if (myPlayer && myPlayer.hiding) { ctx.fillStyle = '#2ecc71'; ctx.font = 'bold 20px Courier New'; ctx.textAlign = 'center'; ctx.fillText('🙈 ТЫ СПРЯТАЛСЯ (Q — выйти)', VIEW_W / 2, 70); }
    if (deanVisionActive) { ctx.fillStyle = 'rgba(231,76,60,0.3)'; ctx.fillRect(0, 0, VIEW_W, 50); ctx.fillStyle = '#fff'; ctx.font = 'bold 20px Courier New'; ctx.textAlign = 'center'; ctx.fillText(`👁️ РЕНТГЕН ДЕКАНА: ${Math.ceil(deanVisionTimer / 1000)}с`, VIEW_W / 2, 35); }
    if (flashT > 0) { ctx.fillStyle = `rgba(230,126,34,${flashT / 120})`; ctx.font = 'bold 28px Courier New'; ctx.textAlign = 'center'; ctx.fillText(flashMsg, VIEW_W / 2, 100); flashT--; }

    requestAnimationFrame(draw);
}

setInterval(() => { if (deanVisionActive) { deanVisionTimer -= 100; if (deanVisionTimer <= 0) deanVisionActive = false; } }, 100);
draw();