const hubOverlay = document.getElementById("hub-overlay");
const playPlaneBtn = document.getElementById("play-plane-btn");
const playFieldBtn = document.getElementById("play-field-btn");
const playIhellBtn = document.getElementById("play-ihell-btn");
const hubBackBtn = document.getElementById("hub-back-btn");
const planeProgressBadge = document.getElementById("plane-progress-badge");
const fieldProgressBadge = document.getElementById("field-progress-badge");
const ihellProgressBadge = document.getElementById("ihell-progress-badge");

let activeGameModule = null;

function openMainHub() {
  if (activeGameModule && typeof activeGameModule.stop === "function") {
    activeGameModule.stop();
  }
  activeGameModule = null;

  document.getElementById("menu-overlay").classList.add("hidden");
  document.getElementById("field-menu-overlay").classList.add("hidden");
  document.getElementById("crash-overlay").classList.add("hidden");
  document.getElementById("ending-overlay").classList.add("hidden");
  document.getElementById("action-btn").classList.add("hidden");
  document.getElementById("skip-btn").classList.add("hidden");
  hubBackBtn.classList.add("hidden");

  const crashVideo = document.getElementById("crash-video");
  crashVideo.pause();
  crashVideo.currentTime = 0;

  const save = getSaveData();
  planeProgressBadge.textContent = `Progress: ${save.collected.length} / ${LEVELS.length} iPhones${save.bossUnlocked ? " • S26 Boss Unlocked" : ""}`;
  fieldProgressBadge.textContent = `Progress: ${save.fieldOpCleared.length} / ${FIELD_OP_LEVELS.length} Sectors`;

  let ihellCount = 0;
  try {
    const rawIhell = localStorage.getItem("carters_ihell_save_v1");
    if (rawIhell) {
      const parsed = JSON.parse(rawIhell);
      ihellCount = (parsed.collected || []).length;
    }
  } catch {}
  if (ihellProgressBadge) {
    ihellProgressBadge.textContent = `Progress: ${ihellCount} / 18 iPhones`;
  }

  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  hubOverlay.classList.remove("hidden");
}

playPlaneBtn.onclick = () => {
  hubOverlay.classList.add("hidden");
  hubBackBtn.classList.remove("hidden");
  activeGameModule = PlaneChaseGame;
  PlaneChaseGame.start();
};

playFieldBtn.onclick = () => {
  hubOverlay.classList.add("hidden");
  hubBackBtn.classList.remove("hidden");
  activeGameModule = IphoneFieldOpGame;
  IphoneFieldOpGame.start();
};

if (playIhellBtn) {
  playIhellBtn.onclick = () => {
    window.location.href = "ihell/ihell.html";
  };
}

hubBackBtn.onclick = openMainHub;

openMainHub();