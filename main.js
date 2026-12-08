const MODE_LABELS = {
  nightmare: "梦魇武器箱",
  "case-hardened": "淬火爱好者",
  "ancient-whispers": "古神的低语",
  "love-gloves": "爱不释手套",
  "really-newbie": "你真牛大了",
  "anime-high": "二次元赛高",
  "globe-slide": "大地球滑步",
  "almost-global": "就差一点点"
};

const RARITY_COLORS = {
  "军规级": "#4b69ff",
  "受限": "#8847ff",
  "保密": "#d32ce6",
  "隐秘": "#eb4b4b",
  "罕见特殊物品": "#e4ae39"
};

const QUEUE_SIZE = 36;
const RARE_PLACEHOLDER = "./assets/gold.png";
const CUSTOM_PRIZE_KEY_PREFIX = "csgo-case-custom-prize-v2:";
const OFFICIAL_ODDS_MODES = new Set(["nightmare", "globe-slide", "almost-global"]);
const OFFICIAL_TIER_WEIGHTS = {
  "#4b69ff": 79.923,
  "#8847ff": 15.985,
  "#d32ce6": 3.197,
  "#eb4b4b": 0.639,
  gold: 0.256
};

const state = {
  modes: [],
  currentMode: null,
  customPrize: null,
  phase: "loading",
  soundEnabled: true,
  audioContext: null,
  finishTimer: null,
  tickFrame: null,
  modalImageData: "",
  modalSourceMode: "custom"
};

const els = {
  shell: document.querySelector("#gameShell"),
  pickerButton: document.querySelector("#modePickerButton"),
  pickerName: document.querySelector("#modePickerName"),
  modeMenu: document.querySelector("#modeMenu"),
  modeTitle: document.querySelector("#modeTitle"),
  modePickerCase: document.querySelector("#modePickerCase"),
  modePicker: document.querySelector(".mode-picker"),
  customPrizeButton: document.querySelector("#customPrizeButton"),
  caseImage: document.querySelector("#caseImage"),
  caseVisual: document.querySelector("#caseVisual"),
  caseLoading: document.querySelector("#caseLoading"),
  bottomDock: document.querySelector("#bottomDock"),
  poolViewport: document.querySelector("#poolViewport"),
  itemPool: document.querySelector("#itemPool"),
  keyMessage: document.querySelector("#keyMessage"),
  keyImage: document.querySelector("#keyImage"),
  openButton: document.querySelector("#openButton"),
  roulette: document.querySelector("#roulettePanel"),
  rouletteName: document.querySelector("#rouletteModeName"),
  rouletteWindow: document.querySelector("#rouletteWindow"),
  rouletteTrack: document.querySelector("#rouletteTrack"),
  reward: document.querySelector("#rewardPanel"),
  rewardName: document.querySelector("#rewardFullName"),
  rewardRarity: document.querySelector("#rewardRarityLine"),
  rewardImage: document.querySelector("#rewardImage"),
  rewardClose: document.querySelector("#rewardCloseButton"),
  infoStyle: document.querySelector("#infoStyle"),
  infoPaint: document.querySelector("#infoPaint"),
  infoPattern: document.querySelector("#infoPattern"),
  infoWear: document.querySelector("#infoWear"),
  customModal: document.querySelector("#customPrizeModal"),
  customForm: document.querySelector("#customPrizeForm"),
  customClose: document.querySelector("#closeCustomPrize"),
  customClear: document.querySelector("#clearCustomPrize"),
  prizeSource: document.querySelector("#prizeSource"),
  existingPrizeField: document.querySelector("#existingPrizeField"),
  existingPrizeSelect: document.querySelector("#existingPrizeSelect"),
  customImageUpload: document.querySelector("#customImageUpload"),
  customImageInput: document.querySelector("#customPrizeImageInput"),
  customImagePreview: document.querySelector("#customPrizeImagePreview"),
  customFields: document.querySelector("#customPrizeFields"),
  prizeWeapon: document.querySelector("#prizeWeapon"),
  prizeSkin: document.querySelector("#prizeSkin"),
  prizeRarity: document.querySelector("#prizeRarity"),
  prizePaint: document.querySelector("#prizePaint"),
  prizeStyle: document.querySelector("#prizeStyle")
};

