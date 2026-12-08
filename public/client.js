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

// Canvas на весь экран
let VIEW_W = window.innerWidth;
let VIEW_H = window.innerHeight;
canvas.width = VIEW_W;
canvas.height = VIEW_H;

const MAP_W = 2400, MAP_H = 1800;
const MINI_W = 200, MINI_H = 150;
const HIDE_RANGE = 100;
const CHECK_RANGE = 80;

let players = {}, myId = null, map = null, generators = [], lockers = [];
let pressed = new Set();
let gameState = 'lobby';
let hostId = null;
let fogCanvas = null, fogCtx = null;
const camera = { x: 0, y: 0 };

// Ресайз окна
window.addEventListener('resize', () => {
    VIEW_W = window.innerWidth;
    VIEW_H = window.innerHeight;
    canvas.width = VIEW_W;
    canvas.height = VIEW_H;
    if (fogCanvas) {
        fogCanvas.width = VIEW_W;
        fogCanvas.height = VIEW_H;
        fogCtx = fogCanvas.getContext('2d');
    }
});

const CODE_TO_KEY = {
    'KeyW': 'w', 'KeyA': 'a', 'KeyS': 's', 'KeyD': 'd',
    'ArrowUp': 'arrowup', 'ArrowDown': 'arrowdown',
    'ArrowLeft': 'arrowleft', 'ArrowRight': 'arrowright',
    'KeyE': 'e', 'KeyQ': 'q'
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
    map = d.map;
    generators = d.map.generators;
    lockers = d.map.lockers;
    players = d.players;
    gameState = d.gameState;
    hostId = d.hostId;
    updateRole();
    if (gameState === 'lobby') showLobby();
    else { lobby.style.display = 'none'; }
    setTimeout(() => canvas.focus(), 100);
});
socket.on('newPlayer', p => { players[p.id] = p; updateLobby(); });
socket.on('playerDisconnected', id => { delete players[id]; updateLobby(); });
socket.on('state', d => { players = d.players; generators = d.generators; });
socket.on('lobbyUpdate', d => { players = d.players; hostId = d.hostId; updateLobby(); });
socket.on('playerHide', d => { if (players[d.id]) players[d.id].hiding = true; });
socket.on('playerUnhide', d => { if (players[d.id]) players[d.id].hiding = false; });
socket.on('lockerFound', d => flash(`🔍 Маньяк нашёл ${d.name} в шкафу!`));
socket.on('noLockerNearby', () => flash('⚠️ Нет шкафчика рядом!'));
socket.on('gameStart', d => {
    players = d.players; generators = d.generators;
    gameState = 'playing';
    lobby.style.display = 'none';
    overlay.style.display = 'none';
    updateRole();
    setTimeout(() => canvas.focus(), 50);
});
socket.on('converted', d => flash(`${d.name} → фурри! 🐾`));
socket.on('gameOver', d => {
    gameState = 'gameover';
    overlay.style.display = 'flex';
    let secs = 10;
    const render = () => overlay.innerHTML =
        `<div>${d.winner === 'survivors' ? '🎉 СБЕЖАЛИ!' : '💀 ФУРРИ ПОБЕДИЛ!'}</div>` +
        `<div style="font-size:24px; margin-top:30px; color:#f1c40f;">Возврат в лобби через ${secs} сек...</div>`;
    render();
    if (window.countdownInt) clearInterval(window.countdownInt);
    window.countdownInt = setInterval(() => {
        secs--; if (secs <= 0) { clearInterval(window.countdownInt); window.countdownInt = null; }
        else render();
    }, 1000);
});
socket.on('backToLobby', d => {
    players = d.players; hostId = d.hostId;
    gameState = 'lobby';
    overlay.style.display = 'none';
    showLobby();
});

