const STORAGE_KEY = "carter_pc_iphone_saviour_v1";
const LEVELS = [
    { name: "iphone 1", img: "assets/sprites/iphones/iphone1.png", speed: 4.0, goalDist: 2200 },
    { name: "iphone 2", img: "assets/sprites/iphones/iphone2.png", speed: 4.2, goalDist: 2400 },
    { name: "iPhone 3", img: "assets/sprites/iphones/iphone3.png", speed: 4.4, goalDist: 2600 },
    { name: "iPhone 4", img: "assets/sprites/iphones/iphone4.png", speed: 4.6, goalDist: 2800 },
    { name: "iPhone 5", img: "assets/sprites/iphones/iphone5.png", speed: 4.8, goalDist: 3000 },
    { name: "iPhone 6", img: "assets/sprites/iphones/iphone6.png", speed: 5.0, goalDist: 3200 },
    { name: "iphone 7", img: "assets/sprites/iphones/iphone7.png", speed: 5.2, goalDist: 3400 },
    { name: "iPhone 8", img: "assets/sprites/iphones/iphone8.png", speed: 5.4, goalDist: 3600 },
    { name: "iPhone XR", img: "assets/sprites/iphones/iphonexr.png", speed: 5.6, goalDist: 3800 },
    { name: "iPhone 11 Pro", img: "assets/sprites/iphones/iphone11pro.png", speed: 5.8, goalDist: 4000 },
    { name: "iPhone 12 Pro", img: "assets/sprites/iphones/iphone12pro.png", speed: 6.0, goalDist: 4200 },
    { name: "iPhone 13 Pro", img: "assets/sprites/iphones/iphone13pro.png", speed: 6.2, goalDist: 4400 },
    { name: "iPhone 14 Pro", img: "assets/sprites/iphones/iphone14pro.png", speed: 6.4, goalDist: 4600 },
    { name: "iPhone 15 Pro", img: "assets/sprites/iphones/iphone15pro.png", speed: 6.6, goalDist: 4800 },
    { name: "iPhone 16 Pro", img: "assets/sprites/iphones/iphone16pro.png", speed: 6.8, goalDist: 5000 },
    { name: "iPhone 17 Pro", img: "assets/sprites/iphones/iphone17pro.png", speed: 7.0, goalDist: 5200 },
    { name: "iPhone 18 Pro", img: "assets/sprites/iphones/iphone18pro.png", speed: 7.2, goalDist: 5500 }
];
function getSaveData() {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {unlockedCount: 1, collected: [], duoUnlocked: false };
    try {
        return JSON.parse(raw);
    } catch {
        return {unlockedCount: 1, collected: [], duoUnlocked: false };
    }
}
function saveLevelCompete(levelIndex) {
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