function modeLabel(mode) {
  return MODE_LABELS[mode.id] || mode.displayName || mode.name;
}

function normalizeItem(item) {
  return {
    ...item,
    name: item.name || `${item.weapon} | ${item.skin}`,
    rarityColor: item.rarityColor || RARITY_COLORS[item.rarityName] || "#4b69ff",
    minFloat: Number(item.minFloat ?? 0),
    maxFloat: Number(item.maxFloat ?? 1),
    isRare: Boolean(item.isRare),
    isCustom: Boolean(item.isCustom)
  };
}

function itemLabel(item) {
  if (item.customTag === "talon-blue-gem") return "爪子刀（★） | 表面淬火（全蓝）";
  if (item.patternSeed === 661 && item.weapon === "AK-47") return "AK-47 | 表面淬火 #661";
  return item.name || `${item.weapon} | ${item.skin}`;
}

function isHiddenRare(item, mode = state.currentMode) {
  return item.isRare && !mode?.revealGold && mode?.id !== "love-gloves" && !item.isCustom;
}

function cardDisplay(item, mode = state.currentMode, reveal = false) {
  if (!reveal && isHiddenRare(item, mode)) {
    return { name: "★罕见特殊物品★", weapon: "★罕见特殊物品★", skin: "", image: RARE_PLACEHOLDER };
  }
  return { name: itemLabel(item), weapon: item.weapon, skin: item.skin, image: item.image };
}

function weightedPick(items, mode) {
  if (!items.length) throw new Error(`No items available for ${mode.id}`);
  if (!OFFICIAL_ODDS_MODES.has(mode.id)) return items[Math.floor(Math.random() * items.length)];

  const tierFor = item => item.isRare ? "gold" : item.rarityColor.toLowerCase();
  const tierCounts = new Map();
  for (const item of items) {
    const tier = tierFor(item);
    tierCounts.set(tier, (tierCounts.get(tier) || 0) + 1);
  }
  const entries = items.map(item => ({
    item,
    weight: OFFICIAL_TIER_WEIGHTS[tierFor(item)] / tierCounts.get(tierFor(item))
  }));
  const total = entries.reduce((sum, entry) => sum + entry.weight, 0);
  let roll = Math.random() * total;
  for (const entry of entries) {
    roll -= entry.weight;
    if (roll <= 0) return entry.item;
  }
  return entries[0].item;
}

function allModeItems() {
  const items = state.currentMode.items.map(normalizeItem);
  if (state.customPrize) items.push(state.customPrize);
  return items;
}

function createOpeningSequence() {
  const sequence = Array.from({ length: QUEUE_SIZE }, () => ({ ...weightedPick(state.currentMode.items, state.currentMode) }));
  const nearMiss = state.currentMode.items.find(item => item.forcedSequenceRole === "near-miss");

  if (state.currentMode.id === "globe-slide") {
    sequence[QUEUE_SIZE - 2] = { ...nearMiss };
  }
  if (state.customPrize) {
    sequence[QUEUE_SIZE - 1] = { ...state.customPrize };
  }

  return { sequence, nearMiss };
}

function displayRarity(item) {
  return state.currentMode.id === "really-newbie" ? "#e4ae39" : item.rarityColor;
}

function poolCard(item) {
  const shown = cardDisplay(item);
  return `
    <article class="pool-card${isHiddenRare(item) ? " is-gold" : ""}" style="--rarity:${displayRarity(item)}" title="${shown.name}">
      <img src="${shown.image}" alt="${shown.name}" draggable="false" />
      <div><strong>${shown.weapon}</strong><span>${shown.skin || ""}</span></div>
    </article>`;
}

function renderPool() {
  const items = allModeItems();
  els.itemPool.innerHTML = items.map(poolCard).join("");
  layoutPool(items.length);
}