// ФИКС KEY REPEAT: не отправляем keyDown если клавиша уже нажата
function handleKey(e, isDown) {
    if (document.activeElement === nameInput) return;
    const code = e.code;
    if (CODE_TO_KEY[code]) {
        e.preventDefault();
        const k = CODE_TO_KEY[code];
        if (isDown) {
            // КЛЮЧЕВОЙ ФИКС: если клавиша уже в pressed — игнорируем repeat
            if (pressed.has(k)) return;
            pressed.add(k);
            socket.emit('keyDown', k);
        } else {
            pressed.delete(k);
            socket.emit('keyUp', k);
        }
    }
}
canvas.addEventListener('keydown', e => handleKey(e, true));
canvas.addEventListener('keyup', e => handleKey(e, false));
window.addEventListener('keydown', e => handleKey(e, true));
window.addEventListener('keyup', e => handleKey(e, false));
canvas.addEventListener('blur', () => { pressed.forEach(k => socket.emit('keyUp', k)); pressed.clear(); });
canvas.addEventListener('click', () => canvas.focus());

function showLobby() {
    lobby.style.display = 'block';
    updateLobby();
}
function updateLobby() {
    playerList.innerHTML = '';
    const iAmHost = myId === hostId;
    for (const id in players) {
        const p = players[id];
        const row = document.createElement('div');
        row.className = 'player-row';
        const isMe = id === myId;
        let rowBg = '#2c3e50';
        if (p.role === 'maniac') rowBg = '#4a1a1a';
        else if (p.role === 'furry') rowBg = '#4a3a1a';
        row.style.background = rowBg;
        row.innerHTML = `
            <div>
                <span class="name" style="color:${p.color}">${p.name}${isMe ? ' (ты)' : ''}${p.isHost ? ' 👑' : ''}</span>
                <span class="role">${p.role === 'maniac' ? '🐺 МАНЬЯК' : p.role === 'furry' ? '🐾 ФУРРИ' : '🎒 Студент'}</span>
            </div>
            <div>
                ${!hostId ? `<button class="blue" onclick="becomeHost()">👑 Стать хостом</button>` : ''}
                ${iAmHost ? `
                    <button class="blue" onclick="setRole('${id}','maniac')">🐺 Маньяк</button>
                    <button onclick="setRole('${id}','student')">🎒 Студент</button>
                ` : ''}
            </div>
        `;
        playerList.appendChild(row);
    }
    startBtn.style.display = iAmHost ? 'inline-block' : 'none';
    hostHint.innerText = !hostId ? 'Кто-то должен стать хостом' : iAmHost ? 'Ты хост — назначь роли и начни игру' : 'Ждём хоста...';
}
window.becomeHost = () => { socket.emit('becomeHost'); };
window.setRole = (targetId, role) => { socket.emit('assignRole', { targetId, role }); };
startBtn.addEventListener('click', () => { socket.emit('startGame'); });

function updateRole() {
    const p = players[myId]; if (!p) return;
    const label = { maniac: '🐺 Маньяк', student: '🎒 Студент', furry: '🐾 Фурри' }[p.role];
    roleDisplay.innerText = `${p.name} | ${label}`;
    roleDisplay.style.color = p.role === 'maniac' ? '#e74c3c' : p.role === 'furry' ? '#e67e22' : '#2ecc71';
}

let flashMsg = '', flashT = 0;
function flash(m) { flashMsg = m; flashT = 120; }

function updateCamera(player) {
    camera.x = player.x - VIEW_W / 2;
    camera.y = player.y - VIEW_H / 2;
    camera.x = Math.max(0, Math.min(MAP_W - VIEW_W, camera.x));
    camera.y = Math.max(0, Math.min(MAP_H - VIEW_H, camera.y));
}

function drawMinimap(myPlayer) {
    mctx.fillStyle = '#1a1a1a';
    mctx.fillRect(0, 0, MINI_W, MINI_H);
    const sx = MINI_W / MAP_W, sy = MINI_H / MAP_H;
    mctx.fillStyle = '#34495e';
    for (const w of map.walls) {
        if (!w.locker) mctx.fillRect(w.x * sx, w.y * sy, Math.max(1, w.w * sx), Math.max(1, w.h * sy));
    }
    mctx.strokeStyle = '#fff'; mctx.lineWidth = 1;
    mctx.strokeRect(camera.x * sx, camera.y * sy, VIEW_W * sx, VIEW_H * sy);
    mctx.fillStyle = myPlayer.color;
    mctx.beginPath();
    mctx.arc(myPlayer.x * sx, myPlayer.y * sy, 4, 0, Math.PI * 2);
    mctx.fill();
}

