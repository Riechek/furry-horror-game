export const canvas = document.getElementById('gameCanvas');
export const ctx = canvas.getContext('2d');
export const minimap = document.getElementById('minimap');
export const mctx = minimap.getContext('2d');

export const el = {
    ui: document.getElementById('ui'),
    joinBtn: document.getElementById('joinBtn'),
    nameInput: document.getElementById('playerName'),
    roleDisplay: document.getElementById('roleDisplay'),
    overlay: document.getElementById('overlay'),
    lobby: document.getElementById('lobby'),
    playerList: document.getElementById('playerList'),
    startBtn: document.getElementById('startBtn'),
    hostHint: document.getElementById('hostHint'),
    mapSelect: document.getElementById('mapSelect'),
    chatInput: document.getElementById('chatInput'),
    chatMessages: document.getElementById('chatMessages'),
    adminPanel: document.getElementById('adminPanel'),
    adminAuthBox: document.getElementById('adminAuthBox'),
    adminControls: document.getElementById('adminControls'),
    adminPassInput: document.getElementById('adminPassInput'),
    adminPlayerList: document.getElementById('adminPlayerList')
};