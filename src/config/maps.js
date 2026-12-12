const DORM_W = 2200, DORM_H = 1500;

function dormRoomWalls(f) {
    const walls = [];
    const push = (x, y, w, h) => walls.push({ x, y, w, h, floor: f });
    push(0, 0, DORM_W, 15); push(0, DORM_H - 15, DORM_W, 15);
    push(0, 0, 15, DORM_H); push(DORM_W - 15, 0, 15, DORM_H);
    for (const x of [550, 1100, 1650]) { push(x, 15, 15, 660); push(x, 825, 15, 660); }
    const shift = (f % 2) * 60;
    const gaps = [[230, 330], [770 + shift, 870 + shift], [1320 + shift, 1420 + shift], [1870, 1970]];
    let prev = 15;
    for (const [a, b] of gaps) { push(prev, 675, a - prev, 15); push(prev, 810, a - prev, 15); prev = b; }
    push(prev, 675, DORM_W - 15 - prev, 15); push(prev, 810, DORM_W - 15 - prev, 15);
    return walls;
}

function dormTopWalls(f) {
    const walls = [];
    const push = (x, y, w, h) => walls.push({ x, y, w, h, floor: f });
    push(0, 0, DORM_W, 15); push(0, DORM_H - 15, DORM_W, 15);
    push(0, 0, 15, DORM_H); push(DORM_W - 15, 0, 15, DORM_H);
    push(900, 15, 15, 400); push(15, 400, 385, 15); push(500, 400, 400, 15);
    push(1285, 15, 15, 400); push(1300, 400, 400, 15); push(1800, 400, 385, 15);
    push(500, 1000, 15, 485); push(15, 1000, 235, 15); push(330, 1000, 170, 15);
    push(1685, 1000, 15, 485); push(1700, 1000, 150, 15); push(1930, 1000, 255, 15);
    push(600, 650, 30, 30); push(1570, 650, 30, 30); push(1085, 1150, 30, 30);
    return walls;
}

function buildDorm() {
    const walls = [], stairs = [], hooks = [], lockers = [], generators = [], spawns = [];
    let hookId = 0, genId = 0;
    const genPlan = {
        1: [[300, 400, 'Бойлер в 101'], [1950, 400, 'Стиралка в 104']],
        2: [[850, 400, 'Роутер в 202'], [1400, 400, 'Микроволновка в 203']],
        3: [[300, 1200, 'Щиток в 305'], [1900, 1200, 'Вентиляция в 306']],
        4: [[850, 1200, 'Проектор в 402']],
        5: [[450, 250, 'Сушилка на чердаке']]
    };
    for (let f = 1; f <= 5; f++) {
        walls.push(...(f === 5 ? dormTopWalls(f) : dormRoomWalls(f)));
        if (f < 5) stairs.push({ x: 40, y: 700, w: 90, h: 100, targetFloor: f + 1, targetX: 180, targetY: 750, floor: f, label: `На ${f + 1} этаж ↑` });
        if (f > 1) stairs.push({ x: 2070, y: 700, w: 90, h: 100, targetFloor: f - 1, targetX: 2010, targetY: 750, floor: f, label: `На ${f - 1} этаж ↓` });
        if (f === 5) {
            hooks.push({ id: hookId++, x: 450, y: 200, floor: f, victimId: null }, { id: hookId++, x: 1750, y: 200, floor: f, victimId: null });
            lockers.push({ x: 200, y: 150, w: 50, h: 30, floor: f }, { x: 700, y: 150, w: 50, h: 30, floor: f }, { x: 1400, y: 150, w: 50, h: 30, floor: f }, { x: 2000, y: 150, w: 50, h: 30, floor: f }, { x: 1000, y: 500, w: 50, h: 30, floor: f });
            spawns.push({ x: 450, y: 150, floor: f }, { x: 1750, y: 150, floor: f }, { x: 1100, y: 750, floor: f });
        } else {
            hooks.push({ id: hookId++, x: 280, y: 340, floor: f, victimId: null }, { id: hookId++, x: 1920, y: 1150, floor: f, victimId: null });
            lockers.push({ x: 120, y: 120, w: 50, h: 30, floor: f }, { x: 980, y: 560, w: 50, h: 30, floor: f }, { x: 1210, y: 1380, w: 50, h: 30, floor: f }, { x: 2080, y: 560, w: 50, h: 30, floor: f }, { x: 700, y: 720, w: 50, h: 30, floor: f });
            spawns.push({ x: 280, y: 200, floor: f }, { x: 1370, y: 200, floor: f }, { x: 820, y: 1300, floor: f });
        }
        for (const [gx, gy, name] of (genPlan[f] || [])) generators.push({ id: genId++, x: gx, y: gy, w: 40, h: 40, floor: f, progress: 0, fixed: false, name });
    }
    return {
        name: '🛏️ Общежитие (5 этажей)', w: DORM_W, h: DORM_H, floors: 5,
        walls, stairs, hooks, lockers, generators, spawns,
        gates: [
            { id: 0, x: 200, y: 1420, w: 100, h: 60, floor: 1, progress: 0, open: false },
            { id: 1, x: 1800, y: 1420, w: 100, h: 60, floor: 1, progress: 0, open: false }
        ]
    };
}