function layoutPool(count) {
  if (!els.poolViewport.clientWidth) return;
  const available = els.poolViewport.clientWidth;
  const gap = window.innerWidth < 620 ? 4 : 7;
  const desiredWidth = window.innerWidth < 620 ? 92 : 132;
  let rows = 3;
  for (let candidate = 1; candidate <= 3; candidate += 1) {
    const columns = Math.ceil(count / candidate);
    const width = (available - gap * (columns - 1)) / columns;
    if (width >= desiredWidth) { rows = candidate; break; }
  }
  const columns = Math.ceil(count / rows);
  const width = Math.max(44, Math.min(180, (available - gap * (columns - 1)) / columns));
  const height = Math.max(54, Math.min(126, width * .72));
  els.itemPool.style.setProperty("--pool-rows", rows);
  els.itemPool.style.setProperty("--pool-card-width", `${width}px`);
  els.itemPool.style.setProperty("--pool-card-height", `${height}px`);
  els.itemPool.style.setProperty("--pool-gap", `${gap}px`);
  document.documentElement.style.setProperty("--pool-height", `${rows * height + (rows - 1) * gap}px`);
}

function renderModeMenu() {
  els.modeMenu.innerHTML = state.modes.map(mode => `
    <button class="mode-menu-item${mode.id === state.currentMode.id ? " is-active" : ""}" data-mode-id="${mode.id}" type="button">
      <span class="mode-menu-preview"><img src="${mode.caseImage}" alt="" /></span>
      <span><strong>${modeLabel(mode)}</strong><small>${mode.items.length} 件物品</small></span>
    </button>`).join("");
}

function applyMode(mode) {
  if (state.phase !== "idle" && state.phase !== "loading") return;
  state.currentMode = mode;
  const title = modeLabel(mode);
  els.modeTitle.textContent = title;
  els.pickerName.textContent = title;
  els.rouletteName.textContent = `解锁 ${title}`;
  els.keyMessage.textContent = `使用${title}钥匙`;
  const keyImage = mode.caseImage.replace(/case\.[^/]+$/i, "key.webp");
  els.modePickerCase.src = mode.caseImage;
  els.modePickerCase.alt = `${title} 武器箱`;
  els.keyImage.src = keyImage;
  els.keyImage.alt = `${title} 钥匙`;
  els.caseImage.classList.add("is-active");
  els.caseImage.src = mode.caseImage;
  els.caseImage.alt = `${title} 武器箱`;
  els.caseLoading.classList.remove("is-hidden");
  state.customPrize = readCustomPrize(mode.id);
  renderPool();
  renderModeMenu();
  closeModeMenu();
  els.caseVisual.classList.remove("mode-enter");
  void els.caseVisual.offsetWidth;
  els.caseVisual.classList.add("mode-enter");
}

function openModeMenu() {
  els.modeMenu.setAttribute("aria-hidden", "false");
  els.pickerButton.setAttribute("aria-expanded", "true");
}

function closeModeMenu() {
  els.modeMenu.setAttribute("aria-hidden", "true");
  els.pickerButton.setAttribute("aria-expanded", "false");
}

function modePrizeStorageKey(modeId) {
  return `${CUSTOM_PRIZE_KEY_PREFIX}${modeId}`;
}

function readCustomPrize(modeId) {
  try {
    const key = modePrizeStorageKey(modeId);
    const legacyKey = `${CUSTOM_PRIZE_KEY_PREFIX}heat-treated`;
    let saved = localStorage.getItem(key);
    if (!saved && modeId === "case-hardened") {
      saved = localStorage.getItem(legacyKey);
      if (saved) {
        localStorage.setItem(key, saved);
        localStorage.removeItem(legacyKey);
      }
    }
    const item = JSON.parse(saved || "null");
    return item ? normalizeItem(item) : null;
  } catch {
    return null;
  }
}

