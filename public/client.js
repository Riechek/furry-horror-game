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
const camera = { x: 0, y: 0 };
let maniacClasses = {}, studentClasses = {};
let currentMapKey = 'campus';
let deanVisionActive = false, deanVisionTimer = 0;

let particles = [];
let bloodDecals = [];
let slashes = [];
let mousePos = { x: VIEW_W / 2, y: VIEW_H / 2 };
let chatHistory = [];
const CHAT_RADIUS = 300;
const CHAT_MESSAGE_LIFETIME = 8000;

window.addEventListener('resize', () => {
    VIEW_W = window.innerWidth; VIEW_H = window.innerHeight;
    canvas.width = VIEW_W; canvas.height = VIEW_H;
    if (fogCanvas) { fogCanvas.width = VIEW_W; fogCanvas.height = VIEW_H; fogCtx = fogCanvas.getContext('2d'); }
});

const CODE_TO_KEY = {
    'KeyW': 'w', 'KeyA': 'a', 'KeyS': 's', 'KeyD': 'd',
    'ArrowUp': 'arrowup', 'ArrowDown': 'arrowdown', 'ArrowLeft': 'arrowleft', 'ArrowRight': 'arrowright',
    'KeyE': 'e', 'KeyQ': 'q', 'KeyF': 'f', 'KeyT': 't'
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
socket.on('lockerFound', d => flash(`🔍 Маньяк вытащил ${d.name} из шкафа!`));
socket.on('lockerBusy', () => flash('⚠️ Шкафчик занят!'));
socket.on('noLockerNearby', () => flash('⚠️ Нет шкафчика рядом!'));
socket.on('trapPlaced', d => { traps.push(d); });
socket.on('trapTriggered', d => flash(`⚠️ ${players[d.id]?.name || 'Студент'} попал в капкан!`));
socket.on('deanVision', d => { deanVisionActive = true; deanVisionTimer = d.duration; });
socket.on('abilityUsed', d => flash(`✨ ${d.name}`));
socket.on('floorChanged', d => flash(`🪜 Переход на ${d.floor}-й этаж`));

socket.on('maniacSlash', d => {
    slashes.push({ x: d.x, y: d.y, floor: d.floor, angle: d.angle, life: 12 });
});
socket.on('playerHit', d => {
    spawnBlood(d.x, d.y, d.floor, 18);
    if (d.state === 'injured') flash(`🩸 ${players[d.id]?.name || 'Студент'} ранен и ускорился!`);
    if (d.state === 'dying') flash(`💀 ${players[d.id]?.name || 'Студент'} при смерти!`);
});
socket.on('playerCarried', d => flash(`🐺 Маньяк несёт ${d.name} на крюк!`));
socket.on('playerHooked', d => flash(`🪝 ${d.name} повешен на крюк (${d.hookCount}/3)!`));
socket.on('playerUnhooked', d => flash(`❤️ ${d.rescuer} снял ${d.name} с крюка!`));
socket.on('playerHealed', d => flash(`🩹 ${d.name} вылечен!`));
socket.on('genFixed', d => flash(`⚡ Починено: ${d.name}!`));
socket.on('converted', d => flash(`🐾 ${d.name} обратился в фурри!`));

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
    const render = () => overlay.innerHTML = `<div>${d.winner === 'survivors' ? '🎉 СТУДЕНТЫ СБЕЖАЛИ!' : '💀 ВСЕ ОБРАЩЕНЫ В ФУРРИ!'}</div><div style="font-size:24px; margin-top:30px; color:#f1c40f;">Возврат в лобби через ${secs} сек...</div>`;
    render();
    if (window.countdownInt) clearInterval(window.countdownInt);
    window.countdownInt = setInterval(() => { secs--; if (secs <= 0) { clearInterval(window.countdownInt); window.countdownInt = null; } else render(); }, 1000);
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
        return `<div style="opacity: ${opacity}; margin: 2px 0; font-size: 13px; color: ${m.color}; text-shadow: 1px 1px 2px black, -1px -1px 2px black;"><b>${m.name}${me}</b>: ${escapeHtml(m.text)}</div>`;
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
    if (document.activeElement === chatInput) {
        if (e.code === 'Enter' && isDown) {
            const text = chatInput.value.trim();
            if (text) {
                socket.emit('chatMessage', { text });
                chatInput.value = '';
            }
            chatInput.style.display = 'none';
            canvas.focus();
        } else if (e.code === 'Escape' && isDown) {
            chatInput.value = '';
            chatInput.style.display = 'none';
            canvas.focus();
        }
        return;
    }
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
    // Если чат открыт — Enter отправляет, Escape закрывает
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
    
    // Если чат закрыт — Enter открывает его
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
    hostHint.innerText = !hostId ? 'Нет хоста' : iAmHost ? 'Ты хост — настрой роли и жми Старт' : 'Ждём хоста...';
    updateMapSelect();
}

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
    roleDisplay.style.color = p.role === 'maniac' ? '#ff4757' : p.role === 'furry' ? '#ffa502' : '#2ed573';
}

