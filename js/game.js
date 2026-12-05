const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const menuOverlay = document.getElementById("menu-overlay");
const levelGrid = document.getElementById("level-grid");
const progressText = document.getElementById("progress-text");
const duoBtn = document.getElementById("duo-btn");

const crashOverlay = document.getElementById("crash-overlay");
const crashVideo = document.getElementById("crash-video");
const retryBtn = document.getElementById("retry-btn");
const endingOverlay = document.getElementById("ending-overlay");

function loadImg(src) {
  const img = new Image();
  img.src = src;
  return img;
}

const bgImg = loadImg("assets/sprites/background/background.png");
const carterPlaneImg = loadImg("assets/sprites/character/carter_plane.png");
const luisImg = loadImg("assets/sprites/character/luis.png");
const duoImg = loadImg("assets/sprites/iphones/iphoneduo.png");
const airpodsImg = loadImg("assets/sprites/items/airpods.png");
const bossImg = loadImg("assets/sprites/boss/samsungs26ultra.png");
const androidBotImg = loadImg("assets/sprites/obstacles/androidbot.png");

const ARSENAL = [
  ...LEVELS.map(l => ({ name: l.name, img: loadImg(l.img), isDuo: false })),
  { name: "iPhone Duo", img: duoImg, isDuo: true }
];

const OBSTACLE_POOL = [
    { src: "assets/sprites/obstacles/ddr1.png", w: 46, h: 150 },
    { src: "assets/sprites/obstacles/ddr2.png", w: 46, h: 150 },
    { src: "assets/sprites/obstacles/ddr3.png", w: 50, h: 155 },
    { src: "assets/sprites/obstacles/ddr4.png", w: 52, h: 155 },
    { src: "assets/sprites/obstacles/ddr5.png", w: 54, h: 160 },
    { src: "assets/sprites/obstacles/rtx1080ti.png", w: 110, h: 64 },
    { src: "assets/sprites/obstacles/rtx2090.png", w: 115, h: 68 },
    { src: "assets/sprites/obstacles/rtx3090.png", w: 120, h: 72 },
    { src: "assets/sprites/obstacles/rtx4090.png", w: 125, h: 75 },
    { src: "assets/sprites/obstacles/rtx5090.png", w: 130, h: 78 },
    { src: "assets/sprites/obstacles/cables.png", w: 80, h: 110 },
    { src: "assets/sprites/obstacles/androidbot.png", w: 74, h: 84 }
].map(o => ({ ...o, img: loadImg(o.src) }));

let state = "MENU";
let currentLevelIdx = 0;
let targetPhoneImg = null;
let bgX = 0;
let distanceTraveled = 0;
let obstacles = [];
let spawnTimer = 0;
let showHitboxes = false;

let chaseTimer = 20.0;
let airpodsPickup = null;
let airpodsCollected = false;

let boss = { x: 770, y: 190, w: 110, h: 165, hp: 18, maxHp: 18, dir: 1, shootCooldown: 70 };
let nextAmmoIndex = 0;
let phoneProjectiles = [];
let botProjectiles = [];
let playerShootCooldown = 0;

const player = { x: -120, y: 230, w: 108, h: 82, vy: 0 };

function renderMenu() {
    const save = getSaveData();
    progressText.textContent = `iPhones Saved: ${save.collected.length} / ${LEVELS.length}`;
    levelGrid.innerHTML = "";

    LEVELS.forEach((lvl, idx) => {
        const btn = document.createElement("button");
        const unlocked = idx < save.unlockedCount;
        const done = save.collected.includes(lvl.name);
        btn.textContent = `${done ? "💎" : unlocked ? "📱" : "🔒"} ${lvl.name}`;
        btn.disabled = !unlocked;
        btn.onclick = () => startLevel(idx, false);
        levelGrid.appendChild(btn);
    });
    duoBtn.disabled = !save.duoUnlocked;
    duoBtn.textContent = save.duoUnlocked
        ? "PLAY FINAL: Get iPhone Duo & Battle S26 Ultra"
        : "🔒 FINAL: Save all 17 iPhones first";
    duoBtn.onclick = () => startLevel(LEVELS.length - 1, true);
}

