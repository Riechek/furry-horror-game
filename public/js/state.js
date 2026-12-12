export const S = {
    socket: null, myId: null, joinedName: null,
    players: {}, map: null,
    generators: [], lockers: [], hooks: [], traps: [],
    MAP_W: 2400, MAP_H: 1800,
    gameState: 'lobby', hostId: null, currentMapKey: 'campus',
    maniacClasses: {}, studentClasses: {},
    camera: { x: 0, y: 0, shake: 0 },
    VIEW_W: window.innerWidth, VIEW_H: window.innerHeight,
    pressed: new Set(),
    deanVisionActive: false, deanVisionTimer: 0,
    isAdmin: false, adminWallhack: false, spectateName: '',
    particles: [], bloodDecals: [], slashes: [], chatHistory: [],
    flashMsg: '', flashT: 0,
    mousePos: { x: 0, y: 0 },
    fogCanvas: null, fogCtx: null,
    floor1Pattern: null, floor2Pattern: null
};

export function me() { return S.players[S.myId]; }
export function flash(m) { S.flashMsg = m; S.flashT = 140; }