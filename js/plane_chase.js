const PlaneChaseGame = (() => {
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  const menuOverlay = document.getElementById("menu-overlay");
  const levelGrid = document.getElementById("level-grid");
  const progressText = document.getElementById("progress-text");
  const duoBtn = document.getElementById("duo-btn");
  const bossBtn = document.getElementById("boss-btn");
  const actionBtn = document.getElementById("action-btn");
  const skipBtn = document.getElementById("skip-btn");

  const crashOverlay = document.getElementById("crash-overlay");
  const crashVideo = document.getElementById("crash-video");
  const retryBtn = document.getElementById("retry-btn");
  const crashMenuBtn = document.getElementById("crash-menu-btn");
  const endingOverlay = document.getElementById("ending-overlay");
  const endingMenuBtn = document.getElementById("menu-btn");

  let isRunning = false;
  let rafId = null;
  let audioCtx = null;

  function ensureAudio() {
    if (!audioCtx) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (AudioContextClass) audioCtx = new AudioContextClass();
    }
    if (audioCtx && audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
  }

  function playTone(freq, endFreq, duration, type = "sine", vol = 0.12, delay = 0) {
    if (!audioCtx || !isRunning) return;
    const now = audioCtx.currentTime + delay;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  const SFX = {
    blip() {
      playTone(520, 620, 0.04, "square", 0.03);
    },
    throwPod() {
      playTone(320, 780, 0.18, "triangle", 0.14);
    },
    dodge() {
      playTone(680, 260, 0.16, "sawtooth", 0.11);
    },
    shootPhone() {
      playTone(760, 240, 0.15, "square", 0.12);
    },
    botShoot() {
      playTone(210, 95, 0.22, "sawtooth", 0.09);
    },
    bossHit() {
      playTone(160, 48, 0.26, "sawtooth", 0.18);
      playTone(440, 220, 0.12, "square", 0.1);
    },
    pickup() {
      playTone(587, 587, 0.09, "sine", 0.14, 0);
      playTone(880, 880, 0.16, "sine", 0.14, 0.08);
    },
    liftoff() {
      playTone(180, 420, 0.35, "triangle", 0.13);
    },
    engineStall() {
      playTone(240, 75, 0.38, "sawtooth", 0.11);
    },
    victory() {
      playTone(523, 523, 0.12, "triangle", 0.15, 0);
      playTone(659, 659, 0.12, "triangle", 0.15, 0.11);
      playTone(784, 784, 0.12, "triangle", 0.15, 0.22);
      playTone(1046, 1046, 0.32, "triangle", 0.16, 0.33);
    }
  };

  function loadImg(src) {
    const img = new Image();
    img.src = src;
    return img;
  }

  const bgImg = loadImg("assets/sprites/background/background.png");
  const carterImg = loadImg("assets/sprites/character/carter.png");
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
    { src: "assets/sprites/obstacles/ddr1.png", w: 68, h: 210 },
    { src: "assets/sprites/obstacles/ddr2.png", w: 68, h: 210 },
    { src: "assets/sprites/obstacles/ddr3.png", w: 72, h: 215 },
    { src: "assets/sprites/obstacles/ddr4.png", w: 74, h: 215 },
    { src: "assets/sprites/obstacles/ddr5.png", w: 76, h: 220 },
    { src: "assets/sprites/obstacles/rtx1080ti.png", w: 155, h: 92 },
    { src: "assets/sprites/obstacles/rtx2090.png", w: 162, h: 96 },
    { src: "assets/sprites/obstacles/rtx3090.png", w: 170, h: 102 },
    { src: "assets/sprites/obstacles/rtx4090.png", w: 178, h: 108 },
    { src: "assets/sprites/obstacles/rtx5090.png", w: 185, h: 114 }
  ].map(o => ({ ...o, img: loadImg(o.src) }));

  let state = "MENU";
  let stageMode = "LEVEL";
  let currentLevelIdx = 0;
  let targetPhoneImg = null;
  let bgX = 0;
  let distanceTraveled = 0;
  let obstacles = [];
  let spawnTimer = 0;
  let obstacleWaveCount = 0;
  let showHitboxes = false;
  let animClock = 0;

  const RUNWAY_Y = 472;
  const RUNWAY_HEIGHT = 68;
  const GROUND_PLANE_Y = RUNWAY_Y - 76;
  const START_RUNWAY_LENGTH = 1350;
  const TAKEOFF_SPEED_KTS = 110;
  const MAX_SPEED_KTS = 160;
  let currentSpeedKts = 0;
  let runwayScroll = 0;
  let takeoffDistance = 0;
  let fellOffRunway = false;

  let phonePickup = { dist: 0, y: 200, w: 58, h: 88, collected: false };
  let bannerMsg = "";
  let bannerTimer = 0;

  let postObjectiveSprint = false;
  let sprintGoalDist = 0;
  let sprintMeters = 100;

  const keys = { upInput: false, downInput: false, accelInput: false, brakeInput: false };
  let engineOn = true;
  let fuel = 100;
  const player = { x: 110, y: GROUND_PLANE_Y, w: 108, h: 82, vx: 0, vy: 0, pitch: 0, liftForce: 0, dragCoeff: 0.032 };
  let windStreaks = [];
  let engineHumTimer = 0;

  let cutsceneType = "";
  let cutsceneStep = 0;
  let cutsceneTimer = 0;
  let cutsceneTypeIndex = 0;
  let lastBlipChar = 0;
  let sceneActors = {};
  let transitionAlpha = 0;
  let transitionPhase = "NONE";
  let bossTauntTimer = 0;
  let bossTauntText = "";

  let chaseTimer = 60.0;
  let airpodsPickup = null;
  let airpodsAmmo = 0;
  let airpodsThrowsCount = 0;
  let thrownAirpods = [];
  let luisState = { x: 700, y: 240, w: 86, h: 86, vx: 2.6, vy: -3.6, bounceTimer: 35, dodgeCooldown: 0, distracted: false };
  let droppedDuo = null;

  let boss = { x: 770, y: 190, w: 110, h: 165, hp: 18, maxHp: 18, dir: 1, shootCooldown: 70 };
  let nextAmmoIndex = 0;
  let phoneProjectiles = [];
  let botProjectiles = [];
  let playerShootCooldown = 0;
  let lastTime = 0;

  const CUTSCENES = {
    OPENING: [
      { speaker: "NARRATOR", text: "Morning at CarterPCs HQ... Carter wakes up and checks his display shelf for his beloved iPhone DUO.", duration: 220 },
      { speaker: "CARTER", text: "Wait... where is my iPhone DUO?! The stand is completely empty!", duration: 210 },
      { speaker: "LUIS", text: "*Sneaking out the back door* Hehehe... the iPhone DUO belongs to the Android crew now!", duration: 210 },
      { speaker: "SAMSUNG S26 ULTRA", text: "*Crashes through the sky* Good work, Luis! Now you AND the DUO are coming with me!", duration: 230 },
      { speaker: "CARTER", text: "NO! They kidnapped Luis with my DUO and scattered all 17 iPhones! Heading to the airfield now!", duration: 240 }
    ],
    DUO_INTRO: [
      { speaker: "CARTER", text: "Got you, Luis... I'm coming to get the DUO!", duration: 190 },
      { speaker: "CARTER (TO YOU)", text: "Hey player—Luis is fast and dodges almost everything! Collect AirPods and keep throwing!", duration: 220 },
      { speaker: "CARTER", text: "*Heads out to the runway and fires up the plane* Let's roll!", duration: 170 }
    ],
    BOSS_INTRO: [
      { speaker: "SAMSUNG S26 ULTRA", text: "Hahahah Carter, look—I'm the king of 2026 mobiles, and your iPhones aren't capable of defeating me!", duration: 250 },
      { speaker: "CARTER", text: "Oh yeah? Let's see about that! *Heads to the cockpit and starts the plane*", duration: 190 }
    ]
  };

  function showBanner(text, duration = 140) {
    bannerMsg = text;
    bannerTimer = duration;
  }

  function initWindStreaks() {
    windStreaks = [];
    for (let i = 0; i < 16; i++) {
      windStreaks.push({
        x: Math.random() * canvas.width,
        y: 30 + Math.random() * (RUNWAY_Y - 50),
        len: 28 + Math.random() * 55,
        speed: 6 + Math.random() * 6,
        alpha: 0.08 + Math.random() * 0.14
      });
    }
  }

  function renderMenu() {
    const save = getSaveData();
    progressText.textContent = `iPhones Saved: ${save.collected.length} / ${LEVELS.length} (All 17 required to unlock Stage 18)`;
    levelGrid.innerHTML = "";
    actionBtn.classList.add("hidden");
    skipBtn.classList.add("hidden");

    LEVELS.forEach((lvl, idx) => {
      const btn = document.createElement("button");
      const unlocked = idx < save.unlockedCount;
      const done = save.collected.includes(lvl.name);
      btn.textContent = `${done ? "💎" : unlocked ? "📱" : "🔒"} ${lvl.name} (${lvl.meters}m)`;
      btn.disabled = !unlocked;
      btn.onclick = () => {
        ensureAudio();
        startStage("LEVEL", idx);
      };
      levelGrid.appendChild(btn);
    });

    duoBtn.disabled = !save.duoUnlocked;
    duoBtn.textContent = save.duoUnlocked
      ? `${save.bossUnlocked ? "💎" : "🐕"} Stage 18: Louis Chase (iPhone Duo)`
      : `🔒 Stage 18: Collect All 17 iPhones (${save.collected.length}/17)`;
    duoBtn.onclick = () => {
      ensureAudio();
      startStage("DUO", LEVELS.length - 1);
    };

    bossBtn.disabled = !save.bossUnlocked;
    bossBtn.textContent = save.bossUnlocked
      ? "🔥 Stage 19: Battle Samsung S26 Ultra"
      : "🔒 Stage 19: Rescue iPhone Duo first";
    bossBtn.onclick = () => {
      ensureAudio();
      startStage("BOSS", LEVELS.length - 1);
    };
  }

  function beginCutscene(type) {
    cutsceneType = type;
    cutsceneStep = 0;
    cutsceneTimer = CUTSCENES[type][0].duration;
    cutsceneTypeIndex = 0;
    lastBlipChar = 0;
    transitionAlpha = 0;
    transitionPhase = "NONE";
    state = "CUTSCENE";
    skipBtn.classList.remove("hidden");

    if (type === "OPENING") {
      sceneActors = {
        carterX: 210,
        carterY: 320,
        luisX: 520,
        luisY: 325,
        duoX: 575,
        duoY: 295,
        s26X: 740,
        s26Y: -180
      };
    } else if (type === "DUO_INTRO") {
      sceneActors = {
        carterX: 220,
        carterY: 315,
        luisX: 660,
        luisY: 315,
        duoX: 715,
        duoY: 285,
        lookAtCamera: false
      };
    } else if (type === "BOSS_INTRO") {
      sceneActors = {
        carterX: 220,
        carterY: 315,
        s26X: 670,
        s26Y: 210
      };
    }
  }

  function startTransitionToFlight() {
    if (transitionPhase !== "NONE") return;
    skipBtn.classList.add("hidden");
    transitionPhase = "FADE_OUT";
    transitionAlpha = 0;
  }

  function enterTakeoffFromCutscene() {
    player.x = 110;
    player.y = GROUND_PLANE_Y;
    player.vx = 0;
    player.vy = 0;
    player.pitch = 0;
    state = "TAKEOFF";
    showBanner("HOLD [D / RIGHT] BEFORE THE RUNWAY ENDS, THEN [S / DOWN] TO LIFT OFF!", 190);
  }

  function startStage(mode, idx = 0) {
    stageMode = mode;
    currentLevelIdx = idx;
    const lvl = LEVELS[idx];
    targetPhoneImg = mode === "LEVEL" ? loadImg(lvl.img) : duoImg;

    player.x = 110;
    player.y = GROUND_PLANE_Y;
    player.vx = 0;
    player.vy = 0;
    player.pitch = 0;
    player.liftForce = 0;
    engineOn = true;
    fuel = 100;
    keys.upInput = false;
    keys.downInput = false;
    keys.accelInput = false;
    keys.brakeInput = false;

    bgX = 0;
    runwayScroll = 0;
    takeoffDistance = 0;
    fellOffRunway = false;
    currentSpeedKts = 0;
    distanceTraveled = 0;
    obstacles = [];
    spawnTimer = 85;
    obstacleWaveCount = 0;
    bannerTimer = 0;
    bossTauntTimer = 0;
    transitionAlpha = 0;
    transitionPhase = "NONE";
    initWindStreaks();

    postObjectiveSprint = false;
    sprintGoalDist = 0;
    sprintMeters = 100;

    const minDist = lvl.goalDist * 0.25;
    const maxDist = lvl.goalDist * 0.92;
    phonePickup = {
      dist: minDist + Math.random() * (maxDist - minDist),
      y: 65 + Math.random() * 280,
      w: 58,
      h: 88,
      collected: false
    };

    chaseTimer = 60.0;
    airpodsPickup = { x: 750, y: 150, w: 54, h: 54 };
    airpodsAmmo = 0;
    airpodsThrowsCount = 0;
    thrownAirpods = [];
    luisState = { x: 700, y: 240, w: 86, h: 86, vx: 2.6, vy: -3.6, bounceTimer: 35, dodgeCooldown: 0, distracted: false };
    droppedDuo = null;

    boss = { x: 770, y: 190, w: 110, h: 165, hp: 18, maxHp: 18, dir: 1, shootCooldown: 75 };
    nextAmmoIndex = 0;
    phoneProjectiles = [];
    botProjectiles = [];
    playerShootCooldown = 0;

    menuOverlay.classList.add("hidden");
    crashOverlay.classList.add("hidden");
    endingOverlay.classList.add("hidden");
    actionBtn.classList.add("hidden");
    skipBtn.classList.add("hidden");

    if (mode === "LEVEL" && idx === 0) {
      beginCutscene("OPENING");
    } else if (mode === "DUO") {
      beginCutscene("DUO_INTRO");
    } else if (mode === "BOSS") {
      beginCutscene("BOSS_INTRO");
    } else {
      state = "TAKEOFF";
      showBanner("HOLD [D / RIGHT] BEFORE THE RUNWAY ENDS, THEN [S / DOWN] TO LIFT OFF!", 190);
    }
  }

  function triggerPrimaryAction() {
    if (!isRunning) return;
    ensureAudio();
    if (state === "LOUIS_CHASE" && !postObjectiveSprint) {
      if (airpodsAmmo > 0 && playerShootCooldown <= 0) {
        thrownAirpods.push({
          x: player.x + player.w,
          y: player.y + player.h / 2 - 16,
          w: 44,
          h: 44,
          vx: 8.8,
          vy: -2.0,
          evaluated: false
        });
        airpodsAmmo--;
        airpodsThrowsCount++;
        playerShootCooldown = 25;
        SFX.throwPod();
      }
    } else if (state === "BOSS_FIGHT" && !postObjectiveSprint) {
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
        SFX.shootPhone();
      }
    }
  }

  function handleKeyDown(e) {
    if (!isRunning) return;
    ensureAudio();
    if (state === "CUTSCENE") {
      if (e.code === "Escape") {
        e.preventDefault();
        startTransitionToFlight();
      } else if ((e.code === "Space" || e.code === "Enter") && transitionPhase === "NONE") {
        e.preventDefault();
        const slides = CUTSCENES[cutsceneType];
        if (cutsceneTypeIndex < slides[cutsceneStep].text.length) {
          cutsceneTypeIndex = slides[cutsceneStep].text.length;
        } else {
          cutsceneStep++;
          if (cutsceneStep >= slides.length) {
            startTransitionToFlight();
          } else {
            cutsceneTimer = slides[cutsceneStep].duration;
            cutsceneTypeIndex = 0;
            lastBlipChar = 0;
          }
        }
      }
      return;
    }

    if (e.code === "KeyS" || e.code === "ArrowDown") {
      e.preventDefault();
      keys.upInput = true;
      if (fuel > 0) engineOn = true;
    }
    if (e.code === "KeyW" || e.code === "ArrowUp") {
      e.preventDefault();
      keys.downInput = true;
      if (engineOn) SFX.engineStall();
      engineOn = false;
    }
    if (e.code === "KeyD" || e.code === "ArrowRight") {
      e.preventDefault();
      keys.accelInput = true;
    }
    if (e.code === "KeyA" || e.code === "ArrowLeft") {
      e.preventDefault();
      keys.brakeInput = true;
    }
    if (e.code === "KeyF" || e.code === "Enter") {
      e.preventDefault();
      triggerPrimaryAction();
    }
    if (e.code === "KeyH") showHitboxes = !showHitboxes;
  }

  function handleKeyUp(e) {
    if (!isRunning) return;
    if (e.code === "KeyS" || e.code === "ArrowDown") keys.upInput = false;
    if (e.code === "KeyW" || e.code === "ArrowUp") keys.downInput = false;
    if (e.code === "KeyD" || e.code === "ArrowRight") keys.accelInput = false;
    if (e.code === "KeyA" || e.code === "ArrowLeft") keys.brakeInput = false;
  }

  function handleMouseDown(e) {
    if (!isRunning) return;
    ensureAudio();
    if (e.button === 2) triggerPrimaryAction();
  }

  function handleContextMenu(e) {
    if (isRunning) e.preventDefault();
  }

  function triggerCrash() {
    actionBtn.classList.add("hidden");
    skipBtn.classList.add("hidden");
    if (stageMode === "DUO") state = "CRASHED_DUO";
    else if (stageMode === "BOSS") state = "CRASHED_BOSS";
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

  function updateWindStreaks(dt, airspeed) {
    windStreaks.forEach(s => {
      s.x -= (s.speed + airspeed * 1.4) * dt;
      if (s.x + s.len < 0) {
        s.x = canvas.width + Math.random() * 120;
        s.y = 30 + Math.random() * (RUNWAY_Y - 50);
      }
    });
  }

  function updateEngineHum(dt, throttleActive) {
    engineHumTimer -= dt;
    if (engineHumTimer <= 0) {
      if (state === "TAKEOFF" && currentSpeedKts > 5) {
        const freq = 65 + (currentSpeedKts / MAX_SPEED_KTS) * 95;
        playTone(freq, freq * 1.04, 0.11, "sawtooth", 0.035);
        engineHumTimer = 6;
      } else if (engineOn && fuel > 0 && state !== "TAKEOFF") {
        const freq = throttleActive ? 128 : 92;
        playTone(freq, freq * 0.98, 0.12, "triangle", throttleActive ? 0.04 : 0.025);
        engineHumTimer = 7;
      }
    }
  }

  function updateFlightAndFuel(dt, allowFloorCrash = true) {
    if (fuel <= 0 && engineOn) {
      fuel = 0;
      engineOn = false;
      SFX.engineStall();
    }

    const climbBurn = 0.032;
    const cruiseBurn = 0.007;

    let targetLift = 0;
    let targetVx = 0;
    let maxFallSpeed = 5.2;

    if (keys.downInput) {
      engineOn = false;
      targetLift = 0.56;
      targetVx = 2.0;
      maxFallSpeed = 9.2;
    } else if (keys.upInput && fuel > 0) {
      engineOn = true;
      targetLift = -0.36;
      targetVx = -1.2;
      fuel = Math.max(0, fuel - climbBurn * dt);
    } else if (engineOn && fuel > 0) {
      targetLift = -player.vy * 0.16;
      targetVx = 0;
      fuel = Math.max(0, fuel - cruiseBurn * dt);
    } else {
      targetLift = 0.52;
      targetVx = -0.9;
      maxFallSpeed = 9.0;
    }

    updateEngineHum(dt, keys.upInput && fuel > 0);

    if (keys.accelInput && engineOn && fuel > 0) targetVx += 1.4;
    if (keys.brakeInput) targetVx -= 1.4;

    const liftResponse = engineOn ? 0.16 : 0.28;
    player.liftForce += (targetLift - player.liftForce) * Math.min(1, liftResponse * dt);

    const verticalDrag = player.vy * Math.abs(player.vy) * player.dragCoeff;
    const linearAirDamping = player.vy * (engineOn ? 0.055 : 0.015);
    player.vy += (player.liftForce - verticalDrag - linearAirDamping) * dt;
    player.vy = Math.max(-4.8, Math.min(maxFallSpeed, player.vy));

    const horizDrag = player.vx * 0.12;
    player.vx += (targetVx * 0.14 - horizDrag) * dt;

    const baseAnchorX = stageMode === "BOSS" ? 180 : 250;
    player.x += player.vx * dt;
    player.x += (baseAnchorX - player.x) * Math.min(1, 0.04 * dt);
    player.x = Math.max(110, Math.min(340, player.x));

    player.y += player.vy * dt;

    const targetPitch = engineOn
      ? Math.max(-0.36, Math.min(0.42, player.vy * 0.075))
      : Math.max(-0.2, Math.min(0.68, player.vy * 0.095));
    player.pitch += (targetPitch - player.pitch) * Math.min(1, 0.22 * dt);

    if (player.y < 0) {
      player.y = 0;
      player.vy *= -0.2;
    }
    if (player.y + player.h > canvas.height) {
      if (allowFloorCrash) return false;
      player.y = canvas.height - player.h;
      player.vy = 0;
    }
    return true;
  }

  function spawnForcedMoveObstacle() {
    const template = OBSTACLE_POOL[Math.floor(Math.random() * OBSTACLE_POOL.length)];
    obstacleWaveCount++;

    let yPos;
    const pattern = obstacleWaveCount % 3;

    if (pattern === 1) {
      const playerCenterY = player.y + player.h / 2;
      yPos = Math.max(10, Math.min(canvas.height - template.h - 10, playerCenterY - template.h / 2));
    } else if (pattern === 2) {
      yPos = 0;
    } else {
      yPos = canvas.height - template.h;
    }

    obstacles.push({
      x: canvas.width + 50,
      y: yPos,
      w: template.w,
      h: template.h,
      img: template.img
    });
  }

  function beginPostObjectiveSprint(meters, bannerText) {
    postObjectiveSprint = true;
    distanceTraveled = 0;
    sprintMeters = meters;
    sprintGoalDist = meters * PX_PER_METER;
    obstacles = [];
    spawnTimer = 60;
    actionBtn.classList.add("hidden");
    showBanner(bannerText, 180);
  }

  function drawLandscapeDuo(x, y, w, h) {
    ctx.save();
    ctx.translate(x + w / 2, y + h / 2);
    ctx.rotate(Math.PI / 2);
    if (duoImg.complete && duoImg.naturalWidth > 0) {
      ctx.drawImage(duoImg, -h / 2, -w / 2, h, w);
    }
    ctx.restore();
  }

  function updateTransition(dt) {
    if (transitionPhase === "FADE_OUT") {
      transitionAlpha = Math.min(1, transitionAlpha + 0.032 * dt);
      if (transitionAlpha >= 1) {
        enterTakeoffFromCutscene();
        transitionPhase = "FADE_IN";
      }
    } else if (transitionPhase === "FADE_IN") {
      transitionAlpha = Math.max(0, transitionAlpha - 0.025 * dt);
      if (transitionAlpha <= 0) {
        transitionPhase = "NONE";
      }
    }
  }

  function updateCutscene(dt) {
    if (transitionPhase !== "NONE") {
      updateTransition(dt);
      return;
    }

    const slides = CUTSCENES[cutsceneType];
    const currentSlide = slides[cutsceneStep];

    cutsceneTypeIndex = Math.min(currentSlide.text.length, cutsceneTypeIndex + 0.85 * dt);
    if (Math.floor(cutsceneTypeIndex) - lastBlipChar >= 4) {
      lastBlipChar = Math.floor(cutsceneTypeIndex);
      SFX.blip();
    }
    cutsceneTimer -= dt;

    if (cutsceneType === "OPENING") {
      if (cutsceneStep === 0) {
        sceneActors.carterY = 320 - Math.abs(Math.sin(animClock * 0.12)) * 8;
      } else if (cutsceneStep === 1) {
        sceneActors.carterX = Math.min(310, sceneActors.carterX + 1.4 * dt);
        sceneActors.carterY = 320 - Math.abs(Math.sin(animClock * 0.25)) * 14;
      } else if (cutsceneStep === 2) {
        sceneActors.luisX += 1.2 * dt;
        sceneActors.duoX = sceneActors.luisX + 52;
        sceneActors.luisY = 322 - Math.abs(Math.sin(animClock * 0.3)) * 12;
        sceneActors.duoY = sceneActors.luisY - 26;
      } else if (cutsceneStep === 3) {
        sceneActors.s26X += (sceneActors.luisX - 15 - sceneActors.s26X) * 0.08 * dt;
        if (sceneActors.s26Y < 205) {
          sceneActors.s26Y += 4.2 * dt;
        } else {
          sceneActors.s26Y -= 2.4 * dt;
          sceneActors.luisY -= 2.4 * dt;
          sceneActors.duoY -= 2.4 * dt;
        }
      } else if (cutsceneStep === 4) {
        sceneActors.s26Y -= 4.5 * dt;
        sceneActors.luisY -= 4.5 * dt;
        sceneActors.duoY -= 4.5 * dt;
        sceneActors.carterX = Math.max(120, sceneActors.carterX - 2.6 * dt);
        sceneActors.carterY = 320 - Math.abs(Math.sin(animClock * 0.32)) * 10;
      }
    } else if (cutsceneType === "DUO_INTRO") {
      if (cutsceneStep === 0) {
        sceneActors.lookAtCamera = false;
        sceneActors.luisY = 315 - Math.abs(Math.sin(animClock * 0.25)) * 12;
        sceneActors.duoY = sceneActors.luisY - 26;
      } else if (cutsceneStep === 1) {
        sceneActors.lookAtCamera = true;
        sceneActors.luisX += 1.2 * dt;
        sceneActors.duoX = sceneActors.luisX + 52;
      } else if (cutsceneStep === 2) {
        sceneActors.lookAtCamera = false;
        sceneActors.luisX += 3.5 * dt;
        sceneActors.duoX = sceneActors.luisX + 52;
        sceneActors.carterX = Math.max(110, sceneActors.carterX - 2.6 * dt);
      }
    } else if (cutsceneType === "BOSS_INTRO") {
      if (cutsceneStep === 0) {
        sceneActors.s26Y = 205 + Math.sin(animClock * 0.12) * 18;
      } else if (cutsceneStep === 1) {
        sceneActors.s26Y = 205 + Math.sin(animClock * 0.12) * 18;
        sceneActors.carterX = Math.max(110, sceneActors.carterX - 2.6 * dt);
      }
    }

    if (cutsceneTimer <= 0) {
      cutsceneStep++;
      if (cutsceneStep >= slides.length) {
        startTransitionToFlight();
      } else {
        cutsceneTimer = slides[cutsceneStep].duration;
        cutsceneTypeIndex = 0;
        lastBlipChar = 0;
      }
    }
  }

  function update(dt) {
    animClock += dt;
    if (bannerTimer > 0) bannerTimer -= dt;
    if (bossTauntTimer > 0) bossTauntTimer -= dt;

    if (state === "MENU" || state === "CRASHED" || state === "CRASHED_DUO" || state === "CRASHED_BOSS" || state === "ENDING") {
      return;
    }

    if (state === "CUTSCENE") {
      updateCutscene(dt);
      return;
    }

    if (transitionPhase === "FADE_IN") {
      updateTransition(dt);
    }

    const lvl = LEVELS[currentLevelIdx];

    if (state === "TAKEOFF") {
      if (fellOffRunway) {
        player.x += 2.2 * dt;
        player.vy = Math.min(player.vy + 0.45 * dt, 9.5);
        player.y += player.vy * dt;
        player.pitch = Math.min(0.72, player.pitch + 0.04 * dt);
        if (player.y + player.h > canvas.height) {
          triggerCrash();
        }
        return;
      }

      player.y = GROUND_PLANE_Y;
      player.vy = 0;

      if (keys.accelInput) {
        currentSpeedKts = Math.min(MAX_SPEED_KTS, currentSpeedKts + 0.68 * dt);
      } else if (keys.brakeInput) {
        currentSpeedKts = Math.max(0, currentSpeedKts - 1.5 * dt);
      } else {
        currentSpeedKts = Math.max(0, currentSpeedKts - 0.25 * dt);
      }

      updateEngineHum(dt, keys.accelInput);

      const groundScroll = (currentSpeedKts / MAX_SPEED_KTS) * 6.8 * dt;
      takeoffDistance += groundScroll;
      runwayScroll = (runwayScroll + groundScroll) % 90;
      scrollBackground(groundScroll * 0.45);
      updateWindStreaks(dt, currentSpeedKts / 45);

      player.x = 110 + (currentSpeedKts / MAX_SPEED_KTS) * 140;
      const targetTakeoffPitch = currentSpeedKts >= TAKEOFF_SPEED_KTS ? -0.07 : 0;
      player.pitch += (targetTakeoffPitch - player.pitch) * Math.min(1, 0.15 * dt);

      const runwayRightEdge = START_RUNWAY_LENGTH - takeoffDistance;
      if (player.x + player.w * 0.45 > runwayRightEdge) {
        fellOffRunway = true;
        player.vy = 2.0;
        SFX.engineStall();
        showBanner("RAN OUT OF RUNWAY! DROPPING OFF THE CLIFF!", 120);
        return;
      }

      if (currentSpeedKts >= TAKEOFF_SPEED_KTS && keys.upInput) {
        player.vy = -3.8;
        SFX.liftoff();
        if (stageMode === "DUO") {
          state = "LOUIS_CHASE";
          spawnTimer = 110;
          actionBtn.textContent = "🎧 THROW AIRPODS (F)";
          actionBtn.classList.remove("hidden");
          showBanner("AIRBORNE! DODGE OBSTACLES & DISTRACT BOUNCING LUIS!", 160);
        } else if (stageMode === "BOSS") {
          player.x = 180;
          state = "BOSS_FIGHT";
          actionBtn.textContent = "📱 SHOOT iPHONE (F)";
          actionBtn.classList.remove("hidden");
          bossTauntText = "S26 ULTRA: Let's see how you can take these!";
          bossTauntTimer = 170;
          SFX.botShoot();
          botProjectiles.push({
            x: boss.x - 40,
            y: boss.y + boss.h / 2 - 28,
            w: 56,
            h: 64,
            vx: -4.8,
            vy: (player.y - boss.y) * 0.012
          });
          boss.shootCooldown = 75;
        } else {
          state = "PLAYING";
          const minM = Math.round(lvl.meters * 0.25);
          const maxM = Math.round(lvl.meters * 0.92);
          showBanner(`AIRBORNE! FIND ${lvl.name.toUpperCase()} BETWEEN ${minM}m - ${maxM}m!`, 150);
        }
      }
      return;
    }

    if (state === "PLAYING") {
      scrollBackground(lvl.speed * dt);
      updateWindStreaks(dt, lvl.speed);
      distanceTraveled += lvl.speed * dt;
      takeoffDistance += lvl.speed * dt;
      runwayScroll = (runwayScroll + lvl.speed * dt * 1.4) % 90;

      if (!updateFlightAndFuel(dt, true)) {
        triggerCrash();
        return;
      }

      if (!phonePickup.collected) {
        const phoneScreenX = player.x + (phonePickup.dist - distanceTraveled);
        if (phoneScreenX > -100 && phoneScreenX < canvas.width + 100) {
          const phoneBox = { x: phoneScreenX, y: phonePickup.y, w: phonePickup.w, h: phonePickup.h };
          if (rectsOverlap(player, phoneBox, 0.12, 0.08)) {
            phonePickup.collected = true;
            SFX.pickup();
            showBanner(`SAVED ${lvl.name.toUpperCase()}! HEAD TO THE ${lvl.meters}m FINISH LINE!`, 160);
          }
        }
      }

      const remainingDist = lvl.goalDist - distanceTraveled;
      spawnTimer -= dt;
      if (spawnTimer <= 0 && remainingDist > 850) {
        spawnForcedMoveObstacle();
        spawnTimer = Math.max(92, 140 - currentLevelIdx * 2);
      }

      for (let i = obstacles.length - 1; i >= 0; i--) {
        const ob = obstacles[i];
        ob.x -= lvl.speed * dt;
        if (rectsOverlap(player, ob, 0.18, 0.14)) {
          triggerCrash();
          return;
        }
        if (ob.x + ob.w < -200) obstacles.splice(i, 1);
      }

      if (distanceTraveled >= lvl.goalDist) {
        obstacles = [];
        state = "LANDING";
        showBanner(
          phonePickup.collected
            ? `${lvl.meters}m FINISH! AUTO-LANDING WITH ${lvl.name.toUpperCase()}...`
            : `${lvl.meters}m FINISH! AUTO-LANDING (${lvl.name.toUpperCase()} MISSED!)`,
          180
        );
      }
    } else if (state === "LANDING") {
      const progress = Math.min(1, Math.max(0, (player.x - 240) / 500));
      const landSpeed = Math.max(0.8, lvl.speed * (1 - progress * 0.85));
      scrollBackground(landSpeed * dt);
      updateWindStreaks(dt, landSpeed);
      runwayScroll = (runwayScroll + landSpeed * dt * 1.4) % 90;

      const heightDiff = GROUND_PLANE_Y - player.y;
      if (Math.abs(heightDiff) > 1.5) {
        player.y += Math.sign(heightDiff) * Math.max(1.2, Math.abs(heightDiff) * 0.06) * dt;
        player.vy = heightDiff > 0 ? 1.4 : -1.0;
      } else {
        player.y = GROUND_PLANE_Y;
        player.vy = 0;
      }
      player.pitch += (0 - player.pitch) * Math.min(1, 0.15 * dt);

      player.x += 2.7 * dt;

      if (player.x >= 730) {
        SFX.victory();
        if (stageMode === "DUO") {
          saveDuoComplete();
        } else if (stageMode === "BOSS") {
          state = "ENDING";
          endingOverlay.classList.remove("hidden");
          return;
        } else {
          saveLevelFinish(currentLevelIdx, phonePickup.collected);
        }
        state = "MENU";
        menuOverlay.classList.remove("hidden");
        renderMenu();
      }
    } else if (state === "LOUIS_CHASE") {
      if (postObjectiveSprint) {
        const sprintSpeed = 4.6;
        scrollBackground(sprintSpeed * dt);
        updateWindStreaks(dt, sprintSpeed);
        distanceTraveled += sprintSpeed * dt;
        runwayScroll = (runwayScroll + sprintSpeed * dt * 1.4) % 90;

        if (!updateFlightAndFuel(dt, true)) {
          triggerCrash();
          return;
        }

        const remainingDist = sprintGoalDist - distanceTraveled;
        spawnTimer -= dt;
        if (spawnTimer <= 0 && remainingDist > 850) {
          spawnForcedMoveObstacle();
          spawnTimer = 95;
        }

        for (let i = obstacles.length - 1; i >= 0; i--) {
          const ob = obstacles[i];
          ob.x -= sprintSpeed * dt;
          if (rectsOverlap(player, ob, 0.18, 0.14)) {
            triggerCrash();
            return;
          }
          if (ob.x + ob.w < -200) obstacles.splice(i, 1);
        }

        if (distanceTraveled >= sprintGoalDist) {
          obstacles = [];
          state = "LANDING";
          showBanner(`${sprintMeters}m FINISH! AUTO-LANDING WITH iPHONE DUO...`, 180);
        }
        return;
      }

      const chaseSpeed = 3.6;
      scrollBackground(chaseSpeed * dt);
      updateWindStreaks(dt, chaseSpeed);
      takeoffDistance += chaseSpeed * dt;
      runwayScroll = (runwayScroll + chaseSpeed * dt * 1.4) % 90;

      if (!updateFlightAndFuel(dt, true)) {
        triggerCrash();
        return;
      }

      spawnTimer -= dt;
      if (spawnTimer <= 0) {
        spawnForcedMoveObstacle();
        spawnTimer = 125;
      }

      for (let i = obstacles.length - 1; i >= 0; i--) {
        const ob = obstacles[i];
        ob.x -= chaseSpeed * dt;
        if (rectsOverlap(player, ob, 0.18, 0.14)) {
          triggerCrash();
          return;
        }
        if (ob.x + ob.w < -200) obstacles.splice(i, 1);
      }

      if (playerShootCooldown > 0) playerShootCooldown -= dt;
      if (luisState.dodgeCooldown > 0) luisState.dodgeCooldown -= dt;

      chaseTimer -= dt / 60;
      if (chaseTimer <= 0) {
        triggerCrash();
        return;
      }

      if (!luisState.distracted) {
        luisState.bounceTimer -= dt;
        if (luisState.bounceTimer <= 0) {
          luisState.vx = (Math.random() - 0.5) * 7.5;
          luisState.vy = (Math.random() - 0.5) * 9.5;
          if (Math.abs(luisState.vy) < 2.8) luisState.vy = luisState.vy >= 0 ? 3.8 : -3.8;
          luisState.bounceTimer = 22 + Math.random() * 30;
        }

        luisState.x += luisState.vx * dt;
        luisState.y += luisState.vy * dt;

        if (luisState.x < 540) {
          luisState.x = 540;
          luisState.vx = Math.abs(luisState.vx) + 1.8;
        }
        if (luisState.x + luisState.w > canvas.width - 30) {
          luisState.x = canvas.width - 30 - luisState.w;
          luisState.vx = -Math.abs(luisState.vx) - 1.8;
        }
        if (luisState.y < 55) {
          luisState.y = 55;
          luisState.vy = Math.abs(luisState.vy) + 1.5;
        }
        if (luisState.y + luisState.h > RUNWAY_Y - 15) {
          luisState.y = RUNWAY_Y - 15 - luisState.h;
          luisState.vy = -Math.abs(luisState.vy) - 1.5;
        }

        if (rectsOverlap(player, luisState, 0.16, 0.16)) {
          triggerCrash();
          return;
        }
      }

      if (!airpodsPickup && airpodsAmmo === 0 && !luisState.distracted) {
        airpodsPickup = { x: canvas.width + 40, y: 110 + Math.random() * 220, w: 54, h: 54 };
      }

      if (airpodsPickup) {
        airpodsPickup.x -= 3.2 * dt;
        if (rectsOverlap(player, airpodsPickup, 0.12, 0.1)) {
          airpodsAmmo = 3;
          airpodsPickup = null;
          SFX.pickup();
          showBanner("CAUGHT AIRPODS! 3 THROWS — LUIS DODGES ALMOST EVERY TIME!", 150);
        } else if (airpodsPickup.x + airpodsPickup.w < -60) {
          airpodsPickup = null;
        }
      }

      for (let i = thrownAirpods.length - 1; i >= 0; i--) {
        const pod = thrownAirpods[i];
        pod.x += pod.vx * dt;
        pod.vy += 0.13 * dt;
        pod.y += pod.vy * dt;

        if (!luisState.distracted && !pod.evaluated) {
          const dx = luisState.x - pod.x;
          const dy = Math.abs((luisState.y + luisState.h / 2) - (pod.y + pod.h / 2));

          if (dx > 0 && dx < 185 && dy < 105) {
            pod.evaluated = true;
            const canDrop = airpodsThrowsCount >= 5 ? Math.random() < 0.45 : Math.random() < 0.12;
            if (!canDrop) {
              const dodgeUp = luisState.y > 230;
              luisState.vy = dodgeUp ? -9.2 : 9.2;
              luisState.vx = 4.2;
              luisState.bounceTimer = 38;
              luisState.dodgeCooldown = 30;
              SFX.dodge();
              showBanner("LUIS DODGED IT! HE'S TOO FAST — KEEP THROWING!", 95);
            } else {
              luisState.distracted = true;
              droppedDuo = { x: luisState.x, y: luisState.y + 20, w: 82, h: 48 };
              SFX.pickup();
              showBanner("RARE HIT! LUIS DROPPED THE iPHONE DUO — GRAB IT!", 160);
            }
          }
        }

        if (pod.x > canvas.width + 80 || pod.y > canvas.height + 60) {
          thrownAirpods.splice(i, 1);
        }
      }

      if (luisState.distracted) {
        luisState.x += 5.5 * dt;
        if (droppedDuo) {
          droppedDuo.x -= 2.6 * dt;
          if (droppedDuo.y < 320) droppedDuo.y += 1.5 * dt;
          if (rectsOverlap(player, droppedDuo, 0.12, 0.05)) {
            droppedDuo = null;
            thrownAirpods = [];
            airpodsPickup = null;
            SFX.pickup();
            beginPostObjectiveSprint(120, "iPHONE DUO SECURED! FLY TO THE 120m FINISH LINE!");
            return;
          }
        }
      }
    } else if (state === "BOSS_FIGHT") {
      if (postObjectiveSprint) {
        const sprintSpeed = 4.8;
        scrollBackground(sprintSpeed * dt);
        updateWindStreaks(dt, sprintSpeed);
        distanceTraveled += sprintSpeed * dt;
        runwayScroll = (runwayScroll + sprintSpeed * dt * 1.4) % 90;

        if (!updateFlightAndFuel(dt, true)) {
          triggerCrash();
          return;
        }

        const remainingDist = sprintGoalDist - distanceTraveled;
        spawnTimer -= dt;
        if (spawnTimer <= 0 && remainingDist > 850) {
          spawnForcedMoveObstacle();
          spawnTimer = 90;
        }

        for (let i = obstacles.length - 1; i >= 0; i--) {
          const ob = obstacles[i];
          ob.x -= sprintSpeed * dt;
          if (rectsOverlap(player, ob, 0.18, 0.14)) {
            triggerCrash();
            return;
          }
          if (ob.x + ob.w < -200) obstacles.splice(i, 1);
        }

        if (distanceTraveled >= sprintGoalDist) {
          obstacles = [];
          state = "LANDING";
          showBanner(`${sprintMeters}m VICTORY FINISH! AUTO-LANDING ON RUNWAY...`, 180);
        }
        return;
      }

      scrollBackground(3.2 * dt);
      updateWindStreaks(dt, 3.2);
      takeoffDistance += 3.2 * dt;
      runwayScroll = (runwayScroll + 3.2 * dt * 1.4) % 90;

      if (!updateFlightAndFuel(dt, true)) {
        triggerCrash();
        return;
      }

      if (playerShootCooldown > 0) playerShootCooldown -= dt;

      boss.y += boss.dir * 2.0 * dt;
      if (boss.y < 30 || boss.y + boss.h > canvas.height - 30) boss.dir *= -1;

      boss.shootCooldown -= dt;
      if (boss.shootCooldown <= 0) {
        SFX.botShoot();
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
          SFX.bossHit();

          if (p.isDuo || boss.hp <= 0) {
            botProjectiles = [];
            phoneProjectiles = [];
            beginPostObjectiveSprint(150, "SAMSUNG S26 ULTRA DEFEATED! FLY TO THE 150m FINISH LINE!");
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

  function drawWindStreaks() {
    ctx.save();
    windStreaks.forEach(s => {
      ctx.strokeStyle = `rgba(255, 255, 255, ${s.alpha})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(s.x + s.len, s.y);
      ctx.stroke();
    });
    ctx.restore();
  }

  function drawRunway(startX, width, hasLeftRamp = false, hasRightCliff = false) {
    if (width <= 0) return;
    ctx.save();

    if (hasLeftRamp) {
      ctx.fillStyle = "#2b313a";
      ctx.beginPath();
      ctx.moveTo(startX - 70, canvas.height);
      ctx.lineTo(startX, RUNWAY_Y);
      ctx.lineTo(startX, canvas.height);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = "#f2cc60";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(startX - 70, canvas.height);
      ctx.lineTo(startX, RUNWAY_Y + 4);
      ctx.stroke();
    }

    const grad = ctx.createLinearGradient(0, RUNWAY_Y, 0, canvas.height);
    grad.addColorStop(0, "#30363d");
    grad.addColorStop(1, "#161b22");
    ctx.fillStyle = grad;
    ctx.fillRect(startX, RUNWAY_Y, width, RUNWAY_HEIGHT);

    ctx.fillStyle = "#0d1117";
    for (let px = Math.max(startX + 20, 40); px < startX + width - 20; px += 180) {
      ctx.fillRect(px, RUNWAY_Y + 46, 26, canvas.height - (RUNWAY_Y + 46));
    }

    ctx.fillStyle = "#f2cc60";
    ctx.fillRect(startX, RUNWAY_Y + 3, width, 3);

    ctx.fillStyle = "#e6edf3";
    for (let x = startX - runwayScroll; x < startX + width - 16; x += 90) {
      if (x + 48 > startX) {
        const segStart = Math.max(startX, x);
        const segEnd = Math.min(startX + width - 14, x + 48);
        if (segEnd > segStart) ctx.fillRect(segStart, RUNWAY_Y + 26, segEnd - segStart, 5);
      }
    }

    if (hasRightCliff) {
      const endX = startX + width;
      ctx.fillStyle = "#da3633";
      ctx.fillRect(endX - 12, RUNWAY_Y, 12, RUNWAY_HEIGHT);
      ctx.fillStyle = "#f2cc60";
      for (let y = RUNWAY_Y + 6; y < canvas.height; y += 16) {
        ctx.fillRect(endX - 12, y, 12, 8);
      }
    }

    ctx.restore();
  }

  function drawFinishLine(finishX, metersLabel) {
    ctx.save();
    ctx.fillStyle = "#f0f6fc";
    ctx.fillRect(finishX, 40, 6, RUNWAY_Y - 40);

    const sq = 10;
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 6; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? "#ffffff" : "#0d1117";
        ctx.fillRect(finishX + 6 + c * sq, 42 + r * sq, sq, sq);
      }
    }

    const gateGrad = ctx.createLinearGradient(finishX - 12, 0, finishX + 12, 0);
    gateGrad.addColorStop(0, "rgba(63, 185, 80, 0)");
    gateGrad.addColorStop(0.5, "rgba(63, 185, 80, 0.45)");
    gateGrad.addColorStop(1, "rgba(63, 185, 80, 0)");
    ctx.fillStyle = gateGrad;
    ctx.fillRect(finishX - 12, 82, 24, RUNWAY_Y - 82);

    ctx.fillStyle = "#3fb950";
    ctx.font = "bold 13px sans-serif";
    ctx.fillText(`${metersLabel}m FINISH`, finishX - 32, 32);
    ctx.restore();
  }

  function drawSpeedometer() {
    const cx = 480;
    const cy = 225;
    const r = 82;
    const ready = currentSpeedKts >= TAKEOFF_SPEED_KTS;

    ctx.save();
    ctx.fillStyle = "rgba(13, 17, 23, 0.88)";
    ctx.beginPath();
    ctx.arc(cx, cy, r + 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = ready ? "#3fb950" : "#58a6ff";
    ctx.stroke();

    const startAng = (135 * Math.PI) / 180;
    const endAng = (405 * Math.PI) / 180;
    const v1Ang = startAng + (TAKEOFF_SPEED_KTS / MAX_SPEED_KTS) * (endAng - startAng);

    ctx.lineWidth = 10;
    ctx.strokeStyle = "#30363d";
    ctx.beginPath();
    ctx.arc(cx, cy, r - 12, startAng, v1Ang);
    ctx.stroke();

    ctx.strokeStyle = "#3fb950";
    ctx.beginPath();
    ctx.arc(cx, cy, r - 12, v1Ang, endAng);
    ctx.stroke();

    const needleAng = startAng + (currentSpeedKts / MAX_SPEED_KTS) * (endAng - startAng);
    ctx.strokeStyle = ready ? "#3fb950" : "#ff7b72";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(needleAng) * (r - 18), cy + Math.sin(needleAng) * (r - 18));
    ctx.stroke();

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 18px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(`${Math.round(currentSpeedKts)} KTS`, cx, cy + 34);

    ctx.fillStyle = ready ? "#3fb950" : "#f2cc60";
    ctx.font = "bold 14px sans-serif";
    ctx.fillText(
      ready ? "READY FOR FLIGHT! PRESS [S / DOWN] TO TAKE OFF!" : "HOLD [D / RIGHT] TO REACH 110 KTS",
      cx,
      cy + r + 32
    );
    ctx.restore();
  }

  function drawPlayerPlane() {
    ctx.save();
    ctx.translate(player.x + player.w / 2, player.y + player.h / 2);
    ctx.rotate(player.pitch);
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

  function drawDialogueBox(speaker, fullText, visibleChars) {
    const shown = fullText.slice(0, Math.floor(visibleChars));
    ctx.save();
    ctx.fillStyle = "rgba(13, 17, 23, 0.92)";
    ctx.fillRect(60, 28, 840, 114);
    ctx.lineWidth = 2;
    ctx.strokeStyle = speaker.includes("S26") ? "#da3633" : speaker.includes("LUIS") ? "#f2cc60" : "#58a6ff";
    ctx.strokeRect(60, 28, 840, 114);

    ctx.fillStyle = speaker.includes("S26") ? "#ff7b72" : speaker.includes("LUIS") ? "#f2cc60" : "#58a6ff";
    ctx.font = "bold 15px sans-serif";
    ctx.fillText(speaker, 84, 54);

    ctx.fillStyle = "#f0f6fc";
    ctx.font = "600 17px sans-serif";
    const words = shown.split(" ");
    let line = "";
    let lineY = 82;
    for (let i = 0; i < words.length; i++) {
      const test = line + words[i] + " ";
      if (ctx.measureText(test).width > 790 && i > 0) {
        ctx.fillText(line, 84, lineY);
        line = words[i] + " ";
        lineY += 24;
      } else {
        line = test;
      }
    }
    ctx.fillText(line, 84, lineY);

    ctx.fillStyle = "#8b949e";
    ctx.font = "12px sans-serif";
    ctx.fillText("[Space / Enter: Next]", 765, 130);
    ctx.restore();
  }

  function drawCutsceneStageBackdrop() {
    const bgGrad = ctx.createLinearGradient(0, 0, 0, canvas.height);
    if (cutsceneType === "OPENING") {
      bgGrad.addColorStop(0, "#101622");
      bgGrad.addColorStop(0.75, "#1b2434");
      bgGrad.addColorStop(1, "#0d1117");
    } else if (cutsceneType === "DUO_INTRO") {
      bgGrad.addColorStop(0, "#0f1c2e");
      bgGrad.addColorStop(0.75, "#1f324d");
      bgGrad.addColorStop(1, "#0d1117");
    } else {
      bgGrad.addColorStop(0, "#240d14");
      bgGrad.addColorStop(0.75, "#3b141e");
      bgGrad.addColorStop(1, "#0d1117");
    }
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = "#161b22";
    ctx.fillRect(0, 412, canvas.width, 128);
    ctx.fillStyle = cutsceneType === "BOSS_INTRO" ? "#da3633" : "#58a6ff";
    ctx.fillRect(0, 412, canvas.width, 3);

    if (cutsceneType === "OPENING") {
      ctx.fillStyle = "#21262d";
      ctx.fillRect(280, 320, 120, 92);
      ctx.strokeStyle = "#30363d";
      ctx.strokeRect(280, 320, 120, 92);

      ctx.fillStyle = "rgba(88, 166, 255, 0.14)";
      ctx.fillRect(318, 256, 44, 64);
      ctx.strokeStyle = "#58a6ff";
      ctx.setLineDash([4, 4]);
      ctx.strokeRect(318, 256, 44, 64);
      ctx.setLineDash([]);

      ctx.fillStyle = "#8b949e";
      ctx.font = "bold 11px sans-serif";
      ctx.fillText("iPHONE DUO PEDESTAL", 282, 344);
    }
  }

  function drawCutscene() {
    drawCutsceneStageBackdrop();

    const slides = CUTSCENES[cutsceneType];
    if (!slides || slides.length === 0) return;
    const slide = slides[Math.min(cutsceneStep, slides.length - 1)];

    if (cutsceneType === "OPENING") {
      if (carterImg.complete && carterImg.naturalWidth > 0) {
        ctx.drawImage(carterImg, sceneActors.carterX, sceneActors.carterY, 84, 102);
      }
      if (cutsceneStep >= 2) {
        if (luisImg.complete) ctx.drawImage(luisImg, sceneActors.luisX, sceneActors.luisY, 88, 88);
        drawLandscapeDuo(sceneActors.duoX, sceneActors.duoY, 76, 45);
      }
      if (cutsceneStep >= 3 && bossImg.complete) {
        ctx.drawImage(bossImg, sceneActors.s26X, sceneActors.s26Y, 115, 172);
      }
    } else if (cutsceneType === "DUO_INTRO") {
      if (carterImg.complete && carterImg.naturalWidth > 0) {
        ctx.save();
        if (sceneActors.lookAtCamera) {
          ctx.translate(sceneActors.carterX + 42, sceneActors.carterY + 51);
          ctx.scale(1.16, 1.16);
          ctx.drawImage(carterImg, -42, -51, 84, 102);
        } else {
          ctx.drawImage(carterImg, sceneActors.carterX, sceneActors.carterY, 84, 102);
        }
        ctx.restore();
      }
      if (luisImg.complete) ctx.drawImage(luisImg, sceneActors.luisX, sceneActors.luisY, 88, 88);
      drawLandscapeDuo(sceneActors.duoX, sceneActors.duoY, 76, 45);
    } else if (cutsceneType === "BOSS_INTRO") {
      if (carterImg.complete && carterImg.naturalWidth > 0) {
        ctx.drawImage(carterImg, sceneActors.carterX, sceneActors.carterY, 84, 102);
      }
      if (bossImg.complete) {
        ctx.drawImage(bossImg, sceneActors.s26X, sceneActors.s26Y, 120, 180);
      }
    }

    drawDialogueBox(slide.speaker, slide.text, cutsceneTypeIndex);

    if (transitionAlpha > 0) {
      ctx.fillStyle = `rgba(0, 0, 0, ${transitionAlpha})`;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
  }

  function drawFlightHUD(showMeters = false) {
    const lvl = LEVELS[currentLevelIdx];

    ctx.fillStyle = "#21262d";
    ctx.fillRect(20, 46, 180, 14);
    ctx.fillStyle = fuel > 30 ? "#3fb950" : "#f85149";
    ctx.fillRect(20, 46, 180 * (fuel / 100), 14);
    ctx.strokeStyle = "#8b949e";
    ctx.strokeRect(20, 46, 180, 14);

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 12px sans-serif";
    ctx.fillText(`FUEL: ${Math.ceil(fuel)}%`, 26, 57);

    ctx.fillStyle = engineOn ? "#58a6ff" : "#ff7b72";
    ctx.fillText(engineOn ? "ENGINE: ON (AUTOPILOT)" : "ENGINE: OFF (DIVING FAST!)", 212, 57);

    if (showMeters) {
      const activeGoalDist = postObjectiveSprint ? sprintGoalDist : lvl.goalDist;
      const activeMeters = postObjectiveSprint ? sprintMeters : lvl.meters;
      const progress = Math.min(1, distanceTraveled / activeGoalDist);
      const currentMeters = Math.min(activeMeters, Math.floor(progress * activeMeters));

      ctx.fillStyle = "#21262d";
      ctx.fillRect(620, 22, 310, 16);
      ctx.fillStyle = postObjectiveSprint ? "#3fb950" : "#388bfd";
      ctx.fillRect(620, 22, 310 * progress, 16);
      ctx.strokeStyle = "#8b949e";
      ctx.strokeRect(620, 22, 310, 16);

      if (!postObjectiveSprint) {
        const phonePct = phonePickup.dist / lvl.goalDist;
        const phoneMeters = Math.round(phonePct * lvl.meters);
        const markerX = 620 + 310 * phonePct;
        ctx.fillStyle = phonePickup.collected ? "#3fb950" : "#ffd700";
        ctx.beginPath();
        ctx.arc(markerX, 30, 6, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 12px sans-serif";
        ctx.fillText(
          `DISTANCE: ${currentMeters}m / ${lvl.meters}m  |  ${lvl.name}: ${phonePickup.collected ? "SAVED ✅" : `AT ${phoneMeters}m`}`,
          620,
          54
        );
      } else {
        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 12px sans-serif";
        ctx.fillText(
          `FINISH SPRINT: ${currentMeters}m / ${sprintMeters}m  |  OBJECTIVE COMPLETE ✅`,
          620,
          54
        );
      }
    }
  }

  function draw() {
    if (!isRunning) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (state === "MENU") return;

    if (state === "CUTSCENE") {
      drawCutscene();
      return;
    }

    if (bgImg.complete && bgImg.naturalWidth > 0) {
      const drawW = bgImg.naturalWidth * (canvas.height / bgImg.naturalHeight);
      ctx.drawImage(bgImg, bgX, 0, drawW, canvas.height);
      ctx.drawImage(bgImg, bgX + drawW, 0, drawW, canvas.height);
    }

    drawWindStreaks();

    if (state === "TAKEOFF" || state === "PLAYING" || state === "LOUIS_CHASE" || state === "BOSS_FIGHT") {
      const startRunwayWidth = START_RUNWAY_LENGTH - takeoffDistance;
      if (startRunwayWidth > 0) {
        drawRunway(0, startRunwayWidth, false, true);
      }
    }

    if (state === "PLAYING") {
      const remaining = LEVELS[currentLevelIdx].goalDist - distanceTraveled;
      const finishScreenX = player.x + remaining;
      const runwayStart = finishScreenX - 60;
      if (runwayStart < canvas.width + 120) {
        drawRunway(runwayStart, canvas.width - runwayStart + 200, true, false);
        drawFinishLine(finishScreenX, LEVELS[currentLevelIdx].meters);
      }
    } else if ((state === "LOUIS_CHASE" || state === "BOSS_FIGHT") && postObjectiveSprint) {
      const remaining = sprintGoalDist - distanceTraveled;
      const finishScreenX = player.x + remaining;
      const runwayStart = finishScreenX - 60;
      if (runwayStart < canvas.width + 120) {
        drawRunway(runwayStart, canvas.width - runwayStart + 200, true, false);
        drawFinishLine(finishScreenX, sprintMeters);
      }
    } else if (state === "LANDING") {
      drawRunway(0, canvas.width, true, false);
    }

    obstacles.forEach(ob => {
      if (ob.img.complete && ob.img.naturalWidth > 0) ctx.drawImage(ob.img, ob.x, ob.y, ob.w, ob.h);
      if (showHitboxes) {
        const hb = getHitbox(ob, 0.14, 0.14);
        ctx.strokeStyle = "#ff4444";
        ctx.strokeRect(hb.x, hb.y, hb.w, hb.h);
      }
    });

    if (state === "PLAYING" && !phonePickup.collected) {
      const phoneScreenX = player.x + (phonePickup.dist - distanceTraveled);
      if (phoneScreenX > -100 && phoneScreenX < canvas.width + 100) {
        const bobY = phonePickup.y + Math.sin(animClock * 0.1) * 10;

        const glow = ctx.createRadialGradient(
          phoneScreenX + phonePickup.w / 2, bobY + phonePickup.h / 2, 8,
          phoneScreenX + phonePickup.w / 2, bobY + phonePickup.h / 2, 58
        );
        glow.addColorStop(0, "rgba(255, 215, 0, 0.75)");
        glow.addColorStop(1, "rgba(255, 215, 0, 0)");
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(phoneScreenX + phonePickup.w / 2, bobY + phonePickup.h / 2, 58, 0, Math.PI * 2);
        ctx.fill();

        if (targetPhoneImg && targetPhoneImg.complete) {
          ctx.drawImage(targetPhoneImg, phoneScreenX, bobY, phonePickup.w, phonePickup.h);
        }
      }
    }

    if (state === "LOUIS_CHASE") {
      if (!postObjectiveSprint) {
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
        drawFlightHUD(false);
      } else {
        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 18px sans-serif";
        ctx.fillText("Stage 18: Escape to the Finish Line!", 20, 32);
        drawFlightHUD(true);
      }
    }

    if (state === "BOSS_FIGHT") {
      if (!postObjectiveSprint) {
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
        drawFlightHUD(false);

        if (bossTauntTimer > 0 && bossTauntText) {
          ctx.save();
          ctx.fillStyle = "rgba(13, 17, 23, 0.9)";
          ctx.fillRect(460, 62, 460, 38);
          ctx.strokeStyle = "#da3633";
          ctx.strokeRect(460, 62, 460, 38);
          ctx.fillStyle = "#ff7b72";
          ctx.font = "bold 14px sans-serif";
          ctx.fillText(bossTauntText, 476, 86);
          ctx.restore();
        }
      } else {
        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 18px sans-serif";
        ctx.fillText("Stage 19: Victory Sprint to the Finish Line!", 20, 32);
        drawFlightHUD(true);
      }
    }

    drawPlayerPlane();

    if (state === "TAKEOFF" && !fellOffRunway) {
      drawSpeedometer();
    }

    if (state === "TAKEOFF" || state === "PLAYING" || state === "LANDING") {
      const titleLabel = stageMode === "DUO"
        ? "Stage 18: Rescue iPhone Duo"
        : stageMode === "BOSS"
          ? "Stage 19: Samsung S26 Ultra"
          : `Mission: Rescue ${LEVELS[currentLevelIdx].name}`;
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 18px sans-serif";
      ctx.fillText(titleLabel, 20, 32);
      drawFlightHUD(stageMode === "LEVEL" || postObjectiveSprint);
    }

    if (bannerTimer > 0 && bannerMsg) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, bannerTimer / 25);
      ctx.fillStyle = "rgba(13, 17, 23, 0.85)";
      ctx.fillRect(140, 82, 680, 36);
      ctx.strokeStyle = "#f2cc60";
      ctx.strokeRect(140, 82, 680, 36);
      ctx.fillStyle = "#f2cc60";
      ctx.font = "bold 14px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(bannerMsg, 480, 105);
      ctx.restore();
    }

    if (transitionAlpha > 0) {
      ctx.fillStyle = `rgba(0, 0, 0, ${transitionAlpha})`;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
  }

  function loop(timestamp) {
    if (!isRunning) return;
    if (!lastTime) lastTime = timestamp;
    const dt = Math.min((timestamp - lastTime) / (1000 / 60), 3);
    lastTime = timestamp;

    update(dt);
    draw();
    rafId = requestAnimationFrame(loop);
  }

  function start() {
    if (isRunning) return;
    isRunning = true;
    lastTime = 0;
    state = "MENU";

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    canvas.addEventListener("mousedown", handleMouseDown);
    canvas.addEventListener("contextmenu", handleContextMenu);

    actionBtn.onclick = triggerPrimaryAction;
    skipBtn.onclick = () => {
      ensureAudio();
      if (state === "CUTSCENE") startTransitionToFlight();
    };
    retryBtn.onclick = () => {
      ensureAudio();
      crashVideo.pause();
      crashVideo.currentTime = 0;
      startStage(stageMode, currentLevelIdx);
    };
    crashMenuBtn.onclick = () => {
      ensureAudio();
      crashVideo.pause();
      crashVideo.currentTime = 0;
      crashOverlay.classList.add("hidden");
      state = "MENU";
      menuOverlay.classList.remove("hidden");
      renderMenu();
    };
    endingMenuBtn.onclick = () => {
      ensureAudio();
      endingOverlay.classList.add("hidden");
      state = "MENU";
      menuOverlay.classList.remove("hidden");
      renderMenu();
    };

    menuOverlay.classList.remove("hidden");
    renderMenu();
    rafId = requestAnimationFrame(loop);
  }

  function stop() {
    isRunning = false;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    window.removeEventListener("keydown", handleKeyDown);
    window.removeEventListener("keyup", handleKeyUp);
    canvas.removeEventListener("mousedown", handleMouseDown);
    canvas.removeEventListener("contextmenu", handleContextMenu);
    crashVideo.pause();
    crashVideo.currentTime = 0;
    state = "MENU";
  }

  return { start, stop };
})();