function storeCustomPrize(item) {
  state.customPrize = item;
  if (item) localStorage.setItem(modePrizeStorageKey(state.currentMode.id), JSON.stringify(item));
  else localStorage.removeItem(modePrizeStorageKey(state.currentMode.id));
  renderPool();
}

function rouletteCard(item) {
  const shown = cardDisplay(item, state.currentMode, true);
  return `
    <article class="roulette-card" style="--rarity:${displayRarity(item)}">
      <img src="${shown.image}" alt="${shown.name}" draggable="false" />
      <div><strong>${shown.weapon}</strong><span>${shown.skin || ""}</span></div>
    </article>`;
}

function startOpening() {
  if (state.phase !== "idle") return;
  ensureAudio();
  state.phase = "preparing";
  els.shell.classList.add("is-opening");
  els.openButton.disabled = true;
  closeModeMenu();
  els.caseVisual.classList.remove("mode-enter", "opening", "resetting");
  els.caseVisual.classList.add("resetting");
  els.bottomDock.classList.add("dock-exit");
  tone(92, .32, .035, "triangle");
  window.setTimeout(() => {
    els.caseVisual.classList.remove("resetting");
    els.caseVisual.classList.add("opening");
    tone(70, .42, .05, "sawtooth");
  }, 500);
  window.setTimeout(startRoulette, 1650);
}

function startRoulette() {
  state.phase = "rolling";
  const { sequence, nearMiss } = createOpeningSequence();
  const winnerIndex = QUEUE_SIZE - 1;
  const reward = sequence[winnerIndex];
  const reel = sequence.concat(nearMiss && state.currentMode.id === "almost-global"
    ? [nearMiss, ...sequence.slice(0, 2)]
    : sequence.slice(0, 3));
  state.currentReward = reward;
  els.rouletteTrack.innerHTML = reel.map(rouletteCard).join("");
  els.rouletteTrack.style.transition = "none";
  els.rouletteTrack.style.transform = "translate3d(0,0,0)";
  els.roulette.classList.add("is-active");
  els.roulette.setAttribute("aria-hidden", "false");

  requestAnimationFrame(() => {
    const first = els.rouletteTrack.querySelector(".roulette-card");
    const gap = parseFloat(getComputedStyle(els.rouletteTrack).gap) || 0;
    const step = first.getBoundingClientRect().width + gap;
    const center = els.rouletteWindow.clientWidth / 2;
    const jitter = (Math.random() - .5) * first.getBoundingClientRect().width * .32;
    const distance = winnerIndex * step - center + first.getBoundingClientRect().width / 2 + jitter;
    els.rouletteTrack.style.transition = "transform 7.1s cubic-bezier(.08,.72,.12,1)";
    els.rouletteTrack.style.transform = `translate3d(${-distance}px,0,0)`;
    let last = -1;
    const tick = () => {
      if (state.phase !== "rolling") return;
      const left = els.rouletteTrack.getBoundingClientRect().left;
      const pointer = els.rouletteWindow.getBoundingClientRect().left + center;
      const index = Math.max(0, Math.floor((pointer - left) / step));
      if (index !== last) { playTick(); last = index; }
      state.tickFrame = requestAnimationFrame(tick);
    };
    state.tickFrame = requestAnimationFrame(tick);
    state.finishTimer = window.setTimeout(() => finishRoll(reward), 7250);
  });
}

function buildRewardDetails(item) {
  const range = Number(item.maxFloat) - Number(item.minFloat);
  const wear = (Number(item.minFloat) + Math.random() * Math.max(0, range)).toFixed(8);
  return {
    style: item.skin || "自定义涂装",
    paint: item.paintIndex || "—",
    pattern: item.patternSeed ?? Math.floor(Math.random() * 1001),
    wear
  };
}

