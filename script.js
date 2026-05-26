/**
 * DAILY EXECUTION SYSTEM
 * Timeblock-based discipline tracker with realtime scoring.
 */

'use strict';

// ============================================================================
// CONFIGURATION — Timeblock definitions & scoring rules
// ============================================================================

/** Maximum achievable positive points (denominator for percentage). */
const MAX_POSITIVE_SCORE = 51;

/** localStorage key for persisting daily state. */
const STORAGE_KEY = 'dailyExecutionSystem_v1';

/**
 * Each timeblock defines how reward/penalty is calculated.
 * Types: 'checkbox' | 'checkbox-prayer' | 'checkbox-penalty' | 'pomodoro'
 */
const TIMEBLOCKS = [
  {
    id: 'subuh',
    name: 'Sholat Subuh',
    type: 'checkbox-prayer',
    reward: 3,
    penaltyIfMissed: 5,
  },
  {
    id: 'jogging',
    name: 'Jogging 5K',
    type: 'checkbox',
    reward: 1,
  },
  {
    id: 'wimhof',
    name: 'Wim Hof + Meditation',
    type: 'checkbox',
    reward: 1,
  },
  {
    id: 'kerja1',
    name: 'Kerja Block 1',
    type: 'pomodoro',
    max: 6,
    rewardPer: 2,
    penaltyPerMissed: 2,
  },
  {
    id: 'kerja2',
    name: 'Kerja Block 2',
    type: 'pomodoro',
    max: 4,
    rewardPer: 2,
    penaltyPerMissed: 2,
  },
  {
    id: 'zuhur',
    name: 'Sholat Zuhur',
    type: 'checkbox-prayer',
    reward: 3,
    penaltyIfMissed: 5,
  },
  {
    id: 'kerja3',
    name: 'Kerja Block 3',
    type: 'pomodoro',
    max: 4,
    rewardPer: 2,
    penaltyPerMissed: 2,
  },
  {
    id: 'ashar',
    name: 'Sholat Ashar',
    type: 'checkbox-prayer',
    reward: 3,
    penaltyIfMissed: 5,
  },
  {
    id: 'social',
    name: 'Social Sore',
    type: 'checkbox',
    reward: 1,
  },
  {
    id: 'maghrib',
    name: 'Sholat Maghrib',
    type: 'checkbox-prayer',
    reward: 3,
    penaltyIfMissed: 5,
  },
  {
    id: 'mengaji',
    name: 'Mengaji',
    type: 'checkbox',
    reward: 1,
  },
  {
    id: 'isya',
    name: 'Sholat Isya',
    type: 'checkbox-prayer',
    reward: 3,
    penaltyIfMissed: 5,
  },
  {
    id: 'belajar',
    name: 'Belajar',
    type: 'pomodoro',
    max: 3,
    rewardPer: 1,
    penaltyPerMissed: 0,
  },
  {
    id: 'fiksi',
    name: 'Fiksi Sebelum Tidur',
    type: 'checkbox',
    reward: 1,
  },
  {
    id: 'latesleep',
    name: 'Late Sleep',
    type: 'checkbox-penalty',
    penalty: 10,
  },
  {
    id: 'porn',
    name: 'Porn',
    type: 'checkbox-penalty',
    penalty: 5,
  },
  {
    id: 'orgasm',
    name: 'Orgasm',
    type: 'checkbox-penalty',
    penalty: 5,
  },
];

/** Performance tiers based on percentage (0–100 display). */
const PERFORMANCE_TIERS = [
  { min: 95, max: 100, label: 'Perfect Execution', className: 'perfect' },
  { min: 85, max: 94, label: 'Excellent', className: 'excellent' },
  { min: 72, max: 84, label: 'Okayish / Stable', className: 'okayish' },
  { min: 60, max: 71, label: 'Weak', className: 'weak' },
  { min: 0, max: 59, label: 'Failure State', className: 'failure' },
];

// ============================================================================
// STATE — In-memory representation mirrored to localStorage
// ============================================================================

/** @type {Record<string, boolean|number>} */
let appState = {};

// ============================================================================
// DOM REFERENCES
// ============================================================================