const MAPS = {
    campus: {
        name: '🏛️ Институт МИТУ-МАСИ (2 этажа)',
        w: 2400, h: 1800, floors: 2,
        walls: [
            { x: 0, y: 0, w: 2400, h: 15, floor: 1 }, { x: 0, y: 1785, w: 2400, h: 15, floor: 1 },
            { x: 0, y: 0, w: 15, h: 1800, floor: 1 }, { x: 2385, y: 0, w: 15, h: 1800, floor: 1 },
            { x: 15, y: 800, w: 385, h: 20, floor: 1 }, { x: 600, y: 800, w: 500, h: 20, floor: 1 },
            { x: 1300, y: 800, w: 500, h: 20, floor: 1 }, { x: 2000, y: 800, w: 385, h: 20, floor: 1 },
            { x: 15, y: 980, w: 385, h: 20, floor: 1 }, { x: 600, y: 980, w: 500, h: 20, floor: 1 },
            { x: 1300, y: 980, w: 500, h: 20, floor: 1 }, { x: 2000, y: 980, w: 385, h: 20, floor: 1 },
            { x: 1100, y: 15, w: 20, h: 285, floor: 1 }, { x: 1100, y: 500, w: 20, h: 300, floor: 1 },
            { x: 1280, y: 15, w: 20, h: 285, floor: 1 }, { x: 1280, y: 500, w: 20, h: 300, floor: 1 },
            { x: 1100, y: 1000, w: 20, h: 300, floor: 1 }, { x: 1100, y: 1500, w: 20, h: 285, floor: 1 },
            { x: 1280, y: 1000, w: 20, h: 300, floor: 1 }, { x: 1280, y: 1500, w: 20, h: 285, floor: 1 },
            { x: 400, y: 15, w: 20, h: 185, floor: 1 }, { x: 400, y: 400, w: 20, h: 400, floor: 1 },
            { x: 1980, y: 15, w: 20, h: 185, floor: 1 }, { x: 1980, y: 400, w: 20, h: 400, floor: 1 },
            { x: 400, y: 1200, w: 20, h: 200, floor: 1 }, { x: 400, y: 1600, w: 20, h: 185, floor: 1 },
            { x: 1980, y: 1200, w: 20, h: 200, floor: 1 }, { x: 1980, y: 1600, w: 20, h: 185, floor: 1 },
            { x: 1160, y: 850, w: 25, h: 25, floor: 1 }, { x: 1215, y: 850, w: 25, h: 25, floor: 1 },
            { x: 1160, y: 925, w: 25, h: 25, floor: 1 }, { x: 1215, y: 925, w: 25, h: 25, floor: 1 },
            { x: 0, y: 0, w: 2400, h: 15, floor: 2 }, { x: 0, y: 1785, w: 2400, h: 15, floor: 2 },
            { x: 0, y: 0, w: 15, h: 1800, floor: 2 }, { x: 2385, y: 0, w: 15, h: 1800, floor: 2 },
            { x: 500, y: 400, w: 1400, h: 20, floor: 2 }, { x: 500, y: 1380, w: 1400, h: 20, floor: 2 },
            { x: 500, y: 400, w: 20, h: 400, floor: 2 }, { x: 500, y: 1000, w: 20, h: 400, floor: 2 },
            { x: 1880, y: 400, w: 20, h: 400, floor: 2 }, { x: 1880, y: 1000, w: 20, h: 400, floor: 2 },
            { x: 850, y: 650, w: 700, h: 20, floor: 2 }, { x: 850, y: 1130, w: 700, h: 20, floor: 2 },
            { x: 850, y: 650, w: 20, h: 180, floor: 2 }, { x: 850, y: 970, w: 20, h: 180, floor: 2 },
            { x: 1530, y: 650, w: 20, h: 180, floor: 2 }, { x: 1530, y: 970, w: 20, h: 180, floor: 2 }
        ],
        stairs: [
            { x: 180, y: 840, w: 90, h: 100, targetFloor: 2, targetX: 310, targetY: 890, floor: 1, label: 'На 2 этаж ↑' },
            { x: 180, y: 840, w: 90, h: 100, targetFloor: 1, targetX: 310, targetY: 890, floor: 2, label: 'На 1 этаж ↓' },
            { x: 2130, y: 840, w: 90, h: 100, targetFloor: 2, targetX: 2080, targetY: 890, floor: 1, label: 'На 2 этаж ↑' },
            { x: 2130, y: 840, w: 90, h: 100, targetFloor: 1, targetX: 2080, targetY: 890, floor: 2, label: 'На 1 этаж ↓' },
            { x: 1155, y: 120, w: 90, h: 90, targetFloor: 2, targetX: 1200, targetY: 250, floor: 1, label: 'На 2 этаж ↑' },
            { x: 1155, y: 120, w: 90, h: 90, targetFloor: 1, targetX: 1200, targetY: 250, floor: 2, label: 'На 1 этаж ↓' }
        ],
        gates: [
            { id: 0, x: 20, y: 840, w: 70, h: 120, floor: 1, progress: 0, open: false },
            { id: 1, x: 2310, y: 840, w: 70, h: 120, floor: 1, progress: 0, open: false }
        ],
        hooks: [
            { id: 0, x: 600, y: 400, floor: 1, victimId: null }, { id: 1, x: 1800, y: 400, floor: 1, victimId: null },
            { id: 2, x: 600, y: 1400, floor: 1, victimId: null }, { id: 3, x: 1800, y: 1400, floor: 1, victimId: null },
            { id: 4, x: 1200, y: 900, floor: 1, victimId: null }, { id: 5, x: 700, y: 900, floor: 2, victimId: null },
            { id: 6, x: 1700, y: 900, floor: 2, victimId: null }, { id: 7, x: 1200, y: 520, floor: 2, victimId: null },
            { id: 8, x: 1200, y: 1280, floor: 2, victimId: null }
        ],
        lockers: [
            { x: 150, y: 150, w: 50, h: 30, floor: 1 }, { x: 300, y: 150, w: 50, h: 30, floor: 1 },
            { x: 150, y: 600, w: 50, h: 30, floor: 1 }, { x: 850, y: 350, w: 50, h: 30, floor: 1 },
            { x: 1500, y: 150, w: 50, h: 30, floor: 1 }, { x: 1700, y: 600, w: 50, h: 30, floor: 1 },
            { x: 150, y: 1150, w: 50, h: 30, floor: 1 }, { x: 850, y: 1350, w: 50, h: 30, floor: 1 },
            { x: 1700, y: 1150, w: 50, h: 30, floor: 1 }, { x: 2150, y: 1350, w: 50, h: 30, floor: 1 },
            { x: 600, y: 450, w: 50, h: 30, floor: 2 }, { x: 1750, y: 450, w: 50, h: 30, floor: 2 },
            { x: 600, y: 1320, w: 50, h: 30, floor: 2 }, { x: 1750, y: 1320, w: 50, h: 30, floor: 2 },
            { x: 920, y: 700, w: 50, h: 30, floor: 2 }, { x: 1430, y: 1070, w: 50, h: 30, floor: 2 }
        ],
        generators: [
            { id: 0, x: 200, y: 350, w: 40, h: 40, floor: 1, progress: 0, fixed: false, name: 'Кофемашина в деканате' },
            { id: 1, x: 800, y: 200, w: 40, h: 40, floor: 1, progress: 0, fixed: false, name: 'Сервер в лабе 305' },
            { id: 2, x: 1600, y: 350, w: 40, h: 40, floor: 1, progress: 0, fixed: false, name: 'Принтер на кафедре' },
            { id: 3, x: 200, y: 1350, w: 40, h: 40, floor: 1, progress: 0, fixed: false, name: 'Вентиляция' },
            { id: 4, x: 1600, y: 1350, w: 40, h: 40, floor: 1, progress: 0, fixed: false, name: 'Бойлер' },
            { id: 5, x: 1180, y: 880, w: 40, h: 40, floor: 2, progress: 0, fixed: false, name: 'Проектор актового зала' },
            { id: 6, x: 300, y: 300, w: 40, h: 40, floor: 2, progress: 0, fixed: false, name: 'Щиток 2 этажа' },
            { id: 7, x: 2050, y: 1500, w: 40, h: 40, floor: 2, progress: 0, fixed: false, name: 'Серверная 2 этажа' }
        ],
        spawns: [
            { x: 200, y: 200, floor: 1 }, { x: 600, y: 200, floor: 1 }, { x: 1500, y: 200, floor: 1 },
            { x: 200, y: 1200, floor: 1 }, { x: 1500, y: 1200, floor: 1 }, { x: 1200, y: 1500, floor: 1 },
            { x: 300, y: 500, floor: 2 }, { x: 2050, y: 500, floor: 2 }, { x: 1200, y: 1550, floor: 2 }
        ]
    },
    dorm: buildDorm(),
    test: {
        name: '🧪 Тестовая карта (2 этажа)',
        w: 900, h: 700, floors: 2,
        walls: [
            { x: 0, y: 0, w: 900, h: 15, floor: 1 }, { x: 0, y: 685, w: 900, h: 15, floor: 1 },
            { x: 0, y: 0, w: 15, h: 700, floor: 1 }, { x: 885, y: 0, w: 15, h: 700, floor: 1 },
            { x: 300, y: 15, w: 15, h: 250, floor: 1 }, { x: 300, y: 400, w: 15, h: 285, floor: 1 },
            { x: 0, y: 0, w: 900, h: 15, floor: 2 }, { x: 0, y: 685, w: 900, h: 15, floor: 2 },
            { x: 0, y: 0, w: 15, h: 700, floor: 2 }, { x: 885, y: 0, w: 15, h: 700, floor: 2 },
            { x: 550, y: 150, w: 15, h: 400, floor: 2 }
        ],
        stairs: [
            { x: 410, y: 50, w: 80, h: 80, targetFloor: 2, targetX: 450, targetY: 180, floor: 1, label: '2 этаж ↑' },
            { x: 410, y: 50, w: 80, h: 80, targetFloor: 1, targetX: 450, targetY: 180, floor: 2, label: '1 этаж ↓' }
        ],
        gates: [
            { id: 0, x: 20, y: 300, w: 60, h: 100, floor: 1, progress: 0, open: false },
            { id: 1, x: 820, y: 300, w: 60, h: 100, floor: 1, progress: 0, open: false }
        ],
        hooks: [
            { id: 0, x: 150, y: 350, floor: 1, victimId: null },
            { id: 1, x: 700, y: 350, floor: 1, victimId: null },
            { id: 2, x: 700, y: 350, floor: 2, victimId: null }
        ],
        lockers: [
            { x: 100, y: 100, w: 50, h: 30, floor: 1 }, { x: 700, y: 100, w: 50, h: 30, floor: 1 },
            { x: 100, y: 100, w: 50, h: 30, floor: 2 }
        ],
        generators: [
            { id: 0, x: 150, y: 550, w: 40, h: 40, floor: 1, progress: 0, fixed: false, name: 'Ген 1 (1 эт)' },
            { id: 1, x: 700, y: 550, w: 40, h: 40, floor: 1, progress: 0, fixed: false, name: 'Ген 2 (1 эт)' },
            { id: 2, x: 200, y: 350, w: 40, h: 40, floor: 2, progress: 0, fixed: false, name: 'Ген 3 (2 эт)' }
        ],
        spawns: [
            { x: 100, y: 200, floor: 1 }, { x: 500, y: 300, floor: 1 }, { x: 200, y: 200, floor: 2 }
        ]
    }
};

module.exports = MAPS;