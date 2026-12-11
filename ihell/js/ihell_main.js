(() => {
  const canvas = document.getElementById("ihellCanvas");
  const ctx = canvas.getContext("2d");

  const backHubBtn = document.getElementById("back-hub-btn");
  const zoneIndicator = document.getElementById("zone-indicator");
  const invToggleBtn = document.getElementById("inv-toggle-btn");
  const invCloseBtn = document.getElementById("inv-close-btn");
  const respawnBtn = document.getElementById("respawn-btn");
  const inventoryDrawer = document.getElementById("inventory-drawer");
  const inventoryGrid = document.getElementById("inventory-grid");
  const statsStrip = document.getElementById("stats-strip");
  const toastBanner = document.getElementById("toast-banner");
  const pillGravity = document.getElementById("pill-gravity");
  const pillReverse = document.getElementById("pill-reverse");

  const save = IhellStorage.getData();
  const player = {
    x: save.checkpoint.x,
    y: save.checkpoint.y,
    w: 36,
    h: 46,
    vx: 0,
    vy: 0,
    carryVx: 0,
    facing: 1,
    grounded: false,
    onIce: false,
    coyoteTimer: 0,
    gravityFlipped: false,
    gravDir: 1,
    controlsReversed: false
  };

  const keys = { left: false, right: false, jumpBuffer: 0 };
  const camera = { x: 0, y: 500 };
  let clock = 0;
  let lastTime = 0;
  let toastTimer = 0;
  let shakeTimer = 0;
  let inventoryOpen = false;
  let statSaveClock = 0;
  let cachedNearbyPlatforms = [];

  const bgScrapPiles = [];
  for (let i = 0; i < 28; i++) {
    bgScrapPiles.push({
      x: ((i * 190) % 2100) - 200,
      y: 1020 - i * 48,
      w: 160 + (i % 4) * 55,
      h: 140 + (i % 3) * 45,
      shade: i % 2 === 0 ? "#1d0b0e" : "#260e13"
    });
  }

  function showToast(msg, duration = 165) {
    toastBanner.textContent = msg;
    toastBanner.classList.remove("hidden");
    toastTimer = duration;
  }

  function refreshInventoryUI() {
    const data = IhellStorage.getData();
    invToggleBtn.textContent = `📱 iPhones (${data.collected.length}/18) [I]`;
    inventoryGrid.innerHTML = "";

    IHELL_IPHONES.forEach(phone => {
      const unlocked = data.collected.includes(phone.name);
      const slot = document.createElement("div");
      slot.className = `inv-slot ${unlocked ? "unlocked" : "locked"}`;

      const img = document.createElement("img");
      img.src = phone.img;
      img.alt = unlocked ? phone.name : "Locked";

      const label = document.createElement("span");
      label.textContent = unlocked ? phone.name : `#${phone.id} ???`;

      slot.appendChild(img);
      slot.appendChild(label);
      inventoryGrid.appendChild(slot);
    });

    const secs = Math.floor(data.stats.playTimeMs / 1000);
    const mins = Math.floor(secs / 60);
    const remSecs = String(secs % 60).padStart(2, "0");
    statsStrip.innerHTML = `
      <span>⏱️ Time: ${mins}:${remSecs}</span>
      <span>💀 Deaths: ${data.stats.deaths}</span>
      <span>⬇️ Falls: ${data.stats.falls}</span>
      <span>🪤 Traps: ${data.stats.trapsTriggered}</span>
      <span>🔍 Secrets: ${data.stats.secretsDiscovered}</span>
    `;
  }

  function toggleInventory(forceState) {
    inventoryOpen = typeof forceState === "boolean" ? forceState : !inventoryOpen;
    if (inventoryOpen) {
      refreshInventoryUI();
      inventoryDrawer.classList.remove("hidden");
    } else {
      inventoryDrawer.classList.add("hidden");
    }
  }

  function respawnAtCheckpoint(countDeath = false) {
    const cp = IhellStorage.getData().checkpoint;
    player.x = cp.x;
    player.y = cp.y;
    player.vx = 0;
    player.vy = 0;
    player.carryVx = 0;
    player.gravityFlipped = false;
    player.gravDir = 1;
    player.controlsReversed = false;
    shakeTimer = 14;
    if (countDeath) {
      IhellStorage.bumpStat("deaths", 1);
      IhellAudio.troll();
    }
  }

  backHubBtn.onclick = () => {
    IhellStorage.save();
    window.location.href = "../index.html";
  };

  invToggleBtn.onclick = () => {
    IhellAudio.ensure();
    toggleInventory();
  };

  invCloseBtn.onclick = () => toggleInventory(false);

  respawnBtn.onclick = () => {
    IhellAudio.ensure();
    respawnAtCheckpoint(false);
    showToast("Returned to active checkpoint.");
  };

  window.addEventListener("keydown", e => {
    IhellAudio.ensure();
    if (e.code === "KeyI" || e.code === "Tab") {
      e.preventDefault();
      toggleInventory();
      return;
    }
    if (e.code === "Escape" && inventoryOpen) {
      toggleInventory(false);
      return;
    }
    if (inventoryOpen) return;

    if (e.code === "KeyA" || e.code === "ArrowLeft") keys.left = true;
    if (e.code === "KeyD" || e.code === "ArrowRight") keys.right = true;
    if (e.code === "Space" || e.code === "KeyW" || e.code === "ArrowUp") {
      e.preventDefault();
      keys.jumpBuffer = 7;
    }
    if (e.code === "KeyR") {
      respawnAtCheckpoint(false);
      showToast("Returned to active checkpoint.");
    }
  });

  window.addEventListener("keyup", e => {
    if (e.code === "KeyA" || e.code === "ArrowLeft") keys.left = false;
    if (e.code === "KeyD" || e.code === "ArrowRight") keys.right = false;
  });

  function drawBackground() {
    const skyGrad = ctx.createLinearGradient(0, 0, 0, canvas.height);
    skyGrad.addColorStop(0, "#19070c");
    skyGrad.addColorStop(0.55, "#360e16");
    skyGrad.addColorStop(1, "#140609");
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = "rgba(255, 92, 88, 0.08)";
    ctx.beginPath();
    ctx.arc(760, 120, 110, 0, Math.PI * 2);
    ctx.fill();

    for (let i = 0; i < bgScrapPiles.length; i++) {
      const pile = bgScrapPiles[i];
      const sx = pile.x - camera.x * 0.35;
      const sy = pile.y - camera.y * 0.35;
      if (sy + pile.h < -50 || sy > canvas.height + 50) continue;

      ctx.fillStyle = pile.shade;
      ctx.beginPath();
      ctx.moveTo(sx, sy + pile.h);
      ctx.lineTo(sx + pile.w * 0.35, sy);
      ctx.lineTo(sx + pile.w * 0.72, sy + pile.h * 0.28);
      ctx.lineTo(sx + pile.w, sy + pile.h);
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawPlayer() {
    ctx.save();
    ctx.translate(player.x + player.w / 2, player.y + player.h / 2);
    ctx.scale(player.facing, player.gravDir);
    const spr = IhellEntities.SPRITES.carter;
    if (spr && spr.complete && spr.naturalWidth > 0) {
      ctx.drawImage(spr, -player.w / 2, -player.h / 2, player.w, player.h);
    } else {
      ctx.fillStyle = "#58a6ff";
      ctx.fillRect(-player.w / 2, -player.h / 2, player.w, player.h);
    }
    ctx.restore();
  }

  function loop(timestamp) {
    if (!lastTime) lastTime = timestamp;
    const rawMs = timestamp - lastTime;
    const dt = Math.min(rawMs / (1000 / 60), 3);
    lastTime = timestamp;

    clock += dt;
    if (toastTimer > 0) {
      toastTimer -= dt;
      if (toastTimer <= 0) toastBanner.classList.add("hidden");
    }
    if (shakeTimer > 0) shakeTimer -= dt;

    IhellStorage.addPlayTime(rawMs);
    statSaveClock += rawMs;
    if (statSaveClock >= 5000) {
      statSaveClock = 0;
      IhellStorage.save();
    }

    if (!inventoryOpen) {
      const prevY = player.y;
      const callbacks = {
        onTrap(msg) {
          IhellStorage.bumpStat("trapsTriggered", 1);
          shakeTimer = 16;
          showToast(msg, 185);
        },
        onDeath(msg) {
          respawnAtCheckpoint(true);
          showToast(msg, 185);
        },
        onCollectPhone(name) {
          refreshInventoryUI();
          const total = IhellStorage.getData().collected.length;
          showToast(`COLLECTED ${name.toUpperCase()}! (${total} / 18 Saved Permanently)`, 220);
        },
        onToast(msg) {
          showToast(msg, 165);
        }
      };

      const targetCamX = player.x + player.w / 2 - canvas.width * 0.45;
      const targetCamY = player.y + player.h / 2 - canvas.height * 0.56;
      camera.x += (targetCamX - camera.x) * Math.min(1, 0.12 * dt);
      camera.y += (targetCamY - camera.y) * Math.min(1, 0.12 * dt);

      cachedNearbyPlatforms = IhellWorld.update(dt, clock, camera.x, camera.y, canvas.width, canvas.height, player, callbacks);
      IhellPhysics.stepPlayer(player, keys, cachedNearbyPlatforms, [], dt, callbacks);

      if (player.y - prevY > 11.5 && player.grounded) {
        IhellStorage.bumpStat("falls", 1);
      }

      if (player.y > 1350) {
        respawnAtCheckpoint(true);
        showToast("Fell into the molten scrap pit!");
      }

      pillGravity.classList.toggle("hidden", !player.gravityFlipped);
      pillReverse.classList.toggle("hidden", !player.controlsReversed);

      const zone = IhellWorld.getZoneAt(player.y);
      const altitudeMeters = Math.max(0, Math.round((1000 - (player.y + player.h)) / 8));
      zoneIndicator.textContent = `${zone.name} • ALTITUDE: ${altitudeMeters}m`;
    }

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawBackground();
    ctx.save();
    let shakeX = 0;
    let shakeY = 0;
    if (shakeTimer > 0) {
      shakeX = (Math.random() - 0.5) * 8;
      shakeY = (Math.random() - 0.5) * 8;
    }
    ctx.translate(-Math.floor(camera.x) + shakeX, -Math.floor(camera.y) + shakeY);

    IhellWorld.draw(ctx, clock, camera.x, camera.y, canvas.width, canvas.height, cachedNearbyPlatforms, player);
    drawPlayer();
    ctx.restore();

    requestAnimationFrame(loop);
  }

  refreshInventoryUI();
  requestAnimationFrame(loop);
})();