const dom = {
  grid: document.getElementById('timeblocksGrid'),
  totalReward: document.getElementById('totalReward'),
  totalPenalty: document.getElementById('totalPenalty'),
  finalScore: document.getElementById('finalScore'),
  percentageDisplay: document.getElementById('percentageDisplay'),
  progressBarFill: document.getElementById('progressBarFill'),
  progressBarContainer: document.getElementById('progressBarContainer'),
  performanceStatus: document.getElementById('performanceStatus'),
  statusBlock: document.getElementById('statusBlock'),
  resetBtn: document.getElementById('resetBtn'),
  currentDate: document.getElementById('currentDate'),
};

// ============================================================================
// INITIALIZATION
// ============================================================================

/**
 * Bootstraps the application: render UI, load saved state, bind events.
 */
function init() {
  renderTimeblocks();
  loadState();
  applyStateToUI();
  updateSummary();
  bindGlobalEvents();
  setCurrentDate();
}

/**
 * Displays today's date in the header.
 */
function setCurrentDate() {
  const now = new Date();
  const formatted = now.toLocaleDateString('id-ID', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
  dom.currentDate.textContent = formatted;
  dom.currentDate.setAttribute('datetime', now.toISOString().split('T')[0]);
}

// ============================================================================
// UI RENDERING — Build timeblock cards from config
// ============================================================================

/**
 * Generates HTML for all timeblocks and injects into the grid.
 */
function renderTimeblocks() {
  dom.grid.innerHTML = TIMEBLOCKS.map((block, index) => {
    const isPenalty = block.type === 'checkbox-penalty';
    const penaltyClass = isPenalty ? ' timeblock--penalty' : '';

    return `
      <article
        class="timeblock${penaltyClass}"
        data-id="${block.id}"
        aria-label="${block.name}"
      >
        <span class="timeblock__index">${String(index + 1).padStart(2, '0')}</span>
        <div class="timeblock__body">
          <h3 class="timeblock__name">${block.name}</h3>
          <div class="timeblock__meta">${buildMetaText(block)}</div>
        </div>
        <div class="timeblock__control">
          ${buildControlHTML(block)}
        </div>
      </article>
    `;
  }).join('');

  bindTimeblockEvents();
}

/**
 * Builds reward/penalty description text for a timeblock card.
 * @param {object} block
 * @returns {string}
 */
function buildMetaText(block) {
  switch (block.type) {
    case 'checkbox':
      return `<span class="timeblock__reward">+${block.reward} reward</span>`;

    case 'checkbox-prayer':
      return `
        <span class="timeblock__reward">+${block.reward} reward</span>
        <span class="timeblock__penalty">−${block.penaltyIfMissed} if missed</span>
      `;

    case 'checkbox-penalty':
      return `<span class="timeblock__penalty timeblock__penalty--only">−${block.penalty} penalty</span>`;

    case 'pomodoro': {
      const maxReward = block.max * block.rewardPer;
      let html = `<span class="timeblock__reward">+${block.rewardPer}/pom · max +${maxReward}</span>`;
      if (block.penaltyPerMissed > 0) {
        html += `<span class="timeblock__penalty">−${block.penaltyPerMissed}/missed</span>`;
      }
      html += `<span class="timeblock__note">max ${block.max} pomodoro</span>`;
      return html;
    }

    default:
      return '';
  }
}

/**
 * Builds the input control (checkbox or number) for a timeblock.
 * @param {object} block
 * @returns {string}
 */
function buildControlHTML(block) {
  if (block.type === 'pomodoro') {
    return `
      <div class="pomodoro-input">
        <input
          type="number"
          class="pomodoro-input__field"
          id="input-${block.id}"
          data-id="${block.id}"
          min="0"
          max="${block.max}"
          value="0"
          aria-label="${block.name} pomodoro count"
        >
        <span class="pomodoro-input__max">/ ${block.max}</span>
      </div>
    `;
  }

  const isPenalty = block.type === 'checkbox-penalty';
  const wrapClass = isPenalty ? 'checkbox-wrap checkbox-wrap--penalty' : 'checkbox-wrap';
  const labelText = isPenalty ? 'FLAG' : 'DONE';

  return `
    <label class="${wrapClass}">
      <input
        type="checkbox"
        id="input-${block.id}"
        data-id="${block.id}"
        aria-label="${block.name}"
      >
      <span class="checkbox-wrap__box" aria-hidden="true"></span>
      <span class="checkbox-wrap__label">${labelText}</span>
    </label>
  `;
}

// ============================================================================
// EVENT BINDING
// ============================================================================

/**
 * Attaches change listeners to all timeblock inputs.
 */
function bindTimeblockEvents() {
  dom.grid.querySelectorAll('input[type="checkbox"]').forEach((input) => {
    input.addEventListener('change', onInputChange);
  });

  dom.grid.querySelectorAll('input[type="number"]').forEach((input) => {
    input.addEventListener('input', onPomodoroInput);
    input.addEventListener('change', onPomodoroInput);
  });
}

/**
 * Binds reset button and other global handlers.
 */
function bindGlobalEvents() {
  dom.resetBtn.addEventListener('click', onResetAll);
}

/**
 * Handles checkbox toggle — updates state and recalculates.
 * @param {Event} event
 */
function onInputChange(event) {
  const id = event.target.dataset.id;
  appState[id] = event.target.checked;
  persistState();
  updateSummary();
}

/**
 * Handles pomodoro number input with clamping to valid range.
 * @param {Event} event
 */
function onPomodoroInput(event) {
  const id = event.target.dataset.id;
  const block = TIMEBLOCKS.find((b) => b.id === id);
  let value = parseInt(event.target.value, 10);

  if (isNaN(value) || value < 0) value = 0;
  if (value > block.max) value = block.max;

  event.target.value = value;
  appState[id] = value;
  persistState();
  updateSummary();
}

/**
 * Resets all inputs after user confirmation.
 */
function onResetAll() {
  const confirmed = window.confirm(
    'Reset semua data timeblock hari ini? Tindakan ini tidak dapat dibatalkan.'
  );
  if (!confirmed) return;

  appState = createDefaultState();
  applyStateToUI();
  persistState();
  updateSummary();
}

// ============================================================================
// STATE PERSISTENCE — localStorage read/write
// ============================================================================

/**
 * Returns a fresh default state object (all unchecked / zero pomodoro).
 * @returns {Record<string, boolean|number>}
 */
function createDefaultState() {
  const state = {};
  TIMEBLOCKS.forEach((block) => {
    if (block.type === 'pomodoro') {
      state[block.id] = 0;
    } else {
      state[block.id] = false;
    }
  });
  return state;
}

/**
 * Loads state from localStorage or initializes defaults.
 */
function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      appState = createDefaultState();
      return;
    }

    const saved = JSON.parse(raw);
    appState = { ...createDefaultState(), ...saved };
  } catch {
    appState = createDefaultState();
  }
}