function finishRoll(item) {
  if (state.phase !== "rolling") return;
  window.clearTimeout(state.finishTimer);
  cancelAnimationFrame(state.tickFrame);
  state.phase = "reward";
  const details = buildRewardDetails(item);
  els.reward.style.setProperty("--reward-color", displayRarity(item));
  els.rewardName.textContent = itemLabel(item);
  els.rewardRarity.style.background = displayRarity(item);
  els.rewardImage.src = item.image;
  els.rewardImage.alt = itemLabel(item);
  els.infoStyle.textContent = details.style;
  els.infoPaint.textContent = details.paint;
  els.infoPattern.textContent = details.pattern;
  els.infoWear.textContent = details.wear;
  els.roulette.classList.remove("is-active");
  els.roulette.setAttribute("aria-hidden", "true");
  els.reward.classList.add("is-active");
  els.reward.setAttribute("aria-hidden", "false");
  [132,198,264,396].forEach((frequency,index) => setTimeout(() => tone(frequency,.36,.04,"sine"),index*85));
}

function closeReward() {
  els.reward.classList.remove("is-active");
  els.reward.setAttribute("aria-hidden", "true");
  els.caseVisual.classList.remove("opening","resetting");
  els.shell.classList.remove("is-opening");
  els.bottomDock.classList.remove("dock-exit");
  state.phase = "idle";
  els.openButton.disabled = false;
  els.reward.style.setProperty("--reward-parallax-x", "0px");
  els.reward.style.setProperty("--reward-parallax-y", "0px");
}

function openCustomPrizeModal() {
  if (state.phase !== "idle") return;
  state.modalImageData = state.customPrize?.isCustom ? state.customPrize.image : "";
  state.modalSourceMode = "custom";
  els.customForm.reset();
  els.prizeSource.value = "custom";
  els.existingPrizeSelect.innerHTML = state.currentMode.items.map((item,index) =>
    `<option value="${index}">${itemLabel(item)}</option>`).join("");
  els.prizeWeapon.value = state.customPrize?.weapon || "";
  els.prizeSkin.value = state.customPrize?.skin || "";
  els.prizeRarity.value = state.customPrize?.rarityColor || "#e4ae39";
  els.prizePaint.value = state.customPrize?.paintIndex || 0;
  els.prizeStyle.value = state.customPrize?.skinStyle || "自定义涂装";
  updatePrizeSourceFields();
  els.customImagePreview.textContent = state.modalImageData ? "" : "＋ 上传自定义图片";
  els.customImagePreview.style.backgroundImage = state.modalImageData ? `url("${state.modalImageData}")` : "none";
  els.customModal.classList.add("is-active");
  els.customModal.setAttribute("aria-hidden", "false");
}

function updatePrizeSourceFields() {
  const existing = els.prizeSource.value === "existing";
  els.existingPrizeField.classList.toggle("is-hidden", !existing);
  els.customImageUpload.classList.toggle("is-hidden", existing);
  els.customFields.classList.toggle("is-locked", existing);
  for (const field of [els.prizeWeapon,els.prizeSkin,els.prizePaint,els.prizeStyle]) field.readOnly = existing;
  els.prizeRarity.disabled = existing;
  if (existing) {
    const item = state.currentMode.items[Number(els.existingPrizeSelect.value)] || state.currentMode.items[0];
    els.prizeWeapon.value = item.weapon;
    els.prizeSkin.value = item.skin;
    els.prizePaint.value = item.paintIndex || 0;
    els.prizeStyle.value = item.skin || "—";
    els.prizeRarity.value = item.rarityColor;
    state.modalImageData = item.image;
    els.customImagePreview.style.backgroundImage = `url("${item.image}")`;
  } else if (state.modalSourceMode === "existing") {
    state.modalImageData = "";
    els.customImagePreview.style.backgroundImage = "none";
    els.customImagePreview.textContent = "＋ 上传自定义图片";
  }
  state.modalSourceMode = els.prizeSource.value;
}