function startLevel(idx, isFinalMode) {
    currentLevelIdx = idx;
    targetPhoneImg = isFinalMode ? duoImg : loadImg(LEVELS[idx].img);
    loadImg(LEVELS[idx].img);
    player.x = isFinalMode ? 220 : -120;
    player.y = 230;
    player.vy = 0;
    bgX = 0;
    distanceTraveled = 0;
    obstacles = [];
    spawnTimer = 60;
    airpodsPickup = null;
    airpodsCollected = false;
    chaseTimer = 20.0;

    boss = { x: 770, y: 190, w: 110, h: 165, hp: 18, maxHp: 18, dir: 1, shootCooldown: 65 };
    nextAmmoIndex = 0;
    phoneProjectiles = [];
    botProjectiles = [];
    playerShootCooldown = 0;

    menuOverlay.classList.add("hidden");
    crashOverlay.classList.add("hidden");
    endingOverlay.classList.add("hidden");
    state = isFinalMode ? "LOUIS_CHASE" : "INTRO";
}

function flap() {
  if (state === "PLAYING" || state === "LOUIS_CHASE" || state === "BOSS_FIGHT") {
    player.vy = -7.6;
  }
}

function shootPhone() {
    if (state !== "BOSS_FIGHT") return;
    if (playerShootCooldown > 0) return;
    if (nextAmmoIndex >= ARSENAL.length) return;

    const ammo = ARSENAL[nextAmmoIndex];
    phoneProjectiles.push({
        x: player.x + player.w,
        y: player.y + player.h / 2 - 22,
        w: ammo.isDuo ? 56 : 42,
        h: ammo.isDuo ? 78 : 64,
        speed: 10.5,
        name: ammo.name,
        img: ammo.img,
        isDuo: ammo.isDuo
    });
    nextAmmoIndex++;
    playerShootCooldown = 18;
}
window.addEventListener("keydown", (e) => {
  if (e.code === "Space" || e.code === "ArrowUp") {
    e.preventDefault();
    flap();
  }
  if (e.code === "KeyF" || e.code === "Enter") {
    e.preventDefault();
    shootPhone();
  }
  if (e.code === "KeyH") showHitboxes = !showHitboxes;
});

canvas.addEventListener("mousedown", (e) => {
  if (e.button === 2) {
    shootPhone();
  } else {
    flap();
  }
});

canvas.addEventListener("contextmenu", (e) => e.preventDefault());

retryBtn.onclick = () => {
  crashVideo.pause();
  crashVideo.currentTime = 0;
  startLevel(currentLevelIdx, state === "CRASHED_FINAL");
};

document.getElementById("menu-btn").onclick = () => {
  endingOverlay.classList.add("hidden");
  menuOverlay.classList.remove("hidden");
  renderMenu();
};

function triggerCrash(wasFinal) {
  state = wasFinal ? "CRASHED_FINAL" : "CRASHED";
  crashOverlay.classList.remove("hidden");
  crashVideo.currentTime = 0;
  crashVideo.play().catch(() => {});
}

function getHitbox(obj, padXRatio = 0.16, padYRatio = 0.18) {
  const px = obj.w * padXRatio;
  const py = obj.h * padYRatio;
  return { x: obj.x + px, y: obj.y + py, w: obj.w - px * 2, h: obj.h - py * 2 };
}

function rectsOverlap(a, b, padA = 0.16, padB = 0.14) {
  const ha = getHitbox(a, padA, padA);
  const hb = getHitbox(b, padB, padB);
  return ha.x < hb.x + hb.w && ha.x + ha.w > hb.x && ha.y < hb.y + hb.h && ha.y + ha.h > hb.y;
}

function scrollBackground(speed) {
  const bgScrollWidth = bgImg.naturalWidth > 0
    ? (bgImg.naturalWidth * (canvas.height / bgImg.naturalHeight))
    : 1920;
  bgX -= speed * 0.6;
  if (bgX <= -bgScrollWidth) bgX += bgScrollWidth;
}