function drawFogOfWar(myPlayer) {
    const VIEW_RADIUS = myPlayer.role === 'maniac' ? 380 : 180;
    if (!fogCanvas) {
        fogCanvas = document.createElement('canvas');
        fogCanvas.width = VIEW_W; fogCanvas.height = VIEW_H;
        fogCtx = fogCanvas.getContext('2d');
    }
    fogCtx.fillStyle = '#000';
    fogCtx.fillRect(0, 0, VIEW_W, VIEW_H);
    fogCtx.globalCompositeOperation = 'destination-out';
    const cx = myPlayer.x - camera.x, cy = myPlayer.y - camera.y;
    const grad = fogCtx.createRadialGradient(cx, cy, VIEW_RADIUS * 0.3, cx, cy, VIEW_RADIUS);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.7, 'rgba(255,255,255,0.9)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    fogCtx.fillStyle = grad;
    fogCtx.beginPath();
    fogCtx.arc(cx, cy, VIEW_RADIUS, 0, Math.PI * 2);
    fogCtx.fill();
    fogCtx.globalCompositeOperation = 'source-over';
    ctx.drawImage(fogCanvas, 0, 0);
}

function hasLineOfSight(a, b) {
    const steps = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 10);
    for (let i = 1; i < steps; i++) {
        const t = i / steps;
        const x = a.x + (b.x - a.x) * t;
        const y = a.y + (b.y - a.y) * t;
        for (const w of map.walls) {
            if (x > w.x && x < w.x + w.w && y > w.y && y < w.y + w.h) return false;
        }
    }
    return true;
}

