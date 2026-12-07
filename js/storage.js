const STORAGE_KEY = "carter_pc_iphone_saviour_v3";
const PX_PER_METER = 45;

const LEVELS = [
    { name: "iPhone 1", meters: 100, img: "assets/sprites/iphones/iphone1.png", speed: 3.3, goalDist: 100 * PX_PER_METER },
    { name: "iPhone 2", meters: 125, img: "assets/sprites/iphones/iphone2.png", speed: 3.4, goalDist: 125 * PX_PER_METER },
    { name: "iPhone 3", meters: 150, img: "assets/sprites/iphones/iphone3.png", speed: 3.5, goalDist: 150 * PX_PER_METER },
    { name: "iPhone 4", meters: 175, img: "assets/sprites/iphones/iphone4.png", speed: 3.6, goalDist: 175 * PX_PER_METER },
    { name: "iPhone 5", meters: 200, img: "assets/sprites/iphones/iphone5.png", speed: 3.7, goalDist: 200 * PX_PER_METER },
    { name: "iPhone 6", meters: 225, img: "assets/sprites/iphones/iphone6.png", speed: 3.8, goalDist: 225 * PX_PER_METER },
    { name: "iPhone 7", meters: 250, img: "assets/sprites/iphones/iphone7.png", speed: 3.9, goalDist: 250 * PX_PER_METER },
    { name: "iPhone 8", meters: 275, img: "assets/sprites/iphones/iphone8.png", speed: 4.0, goalDist: 275 * PX_PER_METER },
    { name: "iPhone XR", meters: 300, img: "assets/sprites/iphones/iphonexr.png", speed: 4.1, goalDist: 300 * PX_PER_METER },
    { name: "iPhone 11 Pro", meters: 325, img: "assets/sprites/iphones/iphone11pro.png", speed: 4.2, goalDist: 325 * PX_PER_METER },
    { name: "iPhone 12 Pro", meters: 350, img: "assets/sprites/iphones/iphone12pro.png", speed: 4.3, goalDist: 350 * PX_PER_METER },
    { name: "iPhone 13 Pro", meters: 375, img: "assets/sprites/iphones/iphone13pro.png", speed: 4.4, goalDist: 375 * PX_PER_METER },
    { name: "iPhone 14 Pro", meters: 400, img: "assets/sprites/iphones/iphone14pro.png", speed: 4.5, goalDist: 400 * PX_PER_METER },
    { name: "iPhone 15 Pro", meters: 425, img: "assets/sprites/iphones/iphone15pro.png", speed: 4.6, goalDist: 425 * PX_PER_METER },
    { name: "iPhone 16 Pro", meters: 450, img: "assets/sprites/iphones/iphone16pro.png", speed: 4.7, goalDist: 450 * PX_PER_METER },
    { name: "iPhone 17 Pro", meters: 475, img: "assets/sprites/iphones/iphone17pro.png", speed: 4.9, goalDist: 475 * PX_PER_METER },
    { name: "iPhone 18 Pro", meters: 500, img: "assets/sprites/iphones/iphone18pro.png", speed: 5.1, goalDist: 500 * PX_PER_METER }
];

const FIELD_OP_LEVELS = [
    { level: 1, size: 5, phones: 3, maxModelIdx: 0, includeDuo: false, label: "Sector 1 (5×5)" },
    { level: 2, size: 6, phones: 5, maxModelIdx: 1, includeDuo: false, label: "Sector 2 (6×6)" },
    { level: 3, size: 6, phones: 6, maxModelIdx: 2, includeDuo: false, label: "Sector 3 (6×6)" },
    { level: 4, size: 7, phones: 8, maxModelIdx: 3, includeDuo: false, label: "Sector 4 (7×7)" },
    { level: 5, size: 7, phones: 9, maxModelIdx: 4, includeDuo: false, label: "Sector 5 (7×7)" },
    { level: 6, size: 8, phones: 11, maxModelIdx: 5, includeDuo: false, label: "Sector 6 (8×8)" },
    { level: 7, size: 8, phones: 12, maxModelIdx: 6, includeDuo: false, label: "Sector 7 (8×8)" },
    { level: 8, size: 9, phones: 14, maxModelIdx: 7, includeDuo: false, label: "Sector 8 (9×9)" },
    { level: 9, size: 9, phones: 16, maxModelIdx: 8, includeDuo: false, label: "Sector 9 (9×9)" },
    { level: 10, size: 10, phones: 18, maxModelIdx: 9, includeDuo: false, label: "Sector 10 (10×10)" },
    { level: 11, size: 11, phones: 21, maxModelIdx: 10, includeDuo: false, label: "Sector 11 (11×11)" },
    { level: 12, size: 12, phones: 24, maxModelIdx: 11, includeDuo: false, label: "Sector 12 (12×12)" },
    { level: 13, size: 12, phones: 26, maxModelIdx: 12, includeDuo: false, label: "Sector 13 (12×12)" },
    { level: 14, size: 13, phones: 29, maxModelIdx: 13, includeDuo: false, label: "Sector 14 (13×13)" },
    { level: 15, size: 14, phones: 32, maxModelIdx: 14, includeDuo: false, label: "Sector 15 (14×14)" },
    { level: 16, size: 14, phones: 35, maxModelIdx: 15, includeDuo: false, label: "Sector 16 (14×14)" },
    { level: 17, size: 15, phones: 38, maxModelIdx: 16, includeDuo: false, label: "Sector 17 (15×15)" },
    { level: 18, size: 16, phones: 42, maxModelIdx: 16, includeDuo: true, label: "Sector 18: ALL + DUO (16×16)" }
];

function getSaveData() {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
        return {
            unlockedCount: 1,
            collected: [],
            duoUnlocked: false,
            bossUnlocked: false,
            fieldOpUnlocked: 1,
            fieldOpCleared: []
        };
    }
    try {
        const parsed = JSON.parse(raw);
        const collected = parsed.collected || [];
        return {
            unlockedCount: parsed.unlockedCount || 1,
            collected: collected,
            duoUnlocked: collected.length >= LEVELS.length,
            bossUnlocked: !!parsed.bossUnlocked,
            fieldOpUnlocked: parsed.fieldOpUnlocked || 1,
            fieldOpCleared: parsed.fieldOpCleared || []
        };
    } catch {
        return {
            unlockedCount: 1,
            collected: [],
            duoUnlocked: false,
            bossUnlocked: false,
            fieldOpUnlocked: 1,
            fieldOpCleared: []
        };
    }
}

function saveLevelFinish(levelIndex, gotPhone) {
    const data = getSaveData();
    const phoneName = LEVELS[levelIndex].name;
    if (gotPhone && !data.collected.includes(phoneName)) {
        data.collected.push(phoneName);
    }
    if (levelIndex + 1 < LEVELS.length) {
        data.unlockedCount = Math.max(data.unlockedCount, levelIndex + 2);
    }
    data.duoUnlocked = data.collected.length >= LEVELS.length;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

function saveDuoComplete() {
    const data = getSaveData();
    data.duoUnlocked = data.collected.length >= LEVELS.length;
    data.bossUnlocked = true;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

function saveFieldOpComplete(levelIndex) {
    const data = getSaveData();
    const lvlNum = FIELD_OP_LEVELS[levelIndex].level;
    if (!data.fieldOpCleared.includes(lvlNum)) {
        data.fieldOpCleared.push(lvlNum);
    }
    if (levelIndex + 1 < FIELD_OP_LEVELS.length) {
        data.fieldOpUnlocked = Math.max(data.fieldOpUnlocked, levelIndex + 2);
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}