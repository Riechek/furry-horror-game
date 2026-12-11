const MANIAC_CLASSES = {
    furry: { name: '🐺 Обычный Фурри', desc: 'Быстрый охотник', speed: 4.9, cooldown: 0 },
    dean: { name: '👨‍🏫 Декан', desc: 'Рентген сквозь стены и этажи (3 сек)', speed: 4.6, cooldown: 28000 },
    pe_teacher: { name: '💪 Физрук', desc: 'Мощный рывок вперёд', speed: 4.7, cooldown: 14000 },
    professor: { name: '🧪 Злой Профессор', desc: 'Ставит капкан на этаже', speed: 4.5, cooldown: 18000 }
};

const STUDENT_CLASSES = {
    botan: { name: '🤓 Ботан', desc: 'Чинит на 30% быстрее', speed: 3.1, repairBonus: 1.3 },
    sport: { name: '🏃 Спортсмен', desc: 'Бегает быстрее всех', speed: 3.55, repairBonus: 1.0 },
    stealth: { name: '🥷 Тихоня', desc: 'Не оставляет следов крови', speed: 3.2, repairBonus: 1.0 },
    hacker: { name: '💻 Хакер', desc: 'Подсвечивает генераторы', speed: 3.2, repairBonus: 1.1 }
};

module.exports = { MANIAC_CLASSES, STUDENT_CLASSES };