function draw() {
    ctx.fillStyle = '#22283a';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    if (!map) {
        ctx.fillStyle = '#fff'; ctx.font = 'bold 32px Courier New'; ctx.textAlign = 'center';
        ctx.fillText('Ожидание...', VIEW_W / 2, VIEW_H / 2);
        requestAnimationFrame(draw);
        return;
    }

    const myPlayer = players[myId];
    if (myPlayer) updateCamera(myPlayer);

    ctx.save();
    ctx.translate(-camera.x, -camera.y);

    ctx.strokeStyle = '#2c3350'; ctx.lineWidth = 1;
    for (let x = 0; x < MAP_W; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, MAP_H); ctx.stroke(); }
    for (let y = 0; y < MAP_H; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(MAP_W, y); ctx.stroke(); }

    for (const w of map.walls) {
        ctx.fillStyle = '#34495e';
        ctx.fillRect(w.x, w.y, w.w, w.h);
    }

    for (const l of lockers) {
        ctx.fillStyle = '#7f8c8d';
        ctx.fillRect(l.x, l.y, l.w, l.h);
        ctx.fillStyle = '#95a5a6';
        ctx.fillRect(l.x + 2, l.y + 2, l.w - 4, l.h - 4);
        
        if (myPlayer && myPlayer.role === 'student' && !myPlayer.hiding) {
            const d = Math.hypot(myPlayer.x - (l.x + l.w/2), myPlayer.y - (l.y + l.h/2));
            if (d < HIDE_RANGE) {
                ctx.strokeStyle = '#f1c40f';
                ctx.lineWidth = 3;
                ctx.strokeRect(l.x - 3, l.y - 3, l.w + 6, l.h + 6);
                ctx.fillStyle = '#f1c40f';
                ctx.font = 'bold 16px Courier New';
                ctx.textAlign = 'center';
                ctx.fillText('Q', l.x + l.w/2, l.y - 10);
            }
        }
        
        if (myPlayer && myPlayer.role === 'maniac') {
            const d = Math.hypot(myPlayer.x - (l.x + l.w/2), myPlayer.y - (l.y + l.h/2));
            if (d < CHECK_RANGE) {
                ctx.strokeStyle = '#e74c3c';
                ctx.lineWidth = 3;
                ctx.strokeRect(l.x - 3, l.y - 3, l.w + 6, l.h + 6);
                ctx.fillStyle = '#e74c3c';
                ctx.font = 'bold 16px Courier New';
                ctx.textAlign = 'center';
                ctx.fillText('E', l.x + l.w/2, l.y - 10);
            }
        }
    }

    for (const g of generators) {
        ctx.fillStyle = g.fixed ? '#27ae60' : '#f39c12';
        ctx.fillRect(g.x, g.y, g.w, g.h);
        ctx.fillStyle = '#fff'; ctx.font = '12px Courier New'; ctx.textAlign = 'center';
        ctx.fillText(g.fixed ? '✔' : Math.floor(g.progress) + '%', g.x + g.w / 2, g.y + g.h + 16);
        if (!g.fixed) {
            ctx.fillStyle = '#000'; ctx.fillRect(g.x, g.y - 10, g.w, 5);
            ctx.fillStyle = '#2ecc71'; ctx.fillRect(g.x, g.y - 10, g.w * g.progress / 100, 5);
        }
    }

    const VIEW_RADIUS = myPlayer ? (myPlayer.role === 'maniac' ? 380 : 180) : 9999;
    for (const id in players) {
        const p = players[id];
        if (p.hiding) continue;
        const d = myPlayer ? Math.hypot(p.x - myPlayer.x, p.y - myPlayer.y) : 0;
        if (id !== myId && d > VIEW_RADIUS + 30) continue;
        if (id !== myId && !hasLineOfSight(myPlayer, p)) continue;
        
        ctx.fillStyle = 'rgba(0,0,0,.4)';
        ctx.beginPath(); ctx.ellipse(p.x, p.y + 14, 14, 7, 0, 0, 7); ctx.fill();
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(p.x, p.y, 14, 0, 7); ctx.fill();
        if (p.role === 'maniac') { ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.stroke(); }
        ctx.fillStyle = '#fff'; ctx.font = '13px Courier New'; ctx.textAlign = 'center';
        ctx.fillText(p.name, p.x, p.y - 22);
        if (id === myId) {
            ctx.strokeStyle = '#fff'; ctx.setLineDash([4, 4]);
            ctx.beginPath(); ctx.arc(p.x, p.y, 18, 0, 7); ctx.stroke();
            ctx.setLineDash([]);
        }
    }

    ctx.restore();

    if (myPlayer && gameState === 'playing') drawFogOfWar(myPlayer);

    const showMinimap = myPlayer && gameState === 'playing' && myPlayer.role !== 'maniac';
    if (showMinimap) { minimap.style.display = 'block'; drawMinimap(myPlayer); }
    else minimap.style.display = 'none';

    ctx.fillStyle = '#f1c40f'; ctx.font = '14px Courier New'; ctx.textAlign = 'left';
    ctx.fillText('WASD — движение, E — чинить/проверить, Q — прятаться', 15, 30);
    ctx.fillText(`Генераторы: ${generators.filter(g => g.fixed).length}/${generators.length}`, 15, 50);
    
    if (myPlayer && myPlayer.hiding) {
        ctx.fillStyle = '#2ecc71';
        ctx.font = 'bold 20px Courier New';
        ctx.textAlign = 'center';
        ctx.fillText('🙈 ТЫ СПРЯТАЛСЯ (Q — выйти)', VIEW_W / 2, 70);
    }

    if (flashT > 0) {
        ctx.fillStyle = `rgba(230,126,34,${flashT / 120})`;
        ctx.font = 'bold 28px Courier New'; ctx.textAlign = 'center';
        ctx.fillText(flashMsg, VIEW_W / 2, 100);
        flashT--;
    }

    requestAnimationFrame(draw);
}

draw();