/**
 * Writes current state to localStorage.
 */
function persistState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(appState));
  } catch {
    // Storage full or unavailable — fail silently
  }
}

/**
 * Syncs loaded state values back to form controls.
 */
function applyStateToUI() {
  TIMEBLOCKS.forEach((block) => {
    const input = document.getElementById(`input-${block.id}`);
    if (!input) return;

    const value = appState[block.id];

    if (block.type === 'pomodoro') {
      input.value = value ?? 0;
    } else {
      input.checked = Boolean(value);
    }
  });
}

// ============================================================================
// SCORING ENGINE — Reward, penalty, final score, percentage
// ============================================================================

/**
 * Calculates reward and penalty for a single timeblock.
 * @param {object} block
 * @param {boolean|number} value
 * @returns {{ reward: number, penalty: number }}
 */
function scoreBlock(block, value) {
  let reward = 0;
  let penalty = 0;

  switch (block.type) {
    case 'checkbox':
      if (value) reward = block.reward;
      break;

    case 'checkbox-prayer':
      if (value) {
        reward = block.reward;
      } else {
        penalty = block.penaltyIfMissed;
      }
      break;

    case 'checkbox-penalty':
      if (value) penalty = block.penalty;
      break;

    case 'pomodoro': {
      const completed = Math.min(Math.max(0, Number(value) || 0), block.max);
      const missed = block.max - completed;
      reward = completed * block.rewardPer;
      penalty = missed * block.penaltyPerMissed;
      break;
    }
  }

  return { reward, penalty };
}