function update() {
    const lvl = LEVELS[currentLevelIdx];
    if (state === "INTRO") {
        player.x += 5;
        if (player.x >= 280) {
            player.x = 280;
            state = "PLAYING";
        }
        return;
    }
    if (state === "PLAYING" || state === "LOUIS_CHASE") {
        scrollBackground(lvl.speed);
        distanceTraveled += lvl.speed;
        player.vy = Math.min(player.vy + 0.38, 10);
        player.y += player.vy;
        if (player.y < -10 || player.y + player.h > canvas.height + 10) {
            triggerCrash(state === "LOUIS_CHASE");
            return;
        }
        spawnTimer--;
        if (spawnTimer <= 0) {
            const template = OBSTACLE_POOL[Math.floor(Math.random() * OBSTACLE_POOL.length)];
            const lane = Math.floor(Math.random() * 3);
            const yPos = lane === 0 ? 0 : lane === 2 ? canvas.height - template.h : 160 + Math.random() * 140;
            obstacles.push({ x: canvas.width + 40, y: yPos, w: template.w, h: template.h, img: template.img });
            spawnTimer = Math.max(46, 92 - currentLevelIdx * 2);
        }
        for (let i = obstacles.length - 1; i >= 0; i--) {
            const ob = obstacles[i];
            ob.x -= lvl.speed;
            if (rectsOverlap(player, ob)) {
                triggerCrash(state === "LOUIS_CHASE");
                return;
            }
            if (ob.x + ob.w < -150) obstacles.splice(i, 1);
        }
        if (state === "PLAYING" && distanceTraveled >= lvl.goalDist) {
            saveLevelComplete(currentLevelIdx);
            state = "MENU";
            menuOverlay.classList.remove("hidden");
            renderMenu();
        }
        if (state === "LOUIS_CHASE") {
            chaseTimer -= 1 / 60;
            if (chaseTimer <= 0) {
                triggerCrash(true);
                return;
            }
            if (!airpodsCollected && !airpodsPickup && distanceTraveled > 900) {
                airpodsPickup = { x: canvas.width + 40, y: 150 + Math.random() * 220, w: 54, h: 54 };
            }
            if (airpodsPickup) {
                airpodsPickup.x -= lvl.speed;
                if (rectsOverlap(player, airpodsPickup)) {
                    airpodsCollected = true;
                    airpodsPickup = null;
                }
            }
            if (airpodsCollected && distanceTraveled >= 2500) {
                obstacles = [];
                player.x = 160;
                state = "BOSS_FIGHT";
            }
        }
    } else if (state === "BOSS_FIGHT") {
        scrollBackground(5.5);

        player.vy = Math.min(player.vy + 0.36, 9.5);
        player.y += player.vy;
        if (player.y < 0) { player.y = 0; player.vy = 0; }
        if (player.y + player.h > canvas.height) {
            triggerCrash(true);
            return;
        }

        if (playerShootCooldown > 0) playerShootCooldown--;

        boss.y += boss.dir * 3.1;
        if (boss.y < 30 || boss.y + boss.h > canvas.height - 30) boss.dir *= -1;

        boss.shootCooldown--;
        if (boss.shootCooldown <= 0) {
            botProjectiles.push({
                x: boss.x - 40,
                y: boss.y + boss.h / 2 - 28,
                w: 56,
                h: 64,
                vx: -7.5,
                vy: (player.y - boss.y) * 0.015
            });
            boss.shootCooldown = 62;
        }

        for (let i = botProjectiles.length - 1; i >= 0; i--) {
            const bot = botProjectiles[i];
            bot.x += bot.vx;
            bot.y += bot.vy;
            if (rectsOverlap(player, bot, 0.2, 0.16)) {
                triggerCrash(true);
                return;
            }
            if (bot.x + bot.w < -60) botProjectiles.splice(i, 1);
        }

        for (let i = phoneProjectiles.length - 1; i >= 0; i--) {
            const p = phoneProjectiles[i];
            p.x += p.speed;

            if (rectsOverlap(p, boss, 0.05, 0.1)) {
                phoneProjectiles.splice(i, 1);
                boss.hp = Math.max(0, boss.hp - 1);
                if (p.isDuo || boss.hp <= 0) {
                    state = "ENDING";
                    endingOverlay.classList.remove("hidden");
                    return;
                }
                continue;
            }
            if (p.x > canvas.width + 60) {
                phoneProjectiles.splice(i, 1);
                nextAmmoIndex = Math.max(0, nextAmmoIndex - 1);
            }
        }
    }
}

