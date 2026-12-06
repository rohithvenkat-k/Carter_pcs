const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const menuOverlay = document.getElementById("menu-overlay");
const levelGrid = document.getElementById("level-grid");
const progressText = document.getElementById("progress-text");
const duoBtn = document.getElementById("duo-btn");
const bossBtn = document.getElementById("boss-btn");
const actionBtn = document.getElementById("action-btn");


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
  { src: "assets/sprites/obstacles/rtx5090.png", w: 130, h: 78 }
].map(o => ({ ...o, img: loadImg(o.src) }));

let state = "MENU";
let currentLevelIdx = 0;
let targetPhoneImg = null;
let bgX = 0;
let distanceTraveled = 0;
let obstacles = [];
let spawnTimer = 0;
let showHitboxes = false;

const keys = { upInput: false, downInput: false }; // upInput = S/ArrowDown (climb), downInput = W/ArrowUp (dive/engine off)
let engineOn = true;
let fuel = 100;
const player = { x: -120, y: 230, w: 108, h: 82, vy: 0 };

let chaseTimer = 30.0;
let airpodsPickup = null;
let airpodsAmmo = 0;
let thrownAirpods = [];
let luisState = { x: 680, y: 270, w: 84, h: 84, distracted: false };
let droppedDuo = null;


let boss = { x: 770, y: 190, w: 110, h: 165, hp: 18, maxHp: 18, dir: 1, shootCooldown: 70 };
let nextAmmoIndex = 0;
let phoneProjectiles = [];
let botProjectiles = [];
let playerShootCooldown = 0;

function renderMenu() {
  const save = getSaveData();
  progressText.textContent = `iPhones Saved: ${save.collected.length} / ${LEVELS.length}`;
  levelGrid.innerHTML = "";
  actionBtn.classList.add("hidden");

  LEVELS.forEach((lvl, idx) => {
    const btn = document.createElement("button");
    const unlocked = idx < save.unlockedCount;
    const done = save.collected.includes(lvl.name);
    btn.textContent = `${done ? "💎" : unlocked ? "📱" : "🔒"} ${lvl.name}`;
    btn.disabled = !unlocked;
    btn.onclick = () => startStage("LEVEL", idx);
    levelGrid.appendChild(btn);
  });

  duoBtn.disabled = !save.duoUnlocked;
  duoBtn.textContent = save.duoUnlocked
    ? `${save.bossUnlocked ? "💎" : "🐕"} Stage 18: Louis Chase (iPhone Duo)`
    : "🔒 Stage 18: Save all 17 iPhones first";
  duoBtn.onclick = () => startStage("DUO", LEVELS.length - 1);
  bossBtn.disabled = !save.bossUnlocked;
  bossBtn.textContent = save.bossUnlocked
    ? "🔥 Stage 19: Battle Samsung S26 Ultra"
    : "🔒 Stage 19: Rescue iPhone Duo first";
  bossBtn.onclick = () => startStage("BOSS", LEVELS.length - 1);
}

function startStage(mode, idx = 0) {
  currentLevelIdx = idx;
  targetPhoneImg = mode === "LEVEL" ? loadImg(LEVELS[idx].img) : duoImg;

  player.x = mode === "LEVEL" ? -120 : 180;
  player.y = 220;
  player.vy = 0;
  engineOn = true;
  fuel = 100;
  keys.upInput = false;
  keys.downInput = false;
  bgX = 0;
  distanceTraveled = 0;
  obstacles = [];
  spawnTimer = 70;
  chaseTimer = 30.0;
  airpodsPickup = { x: 750, y: 150, w: 54, h: 54 };
  airpodsAmmo = 0;
  thrownAirpods = [];
  luisState = { x: 680, y: 275, w: 84, h: 84, distracted: false };
  droppedDuo = null;
  boss = { x: 770, y: 190, w: 110, h: 165, hp: 18, maxHp: 18, dir: 1, shootCooldown: 75 };
  nextAmmoIndex = 0;
  phoneProjectiles = [];
  botProjectiles = [];
  playerShootCooldown = 0;
  menuOverlay.classList.add("hidden");
  crashOverlay.classList.add("hidden");
  endingOverlay.classList.add("hidden");
  if (mode === "LEVEL") {
    state = "INTRO";
    actionBtn.classList.add("hidden");
  } else if (mode === "DUO") {
    state = "LOUIS_CHASE";
    actionBtn.textContent = "🎧 THROW AIRPODS (F)";
    actionBtn.classList.remove("hidden");
  } else if (mode === "BOSS") {
    state = "BOSS_FIGHT";
    actionBtn.textContent = "📱 SHOOT iPHONE (F)";
    actionBtn.classList.remove("hidden");
  }
}