let flashMsg = '', flashT = 0;
function flash(m) { flashMsg = m; flashT = 130; }

function spawnBlood(x, y, floor, count = 8) {
    for (let i = 0; i < count; i++) {
        bloodDecals.push({
            x: x + (Math.random() - 0.5) * 26,
            y: y + (Math.random() - 0.5) * 26,
            r: 2 + Math.random() * 4,
            floor,
            alpha: 0.85
        });
    }
    if (bloodDecals.length > 250) bloodDecals.splice(0, 30);
}

function spawnSpark(x, y, floor) {
    particles.push({
        x, y, floor,
        vx: (Math.random() - 0.5) * 4,
        vy: (Math.random() - 0.5) * 4,
        life: 18,
        color: '#feca57'
    });
}

function updateCamera(player) {
    camera.x = Math.max(0, Math.min(MAP_W - VIEW_W, player.x - VIEW_W / 2));
    camera.y = Math.max(0, Math.min(MAP_H - VIEW_H, player.y - VIEW_H / 2));
}

function drawMinimap(myPlayer) {
    const myFloor = myPlayer.floor || 1;
    mctx.fillStyle = '#0f131f'; mctx.fillRect(0, 0, MINI_W, MINI_H);
    const sx = MINI_W / MAP_W, sy = MINI_H / MAP_H;
    mctx.fillStyle = '#485460';
    for (const w of map.walls) {
        if ((w.floor || 1) === myFloor) mctx.fillRect(w.x * sx, w.y * sy, Math.max(1, w.w * sx), Math.max(1, w.h * sy));
    }
    if (map.stairs) {
        mctx.fillStyle = '#f1c40f';
        for (const st of map.stairs) {
            if ((st.floor || 1) === myFloor) mctx.fillRect(st.x * sx, st.y * sy, st.w * sx, st.h * sy);
        }
    }
    for (const g of generators) {
        if ((g.floor || 1) !== myFloor) continue;
        mctx.fillStyle = g.fixed ? '#2ecc71' : '#f39c12';
        mctx.fillRect(g.x * sx - 2, g.y * sy - 2, 4, 4);
    }
    mctx.strokeStyle = 'rgba(255,255,255,0.4)'; mctx.lineWidth = 1;
    mctx.strokeRect(camera.x * sx, camera.y * sy, VIEW_W * sx, VIEW_H * sy);
    mctx.fillStyle = myPlayer.color;
    mctx.beginPath(); mctx.arc(myPlayer.x * sx, myPlayer.y * sy, 4, 0, Math.PI * 2); mctx.fill();
}

function drawFogOfWar(myPlayer) {
    const isHunter = myPlayer.role === 'maniac' || myPlayer.role === 'furry';
    const baseRadius = isHunter ? 320 : 175;
    const coneLen = isHunter ? 520 : 340;
    if (!fogCanvas) {
        fogCanvas = document.createElement('canvas');
        fogCanvas.width = VIEW_W; fogCanvas.height = VIEW_H;
        fogCtx = fogCanvas.getContext('2d');
    }
    fogCtx.globalCompositeOperation = 'source-over';
    fogCtx.fillStyle = 'rgba(6, 8, 15, 0.94)';
    fogCtx.fillRect(0, 0, VIEW_W, VIEW_H);
    fogCtx.globalCompositeOperation = 'destination-out';
    const cx = myPlayer.x - camera.x, cy = myPlayer.y - camera.y;
    const angle = myPlayer.angle || 0;
    const grad = fogCtx.createRadialGradient(cx, cy, baseRadius * 0.25, cx, cy, baseRadius);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.7, 'rgba(255,255,255,0.85)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    fogCtx.fillStyle = grad;
    fogCtx.beginPath(); fogCtx.arc(cx, cy, baseRadius, 0, Math.PI * 2); fogCtx.fill();
    const coneGrad = fogCtx.createRadialGradient(cx, cy, 20, cx, cy, coneLen);
    coneGrad.addColorStop(0, 'rgba(255,255,255,0.95)');
    coneGrad.addColorStop(0.75, 'rgba(255,255,255,0.5)');
    coneGrad.addColorStop(1, 'rgba(255,255,255,0)');
    fogCtx.fillStyle = coneGrad;
    fogCtx.beginPath();
    fogCtx.moveTo(cx, cy);
    fogCtx.arc(cx, cy, coneLen, angle - 0.55, angle + 0.55);
    fogCtx.closePath();
    fogCtx.fill();
    fogCtx.globalCompositeOperation = 'source-over';
    ctx.drawImage(fogCanvas, 0, 0);
}

