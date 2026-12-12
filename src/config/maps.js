const MAPS = {
    campus: {
        name: '🏛️ Институт МИТУ-МАСИ (2 этажа)',
        w: 2400, h: 1800,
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
    dorm: {
        name: '🛏️ Общежитие (2 этажа)',
        w: 2200, h: 1500,
        walls: [
            // 1 этаж: внешний контур
            { x: 0, y: 0, w: 2200, h: 15, floor: 1 }, { x: 0, y: 1485, w: 2200, h: 15, floor: 1 },
            { x: 0, y: 0, w: 15, h: 1500, floor: 1 }, { x: 2185, y: 0, w: 15, h: 1500, floor: 1 },
            // верхние комнаты: перегородки
            { x: 550, y: 15, w: 15, h: 660, floor: 1 }, { x: 1100, y: 15, w: 15, h: 660, floor: 1 }, { x: 1650, y: 15, w: 15, h: 660, floor: 1 },
            // стена верхних комнат с дверями в коридор
            { x: 15, y: 675, w: 235, h: 15, floor: 1 }, { x: 350, y: 675, w: 450, h: 15, floor: 1 },
            { x: 900, y: 675, w: 450, h: 15, floor: 1 }, { x: 1450, y: 675, w: 450, h: 15, floor: 1 }, { x: 2000, y: 675, w: 185, h: 15, floor: 1 },
            // стена нижних комнат с дверями
            { x: 15, y: 810, w: 235, h: 15, floor: 1 }, { x: 350, y: 810, w: 450, h: 15, floor: 1 },
            { x: 900, y: 810, w: 450, h: 15, floor: 1 }, { x: 1450, y: 810, w: 450, h: 15, floor: 1 }, { x: 2000, y: 810, w: 185, h: 15, floor: 1 },
            // нижние комнаты: перегородки
            { x: 550, y: 825, w: 15, h: 660, floor: 1 }, { x: 1100, y: 825, w: 15, h: 660, floor: 1 }, { x: 1650, y: 825, w: 15, h: 660, floor: 1 },
            // 2 этаж: внешний контур
            { x: 0, y: 0, w: 2200, h: 15, floor: 2 }, { x: 0, y: 1485, w: 2200, h: 15, floor: 2 },
            { x: 0, y: 0, w: 15, h: 1500, floor: 2 }, { x: 2185, y: 0, w: 15, h: 1500, floor: 2 },
            // прачечная (слева сверху)
            { x: 900, y: 15, w: 15, h: 400, floor: 2 },
            { x: 15, y: 400, w: 385, h: 15, floor: 2 }, { x: 500, y: 400, w: 400, h: 15, floor: 2 },
            // кухня (справа сверху)
            { x: 1285, y: 15, w: 15, h: 400, floor: 2 },
            { x: 1300, y: 400, w: 400, h: 15, floor: 2 }, { x: 1800, y: 400, w: 385, h: 15, floor: 2 },
            // санузел (слева снизу)
            { x: 500, y: 1000, w: 15, h: 485, floor: 2 },
            { x: 15, y: 1000, w: 235, h: 15, floor: 2 }, { x: 330, y: 1000, w: 170, h: 15, floor: 2 },
            // кладовая (справа снизу)
            { x: 1685, y: 1000, w: 15, h: 485, floor: 2 },
            { x: 1700, y: 1000, w: 150, h: 15, floor: 2 }, { x: 1930, y: 1000, w: 255, h: 15, floor: 2 },
            // колонны в лаундже
            { x: 600, y: 650, w: 30, h: 30, floor: 2 }, { x: 1570, y: 650, w: 30, h: 30, floor: 2 }, { x: 1085, y: 1150, w: 30, h: 30, floor: 2 }
        ],
        stairs: [
            { x: 40, y: 700, w: 90, h: 100, targetFloor: 2, targetX: 180, targetY: 750, floor: 1, label: 'На 2 этаж ↑' },
            { x: 40, y: 700, w: 90, h: 100, targetFloor: 1, targetX: 180, targetY: 750, floor: 2, label: 'На 1 этаж ↓' },
            { x: 2070, y: 700, w: 90, h: 100, targetFloor: 2, targetX: 2010, targetY: 750, floor: 1, label: 'На 2 этаж ↑' },
            { x: 2070, y: 700, w: 90, h: 100, targetFloor: 1, targetX: 2010, targetY: 750, floor: 2, label: 'На 1 этаж ↓' }
        ],
        hooks: [
            { id: 0, x: 280, y: 340, floor: 1, victimId: null }, { id: 1, x: 820, y: 340, floor: 1, victimId: null },
            { id: 2, x: 1370, y: 340, floor: 1, victimId: null }, { id: 3, x: 1920, y: 340, floor: 1, victimId: null },
            { id: 4, x: 280, y: 1150, floor: 1, victimId: null }, { id: 5, x: 820, y: 1150, floor: 1, victimId: null },
            { id: 6, x: 1370, y: 1150, floor: 1, victimId: null }, { id: 7, x: 1920, y: 1150, floor: 1, victimId: null },
            { id: 8, x: 1100, y: 750, floor: 1, victimId: null }, { id: 9, x: 1100, y: 700, floor: 2, victimId: null },
            { id: 10, x: 450, y: 200, floor: 2, victimId: null }, { id: 11, x: 1750, y: 200, floor: 2, victimId: null },
            { id: 12, x: 250, y: 1250, floor: 2, victimId: null }, { id: 13, x: 1950, y: 1250, floor: 2, victimId: null }
        ],
        lockers: [
            { x: 120, y: 120, w: 50, h: 30, floor: 1 }, { x: 430, y: 560, w: 50, h: 30, floor: 1 },
            { x: 660, y: 120, w: 50, h: 30, floor: 1 }, { x: 980, y: 560, w: 50, h: 30, floor: 1 },
            { x: 1210, y: 120, w: 50, h: 30, floor: 1 }, { x: 1530, y: 560, w: 50, h: 30, floor: 1 },
            { x: 1760, y: 120, w: 50, h: 30, floor: 1 }, { x: 2080, y: 560, w: 50, h: 30, floor: 1 },
            { x: 200, y: 720, w: 50, h: 30, floor: 1 }, { x: 700, y: 720, w: 50, h: 30, floor: 1 },
            { x: 1300, y: 720, w: 50, h: 30, floor: 1 }, { x: 1800, y: 720, w: 50, h: 30, floor: 1 },
            { x: 120, y: 1380, w: 50, h: 30, floor: 1 }, { x: 660, y: 1380, w: 50, h: 30, floor: 1 },
            { x: 1210, y: 1380, w: 50, h: 30, floor: 1 }, { x: 1760, y: 1380, w: 50, h: 30, floor: 1 },
            { x: 200, y: 150, w: 50, h: 30, floor: 2 }, { x: 700, y: 150, w: 50, h: 30, floor: 2 },
            { x: 1400, y: 150, w: 50, h: 30, floor: 2 }, { x: 2000, y: 150, w: 50, h: 30, floor: 2 },
            { x: 1000, y: 500, w: 50, h: 30, floor: 2 }, { x: 1200, y: 900, w: 50, h: 30, floor: 2 },
            { x: 300, y: 1200, w: 50, h: 30, floor: 2 }, { x: 1900, y: 1200, w: 50, h: 30, floor: 2 }
        ],
        generators: [
            { id: 0, x: 300, y: 400, w: 40, h: 40, floor: 1, progress: 0, fixed: false, name: 'Бойлер в комнате 101' },
            { id: 1, x: 850, y: 400, w: 40, h: 40, floor: 1, progress: 0, fixed: false, name: 'Роутер в 102' },
            { id: 2, x: 1400, y: 400, w: 40, h: 40, floor: 1, progress: 0, fixed: false, name: 'Микроволновка в 103' },
            { id: 3, x: 1950, y: 400, w: 40, h: 40, floor: 1, progress: 0, fixed: false, name: 'Стиралка в 104' },
            { id: 4, x: 300, y: 1200, w: 40, h: 40, floor: 1, progress: 0, fixed: false, name: 'Щиток в 105' },
            { id: 5, x: 1900, y: 1200, w: 40, h: 40, floor: 1, progress: 0, fixed: false, name: 'Вентиляция в 106' },
            { id: 6, x: 450, y: 250, w: 40, h: 40, floor: 2, progress: 0, fixed: false, name: 'Сушилка в прачечной' },
            { id: 7, x: 1750, y: 250, w: 40, h: 40, floor: 2, progress: 0, fixed: false, name: 'Плита на кухне' }
        ],
        spawns: [
            { x: 280, y: 200, floor: 1 }, { x: 820, y: 200, floor: 1 }, { x: 1370, y: 200, floor: 1 },
            { x: 1920, y: 200, floor: 1 }, { x: 280, y: 1300, floor: 1 }, { x: 820, y: 1300, floor: 1 },
            { x: 1370, y: 1300, floor: 1 }, { x: 1920, y: 1300, floor: 1 }, { x: 1100, y: 750, floor: 1 },
            { x: 450, y: 150, floor: 2 }, { x: 1750, y: 150, floor: 2 }, { x: 1100, y: 250, floor: 2 },
            { x: 600, y: 750, floor: 2 }, { x: 1600, y: 750, floor: 2 }, { x: 250, y: 1250, floor: 2 }, { x: 1950, y: 1250, floor: 2 }
        ]
    },
    test: {
        name: '🧪 Тестовая карта (2 этажа)',
        w: 900, h: 700,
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