function drawPlayerPlane() {
    const angle = Math.max(-0.35, Math.min(0.55, player.vy * 0.05));
    ctx.save();
    ctx.translate(player.x + player.w / 2, player.y + player.h / 2);
    ctx.rotate(angle);
    if (carterPlaneImg.complete && carterPlaneImg.naturalWidth > 0) {
        ctx.drawImage(carterPlaneImg, -player.w / 2, -player.h / 2, player.w, player.h);
    }
    ctx.restore();

    if (showHitboxes) {
        const hb = getHitbox(player);
        ctx.strokeStyle = "#ff4444";
        ctx.lineWidth = 2;
        ctx.strokeRect(hb.x, hb.y, hb.w, hb.h);
    }
}

function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (bgImg.complete && bgImg.naturalWidth > 0) {
        const drawW = bgImg.naturalWidth * (canvas.height / bgImg.naturalHeight);
        ctx.drawImage(bgImg, bgX, 0, drawW, canvas.height);
        ctx.drawImage(bgImg, bgX + drawW, 0, drawW, canvas.height);
    }

    obstacles.forEach(ob => {
        if (ob.img.complete && ob.img.naturalWidth > 0) ctx.drawImage(ob.img, ob.x, ob.y, ob.w, ob.h);
        if (showHitboxes) {
            const hb = getHitbox(ob, 0.14, 0.14);
            ctx.strokeStyle = "#ff4444";
            ctx.strokeRect(hb.x, hb.y, hb.w, hb.h);
        }
    });

    if (state === "PLAYING") {
        const remaining = LEVELS[currentLevelIdx].goalDist - distanceTraveled;
        if (remaining < 750 && targetPhoneImg && targetPhoneImg.complete) {
            ctx.drawImage(targetPhoneImg, player.x + remaining, 220, 60, 90);
        }
    }

    if (state === "LOUIS_CHASE") {
        if (luisImg.complete) ctx.drawImage(luisImg, 720, 260, 84, 84);
        if (!airpodsCollected) {
            if (duoImg.complete) ctx.drawImage(duoImg, 765, 225, 48, 70);
            if (airpodsPickup && airpodsImg.complete) {
                ctx.drawImage(airpodsImg, airpodsPickup.x, airpodsPickup.y, airpodsPickup.w, airpodsPickup.h);
            }
        } else {
            const duoX = player.x + Math.max(0, 2500 - distanceTraveled);
            if (duoImg.complete) ctx.drawImage(duoImg, duoX, 235, 56, 82);
        }
        ctx.fillStyle = "#ff7b72";
        ctx.font = "bold 20px sans-serif";
        ctx.fillText(`Save Target: ${LEVELS[currentLevelIdx].name}`, 20, 32);
    }

    if (state === "BOSS_FIGHT") {
        if (bossImg.complete) ctx.drawImage(bossImg, boss.x, boss.y, boss.w, boss.h);
        botProjectiles.forEach(bot => {
            if (androidBotImg.complete) ctx.drawImage(androidBotImg, bot.x, bot.y, bot.w, bot.h);
        });

        phoneProjectiles.forEach(p => {
            if (p.img.complete) ctx.drawImage(p.img, p.x, p.y, p.w, p.h);
        });

        ctx.fillStyle = "#21262d";
        ctx.fillRect(620, 20, 300, 22);
        ctx.fillStyle = "#da3633";
        ctx.fillRect(620, 20, 300 * (boss.hp / boss.maxHp), 22);
        ctx.strokeStyle = "#ffffff";
        ctx.strokeRect(620, 20, 300, 22);
        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 13px sans-serif";
        ctx.fillText(`SAMSUNG S26 ULTRA HP: ${boss.hp} / ${boss.maxHp}`, 655, 36);

        const loadedName = nextAmmoIndex < ARSENAL.length ? ARSENAL[nextAmmoIndex].name : "FINAL SHOT IN FLIGHT!";
        ctx.fillStyle = "#58a6ff";
        ctx.font = "bold 18px sans-serif";
        ctx.fillText(`LOADED AMMO [Press F / Right-Click]: ${loadedName}`, 20, 36);
    }

    drawPlayerPlane();

    if (state === "PLAYING" || state === "INTRO") {
        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 18px sans-serif";
        ctx.fillText(`Infinity Target: ${LEVELS[currentLevelIdx].name}`, 20, 32);
    }
}

function loop() {
    update();
    draw();
    requestAnimationFrame(loop);
}

renderMenu();
loop();