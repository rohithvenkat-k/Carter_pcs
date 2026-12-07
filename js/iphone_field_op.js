const IphoneFieldOpGame = (() => {
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  const fieldMenuOverlay = document.getElementById("field-menu-overlay");
  const fieldLevelGrid = document.getElementById("field-level-grid");
  const fieldProgressText = document.getElementById("field-progress-text");
  const actionBtn = document.getElementById("action-btn");
  const skipBtn = document.getElementById("skip-btn");

  const crashOverlay = document.getElementById("crash-overlay");
  const crashVideo = document.getElementById("crash-video");
  const retryBtn = document.getElementById("retry-btn");
  const crashMenuBtn = document.getElementById("crash-menu-btn");

  let isRunning = false;
  let rafId = null;
  let audioCtx = null;
  let lastTime = 0;
  let animClock = 0;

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
      playTone(540, 640, 0.04, "square", 0.03);
    },
    shadowBlip() {
      playTone(140, 95, 0.07, "sawtooth", 0.05);
    },
    scan() {
      playTone(460, 690, 0.08, "sine", 0.09);
    },
    beacon() {
      playTone(620, 880, 0.1, "triangle", 0.12);
    },
    unbeacon() {
      playTone(520, 340, 0.09, "triangle", 0.09);
    },
    burst() {
      playTone(190, 42, 0.42, "sawtooth", 0.22);
      playTone(110, 30, 0.5, "square", 0.18, 0.04);
    },
    shadowAppear() {
      playTone(110, 48, 0.65, "sawtooth", 0.18);
    },
    clear() {
      playTone(523, 523, 0.11, "triangle", 0.14, 0);
      playTone(659, 659, 0.11, "triangle", 0.14, 0.1);
      playTone(784, 784, 0.11, "triangle", 0.14, 0.2);
      playTone(1046, 1046, 0.28, "triangle", 0.15, 0.3);
    }
  };

  function loadImg(src) {
    const img = new Image();
    img.src = src;
    return img;
  }

  const carterImg = loadImg("assets/sprites/character/carter.png");
  const airpodsImg = loadImg("assets/sprites/items/airpods.png");
  const duoImg = loadImg("assets/sprites/iphones/iphoneduo.png");
  const PHONE_SPRITES = LEVELS.map(l => ({ name: l.name, img: loadImg(l.img), isDuo: false }));

  const INTRO_SLIDES = [
    { speaker: "FIELD DISPATCH", text: "Emergency alert! A shipment of fragile iPhones got scattered across an unstable energy field.", duration: 220 },
    { speaker: "CARTER", text: "The batteries are supercharged—if I click directly on an untagged iPhone, it will burst!", duration: 220 },
    { speaker: "CARTER", text: "Stay cool... read the scanner numbers, tag every scattered iPhone with AirPods beacons, and save them all!", duration: 240 }
  ];

  const OUTRO_SLIDES = [
    { speaker: "CARTER", text: "Finally, I got all my phones together! Every single iPhone is safe and accounted for!", duration: 220 },
    { speaker: "MYSTERIOUS SHADOW", text: "*Emerges from the darkness behind Carter* Better luck finding your mobiles now...", duration: 250 }
  ];

  let state = "MENU";
  let cutsceneType = "INTRO";
  let currentLevelIdx = 0;
  let introSeenThisSession = false;
  let cutsceneStep = 0;
  let cutsceneTimer = 0;
  let cutsceneTypeIndex = 0;
  let lastBlipChar = 0;
  let shadowAlpha = 0;
  let shadowOffsetX = 90;

  let grid = [];
  let gridSize = 5;
  let totalPhones = 3;
  let firstMoveDone = false;
  let flagMode = false;
  let hoverCell = { r: -1, c: -1 };
  let boardRect = { x: 0, y: 0, cellSize: 40, totalPx: 200 };
  let peelingTiles = [];
  let particles = [];
  let shakeTimer = 0;
  let resultBanner = "";
  let resultSubtext = "";
  let retryHitbox = { x: 350, y: 390, w: 120, h: 40 };
  let nextHitbox = { x: 490, y: 390, w: 140, h: 40 };

  const NUMBER_COLORS = {
    1: "#58a6ff",
    2: "#3fb950",
    3: "#ff7b72",
    4: "#d2a8ff",
    5: "#f2cc60",
    6: "#79c0ff",
    7: "#ffa657",
    8: "#ff4444"
  };

  function spawnBurstParticles(cx, cy) {
    const colors = ["#ff7b72", "#ffa657", "#f2cc60", "#ffffff", "#da3633"];
    for (let i = 0; i < 36; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 1.5 + Math.random() * 5.5;
      particles.push({
        x: cx,
        y: cy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: 3 + Math.random() * 5,
        color: colors[Math.floor(Math.random() * colors.length)],
        life: 32 + Math.random() * 24,
        maxLife: 56
      });
    }
  }

  function addPeelAnimation(r, c, delay = 0) {
    peelingTiles.push({
      r,
      c,
      progress: 0,
      delay,
      tilt: (Math.random() - 0.5) * 0.35
    });
  }

  function renderFieldMenu() {
    const save = getSaveData();
    fieldProgressText.textContent = `Sectors Cleared: ${save.fieldOpCleared.length} / ${FIELD_OP_LEVELS.length}`;
    fieldLevelGrid.innerHTML = "";
    actionBtn.classList.add("hidden");
    skipBtn.classList.add("hidden");

    FIELD_OP_LEVELS.forEach((cfg, idx) => {
      const btn = document.createElement("button");
      const unlocked = idx < save.fieldOpUnlocked;
      const cleared = save.fieldOpCleared.includes(cfg.level);
      btn.textContent = `${cleared ? "💎" : unlocked ? "📡" : "🔒"} ${cfg.label}`;
      btn.disabled = !unlocked;
      btn.onclick = () => {
        ensureAudio();
        startLevel(idx);
      };
      fieldLevelGrid.appendChild(btn);
    });
  }

  function computeBoardLayout() {
    const maxBoardHeight = 415;
    const maxBoardWidth = 540;
    const rawSize = Math.floor(Math.min(maxBoardHeight / gridSize, maxBoardWidth / gridSize));
    const cellSize = Math.max(24, Math.min(68, rawSize));
    const totalPx = cellSize * gridSize;
    boardRect = {
      x: Math.floor((canvas.width - totalPx) / 2) + 60,
      y: Math.floor((canvas.height - totalPx) / 2) + 22,
      cellSize,
      totalPx
    };
  }

  function buildEmptyGrid() {
    grid = [];
    for (let r = 0; r < gridSize; r++) {
      const row = [];
      for (let c = 0; c < gridSize; c++) {
        row.push({
          r,
          c,
          hasPhone: false,
          phoneSprite: null,
          revealed: false,
          flagged: false,
          burst: false,
          neighborCount: 0
        });
      }
      grid.push(row);
    }
  }

  function pickSpriteForLevel(cfg) {
    const pool = PHONE_SPRITES.slice(0, cfg.maxModelIdx + 1);
    if (cfg.includeDuo) {
      pool.push({ name: "iPhone Duo", img: duoImg, isDuo: true });
    }
    return pool[Math.floor(Math.random() * pool.length)];
  }

  function populatePhonesAvoiding(safeR, safeC) {
    const cfg = FIELD_OP_LEVELS[currentLevelIdx];
    const candidates = [];
    for (let r = 0; r < gridSize; r++) {
      for (let c = 0; c < gridSize; c++) {
        if (Math.abs(r - safeR) <= 1 && Math.abs(c - safeC) <= 1 && gridSize > 5) continue;
        if (r === safeR && c === safeC) continue;
        candidates.push({ r, c });
      }
    }

    for (let i = candidates.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = candidates[i];
      candidates[i] = candidates[j];
      candidates[j] = tmp;
    }

    const placed = Math.min(totalPhones, candidates.length);
    for (let i = 0; i < placed; i++) {
      const { r, c } = candidates[i];
      grid[r][c].hasPhone = true;
      grid[r][c].phoneSprite = pickSpriteForLevel(cfg);
    }

    for (let r = 0; r < gridSize; r++) {
      for (let c = 0; c < gridSize; c++) {
        let count = 0;
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            if (dr === 0 && dc === 0) continue;
            const nr = r + dr;
            const nc = c + dc;
            if (nr >= 0 && nr < gridSize && nc >= 0 && nc < gridSize && grid[nr][nc].hasPhone) {
              count++;
            }
          }
        }
        grid[r][c].neighborCount = count;
      }
    }
  }

  function revealCell(r, c, cascadeDepth = 0) {
    if (r < 0 || r >= gridSize || c < 0 || c >= gridSize) return;
    const cell = grid[r][c];
    if (cell.revealed || cell.flagged) return;

    if (!firstMoveDone) {
      firstMoveDone = true;
      populatePhonesAvoiding(r, c);
    }

    cell.revealed = true;

    if (cell.hasPhone) {
      cell.burst = true;
      shakeTimer = 24;
      SFX.burst();
      const cx = boardRect.x + c * boardRect.cellSize + boardRect.cellSize / 2;
      const cy = boardRect.y + r * boardRect.cellSize + boardRect.cellSize / 2;
      spawnBurstParticles(cx, cy);

      for (let rr = 0; rr < gridSize; rr++) {
        for (let cc = 0; cc < gridSize; cc++) {
          if (grid[rr][cc].hasPhone) grid[rr][cc].revealed = true;
        }
      }
      state = "BURST";
      actionBtn.classList.add("hidden");
      setTimeout(() => {
        if (!isRunning || state !== "BURST") return;
        retryBtn.textContent = "Retry Sector";
        crashMenuBtn.textContent = "Sector Select";
        crashOverlay.classList.remove("hidden");
        crashVideo.currentTime = 0;
        crashVideo.play().catch(() => {});
      }, 650);
      return;
    }

    addPeelAnimation(r, c, Math.min(18, cascadeDepth * 1.4));
    if (cascadeDepth === 0) SFX.scan();

    if (cell.neighborCount === 0) {
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          if (dr !== 0 || dc !== 0) revealCell(r + dr, c + dc, cascadeDepth + 1);
        }
      }
    }

    if (cascadeDepth === 0) checkWinCondition();
  }

  function toggleFlag(r, c) {
    if (r < 0 || r >= gridSize || c < 0 || c >= gridSize) return;
    const cell = grid[r][c];
    if (cell.revealed) return;

    cell.flagged = !cell.flagged;
    if (cell.flagged) SFX.beacon();
    else SFX.unbeacon();

    checkWinCondition();
  }

  function checkWinCondition() {
    if (state !== "PLAYING" || !firstMoveDone) return;
    let safeUnrevealed = 0;
    let correctlyFlagged = 0;
    let totalFlags = 0;

    for (let r = 0; r < gridSize; r++) {
      for (let c = 0; c < gridSize; c++) {
        const cell = grid[r][c];
        if (cell.flagged) totalFlags++;
        if (cell.hasPhone && cell.flagged) correctlyFlagged++;
        if (!cell.hasPhone && !cell.revealed) safeUnrevealed++;
      }
    }

    if (safeUnrevealed === 0 || (correctlyFlagged === totalPhones && totalFlags === totalPhones)) {
      let peelOrder = 0;
      for (let r = 0; r < gridSize; r++) {
        for (let c = 0; c < gridSize; c++) {
          if (grid[r][c].hasPhone) {
            grid[r][c].flagged = true;
          } else if (!grid[r][c].revealed) {
            grid[r][c].revealed = true;
            addPeelAnimation(r, c, Math.min(20, peelOrder * 0.8));
            peelOrder++;
          }
        }
      }
      saveFieldOpComplete(currentLevelIdx);
      SFX.clear();
      actionBtn.classList.add("hidden");

      if (currentLevelIdx === FIELD_OP_LEVELS.length - 1) {
        state = "CLEARED_FINAL";
        setTimeout(() => {
          if (!isRunning || state !== "CLEARED_FINAL") return;
          beginCutscene("OUTRO");
        }, 1100);
      } else {
        state = "CLEARED";
        resultBanner = `${FIELD_OP_LEVELS[currentLevelIdx].label.toUpperCase()} SECURED!`;
        resultSubtext = `All ${totalPhones} scattered iPhones safely tagged and rescued without a single burst!`;
      }
    }
  }

  function toggleActionMode() {
    if (state !== "PLAYING") return;
    flagMode = !flagMode;
    actionBtn.textContent = flagMode ? "🎧 MODE: TAG iPHONE (F)" : "🔍 MODE: SCAN TILE (F)";
    actionBtn.style.background = flagMode ? "#d29922" : "#1f6feb";
  }

  function getActiveSlides() {
    return cutsceneType === "OUTRO" ? OUTRO_SLIDES : INTRO_SLIDES;
  }

  function beginCutscene(type) {
    cutsceneType = type;
    state = "CUTSCENE";
    cutsceneStep = 0;
    const slides = getActiveSlides();
    cutsceneTimer = slides[0].duration;
    cutsceneTypeIndex = 0;
    lastBlipChar = 0;
    shadowAlpha = 0;
    shadowOffsetX = 90;
    skipBtn.classList.remove("hidden");
  }

  function finishCutscene() {
    skipBtn.classList.add("hidden");
    if (cutsceneType === "INTRO") {
      introSeenThisSession = true;
      enterBoard();
    } else {
      state = "MENU";
      fieldMenuOverlay.classList.remove("hidden");
      renderFieldMenu();
    }
  }

  function enterBoard() {
    const cfg = FIELD_OP_LEVELS[currentLevelIdx];
    gridSize = cfg.size;
    totalPhones = cfg.phones;
    firstMoveDone = false;
    flagMode = false;
    peelingTiles = [];
    particles = [];
    shakeTimer = 0;
    computeBoardLayout();
    buildEmptyGrid();
    state = "PLAYING";
    actionBtn.textContent = "🔍 MODE: SCAN TILE (F)";
    actionBtn.style.background = "#1f6feb";
    actionBtn.classList.remove("hidden");
  }

  function startLevel(idx) {
    currentLevelIdx = idx;
    fieldMenuOverlay.classList.add("hidden");
    if (!introSeenThisSession && idx === 0) {
      beginCutscene("INTRO");
    } else {
      enterBoard();
    }
  }

  function getCellFromMouse(e) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const mx = (e.clientX - rect.left) * scaleX;
    const my = (e.clientY - rect.top) * scaleY;

    const c = Math.floor((mx - boardRect.x) / boardRect.cellSize);
    const r = Math.floor((my - boardRect.y) / boardRect.cellSize);
    if (r >= 0 && r < gridSize && c >= 0 && c < gridSize) {
      return { r, c, mx, my };
    }
    return { r: -1, c: -1, mx, my };
  }

  function handleMouseMove(e) {
    if (!isRunning || state !== "PLAYING") return;
    const { r, c } = getCellFromMouse(e);
    hoverCell = { r, c };
  }

  function advanceCutsceneStep() {
    const slides = getActiveSlides();
    const slide = slides[cutsceneStep];
    if (cutsceneTypeIndex < slide.text.length) {
      cutsceneTypeIndex = slide.text.length;
    } else {
      cutsceneStep++;
      if (cutsceneStep >= slides.length) {
        finishCutscene();
      } else {
        cutsceneTimer = slides[cutsceneStep].duration;
        cutsceneTypeIndex = 0;
        lastBlipChar = 0;
        if (cutsceneType === "OUTRO" && cutsceneStep === 1) {
          SFX.shadowAppear();
        }
      }
    }
  }

  function handleMouseDown(e) {
    if (!isRunning) return;
    ensureAudio();

    if (state === "CUTSCENE") {
      advanceCutsceneStep();
      return;
    }

    const { r, c, mx, my } = getCellFromMouse(e);

    if (state === "CLEARED") {
      if (mx >= retryHitbox.x && mx <= retryHitbox.x + retryHitbox.w && my >= retryHitbox.y && my <= retryHitbox.y + retryHitbox.h) {
        enterBoard();
        return;
      }
      if (currentLevelIdx + 1 < FIELD_OP_LEVELS.length) {
        if (mx >= nextHitbox.x && mx <= nextHitbox.x + nextHitbox.w && my >= nextHitbox.y && my <= nextHitbox.y + nextHitbox.h) {
          startLevel(currentLevelIdx + 1);
          return;
        }
      }
      return;
    }

    if (state !== "PLAYING" || r < 0 || c < 0) return;

    if (e.button === 2 || flagMode) {
      toggleFlag(r, c);
    } else if (e.button === 0) {
      revealCell(r, c);
    }
  }

  function handleContextMenu(e) {
    if (isRunning) e.preventDefault();
  }

  function handleKeyDown(e) {
    if (!isRunning) return;
    ensureAudio();
    if (state === "CUTSCENE") {
      if (e.code === "Escape") {
        e.preventDefault();
        finishCutscene();
      } else if (e.code === "Space" || e.code === "Enter") {
        e.preventDefault();
        advanceCutsceneStep();
      }
      return;
    }

    if (e.code === "KeyF") {
      e.preventDefault();
      toggleActionMode();
    } else if (e.code === "KeyR" && state === "CLEARED") {
      e.preventDefault();
      enterBoard();
    }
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

  function update(dt) {
    animClock += dt;
    if (shakeTimer > 0) shakeTimer -= dt;

    for (let i = peelingTiles.length - 1; i >= 0; i--) {
      const p = peelingTiles[i];
      if (p.delay > 0) {
        p.delay -= dt;
      } else {
        p.progress += 0.055 * dt;
        if (p.progress >= 1) peelingTiles.splice(i, 1);
      }
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 0.12 * dt;
      pt.life -= dt;
      if (pt.life <= 0) particles.splice(i, 1);
    }

    if (state === "CUTSCENE") {
      const slides = getActiveSlides();
      const slide = slides[cutsceneStep];
      cutsceneTypeIndex = Math.min(slide.text.length, cutsceneTypeIndex + 0.9 * dt);
      if (Math.floor(cutsceneTypeIndex) - lastBlipChar >= 4) {
        lastBlipChar = Math.floor(cutsceneTypeIndex);
        if (slide.speaker.includes("SHADOW")) SFX.shadowBlip();
        else SFX.blip();
      }

      if (cutsceneType === "OUTRO" && cutsceneStep === 1) {
        shadowAlpha = Math.min(0.95, shadowAlpha + 0.025 * dt);
        shadowOffsetX += (0 - shadowOffsetX) * Math.min(1, 0.08 * dt);
      }

      cutsceneTimer -= dt;
      if (cutsceneTimer <= 0) {
        cutsceneStep++;
        if (cutsceneStep >= slides.length) {
          finishCutscene();
        } else {
          cutsceneTimer = slides[cutsceneStep].duration;
          cutsceneTypeIndex = 0;
          lastBlipChar = 0;
          if (cutsceneType === "OUTRO" && cutsceneStep === 1) {
            SFX.shadowAppear();
          }
        }
      }
    }
  }

  function drawCutscene() {
    const isOutro = cutsceneType === "OUTRO";
    const bgGrad = ctx.createLinearGradient(0, 0, 0, canvas.height);
    if (isOutro && cutsceneStep === 1) {
      bgGrad.addColorStop(0, "#120714");
      bgGrad.addColorStop(1, "#07090f");
    } else {
      bgGrad.addColorStop(0, "#0b1524");
      bgGrad.addColorStop(1, "#132238");
    }
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = isOutro && cutsceneStep === 1 ? "rgba(218, 54, 51, 0.16)" : "rgba(88, 166, 255, 0.14)";
    ctx.lineWidth = 1;
    for (let x = 80; x < canvas.width; x += 60) {
      ctx.beginPath();
      ctx.moveTo(x, 160);
      ctx.lineTo(x, 460);
      ctx.stroke();
    }
    for (let y = 160; y <= 460; y += 60) {
      ctx.beginPath();
      ctx.moveTo(80, y);
      ctx.lineTo(canvas.width - 80, y);
      ctx.stroke();
    }

    if (!isOutro) {
      if (carterImg.complete && carterImg.naturalWidth > 0) {
        const bob = Math.sin(animClock * 0.1) * 5;
        ctx.drawImage(carterImg, 180, 290 + bob, 92, 112);
      }

      for (let i = 0; i < 4; i++) {
        const px = 450 + i * 110;
        const py = 320 + Math.sin(animClock * 0.12 + i) * 8;
        const spr = PHONE_SPRITES[i * 4];
        if (spr && spr.img.complete) {
          ctx.drawImage(spr.img, px, py, 44, 66);
        }
        if (airpodsImg.complete) {
          ctx.drawImage(airpodsImg, px + 8, py - 34, 28, 28);
        }
      }
    } else {
      for (let i = 0; i < 6; i++) {
        const px = 140 + i * 42;
        const py = 352 + Math.sin(animClock * 0.1 + i) * 4;
        const spr = PHONE_SPRITES[i * 3];
        if (spr && spr.img.complete) {
          ctx.drawImage(spr.img, px, py, 32, 48);
        }
      }
      drawLandscapeDuo(398, 362, 62, 36);

      if (carterImg.complete && carterImg.naturalWidth > 0) {
        const bob = cutsceneStep === 0 ? Math.abs(Math.sin(animClock * 0.16)) * 10 : 0;
        ctx.drawImage(carterImg, 495, 295 - bob, 96, 116);
      }

      if (cutsceneStep === 1 && shadowAlpha > 0) {
        const sx = 645 + shadowOffsetX;
        const sy = 235 + Math.sin(animClock * 0.08) * 6;
        ctx.save();
        ctx.globalAlpha = shadowAlpha;

        const aura = ctx.createRadialGradient(sx + 55, sy + 90, 15, sx + 55, sy + 90, 125);
        aura.addColorStop(0, "rgba(218, 54, 51, 0.45)");
        aura.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(sx + 55, sy + 90, 125, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#05070a";
        ctx.beginPath();
        ctx.ellipse(sx + 55, sy + 115, 48, 72, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(sx + 55, sy + 42, 32, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#ff2a2a";
        ctx.shadowColor = "#ff2a2a";
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.ellipse(sx + 42, sy + 38, 7, 3.5, -0.2, 0, Math.PI * 2);
        ctx.ellipse(sx + 66, sy + 38, 7, 3.5, 0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    const slides = getActiveSlides();
    const slide = slides[Math.min(cutsceneStep, slides.length - 1)];
    const shown = slide.text.slice(0, Math.floor(cutsceneTypeIndex));
    const isShadow = slide.speaker.includes("SHADOW");

    ctx.fillStyle = "rgba(13, 17, 23, 0.92)";
    ctx.fillRect(60, 28, 840, 114);
    ctx.strokeStyle = isShadow ? "#da3633" : "#58a6ff";
    ctx.lineWidth = 2;
    ctx.strokeRect(60, 28, 840, 114);

    ctx.fillStyle = isShadow ? "#ff7b72" : "#58a6ff";
    ctx.font = "bold 15px sans-serif";
    ctx.fillText(slide.speaker, 84, 54);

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
    ctx.fillText("[Space / Click: Next]", 765, 130);
  }

  function drawSideBriefingPanel() {
    const cfg = FIELD_OP_LEVELS[currentLevelIdx];
    let flaggedCount = 0;
    for (let r = 0; r < gridSize; r++) {
      for (let c = 0; c < gridSize; c++) {
        if (grid[r][c].flagged) flaggedCount++;
      }
    }

    ctx.save();
    ctx.fillStyle = "rgba(22, 27, 34, 0.92)";
    ctx.fillRect(22, 72, 238, 430);
    ctx.strokeStyle = "#30363d";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(22, 72, 238, 430);

    if (carterImg.complete && carterImg.naturalWidth > 0) {
      ctx.drawImage(carterImg, 96, 86, 78, 94);
    }

    ctx.fillStyle = "#58a6ff";
    ctx.font = "bold 15px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(cfg.label, 141, 202);

    ctx.fillStyle = "#c9d1d9";
    ctx.font = "13px sans-serif";
    ctx.fillText(`Grid: ${gridSize} × ${gridSize} Tiles`, 141, 226);

    ctx.fillStyle = "#f2cc60";
    ctx.font = "bold 14px sans-serif";
    ctx.fillText(`Scattered iPhones: ${totalPhones}`, 141, 256);

    ctx.fillStyle = "#3fb950";
    ctx.fillText(`Beacons Placed: ${flaggedCount} / ${totalPhones}`, 141, 280);

    ctx.fillStyle = "#8b949e";
    ctx.font = "12px sans-serif";
    ctx.fillText("Active Models in Sector:", 141, 314);

    const previewSprites = PHONE_SPRITES.slice(0, cfg.maxModelIdx + 1).slice(-3);
    previewSprites.forEach((sp, idx) => {
      const px = 54 + idx * 62;
      if (sp.img.complete) ctx.drawImage(sp.img, px, 326, 36, 54);
    });

    if (cfg.includeDuo) {
      drawLandscapeDuo(102, 388, 76, 44);
    }

    ctx.fillStyle = "#ff7b72";
    ctx.font = "bold 12px sans-serif";
    ctx.fillText("Stay cool! Don't click", 141, 456);
    ctx.fillText("untagged iPhones!", 141, 474);
    ctx.restore();
  }

  function drawPeelingCovers() {
    const { x: bx, y: by, cellSize } = boardRect;
    const pad = 2;
    const baseW = cellSize - pad * 2;
    const baseH = cellSize - pad * 2;

    peelingTiles.forEach(p => {
      const cx = bx + p.c * cellSize + pad;
      const cy = by + p.r * cellSize + pad;
      const t = Math.max(0, Math.min(1, p.progress));

      if (t === 0) {
        ctx.fillStyle = "#21262d";
        ctx.fillRect(cx, cy, baseW, baseH);
        ctx.strokeStyle = "#30363d";
        ctx.lineWidth = 1;
        ctx.strokeRect(cx, cy, baseW, baseH);
        return;
      }

      const ease = t * t * (3 - 2 * t);
      const liftX = ease * cellSize * 0.55;
      const liftY = -ease * cellSize * 0.72;
      const scaleX = Math.max(0.05, 1 - ease * 0.85);
      const scaleY = Math.max(0.15, 1 - ease * 0.65);

      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - ease * 0.92);
      ctx.translate(cx + baseW * 0.15 + liftX, cy + baseH * 0.15 + liftY);
      ctx.rotate(p.tilt * ease);

      ctx.fillStyle = "rgba(0, 0, 0, 0.45)";
      ctx.fillRect(4, 6, baseW * scaleX, baseH * scaleY);

      const peelGrad = ctx.createLinearGradient(0, 0, baseW * scaleX, baseH * scaleY);
      peelGrad.addColorStop(0, "#3b434e");
      peelGrad.addColorStop(0.7, "#21262d");
      peelGrad.addColorStop(1, "#58a6ff");
      ctx.fillStyle = peelGrad;
      ctx.fillRect(0, 0, baseW * scaleX, baseH * scaleY);

      ctx.strokeStyle = "#58a6ff";
      ctx.lineWidth = 1;
      ctx.strokeRect(0, 0, baseW * scaleX, baseH * scaleY);
      ctx.restore();
    });
  }

  function drawGrid() {
    const { x: bx, y: by, cellSize, totalPx } = boardRect;

    ctx.save();
    ctx.fillStyle = "#161b22";
    ctx.fillRect(bx - 8, by - 8, totalPx + 16, totalPx + 16);
    ctx.strokeStyle = state === "BURST" ? "#da3633" : (state === "CLEARED" || state === "CLEARED_FINAL") ? "#3fb950" : "#388bfd";
    ctx.lineWidth = 2.5;
    ctx.strokeRect(bx - 8, by - 8, totalPx + 16, totalPx + 16);

    for (let r = 0; r < gridSize; r++) {
      for (let c = 0; c < gridSize; c++) {
        const cell = grid[r][c];
        const cx = bx + c * cellSize;
        const cy = by + r * cellSize;
        const pad = 2;
        const w = cellSize - pad * 2;
        const h = cellSize - pad * 2;

        if (!cell.revealed) {
          const isHover = state === "PLAYING" && hoverCell.r === r && hoverCell.c === c;
          ctx.fillStyle = isHover ? "#2d3748" : "#21262d";
          ctx.fillRect(cx + pad, cy + pad, w, h);
          ctx.strokeStyle = isHover ? "#58a6ff" : "#30363d";
          ctx.lineWidth = 1;
          ctx.strokeRect(cx + pad, cy + pad, w, h);

          if (cell.flagged && airpodsImg.complete) {
            const iconPad = Math.max(4, cellSize * 0.16);
            ctx.drawImage(airpodsImg, cx + iconPad, cy + iconPad, cellSize - iconPad * 2, cellSize - iconPad * 2);
          }
        } else {
          ctx.fillStyle = cell.burst ? "#7d1a1a" : "#0d1117";
          ctx.fillRect(cx + pad, cy + pad, w, h);
          ctx.strokeStyle = "#1f242c";
          ctx.lineWidth = 1;
          ctx.strokeRect(cx + pad, cy + pad, w, h);

          if (cell.hasPhone && cell.phoneSprite) {
            if (cell.phoneSprite.isDuo) {
              drawLandscapeDuo(cx + 4, cy + cellSize * 0.24, cellSize - 8, cellSize * 0.52);
            } else if (cell.phoneSprite.img.complete) {
              const pw = cellSize * 0.52;
              const ph = cellSize * 0.78;
              ctx.drawImage(
                cell.phoneSprite.img,
                cx + (cellSize - pw) / 2,
                cy + (cellSize - ph) / 2,
                pw,
                ph
              );
            }
          } else if (cell.neighborCount > 0) {
            ctx.fillStyle = NUMBER_COLORS[cell.neighborCount] || "#ffffff";
            ctx.font = `bold ${Math.floor(cellSize * 0.52)}px sans-serif`;
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(String(cell.neighborCount), cx + cellSize / 2, cy + cellSize / 2 + 1);
          }
        }
      }
    }

    drawPeelingCovers();
    ctx.restore();
  }

  function drawResultModal() {
    if (state !== "CLEARED") return;

    ctx.save();
    ctx.fillStyle = "rgba(13, 17, 23, 0.88)";
    ctx.fillRect(240, 210, 520, 240);
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = "#3fb950";
    ctx.strokeRect(240, 210, 520, 240);

    ctx.fillStyle = "#3fb950";
    ctx.font = "bold 24px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(resultBanner, 500, 265);

    ctx.fillStyle = "#e6edf3";
    ctx.font = "14px sans-serif";
    ctx.fillText(resultSubtext, 500, 305);

    const hasNext = currentLevelIdx + 1 < FIELD_OP_LEVELS.length;
    retryHitbox = hasNext
      ? { x: 345, y: 360, w: 135, h: 42 }
      : { x: 432, y: 360, w: 135, h: 42 };
    nextHitbox = { x: 505, y: 360, w: 155, h: 42 };

    ctx.fillStyle = "#30363d";
    ctx.fillRect(retryHitbox.x, retryHitbox.y, retryHitbox.w, retryHitbox.h);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 14px sans-serif";
    ctx.fillText("Retry Sector", retryHitbox.x + retryHitbox.w / 2, retryHitbox.y + 26);

    if (hasNext) {
      ctx.fillStyle = "#238636";
      ctx.fillRect(nextHitbox.x, nextHitbox.y, nextHitbox.w, nextHitbox.h);
      ctx.fillStyle = "#ffffff";
      ctx.fillText("Next Sector →", nextHitbox.x + nextHitbox.w / 2, nextHitbox.y + 26);
    }

    ctx.restore();
  }

  function draw() {
    if (!isRunning) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (state === "MENU") return;

    if (state === "CUTSCENE") {
      drawCutscene();
      return;
    }

    ctx.save();
    if (shakeTimer > 0) {
      const mag = (shakeTimer / 24) * 8;
      ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
    }

    const bgGrad = ctx.createLinearGradient(0, 0, 0, canvas.height);
    bgGrad.addColorStop(0, "#0b111a");
    bgGrad.addColorStop(1, "#121b28");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = "#f0f6fc";
    ctx.font = "bold 18px sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("iPHONE Field Operation", 155, 34);

    drawSideBriefingPanel();
    drawGrid();

    particles.forEach(pt => {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;

    drawResultModal();
    ctx.restore();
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

    canvas.addEventListener("mousemove", handleMouseMove);
    canvas.addEventListener("mousedown", handleMouseDown);
    canvas.addEventListener("contextmenu", handleContextMenu);
    window.addEventListener("keydown", handleKeyDown);

    actionBtn.onclick = () => {
      ensureAudio();
      toggleActionMode();
    };
    skipBtn.onclick = () => {
      ensureAudio();
      if (state === "CUTSCENE") finishCutscene();
    };
    retryBtn.onclick = () => {
      ensureAudio();
      crashVideo.pause();
      crashVideo.currentTime = 0;
      crashOverlay.classList.add("hidden");
      enterBoard();
    };
    crashMenuBtn.onclick = () => {
      ensureAudio();
      crashVideo.pause();
      crashVideo.currentTime = 0;
      crashOverlay.classList.add("hidden");
      state = "MENU";
      fieldMenuOverlay.classList.remove("hidden");
      renderFieldMenu();
    };

    fieldMenuOverlay.classList.remove("hidden");
    renderFieldMenu();
    rafId = requestAnimationFrame(loop);
  }

  function stop() {
    isRunning = false;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    canvas.removeEventListener("mousemove", handleMouseMove);
    canvas.removeEventListener("mousedown", handleMouseDown);
    canvas.removeEventListener("contextmenu", handleContextMenu);
    window.removeEventListener("keydown", handleKeyDown);
    crashVideo.pause();
    crashVideo.currentTime = 0;
    crashOverlay.classList.add("hidden");
    retryBtn.textContent = "Fly Again";
    crashMenuBtn.textContent = "Stage Select";
    fieldMenuOverlay.classList.add("hidden");
    state = "MENU";
  }

  return { start, stop };
})();