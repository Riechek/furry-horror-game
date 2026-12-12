(function () {
    const R = (a, b) => a + Math.random() * (b - a);

    const SFX = {
        ctx: null, master: null, comp: null, revIn: null, sock: null, _io: null,
        enabled: true, volume: 0.9, started: false, ind: null, tick: null, tickT: 0,
        mirror: { players: {}, myId: null, gameState: 'lobby' },
        lastPos: null, lastStep: 0, hbLast: 0, lastE: 0, lastBreath: 0, dangerArmed: true,

        init() {
            if (this.ctx) { this.ctx.resume(); return; }
            const AC = window.AudioContext || window.webkitAudioContext;
            if (!AC) return;
            this.ctx = new AC();
            this.comp = this.ctx.createDynamicsCompressor();
            this.comp.threshold.value = -10; this.comp.knee.value = 18; this.comp.ratio.value = 12;
            this.comp.attack.value = 0.003; this.comp.release.value = 0.25;
            this.master = this.ctx.createGain(); this.master.gain.value = this.volume;
            this.master.connect(this.comp); this.comp.connect(this.ctx.destination);
            const conv = this.ctx.createConvolver(); conv.buffer = this.impulse(2.0, 2.4);
            const rg = this.ctx.createGain(); rg.gain.value = 0.5;
            this.revIn = this.ctx.createGain(); this.revIn.connect(conv); conv.connect(rg); rg.connect(this.master);

            if (!this.sock && this._io) { const sp = this._io(); this.attach(sp); }
            this.startAmbient();
            this.makeUI();
            this.loop();
            this.started = true;
            this.tag('звук включён');
        },

        impulse(dur, decay) {
            const sr = this.ctx.sampleRate, len = sr * dur, buf = this.ctx.createBuffer(2, len, sr);
            for (let ch = 0; ch < 2; ch++) { const d = buf.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay); }
            return buf;
        },
        noise(dur) {
            const sr = this.ctx.sampleRate, len = Math.max(1, sr * dur), b = this.ctx.createBuffer(1, len, sr), d = b.getChannelData(0);
            for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
            return b;
        },
        curve(a) { const n = 1024, c = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i * 2 / n - 1; c[i] = (3 + a) * x * 20 * Math.PI / 180 / (Math.PI + a * Math.abs(x)); } return c; },
        chain(node, pan, wet) {
            const p = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null;
            if (p) { p.pan.value = Math.max(-1, Math.min(1, pan || 0)); node.connect(p); p.connect(this.master); if (wet) { const s = this.ctx.createGain(); s.gain.value = wet; p.connect(s); s.connect(this.revIn); } }
            else { node.connect(this.master); if (wet) { const s = this.ctx.createGain(); s.gain.value = wet; node.connect(s); s.connect(this.revIn); } }
        },
        burst(o) {
            if (!this.ctx || !this.enabled) return;
            const t = this.ctx.currentTime, dur = o.dur;
            const src = this.ctx.createBufferSource(); src.buffer = this.noise(dur);
            const f = this.ctx.createBiquadFilter(); f.type = o.type || 'lowpass';
            f.frequency.setValueAtTime(o.freq || 800, t);
            if (o.slideFreq) f.frequency.exponentialRampToValueAtTime(Math.max(20, o.slideFreq), t + dur);
            f.Q.value = o.q || 1;
            const g = this.ctx.createGain();
            g.gain.setValueAtTime(0.0001, t);
            g.gain.linearRampToValueAtTime(o.gain || 0.3, t + (o.attack || 0.004));
            g.gain.exponentialRampToValueAtTime(0.001, t + dur);
            let last = g;
            if (o.dist) { const ws = this.ctx.createWaveShaper(); ws.curve = this.curve(o.dist); g.connect(ws); last = ws; }
            src.connect(f); f.connect(g); this.chain(last, o.pan, o.wet);
            src.start(t); src.stop(t + dur);
        },
        tone(o) {
            if (!this.ctx || !this.enabled) return;
            const t = this.ctx.currentTime, dur = o.dur;
            const osc = this.ctx.createOscillator(); osc.type = o.type || 'sine';
            osc.frequency.setValueAtTime(o.freq, t);
            if (o.slide) osc.frequency.exponentialRampToValueAtTime(Math.max(1, o.slide), t + dur);
            if (o.detune) osc.detune.value = o.detune;
            const g = this.ctx.createGain();
            g.gain.setValueAtTime(0.0001, t);
            g.gain.linearRampToValueAtTime(o.gain || 0.3, t + (o.attack || 0.004));
            g.gain.exponentialRampToValueAtTime(0.001, t + dur);
            let last = g;
            if (o.dist) { const ws = this.ctx.createWaveShaper(); ws.curve = this.curve(o.dist); g.connect(ws); last = ws; }
            osc.connect(g); this.chain(last, o.pan, o.wet);
            osc.start(t); osc.stop(t + dur);
        },
        sub(f, sl, d, g, p) { this.tone({ freq: f, slide: sl, dur: d, type: 'sine', gain: g, pan: p, attack: 0.004 }); },
        chime(fs, gap, g, ty) { fs.forEach((f, i) => setTimeout(() => this.tone({ freq: f, dur: 0.3, type: ty || 'triangle', gain: g || 0.28, wet: 0.3 }), i * (gap || 90))); },

        footstep(fl) { const v = R(0.9, 1.1); if (fl === 2) { this.sub(R(90, 120) * v, 50, 0.1, 0.26); this.burst({ dur: 0.09, type: 'lowpass', freq: 300 * v, gain: 0.2, wet: 0.12 }); } else { this.burst({ dur: 0.05, type: 'bandpass', freq: 600 * v, q: 2, gain: 0.18 }); this.burst({ dur: 0.04, type: 'highpass', freq: 2500, gain: 0.08 }); this.sub(140 * v, 80, 0.05, 0.12); } },
        slash(p) { this.burst({ dur: 0.2, type: 'bandpass', freq: 1800, slideFreq: 500, q: 1.2, gain: 0.55, pan: p, wet: 0.2, dist: 8 }); this.tone({ freq: 900, slide: 200, dur: 0.16, type: 'sawtooth', gain: 0.28, pan: p, dist: 10 }); this.sub(180, 60, 0.12, 0.4, p); },
        hit(p) { this.sub(95, 40, 0.32, 1.0, p); this.burst({ dur: 0.08, type: 'highpass', freq: 2000, gain: 0.6, pan: p, dist: 20 }); this.burst({ dur: 0.22, type: 'lowpass', freq: 420, gain: 0.55, pan: p, wet: 0.3, dist: 6 }); },
        scream(p) { this.tone({ freq: R(900, 1100), slide: 280, dur: 0.7, type: 'sawtooth', gain: 0.4, pan: p, dist: 25, wet: 0.5 }); this.tone({ freq: R(1300, 1500), slide: 400, dur: 0.6, type: 'sawtooth', gain: 0.24, pan: p, detune: 15, dist: 20, wet: 0.5 }); this.burst({ dur: 0.6, type: 'bandpass', freq: 1500, q: 5, gain: 0.28, pan: p, wet: 0.5 }); },
        clang(p) { [523, 790, 1170, 1560].forEach(f => this.tone({ freq: f * R(0.98, 1.02), dur: 0.4, type: 'square', gain: 0.13, pan: p, wet: 0.4 })); this.burst({ dur: 0.1, type: 'highpass', freq: 3000, gain: 0.35, pan: p, wet: 0.3 }); this.sub(160, 70, 0.15, 0.4, p); },
        struggle(p) { this.burst({ dur: 0.25, type: 'bandpass', freq: R(400, 700), q: 3, gain: 0.2, pan: p, wet: 0.3 }); this.tone({ freq: R(300, 400), slide: 200, dur: 0.2, type: 'sawtooth', gain: 0.14, pan: p, dist: 8 }); },
        creak(p) { this.burst({ dur: 0.35, type: 'bandpass', freq: R(260, 380), slideFreq: R(200, 300), q: 6, gain: 0.26, pan: p, wet: 0.25 }); },
        latch(p) { this.burst({ dur: 0.04, type: 'highpass', freq: 2500, gain: 0.3, pan: p }); this.sub(200, 100, 0.05, 0.18, p); },
        snap(p) { this.burst({ dur: 0.05, type: 'highpass', freq: 2500, gain: 0.6, pan: p, dist: 15 }); this.tone({ freq: 260, slide: 80, dur: 0.14, type: 'square', gain: 0.4, pan: p, dist: 10 }); this.sub(120, 50, 0.12, 0.5, p); },
        repairTick() { this.burst({ dur: 0.04, type: 'bandpass', freq: R(900, 1400), q: 3, gain: 0.15 }); this.sub(R(150, 200), 90, 0.04, 0.1); },
        genFixed() { this.chime([523, 659, 784, 1046], 90, 0.34); this.tone({ freq: 120, dur: 0.5, type: 'sawtooth', gain: 0.25, wet: 0.3 }); this.latch(0); },
        converted() { this.tone({ freq: 320, slide: 70, dur: 1.0, type: 'sawtooth', gain: 0.36, dist: 12, wet: 0.6 }); this.tone({ freq: 325, slide: 72, dur: 1.0, type: 'sawtooth', gain: 0.24, detune: -20, wet: 0.6 }); this.tone({ freq: 1800, slide: 300, dur: 0.8, type: 'sine', gain: 0.15, wet: 0.7 }); },
        heal() { this.chime([500, 700, 900], 80, 0.26, 'sine'); },
        blip() { this.tone({ freq: 820, dur: 0.06, type: 'sine', gain: 0.12 }); },
        whoosh() { this.burst({ dur: 0.45, type: 'bandpass', freq: 400, slideFreq: 1800, q: 1, gain: 0.35, wet: 0.3 }); },
        heartbeat(i) { this.sub(52, 38, 0.12, 0.6 * i); this.burst({ dur: 0.06, type: 'lowpass', freq: 120, gain: 0.25 * i }); setTimeout(() => this.sub(46, 34, 0.12, 0.45 * i), 150); },
        breath() { this.burst({ dur: 0.35, type: 'bandpass', freq: 550, q: 1, gain: 0.14, attack: 0.08, wet: 0.2 }); setTimeout(() => this.burst({ dur: 0.4, type: 'bandpass', freq: 400, q: 1, gain: 0.12, attack: 0.05, wet: 0.2 }), 400); },
        moan(p) { this.tone({ freq: R(160, 210), slide: 130, dur: 1.3, type: 'sine', gain: 0.07, pan: p, wet: 0.6 }); },
        drip(p) { this.tone({ freq: R(1100, 1400), slide: 600, dur: 0.08, type: 'sine', gain: 0.1, pan: p, wet: 0.5 }); },
        stinger() { this.tone({ freq: 1200, dur: 0.5, type: 'sawtooth', gain: 0.36, dist: 30, wet: 0.6 }); this.tone({ freq: 1260, dur: 0.5, type: 'sawtooth', gain: 0.3, detune: 30, dist: 30, wet: 0.6 }); this.sub(200, 40, 0.6, 0.85); this.burst({ dur: 0.4, type: 'highpass', freq: 3000, gain: 0.35, wet: 0.5 }); },
        win() { this.chime([523, 659, 784, 1046, 1318], 110, 0.34); this.tone({ freq: 130, dur: 0.8, type: 'triangle', gain: 0.24, wet: 0.4 }); },
        lose() { this.tone({ freq: 220, slide: 50, dur: 1.2, type: 'sawtooth', gain: 0.45, dist: 15, wet: 0.6 }); this.sub(110, 35, 1.0, 0.7); },

        startAmbient() {
            const t = this.ctx.currentTime;
            const pad = this.ctx.createGain(); pad.gain.value = 0.05; pad.connect(this.master);
            [55, 82.5, 110].forEach((f, i) => {
                const o = this.ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f;
                const g = this.ctx.createGain(); g.gain.value = i === 2 ? 0.3 : 1;
                const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 260;
                o.connect(lp); lp.connect(g); g.connect(pad); o.start(t);
            });
            const lfo = this.ctx.createOscillator(); lfo.frequency.value = 0.12;
            const lfoG = this.ctx.createGain(); lfoG.gain.value = 0.025;
            lfo.connect(lfoG); lfoG.connect(pad.gain); lfo.start(t);
            const amb = () => {
                if (this.enabled) { const r = Math.random(); if (r < 0.4) this.creak(R(-1, 1)); else if (r < 0.7) this.drip(R(-1, 1)); else this.moan(R(-1, 1)); }
                setTimeout(amb, R(6000, 12000));
            };
            setTimeout(amb, 5000);
        },

        me() {
            if (window.__game) { const g = window.__game(); if (g && g.players && g.players[g.myId]) return { me: g.players[g.myId], players: g.players, state: g.gameState }; }
            const m = this.mirror; return { me: m.players[m.myId], players: m.players, state: m.gameState };
        },
        spatial(d) {
            const { me } = this.me(); if (!me) return { pan: 0 };
            if ((d.floor || 1) !== (me.floor || 1)) return null;
            const dist = Math.hypot((d.x || me.x) - me.x, (d.y || me.y) - me.y);
            if (dist > 1000) return null;
            return { pan: ((d.x || me.x) - me.x) / 500 };
        },
        tag(txt) {
            if (!this.tick) return;
            this.tick.textContent = '🔊 ' + txt; this.tick.style.opacity = '1'; this.tickT = performance.now();
        },

        attach(s) {
            if (this.sock) return;
            this.sock = s;
            const setP = d => { if (d && d.players) this.mirror.players = d.players; };
            s.on('connect', () => { this.mirror.myId = s.id; });
            this.mirror.myId = s.id || this.mirror.myId;
            s.on('init', d => { setP(d); this.mirror.gameState = d.gameState || 'lobby'; this.mirror.myId = s.id; });
            s.on('state', setP);
            s.on('lobbyUpdate', setP);
            s.on('newPlayer', p => { if (p && p.id) this.mirror.players[p.id] = p; });
            s.on('playerDisconnected', id => { delete this.mirror.players[id]; });
            s.on('gameStart', d => { setP(d); this.mirror.gameState = 'playing'; this.dangerArmed = true; this.lastPos = null; this.tag('раунд начался'); });
            s.on('gameOver', d => { this.mirror.gameState = 'gameover'; this.tag(d.winner === 'survivors' ? 'победа' : 'поражение'); if (d.winner === 'survivors') this.win(); else this.lose(); });
            s.on('backToLobby', d => { setP(d); this.mirror.gameState = 'lobby'; });

            s.on('maniacSlash', d => { const p = this.spatial(d); if (p) { this.slash(p.pan); this.tag('удар'); } });
            s.on('playerHit', d => { const p = this.spatial(d); if (p) { this.hit(p.pan); this.tag(d.state === 'dying' ? 'при смерти' : 'ранение'); if (d.state === 'dying') this.scream(p.pan); } });
            s.on('playerHooked', d => { this.clang(0); this.scream(0); this.tag('на крюке'); });
            s.on('playerUnhooked', () => { this.heal(); this.tag('снят с крюка'); });
            s.on('playerHealed', () => { this.heal(); this.tag('вылечен'); });
            s.on('genFixed', d => { this.genFixed(); this.tag('генератор готов'); });
            s.on('converted', () => { this.converted(); this.tag('обращение'); });
            s.on('playerHide', () => { this.creak(0); this.latch(0); });
            s.on('playerUnhide', () => { this.latch(0); this.creak(0); });
            s.on('lockerFound', () => { this.creak(0); this.scream(0); this.struggle(0); this.tag('найден в шкафу'); });
            s.on('playerCarried', () => { this.struggle(0); this.tag('несут'); });
            s.on('trapPlaced', () => this.latch(0));
            s.on('trapTriggered', d => { const p = this.spatial(d.trap || d); if (p) { this.snap(p.pan); this.tag('капкан'); } });
            s.on('floorChanged', () => { this.footstep(1); setTimeout(() => this.footstep(2), 160); this.tag('лестница'); });
            s.on('chatMessage', () => this.blip());
            s.on('abilityUsed', d => { this.whoosh(); this.tag('способность'); });
            s.on('deanVision', () => { this.whoosh(); this.stinger(); this.tag('рентген'); });
        },

        loop() {
            const step = (now) => {
                const { me, players, state } = this.me();
                if (this.tick && this.tickT && now - this.tickT > 1400) this.tick.style.opacity = '0';
                if (me && state === 'playing') {
                    if (this.lastPos) {
                        const moved = Math.hypot(me.x - this.lastPos.x, me.y - this.lastPos.y);
                        if (moved > 4 && now - this.lastStep > 250 && me.role !== 'spectator' && !me.hiding && me.healthState !== 'hooked' && me.healthState !== 'carried') { this.footstep(me.floor || 1); this.lastStep = now; }    
                    }
                    this.lastPos = { x: me.x, y: me.y };
                    if (me.role === 'student' && me.keys && me.keys['e'] && (me.healthState === 'healthy' || me.healthState === 'injured') && now - this.lastE > 130) { this.repairTick(); this.lastE = now; }
                    if (me.role === 'student' && (me.healthState === 'injured' || me.healthState === 'dying') && now - this.lastBreath > 1500) { this.breath(); this.lastBreath = now; }
                    if (me.role === 'student') {
                        const maniac = Object.values(players).find(p => p.role === 'maniac' && !p.offline && (p.floor || 1) === (me.floor || 1));
                        if (maniac) {
                            const d = Math.hypot(maniac.x - me.x, maniac.y - me.y);
                            if (d < 170 && this.dangerArmed) { this.stinger(); this.dangerArmed = false; }
                            if (d > 300) this.dangerArmed = true;
                            if (d < 460) { const i = 1 - d / 460; if (now - this.hbLast > 900 - i * 600) { this.heartbeat(i); this.hbLast = now; } }
                        }
                    }
                } else this.lastPos = null;
                requestAnimationFrame(step);
            };
            requestAnimationFrame(step);
        },

        makeUI() {
            if (this.ind) return;
            const ind = document.createElement('div');
            ind.style.cssText = 'position:fixed;top:10px;right:170px;z-index:200;font:bold 13px "Courier New",monospace;color:#2ed573;background:rgba(10,14,23,0.9);padding:6px 12px;border-radius:6px;border:1px solid #334155;cursor:pointer;user-select:none;';
            ind.textContent = '🔊 M';
            ind.onclick = () => this.toggleMute();
            document.body.appendChild(ind); this.ind = ind;
            const tick = document.createElement('div');
            tick.style.cssText = 'position:fixed;top:46px;right:170px;z-index:200;font:bold 12px "Courier New",monospace;color:#f1c40f;background:rgba(10,14,23,0.85);padding:4px 10px;border-radius:6px;border:1px solid #334155;opacity:0;transition:opacity .3s;pointer-events:none;';
            document.body.appendChild(tick); this.tick = tick;
        },
        toggleMute() {
            this.enabled = !this.enabled;
            if (this.master) this.master.gain.value = this.enabled ? this.volume : 0;
            if (this.ind) { this.ind.textContent = this.enabled ? '🔊 M' : '🔇 M'; this.ind.style.color = this.enabled ? '#2ed573' : '#ff4757'; }
        }
    };

    window.SFX = SFX;
    const orig = window.io;
    if (typeof orig === 'function') {
        SFX._io = orig;
        window.io = function (...a) { const s = orig.apply(this, a); SFX.attach(s); return s; };
    }
    window.addEventListener('pointerdown', () => SFX.init(), { once: true });
    window.addEventListener('keydown', e => {
        if (!SFX.started) SFX.init();
        if (e.code === 'KeyM' && document.activeElement && document.activeElement.tagName !== 'INPUT') SFX.toggleMute();
    });
})();