function saveCustomPrize(event) {
  event.preventDefault();
  let prize;
  if (els.prizeSource.value === "existing") {
    const selected = state.currentMode.items[Number(els.existingPrizeSelect.value)];
    if (!selected) return;
    prize = { ...selected, id: `custom-prize:${selected.id}`, isCustom: true, customPrize: true };
  } else {
    if (!state.modalImageData) {
      els.customImageInput.click();
      return;
    }
    const color = els.prizeRarity.value;
    const name = `${els.prizeWeapon.value} | ${els.prizeSkin.value}`;
    prize = normalizeItem({
      id: `custom-prize:${state.currentMode.id}`,
      name,
      weapon: els.prizeWeapon.value,
      skin: els.prizeSkin.value,
      image: state.modalImageData,
      rarityColor: color,
      rarityName: Object.keys(RARITY_COLORS).find(key => RARITY_COLORS[key] === color) || "自定义品质",
      paintIndex: els.prizePaint.value,
      skinStyle: els.prizeStyle.value,
      minFloat: 0,
      maxFloat: 1,
      isCustom: true,
      customPrize: true
    });
  }
  state.customPrize = normalizeItem(prize);
  localStorage.setItem(`${CUSTOM_PRIZE_KEY_PREFIX}${state.currentMode.id}`, JSON.stringify(state.customPrize));
  renderPool();
  closeCustomPrizeModal();
}

function closeCustomPrizeModal() {
  els.customModal.classList.remove("is-active");
  els.customModal.setAttribute("aria-hidden", "true");
}

function clearCustomPrize() {
  state.customPrize = null;
  state.modalImageData = "";
  localStorage.removeItem(`${CUSTOM_PRIZE_KEY_PREFIX}${state.currentMode.id}`);
  if (state.currentMode.id === "case-hardened") localStorage.removeItem(`${CUSTOM_PRIZE_KEY_PREFIX}heat-treated`);
  renderPool();
  closeCustomPrizeModal();
}