function triggerPrimaryAction() {
  if (state === "LOUIS_CHASE") {
    if (airpodsAmmo > 0 && playerShootCooldown <= 0) {
      thrownAirpods.push({
        x: player.x + player.w,
        y: player.y + player.h / 2 - 16,
        w: 44,
        h: 44,
        vx: 8.5,
        vy: -2.2
      });
      airpodsAmmo--;
      playerShootCooldown = 25;
    }
  } else if (state === "BOSS_FIGHT") {
    if (playerShootCooldown <= 0 && nextAmmoIndex < ARSENAL.length) {
      const ammo = ARSENAL[nextAmmoIndex];
      phoneProjectiles.push({
        x: player.x + player.w,
        y: player.y + player.h / 2 - (ammo.isDuo ? 24 : 32),
        w: ammo.isDuo ? 78 : 42,
        h: ammo.isDuo ? 48 : 64,
        speed: 10.0,
        name: ammo.name,
        img: ammo.img,
        isDuo: ammo.isDuo
      });
      nextAmmoIndex++;
      playerShootCooldown = 18;
    }
  }
}

actionBtn.onclick = triggerPrimaryAction;

window.addEventListener("keydown", (e) => {
  if (e.code === "KeyS" || e.code === "ArrowDown") {
    e.preventDefault();
    keys.upInput = true;
    if (fuel > 0) engineOn = true; // Pressing S / Down turns engine ON to climb or resume autopilot
  }
  if (e.code === "KeyW" || e.code === "ArrowUp") {
    e.preventDefault();
    keys.downInput = true;
    engineOn = false;
  }
  if (e.code === "KeyF" || e.code === "Enter") {
    e.preventDefault();
    triggerPrimaryAction();
  }
  if (e.code === "KeyH") showHitboxes = !showHitboxes;
});

window.addEventListener("keyup", (e) => {
  if (e.code === "KeyS" || e.code === "ArrowDown") keys.upInput = false;
  if (e.code === "KeyW" || e.code === "ArrowUp") keys.downInput = false;
});

canvas.addEventListener("mousedown", (e) => {
  if (e.button === 2) triggerPrimaryAction();
});

canvas.addEventListener("contextmenu", (e) => e.preventDefault());

retryBtn.onclick = () => {
  crashVideo.pause();
  crashVideo.currentTime = 0;
  if (state === "CRASHED_DUO") startStage("DUO", LEVELS.length - 1);
  else if (state === "CRASHED_BOSS") startStage("BOSS", LEVELS.length - 1);
  else startStage("LEVEL", currentLevelIdx);
};

document.getElementById("menu-btn").onclick = () => {
  endingOverlay.classList.add("hidden");
  menuOverlay.classList.remove("hidden");
  renderMenu();
};

