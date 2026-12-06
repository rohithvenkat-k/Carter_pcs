const STORAGE_KEY = "carter_pc_iphone_saviour_v2";

const LEVELS = [
    { name: "iPhone 1", img: "assets/sprites/iphones/iphone1.png", speed: 2.3, goalDist: 1600 },
    { name: "iPhone 2", img: "assets/sprites/iphones/iphone2.png", speed: 2.4, goalDist: 1700 },
    { name: "iPhone 3", img: "assets/sprites/iphones/iphone3.png", speed: 2.5, goalDist: 1800 },
    { name: "iPhone 4", img: "assets/sprites/iphones/iphone4.png", speed: 2.6, goalDist: 1900 },
    { name: "iPhone 5", img: "assets/sprites/iphones/iphone5.png", speed: 2.7, goalDist: 2000 },
    { name: "iPhone 6", img: "assets/sprites/iphones/iphone6.png", speed: 2.8, goalDist: 2100 },
    { name: "iPhone 7", img: "assets/sprites/iphones/iphone7.png", speed: 2.9, goalDist: 2200 },
    { name: "iPhone 8", img: "assets/sprites/iphones/iphone8.png", speed: 3.0, goalDist: 2300 },
    { name: "iPhone XR", img: "assets/sprites/iphones/iphonexr.png", speed: 3.1, goalDist: 2400 },
    { name: "iPhone 11 Pro", img: "assets/sprites/iphones/iphone11pro.png", speed: 3.3, goalDist: 2500 },
    { name: "iPhone 12 Pro", img: "assets/sprites/iphones/iphone12pro.png", speed: 3.4, goalDist: 2600 },
    { name: "iPhone 13 Pro", img: "assets/sprites/iphones/iphone13pro.png", speed: 3.6, goalDist: 2700 },
    { name: "iPhone 14 Pro", img: "assets/sprites/iphones/iphone14pro.png", speed: 3.7, goalDist: 2800 },
    { name: "iPhone 15 Pro", img: "assets/sprites/iphones/iphone15pro.png", speed: 3.9, goalDist: 2900 },
    { name: "iPhone 16 Pro", img: "assets/sprites/iphones/iphone16pro.png", speed: 4.0, goalDist: 3000 },
    { name: "iPhone 17 Pro", img: "assets/sprites/iphones/iphone17pro.png", speed: 4.2, goalDist: 3100 },
    { name: "iPhone 18 Pro", img: "assets/sprites/iphones/iphone18pro.png", speed: 4.3, goalDist: 3300 }
];

function getSaveData() {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { unlockedCount: 1, collected: [], duoUnlocked: false, bossUnlocked: false };
    try {
        const parsed = JSON.parse(raw);
        return {
            unlockedCount: parsed.unlockedCount || 1,
            collected: parsed.collected || [],
            duoUnlocked: !!parsed.duoUnlocked,
            bossUnlocked: !!parsed.bossUnlocked
        };
    } catch {
        return { unlockedCount: 1, collected: [], duoUnlocked: false, bossUnlocked: false };
    }
}

function saveLevelComplete(levelIndex) {
    const data = getSaveData();
    const phoneName = LEVELS[levelIndex].name;
    if (!data.collected.includes(phoneName)) data.collected.push(phoneName);
    if (levelIndex + 1 < LEVELS.length) {
        data.unlockedCount = Math.max(data.unlockedCount, levelIndex + 2);
    } else {
        data.duoUnlocked = true;
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

function saveDuoComplete() {
    const data = getSaveData();
    data.duoUnlocked = true;
    data.bossUnlocked = true;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}