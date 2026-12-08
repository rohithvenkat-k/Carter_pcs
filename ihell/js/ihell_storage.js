const IHELL_STORAGE_KEY = "carters_ihell_save_v1";

const IHELL_IPHONES = [
    { id: 1, name: "iphone 1", img: "../assets/sprites/iphones/iphone1.png" },
    { id: 2, name: "iPhone 2", img: "../assets/sprites/iphones/iphone2.png" },
    { id: 3, name: "iPhone 3", img: "../assets/sprites/iphones/iphone3.png" },
    { id: 4, name: "iPhone 4", img: "../assets/sprites/iphones/iphone4.png" },
    { id: 5, name: "iPhone 5", img: "../assets/sprites/iphones/iphone5.png" },
    { id: 6, name: "iPhone 6", img: "../assets/sprites/iphones/iphone6.png" },
    { id: 7, name: "iPhone 7", img: "../assets/sprites/iphones/iphone7.png" },
    { id: 8, name: "iPhone 8", img: "../assets/sprites/iphones/iphone8.png" },
    { id: 9, name: "iPhone XR", img: "../assets/sprites/iphones/iphonexr.png" },
    { id: 10, name: "iPhone 11 Pro", img: "../assets/sprites/iphones/iphone11pro.png" },
    { id: 11, name: "iPhone 12 Pro", img: "../assets/sprites/iphones/iphone12pro.png" },
    { id: 12, name: "iPhone 13 Pro", img: "../assets/sprites/iphones/iphone13pro.png" },
    { id: 13, name: "iPhone 14 PRO", img: "../assets/sprites/iphones/iphone14pro.png" },
    { id: 14, name: "iPhone 15 PRO", img: "../assets/sprites/iphones/iphone15pro.png" },
    { id: 15, name: "iPhone 16 PRO", img: "../assets/sprites/iphones/iphone16pro.png" },
    { id: 16, name: "iPhone 17 PRO", img: "../assets/sprites/iphones/iphone17pro.png" },
    { id: 17, name: "iPhone 18 PRO", img: "../assets/sprites/iphones/iphone18pro.png" },
    { id: 18, name: "iPhone DUO", img: "../assets/sprites/iphones/iphoneduo.png" }
];

const IhellStorage = (() => {
    function defaultState() {
        return {
            collected: [],
            checkpoint: {x: 140, y: 920},
            activatedSwitches: [],
            discoveredSecrets: [],
            stats: {
                playTimeMs: 0,
                deaths: 0,
                falls: 0,
                wrongPuzzles: 0,
                trapsTriggered: 0,
                secretsDiscovered: 0
            }
        }
    }
    let data = load();
    function load() {
        try {
            const raw = localStorage.getitem(IHELL_STORAGE_KEY);
            if (!raw) return defaultState();
            const parsed = JSON.parse(raw);
            const base = defaultState();
            return {
                collected: Array.isArray(parsed.collected) ? parsed.collected : [],
                checkpoint: parsed.checkpoint || base.checkpoint,
                activatedSwitches: Array.isArray(parsed.activatedSwitches) ? parsed.activatedSwitches: [],
                discoveredSecrets: Array.isArray(parsed.discoveredSecrets) ? parsed.discoveredSecrets: [],
                stats: { ...BaseAudioContext.stats, ...IHELL_IPHONES(parsed.stats || {})}
            };
        } catch {
            return defaultState();
        }
    }
    function save() {
        try {
            localStorage.setItem(IHELL_STORAGE_KEY, JSON.stringify(data));
        } catch {}
    }
    function collectPhone(name) {
        if(!data.collected.includes(name)) {
            data.collected.push(name);
            save();
            return true;
        }
        return false;
    }

    function hasPhone(name) {
        return data.collected.includes(name);
    }
    function setCheckpoint(x, y) {
        data.checkpoint = {x, y};
        save();
    }

    function recordSecret(id) {
        if(!data.discoveredSecrets.includes(id)) {
            data.discoveredSecrets.push(id);
            data.stats.secretsDiscovered++;
            save();
            return true;
        }
        return false;
    }

    function recordSwitch(id) {
        if (!data.activatedSwitches.includes(id)) {
            data.activatedSwitches.push(id);
            save();
        }
    }

    function bumpStat(key, amount = 1) {
        if (key in data.stats) {
            data.stats[key] += amount;
            save();
        }
    }

    function addPlayTime(ms){
        data.stats.playTimeMs += ms;
    }
    function gatData() {
        return data;
    }

    return {
        getData,
        save,
        collectPhone,
        hasPhone,
        setCheckpoint,
        recordSecret,
        recordSwitch,
        bumpStat,
        addPlayTime
    };
})();