function fitImage(file) {
  return new Promise((resolve,reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => {
      const image = new Image();
      image.onerror = reject;
      image.onload = () => {
        const scale = Math.min(1,600 / Math.max(image.width,image.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(image.width * scale);
        canvas.height = Math.round(image.height * scale);
        canvas.getContext("2d").drawImage(image,0,0,canvas.width,canvas.height);
        resolve(canvas.toDataURL("image/webp",.84));
      };
      image.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

function ensureAudio() {
  if (!state.soundEnabled) return null;
  if (!state.audioContext) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return null;
    state.audioContext = new AudioContextClass();
  }
  if (state.audioContext.state === "suspended") state.audioContext.resume();
  return state.audioContext;
}

function tone(frequency,duration=.04,volume=.035,type="square") {
  const context = ensureAudio();
  if (!context) return;
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = type;
  oscillator.frequency.value = frequency;
  gain.gain.setValueAtTime(volume,context.currentTime);
  gain.gain.exponentialRampToValueAtTime(.0001,context.currentTime+duration);
  oscillator.connect(gain).connect(context.destination);
  oscillator.start();
  oscillator.stop(context.currentTime+duration);
}

function playTick() {
  tone(820,.038,.052,"square");
  setTimeout(() => tone(190,.024,.022,"triangle"),5);
}

function onPointerMove(event) {
  if (!state.currentMode || state.currentMode.kind !== "2d" || state.phase !== "idle") return;
  const bounds = els.caseVisual.getBoundingClientRect();
  const nx = (event.clientX - bounds.left) / bounds.width - .5;
  const ny = (event.clientY - bounds.top) / bounds.height - .5;
  els.caseVisual.style.setProperty("--parallax-x", `${nx * 8}deg`);
  els.caseVisual.style.setProperty("--parallax-y", `${-ny * 7}deg`);
  els.caseVisual.style.setProperty("--pointer-x", `${event.clientX - bounds.left}px`);
  els.caseVisual.style.setProperty("--pointer-y", `${event.clientY - bounds.top}px`);
}

function onRewardPointerMove(event) {
  const bounds = els.reward.getBoundingClientRect();
  const x = (event.clientX - bounds.left) / bounds.width - .5;
  const y = (event.clientY - bounds.top) / bounds.height - .5;
  els.reward.style.setProperty("--reward-parallax-x", `${x * 13}px`);
  els.reward.style.setProperty("--reward-parallax-y", `${y * 10}px`);
}

async function loadModes() {
  try {
    const response = await fetch("./assets/crates/modes.json");
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const manifest = await response.json();
    state.modes = manifest.modes;
    state.phase = "idle";
    const params = new URLSearchParams(window.location.search);
    const requestedMode = state.modes.find(mode => mode.id === params.get("mode")) || state.modes[0];
    applyMode(requestedMode);
    els.openButton.disabled = false;
    if (params.get("preview") === "custom") window.setTimeout(openCustomPrizeModal, 250);
    if (params.get("preview") === "spin") window.setTimeout(startOpening, 450);
    if (params.get("preview") === "reward") {
      window.setTimeout(() => {
        const item = allModeItems()[0];
        state.phase = "rolling";
        finishRoll(item);
      }, 350);
    }
  } catch (error) {
    state.phase = "error";
    els.pickerName.textContent = "玩法载入失败";
    els.caseLoading.querySelector("small").textContent = "武器箱资源载入失败";
    console.error(error);
  }
}

els.caseImage.addEventListener("load", () => els.caseLoading.classList.add("is-hidden"));
els.caseImage.addEventListener("error", () => {
  els.caseLoading.querySelector("small").textContent = "武器箱图片载入失败";
});
els.pickerButton.addEventListener("click", () => {
  if (els.modeMenu.getAttribute("aria-hidden") === "false") closeModeMenu();
  else openModeMenu();
});
els.modeMenu.addEventListener("click", event => {
  const button = event.target.closest("[data-mode-id]");
  if (!button) return;
  const mode = state.modes.find(entry => entry.id === button.dataset.modeId);
  if (mode) applyMode(mode);
});
document.addEventListener("click", event => {
  if (!event.target.closest(".mode-picker")) closeModeMenu();
});
els.customPrizeButton.addEventListener("click", openCustomPrizeModal);
els.customClose.addEventListener("click", closeCustomPrizeModal);
els.customModal.addEventListener("click", event => {
  if (event.target === els.customModal) closeCustomPrizeModal();
});
els.prizeSource.addEventListener("change", updatePrizeSourceFields);
els.existingPrizeSelect.addEventListener("change", updatePrizeSourceFields);
els.customImageInput.addEventListener("change", async event => {
  const [file] = event.target.files;
  if (!file) return;
  try {
    state.modalImageData = await fitImage(file);
    els.customImagePreview.textContent = "";
    els.customImagePreview.style.backgroundImage = `url("${state.modalImageData}")`;
  } catch (error) {
    console.error(error);
  }
});
els.customForm.addEventListener("submit", saveCustomPrize);
els.customClear.addEventListener("click", clearCustomPrize);
els.openButton.addEventListener("pointerdown", ensureAudio);
els.openButton.addEventListener("click", startOpening);
els.rewardClose.addEventListener("click", closeReward);
els.caseVisual.addEventListener("pointermove", onPointerMove);
els.caseVisual.addEventListener("pointerleave", () => {
  els.caseVisual.style.setProperty("--parallax-x","0deg");
  els.caseVisual.style.setProperty("--parallax-y","0deg");
});
els.reward.addEventListener("pointermove", onRewardPointerMove);
els.reward.addEventListener("pointerleave", () => {
  els.reward.style.setProperty("--reward-parallax-x", "0px");
  els.reward.style.setProperty("--reward-parallax-y", "0px");
});
window.addEventListener("resize", () => layoutPool(allModeItems().length));
document.addEventListener("keydown", event => {
  const target = event.target;
  const typing = target instanceof HTMLElement && (target.matches("input,select,textarea") || target.isContentEditable);
  if (event.code === "Space" && state.phase === "idle" && !typing && !els.customModal.classList.contains("is-active")) {
    event.preventDefault();
    startOpening();
  }
  if (event.code === "Escape") {
    closeModeMenu();
    closeCustomPrizeModal();
    if (state.phase === "reward") closeReward();
  }
});

els.openButton.disabled = true;
loadModes();