/**
 * Aggregates scores across all timeblocks.
 * @returns {{ totalReward: number, totalPenalty: number, finalScore: number, displayPercent: number }}
 */
function calculateTotals() {
  let totalReward = 0;
  let totalPenalty = 0;

  TIMEBLOCKS.forEach((block) => {
    const value = appState[block.id];
    const { reward, penalty } = scoreBlock(block, value);
    totalReward += reward;
    totalPenalty += penalty;
  });

  const finalScore = totalReward - totalPenalty;

  // Percentage: (final / 51) * 100, floored at 0% for display when score is negative
  const rawPercent = (finalScore / MAX_POSITIVE_SCORE) * 100;
  const displayPercent = Math.max(0, rawPercent);

  return { totalReward, totalPenalty, finalScore, displayPercent, rawPercent };
}

/**
 * Resolves performance label and CSS class from display percentage.
 * @param {number} displayPercent
 * @returns {{ label: string, className: string }}
 */
function getPerformanceTier(displayPercent) {
  const rounded = Math.round(displayPercent);

  for (const tier of PERFORMANCE_TIERS) {
    if (rounded >= tier.min && rounded <= tier.max) {
      return { label: tier.label, className: tier.className };
    }
  }

  return { label: 'Failure State', className: 'failure' };
}

// ============================================================================
// SUMMARY UI — Animated updates & status styling
// ============================================================================

/**
 * Recalculates and pushes all values to the summary panel.
 */
function updateSummary() {
  const { totalReward, totalPenalty, finalScore, displayPercent } = calculateTotals();
  const { label, className } = getPerformanceTier(displayPercent);
  const roundedPercent = Math.round(displayPercent);

  animateValue(dom.totalReward, totalReward, (v) => `+${v}`);
  animateValue(dom.totalPenalty, totalPenalty, (v) => `−${v}`);
  animateValue(dom.finalScore, finalScore, (v) => String(v));

  dom.percentageDisplay.textContent = `${roundedPercent}%`;
  dom.performanceStatus.textContent = label;

  // Progress bar
  dom.progressBarFill.style.width = `${Math.min(100, displayPercent)}%`;
  dom.progressBarContainer.setAttribute('aria-valuenow', String(roundedPercent));

  // Status & progress bar theme classes
  const statusClasses = ['perfect', 'excellent', 'okayish', 'weak', 'failure'];
  statusClasses.forEach((cls) => {
    dom.statusBlock.classList.remove(`status-block--${cls}`);
    dom.progressBarFill.classList.remove(`progress-bar__fill--${cls}`);
  });
  dom.statusBlock.classList.add(`status-block--${className}`);
  dom.progressBarFill.classList.add(`progress-bar__fill--${className}`);
}

/**
 * Smoothly animates a numeric display from its current value to the target.
 * @param {HTMLElement} element
 * @param {number} target
 * @param {(n: number) => string} formatter
 */
function animateValue(element, target, formatter) {
  const start = Number(element.dataset.value) || 0;
  const diff = target - start;

  if (diff === 0) {
    element.textContent = formatter(target);
    element.dataset.value = String(target);
    return;
  }

  element.classList.add('is-updating');
  const duration = 300;
  const startTime = performance.now();

  function step(currentTime) {
    const elapsed = currentTime - startTime;
    const progress = Math.min(elapsed / duration, 1);
    const eased = 1 - Math.pow(1 - progress, 3);
    const current = Math.round(start + diff * eased);

    element.textContent = formatter(current);
    element.dataset.value = String(current);

    if (progress < 1) {
      requestAnimationFrame(step);
    } else {
      element.textContent = formatter(target);
      element.dataset.value = String(target);
      element.classList.remove('is-updating');
    }
  }

  requestAnimationFrame(step);
}

// ============================================================================
// START
// ============================================================================

document.addEventListener('DOMContentLoaded', init);