function hasLineOfSight(a, b) {
    if ((a.floor || 1) !== (b.floor || 1)) return false;
    const steps = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 12);
    for (let i = 1; i < steps; i++) {
        const t = i / steps, x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t;
        for (const w of map.walls) {
            if ((w.floor || 1) !== (a.floor || 1)) continue;
            if (x > w.x && x < w.x + w.w && y > w.y && y < w.y + w.h) return false;
        }
    }
    return true;
}

function draw() {
    const myPlayer = players[myId];
    const myFloor = myPlayer ? (myPlayer.floor || 1) : 1;
    ctx.fillStyle = myFloor === 1 ? '#181c28' : '#1e1b2e';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    if (!map) {
        ctx.fillStyle = '#fff'; ctx.font = 'bold 32px Courier New'; ctx.textAlign = 'center';
        ctx.fillText('Подключение к серверу...', VIEW_W / 2, VIEW_H / 2);
        requestAnimationFrame(draw); return;
    }
    if (myPlayer) updateCamera(myPlayer);
    ctx.save();
    ctx.translate(-camera.x, -camera.y);
    ctx.strokeStyle = myFloor === 1 ? '#22283a' : '#2b2640';
    ctx.lineWidth = 1;
    for (let x = 0; x < MAP_W; x += 50) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, MAP_H); ctx.stroke(); }
    for (let y = 0; y < MAP_H; y += 50) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(MAP_W, y); ctx.stroke(); }
    for (const b of bloodDecals) {
        if (b.floor !== myFloor) continue;
        ctx.fillStyle = `rgba(192, 57, 43, ${b.alpha})`;
        ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
    }
    if (map.stairs) {
        for (const st of map.stairs) {
            if ((st.floor || 1) !== myFloor) continue;
            ctx.fillStyle = 'rgba(241, 196, 15, 0.18)';
            ctx.fillRect(st.x, st.y, st.w, st.h);
            ctx.strokeStyle = '#f1c40f'; ctx.lineWidth = 2;
            ctx.strokeRect(st.x, st.y, st.w, st.h);
            for (let sy = st.y + 12; sy < st.y + st.h - 8; sy += 12) {
                ctx.beginPath(); ctx.moveTo(st.x + 8, sy); ctx.lineTo(st.x + st.w - 8, sy); ctx.stroke();
            }
            ctx.fillStyle = '#f1c40f'; ctx.font = 'bold 13px Courier New'; ctx.textAlign = 'center';
            ctx.fillText(`🪜 ${st.label}`, st.x + st.w / 2, st.y - 8);
        }
    }
    for (const w of map.walls) {
        if ((w.floor || 1) !== myFloor) continue;
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.fillRect(w.x + 5, w.y + 5, w.w, w.h);
        ctx.fillStyle = myFloor === 1 ? '#34495e' : '#4a3f6b';
        ctx.fillRect(w.x, w.y, w.w, w.h);
        ctx.strokeStyle = '#576574'; ctx.lineWidth = 1;
        ctx.strokeRect(w.x, w.y, w.w, w.h);
    }
    for (const h of hooks) {
        if ((h.floor || 1) !== myFloor) continue;
        const isOccupied = Boolean(h.victimId);
        if (myPlayer && myPlayer.role === 'maniac' && myPlayer.carryingId && !isOccupied) {
            ctx.strokeStyle = 'rgba(255, 71, 87, 0.8)';
            ctx.lineWidth = 3;
            ctx.beginPath(); ctx.arc(h.x, h.y, 26 + Math.sin(Date.now() / 150) * 4, 0, Math.PI * 2); ctx.stroke();
        }
        ctx.fillStyle = isOccupied ? '#ff4757' : '#a4b0be';
        ctx.beginPath(); ctx.arc(h.x, h.y, 12, 0, Math.PI * 2); ctx.fill();
        ctx.font = '20px Arial'; ctx.textAlign = 'center';
        ctx.fillText('🪝', h.x, h.y + 7);
    }
    for (const l of lockers) {
        if ((l.floor || 1) !== myFloor) continue;
        ctx.fillStyle = l.occupiedBy ? '#5d4e37' : '#57606f'; ctx.fillRect(l.x, l.y, l.w, l.h);
        ctx.fillStyle = l.occupiedBy ? '#8b7355' : '#747d8c'; ctx.fillRect(l.x + 3, l.y + 3, l.w - 6, l.h - 6);
        if (myPlayer && myPlayer.role === 'student' && !myPlayer.hiding) {
            const d = Math.hypot(myPlayer.x - (l.x + l.w / 2), myPlayer.y - (l.y + l.h / 2));
            if (d < HIDE_RANGE) {
                ctx.strokeStyle = l.occupiedBy ? '#e74c3c' : '#f1c40f'; ctx.lineWidth = 2; ctx.strokeRect(l.x - 3, l.y - 3, l.w + 6, l.h + 6);
                ctx.fillStyle = ctx.strokeStyle; ctx.font = 'bold 14px Courier New'; ctx.textAlign = 'center';
                ctx.fillText(l.occupiedBy ? 'Занято' : '[Q] Спрятаться', l.x + l.w / 2, l.y - 8);
            }
        }
        if (myPlayer && myPlayer.role === 'maniac') {
            const d = Math.hypot(myPlayer.x - (l.x + l.w / 2), myPlayer.y - (l.y + l.h / 2));
            if (d < CHECK_RANGE) {
                ctx.strokeStyle = '#ff4757'; ctx.lineWidth = 2; ctx.strokeRect(l.x - 3, l.y - 3, l.w + 6, l.h + 6);
                ctx.fillStyle = '#ff4757'; ctx.font = 'bold 14px Courier New'; ctx.textAlign = 'center';
                ctx.fillText('[E] Проверить', l.x + l.w / 2, l.y - 8);
            }
        }
    }
    for (const t of traps) {
        if (t.active && (t.floor || 1) === myFloor) {
            ctx.fillStyle = 'rgba(231, 76, 60, 0.85)';
            ctx.beginPath(); ctx.arc(t.x, t.y, 13, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#fff'; ctx.font = 'bold 14px Arial'; ctx.textAlign = 'center';
            ctx.fillText('🪤', t.x, t.y + 5);
        }
    }
    for (const g of generators) {
        if ((g.floor || 1) !== myFloor) continue;
        const glow = ctx.createRadialGradient(g.x + 20, g.y + 20, 5, g.x + 20, g.y + 20, 48);
        glow.addColorStop(0, g.fixed ? 'rgba(46, 204, 113, 0.35)' : 'rgba(243, 156, 18, 0.3)');
        glow.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = glow;
        ctx.fillRect(g.x - 28, g.y - 28, 96, 96);
        ctx.fillStyle = g.fixed ? '#27ae60' : '#e67e22';
        ctx.fillRect(g.x, g.y, g.w, g.h);
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5;
        ctx.strokeRect(g.x, g.y, g.w, g.h);
        ctx.fillStyle = '#fff'; ctx.font = 'bold 12px Courier New'; ctx.textAlign = 'center';
        ctx.fillText(g.fixed ? '⚡ ГОТОВ' : Math.floor(g.progress) + '%', g.x + g.w / 2, g.y + g.h + 16);
        if (!g.fixed) {
            ctx.fillStyle = '#000'; ctx.fillRect(g.x, g.y - 10, g.w, 6);
            ctx.fillStyle = '#2ecc71'; ctx.fillRect(g.x, g.y - 10, g.w * g.progress / 100, 6);
            if (g.progress > 0 && Math.random() < 0.25) spawnSpark(g.x + 20, g.y + 20, myFloor);
        }
    }
    for (let i = slashes.length - 1; i >= 0; i--) {
        const s = slashes[i];
        if (s.floor === myFloor) {
            ctx.strokeStyle = `rgba(255, 71, 87, ${s.life / 12})`;
            ctx.lineWidth = 6;
            ctx.beginPath();
            ctx.arc(s.x, s.y, 55, s.angle - 1.1, s.angle + 1.1);
            ctx.stroke();
        }
        s.life--;
        if (s.life <= 0) slashes.splice(i, 1);
    }
    const VIEW_RADIUS = myPlayer ? ((myPlayer.role === 'maniac' || myPlayer.role === 'furry') ? 450 : 280) : 9999;
    for (const id in players) {
        const p = players[id];
        if (p.hiding || p.offline) continue;
        const pFloor = p.floor || 1;
        const isHookedOrDying = p.role === 'student' && (p.healthState === 'hooked' || p.healthState === 'dying');
        const showThroughWalls = deanVisionActive || (isHookedOrDying && pFloor === myFloor);
        if (pFloor !== myFloor && !deanVisionActive) continue;
        const d = myPlayer ? Math.hypot(p.x - myPlayer.x, p.y - myPlayer.y) : 0;
        if (id !== myId && !showThroughWalls && d > VIEW_RADIUS + 40) continue;
        if (id !== myId && !showThroughWalls && !hasLineOfSight(myPlayer, p)) continue;
        if (p.role === 'student' && (p.healthState === 'injured' || p.healthState === 'dying') && p.studentClass !== 'stealth') {
            if (Math.random() < 0.08) spawnBlood(p.x, p.y, pFloor, 1);
        }
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.beginPath(); ctx.ellipse(p.x, p.y + 14, 15, 7, 0, 0, Math.PI * 2); ctx.fill();
        if (p.role === 'maniac') {
            const pulse = 20 + Math.sin(Date.now() / 120) * 4;
            ctx.strokeStyle = 'rgba(255, 71, 87, 0.85)';
            ctx.lineWidth = 3;
            ctx.beginPath(); ctx.arc(p.x, p.y, pulse, 0, Math.PI * 2); ctx.stroke();
        } else if (p.role === 'furry') {
            ctx.strokeStyle = '#ffa502';
            ctx.lineWidth = 2.5;
            ctx.beginPath(); ctx.arc(p.x, p.y, 18, 0, Math.PI * 2); ctx.stroke();
        } else if (myPlayer && myPlayer.role === 'student' && id !== myId) {
            ctx.strokeStyle = 'rgba(46, 213, 115, 0.7)';
            ctx.lineWidth = 2;
            ctx.beginPath(); ctx.arc(p.x, p.y, 17, 0, Math.PI * 2); ctx.stroke();
        }
        ctx.fillStyle = p.role === 'maniac' ? '#ff4757' : p.color;
        ctx.beginPath();
        if (p.healthState === 'dying') ctx.ellipse(p.x, p.y + 5, 16, 10, 0, 0, Math.PI * 2);
        else ctx.arc(p.x, p.y, 14, 0, Math.PI * 2);
        ctx.fill();
        let roleBadge = '🎒';
        if (p.role === 'maniac') roleBadge = '😈🐺';
        else if (p.role === 'furry') roleBadge = '🐾';
        else if (p.healthState === 'hooked') roleBadge = '🪝';
        else if (p.healthState === 'dying') roleBadge = '💀';
        else if (p.healthState === 'injured') roleBadge = '🩸';
        ctx.font = 'bold 16px Arial'; ctx.textAlign = 'center';
        ctx.fillText(roleBadge, p.x, p.y - 34);
        ctx.fillStyle = p.role === 'maniac' ? '#ff6b81' : '#ffffff';
        ctx.font = 'bold 13px Courier New';
        ctx.fillText(`${p.name}${deanVisionActive && pFloor !== myFloor ? ` [${pFloor} эт.]` : ''}`, p.x, p.y - 20);
        if (p.healthState === 'hooked') {
            const pct = Math.max(0, p.hookTimer / 45000);
            ctx.fillStyle = '#000'; ctx.fillRect(p.x - 22, p.y + 20, 44, 6);
            ctx.fillStyle = '#ff4757'; ctx.fillRect(p.x - 22, p.y + 20, 44 * pct, 6);
            if (p.unhookProgress > 0) {
                ctx.fillStyle = '#2ed573'; ctx.fillRect(p.x - 22, p.y + 28, 44 * (p.unhookProgress / 100), 5);
            }
        } else if (p.recoverProgress > 0) {
            ctx.fillStyle = '#000'; ctx.fillRect(p.x - 22, p.y + 20, 44, 6);
            ctx.fillStyle = '#2ed573'; ctx.fillRect(p.x - 22, p.y + 20, 44 * (p.recoverProgress / 100), 6);
        }
    }
    for (let i = particles.length - 1; i >= 0; i--) {
        const pt = particles[i];
        if (pt.floor === myFloor) {
            ctx.fillStyle = pt.color;
            ctx.fillRect(pt.x, pt.y, 3, 3);
        }
        pt.x += pt.vx; pt.y += pt.vy; pt.life--;
        if (pt.life <= 0) particles.splice(i, 1);
    }
    ctx.restore();
    if (myPlayer && gameState === 'playing') drawFogOfWar(myPlayer);
    if (myPlayer && myPlayer.role === 'student' && gameState === 'playing') {
        const maniac = Object.values(players).find(p => p.role === 'maniac' && !p.offline && (p.floor || 1) === myFloor);
        if (maniac) {
            const d = Math.hypot(maniac.x - myPlayer.x, maniac.y - myPlayer.y);
            if (d < 420) {
                const intensity = (1 - d / 420) * (0.35 + Math.sin(Date.now() / 110) * 0.15);
                const vig = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_W * 0.25, VIEW_W / 2, VIEW_H / 2, VIEW_W * 0.65);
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
        ctx.fillStyle = 'rgba(0,0,0,0.6)';
        ctx.fillRect(VIEW_W - 150, 15, 135, 36);
        ctx.strokeStyle = myFloor === 1 ? '#3498db' : '#9b59b6';
        ctx.lineWidth = 2;
        ctx.strokeRect(VIEW_W - 150, 15, 135, 36);
        ctx.fillStyle = '#fff'; ctx.font = 'bold 16px Courier New'; ctx.textAlign = 'center';
        ctx.fillText(`🏢 ${myFloor}-Й ЭТАЖ`, VIEW_W - 82, 38);
    }
    ctx.fillStyle = '#f1c40f'; ctx.font = '13px Courier New'; ctx.textAlign = 'left';
    if (myPlayer && myPlayer.role === 'maniac') {
        ctx.fillText('ЛКМ — удар | E — поднять / повесить на крюк / шкаф', 15, VIEW_H - 30);
        ctx.fillText('F — способность класса | Лестницы ведут на 2 этаж', 15, VIEW_H - 12);
    } else {
        ctx.fillText('WASD — бег | E (зажать) — чинить / лечить / снять с крюка', 15, VIEW_H - 30);
        ctx.fillText('Q — шкафчик | T — чат | Зайди на жёлтую лестницу для смены этажа', 15, VIEW_H - 12);
    }
    ctx.fillStyle = '#2ecc71'; ctx.font = 'bold 16px Courier New';
    ctx.fillText(`⚡ Генераторы: ${generators.filter(g => g.fixed).length}/${generators.length}`, 15, VIEW_H - 55);
    if (myPlayer && myPlayer.role === 'maniac') {
        ctx.textAlign = 'right';
        if (myPlayer.abilityCooldown > 0) {
            ctx.fillStyle = '#e74c3c'; ctx.font = 'bold 16px Courier New';
            ctx.fillText(`Способность [F]: ${Math.ceil(myPlayer.abilityCooldown / 1000)}с`, VIEW_W - 15, VIEW_H - 15);
        } else {
            ctx.fillStyle = '#2ecc71'; ctx.font = 'bold 16px Courier New';
            ctx.fillText('Способность готова [F]', VIEW_W - 15, VIEW_H - 15);
        }
    }
    if (myPlayer && myPlayer.hiding) {
        ctx.fillStyle = '#2ecc71'; ctx.font = 'bold 20px Courier New'; ctx.textAlign = 'center';
        ctx.fillText('🙈 ТЫ В ШКАФЧИКЕ (Q — выйти)', VIEW_W / 2, 70);
    }
    if (deanVisionActive) {
        ctx.fillStyle = 'rgba(231,76,60,0.35)'; ctx.fillRect(0, 0, VIEW_W, 50);
        ctx.fillStyle = '#fff'; ctx.font = 'bold 20px Courier New'; ctx.textAlign = 'center';
        ctx.fillText(`👁️ РЕНТГЕН ДЕКАНА (1 и 2 этажи): ${Math.ceil(deanVisionTimer / 1000)}с`, VIEW_W / 2, 35);
    }
    if (flashT > 0) {
        ctx.fillStyle = `rgba(255, 165, 2, ${Math.min(1, flashT / 40)})`;
        ctx.font = 'bold 24px Courier New'; ctx.textAlign = 'center';
        ctx.fillText(flashMsg, VIEW_W / 2, 105);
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