function triggerCrash() {
  actionBtn.classList.add("hidden");
  if (state === "LOUIS_CHASE") state = "CRASHED_DUO";
  else if (state === "BOSS_FIGHT") state = "CRASHED_BOSS";
  else state = "CRASHED";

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

function updateFlightAndFuel(dt, allowFloorCrash = true) {
  if (fuel <= 0) {
    fuel = 0;
    engineOn = false;
  }
  if (keys.downInput) {
    // W / Up: Engine OFF, dive down, 0 fuel consumed
    engineOn = false;
    player.vy = Math.min(player.vy + 0.18 * dt, 4.8);
  } else if (keys.upInput && fuel > 0) {
    engineOn = true;
    player.vy = Math.max(player.vy - 0.22 * dt, -4.4);
    fuel = Math.max(0, fuel - 0.11 * dt);
  } else if (engineOn && fuel > 0) {
    player.vy *= Math.pow(0.84, dt);
    if (Math.abs(player.vy) < 0.05) player.vy = 0;
    fuel = Math.max(0, fuel - 0.025 * dt);
  } else {
    player.vy = Math.min(player.vy + 0.14 * dt, 4.2);
  }
  player.y += player.vy * dt;
  if (player.y < 0) {
    player.y = 0;
    player.vy = 0;
  }
  if (player.y + player.h > canvas.height) {
    if (allowFloorCrash) return false;
    player.y = canvas.height - player.h;
    player.vy = 0;
  }
  return true;
}

function drawLandscapeDuo(x, y, w, h) {
  ctx.save();
  ctx.translate(x + w / 2, y + h / 2);
  ctx.rotate(Math.PI / 2); // Rotate portrait sprite 90 degrees into landscape orientation
  if (duoImg.complete && duoImg.naturalWidth > 0) {
    ctx.drawImage(duoImg, -h / 2, -w / 2, h, w);
  }
  ctx.restore();
}

let lastTime = 0;

function update(dt) {
  const lvl = LEVELS[currentLevelIdx];

  if (state === "INTRO") {
    player.x += 3.5 * dt;
    if (player.x >= 260) {
      player.x = 260;
      state = "PLAYING";
    }
    return;
  }
  if (state === "PLAYING") {
    scrollBackground(lvl.speed * dt);
    distanceTraveled += lvl.speed * dt;

    if (!updateFlightAndFuel(dt, true)) {
      triggerCrash();
      return;
    }

    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      const template = OBSTACLE_POOL[Math.floor(Math.random() * OBSTACLE_POOL.length)];
      const lane = Math.floor(Math.random() * 3);
      const yPos = lane === 0 ? 0 : lane === 2 ? canvas.height - template.h : 160 + Math.random() * 140;
      obstacles.push({ x: canvas.width + 40, y: yPos, w: template.w, h: template.h, img: template.img });
      spawnTimer = Math.max(95, 145 - currentLevelIdx * 2);
    }

    for (let i = obstacles.length - 1; i >= 0; i--) {
      const ob = obstacles[i];
      ob.x -= lvl.speed * dt;
      if (rectsOverlap(player, ob)) {
        triggerCrash();
        return;
      }
      if (ob.x + ob.w < -150) obstacles.splice(i, 1);
    }
    if (distanceTraveled >= lvl.goalDist) {
      saveLevelComplete(currentLevelIdx);
      state = "MENU";
      menuOverlay.classList.remove("hidden");
      renderMenu();
    }
  } else if (state === "LOUIS_CHASE") {
    scrollBackground(3.4 * dt);
    if (!updateFlightAndFuel(dt, true)) {
      triggerCrash();
      return;
    }

    if (playerShootCooldown > 0) playerShootCooldown -= dt;
    chaseTimer -= dt / 60;
    if (chaseTimer <= 0) {
      triggerCrash();
      return;
    }

    if (!airpodsPickup && airpodsAmmo === 0 && !luisState.distracted) {
      airpodsPickup = { x: canvas.width + 40, y: 110 + Math.random() * 220, w: 54, h: 54 };
    }

    if (airpodsPickup) {
      airpodsPickup.x -= 3.2 * dt;
      if (rectsOverlap(player, airpodsPickup, 0.12, 0.1)) {
        airpodsAmmo = 3; // Grants 3 AirPod throws!
        airpodsPickup = null;
      } else if (airpodsPickup.x + airpodsPickup.w < -60) {
        airpodsPickup = null;
      }
    }

    for (let i = thrownAirpods.length - 1; i >= 0; i--) {
      const pod = thrownAirpods[i];
      pod.x += pod.vx * dt;
      pod.vy += 0.14 * dt;
      pod.y += pod.vy * dt;

      // Once thrown far ahead past Luis, Luis drops the iPhone Duo and chases the AirPods!
      if (!luisState.distracted && pod.x > luisState.x + 80) {
        luisState.distracted = true;
        droppedDuo = { x: luisState.x, y: 315, w: 82, h: 48 };
      }

      if (pod.x > canvas.width + 80 || pod.y > canvas.height + 60) {
        thrownAirpods.splice(i, 1);
      }
    }

    if (luisState.distracted) {
      luisState.x += 5.2 * dt;
      if (droppedDuo) {
        droppedDuo.x -= 2.8 * dt;
        if (rectsOverlap(player, droppedDuo, 0.12, 0.05)) {
          saveDuoComplete();
          actionBtn.classList.add("hidden");
          state = "MENU";
          menuOverlay.classList.remove("hidden");
          renderMenu();
          return;
        }
      }
    }
  } else if (state === "BOSS_FIGHT") {
    scrollBackground(3.2 * dt);
    if (!updateFlightAndFuel(dt, true)) {
      triggerCrash();
      return;
    }

    if (playerShootCooldown > 0) playerShootCooldown -= dt;

    boss.y += boss.dir * 2.0 * dt;
    if (boss.y < 30 || boss.y + boss.h > canvas.height - 30) boss.dir *= -1;

    boss.shootCooldown -= dt;
    if (boss.shootCooldown <= 0) {
      botProjectiles.push({
        x: boss.x - 40,
        y: boss.y + boss.h / 2 - 28,
        w: 56,
        h: 64,
        vx: -4.8,
        vy: (player.y - boss.y) * 0.01
      });
      boss.shootCooldown = 95;
    }
    for (let i = botProjectiles.length - 1; i >= 0; i--) {
      const bot = botProjectiles[i];
      bot.x += bot.vx * dt;
      bot.y += bot.vy * dt;
      if (rectsOverlap(player, bot, 0.2, 0.16)) {
        triggerCrash();
        return;
      }
      if (bot.x + bot.w < -60) botProjectiles.splice(i, 1);
    }

    for (let i = phoneProjectiles.length - 1; i >= 0; i--) {
      const p = phoneProjectiles[i];
      p.x += p.speed * dt;

      if (rectsOverlap(p, boss, 0.05, 0.1)) {
        phoneProjectiles.splice(i, 1);
        boss.hp = Math.max(0, boss.hp - 1);

        if (p.isDuo || boss.hp <= 0) {
          actionBtn.classList.add("hidden");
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
  const angle = Math.max(-0.32, Math.min(0.45, player.vy * 0.06));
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

function drawFlightHUD() {
  // Fuel Bar (Top Left below title)
  ctx.fillStyle = "#21262d";
  ctx.fillRect(20, 46, 180, 14);
  ctx.fillStyle = fuel > 30 ? "#3fb950" : "#f85149";
  ctx.fillRect(20, 46, 180 * (fuel / 100), 14);
  ctx.strokeStyle = "#8b949e";
  ctx.strokeRect(20, 46, 180, 14);

  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 12px sans-serif";
  ctx.fillText(`FUEL: ${Math.ceil(fuel)}%`, 26, 57);

  // Engine Status Badge
  ctx.fillStyle = engineOn ? "#58a6ff" : "#ff7b72";
  ctx.fillText(engineOn ? "ENGINE: ON (AUTOPILOT)" : "ENGINE: OFF (PRESS S/DOWN)", 212, 57);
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
    if (luisImg.complete) ctx.drawImage(luisImg, luisState.x, luisState.y, luisState.w, luisState.h);

    if (!luisState.distracted) {
      drawLandscapeDuo(luisState.x + 10, luisState.y - 34, 78, 46);
    } else if (droppedDuo) {
      drawLandscapeDuo(droppedDuo.x, droppedDuo.y, droppedDuo.w, droppedDuo.h);
    }
    if (airpodsPickup && airpodsImg.complete) {
      ctx.drawImage(airpodsImg, airpodsPickup.x, airpodsPickup.y, airpodsPickup.w, airpodsPickup.h);
    }
    thrownAirpods.forEach(pod => {
      if (airpodsImg.complete) ctx.drawImage(airpodsImg, pod.x, pod.y, pod.w, pod.h);
    });

    ctx.fillStyle = "#ff7b72";
    ctx.font = "bold 18px sans-serif";
    ctx.fillText(`TIMER: ${chaseTimer.toFixed(1)}s | AirPod Throws: ${airpodsAmmo} / 3`, 20, 32);
    drawFlightHUD();
  }

  if (state === "BOSS_FIGHT") {
    if (bossImg.complete) ctx.drawImage(bossImg, boss.x, boss.y, boss.w, boss.h);
    botProjectiles.forEach(bot => {
      if (androidBotImg.complete) ctx.drawImage(androidBotImg, bot.x, bot.y, bot.w, bot.h);
    });

    phoneProjectiles.forEach(p => {
      if (p.isDuo) drawLandscapeDuo(p.x, p.y, p.w, p.h);
      else if (p.img.complete) ctx.drawImage(p.img, p.x, p.y, p.w, p.h);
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
    ctx.fillText(`LOADED AMMO [F / Right-Click]: ${loadedName}`, 20, 32);
    drawFlightHUD();
  }

  drawPlayerPlane();

  if (state === "PLAYING" || state === "INTRO") {
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 18px sans-serif";
    ctx.fillText(`Save Target: ${LEVELS[currentLevelIdx].name}`, 20, 32);
    drawFlightHUD();
  }
}

function loop(timestamp) {
  if (!lastTime) lastTime = timestamp;
  const dt = Math.min((timestamp - lastTime) / (1000 / 60), 3);
  lastTime = timestamp;

  update(dt);
  draw();
  requestAnimationFrame(loop);
}

renderMenu();
requestAnimationFrame(loop);