/*!
 * Growing Sprout — Update v1.1.0
 * Adds: Settings panel, Progress reset, Offline mode with progression
 */
(function () {
  'use strict';

  // ============ CONFIG ============
  const VERSION = '1.1.0';
  const META_KEY = 'sprout_offline_meta';
  const VERSION_KEY = 'sprout_game_version';

  const CONFIG = {
    maxOfflineHours: 8,
    baseIncomePerSecond: 1,
    offlineEfficiency: 0.5,
    minOfflineSeconds: 60,
    upgradeBaseCost: 100,
    upgradeCostMultiplier: 1.6,
    upgradeIncomePerLevel: 0.5, // +50% за уровень
  };

  // ============ SAVE KEY DETECTION ============
  let SAVE_KEY = null;

  function detectSaveKey() {
    const knownBad = new Set([META_KEY, VERSION_KEY]);
    let best = null;
    let bestScore = 0;
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key || knownBad.has(key)) continue;
      let parsed;
      try { parsed = JSON.parse(localStorage.getItem(key)); } catch (e) { continue; }
      if (!parsed || typeof parsed !== 'object') continue;
      let score = 0;
      if ('money' in parsed || 'coins' in parsed || 'currency' in parsed) score += 2;
      if ('plants' in parsed || 'garden' in parsed) score += 2;
      if ('upgrades' in parsed || 'upgradesBought' in parsed) score += 2;
      if (/save|game|sprout|grow/i.test(key)) score += 1;
      if (score > bestScore) { bestScore = score; best = key; }
    }
    return best;
  }

  function refreshSaveKey() {
    if (!SAVE_KEY) SAVE_KEY = detectSaveKey();
    return SAVE_KEY;
  }

  // ============ STORAGE HELPERS ============
  function readSave() {
    const key = refreshSaveKey();
    if (!key) return null;
    try { return JSON.parse(localStorage.getItem(key)); } catch (e) { return null; }
  }

  function writeSave(state) {
    const key = refreshSaveKey();
    if (!key) return;
    try { localStorage.setItem(key, JSON.stringify(state)); } catch (e) {}
  }

  function getMeta() {
    try { return JSON.parse(localStorage.getItem(META_KEY) || '{}'); } catch (e) { return {}; }
  }

  function setMeta(meta) {
    try { localStorage.setItem(META_KEY, JSON.stringify(meta)); } catch (e) {}
  }

  // ============ CURRENCY HELPERS ============
  function getMoney(s) {
    if (typeof s.money === 'number') return s.money;
    if (typeof s.coins === 'number') return s.coins;
    if (typeof s.currency === 'number') return s.currency;
    return 0;
  }

  function setMoney(s, v) {
    if ('money' in s) s.money = v;
    else if ('coins' in s) s.coins = v;
    else if ('currency' in s) s.currency = v;
  }

  // ============ OFFLINE LOGIC ============
  function getOfflineLevel() { return getMeta().offlineLevel || 0; }
  function getOfflineMultiplier() { return 1 + getOfflineLevel() * CONFIG.upgradeIncomePerLevel; }
  function getUpgradeCost() {
    return Math.floor(
      CONFIG.upgradeBaseCost * Math.pow(CONFIG.upgradeCostMultiplier, getOfflineLevel())
    );
  }

  function calculateOfflineIncome(seconds) {
    const capped = Math.min(seconds, CONFIG.maxOfflineHours * 3600);
    return Math.floor(
      CONFIG.baseIncomePerSecond * getOfflineMultiplier() * CONFIG.offlineEfficiency * capped
    );
  }

  function formatTime(s) {
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    return h > 0 ? `${h} ч ${m} мин` : `${m} мин`;
  }

  function applyOfflineOnLoad() {
    const state = readSave();
    if (!state) return;
    const meta = getMeta();
    const now = Date.now();
    const lastSave = meta.lastSave || 0;
    if (lastSave > 0) {
      const seconds = Math.floor((now - lastSave) / 1000);
      if (seconds >= CONFIG.minOfflineSeconds) {
        const income = calculateOfflineIncome(seconds);
        if (income > 0) {
          setMoney(state, getMoney(state) + income);
          writeSave(state);
          setTimeout(() => showNotification(
            `🌱 Пока вас не было (${formatTime(seconds)}), росток принёс ${income} 💰`,
            'success'
          ), 500);
        }
      }
    }
    meta.lastSave = now;
    setMeta(meta);
  }

  function saveTimestamp() {
    const meta = getMeta();
    meta.lastSave = Date.now();
    setMeta(meta);
  }

  // ============ NOTIFICATION ============
  function showNotification(text, type = 'info') {
    const el = document.createElement('div');
    el.className = 'sprout-notif sprout-notif-' + type;
    el.textContent = text;
    document.body.appendChild(el);
    setTimeout(() => el.classList.add('sprout-notif-show'), 50);
    setTimeout(() => {
      el.classList.remove('sprout-notif-show');
      setTimeout(() => el.remove(), 400);
    }, 5000);
  }

  // ============ UI ============
  const STYLES = `
    .sprout-settings-btn{position:fixed;top:16px;right:16px;width:44px;height:44px;border-radius:50%;border:none;background:#4caf50;color:#fff;font-size:22px;cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,.25);z-index:999998;transition:transform .15s}
    .sprout-settings-btn:hover{transform:scale(1.08)}
    .sprout-modal-backdrop{position:fixed;inset:0;background:rgba(0,0,0,.5);z-index:999999;display:flex;align-items:center;justify-content:center;padding:16px}
    .sprout-modal{background:#fff;color:#222;border-radius:12px;max-width:420px;width:100%;max-height:90vh;overflow-y:auto;padding:20px;font-family:system-ui,-apple-system,sans-serif;box-shadow:0 10px 40px rgba(0,0,0,.3)}
    .sprout-modal h2{margin:0 0 4px;font-size:20px}
    .sprout-modal .sprout-version{font-size:12px;color:#888;margin-bottom:16px}
    .sprout-section{border-top:1px solid #eee;padding-top:14px;margin-top:14px}
    .sprout-section h3{margin:0 0 8px;font-size:15px}
    .sprout-btn{padding:10px 16px;border-radius:8px;border:none;cursor:pointer;font-size:14px;font-weight:600;transition:opacity .15s}
    .sprout-btn:hover{opacity:.85}
    .sprout-btn:disabled{opacity:.4;cursor:not-allowed}
    .sprout-btn-primary{background:#4caf50;color:#fff}
    .sprout-btn-danger{background:#e53935;color:#fff}
    .sprout-btn-close{background:#eee;color:#333}
    .sprout-row{display:flex;gap:8px;flex-wrap:wrap}
    .sprout-stat{display:flex;justify-content:space-between;font-size:13px;padding:4px 0;color:#555}
    .sprout-notif{position:fixed;bottom:24px;left:50%;transform:translateX(-50%) translateY(20px);background:#333;color:#fff;padding:12px 20px;border-radius:8px;font-size:14px;max-width:calc(100% - 32px);opacity:0;transition:opacity .3s,transform .3s;z-index:1000000;box-shadow:0 4px 16px rgba(0,0,0,.3)}
    .sprout-notif-show{opacity:1;transform:translateX(-50%) translateY(0)}
    .sprout-notif-success{background:#2e7d32}
  `;

  function injectStyles() {
    if (document.getElementById('sprout-update-styles')) return;
    const style = document.createElement('style');
    style.id = 'sprout-update-styles';
    style.textContent = STYLES;
    document.head.appendChild(style);
  }

  function openSettings() {
    if (document.querySelector('.sprout-modal-backdrop')) return;
    const state = readSave();
    const money = state ? getMoney(state) : 0;
    const level = getOfflineLevel();
    const cost = getUpgradeCost();
    const mult = getOfflineMultiplier();
    const preview = calculateOfflineIncome(3600);

    const backdrop = document.createElement('div');
    backdrop.className = 'sprout-modal-backdrop';
    backdrop.innerHTML = `
      <div class="sprout-modal">
        <h2>⚙️ Настройки</h2>
        <div class="sprout-version">Растущий росток — версия ${VERSION}</div>
        <div class="sprout-section">
          <h3>📴 Оффлайн-режим</h3>
          <div class="sprout-stat"><span>Уровень сборщика:</span><b>${level}</b></div>
          <div class="sprout-stat"><span>Множитель дохода:</span><b>×${mult.toFixed(2)}</b></div>
          <div class="sprout-stat"><span>Доход в час:</span><b>${preview} 💰</b></div>
          <div class="sprout-row" style="margin-top:10px">
            <button class="sprout-btn sprout-btn-primary" id="sprout-upgrade-btn" ${money < cost ? 'disabled' : ''}>
              Улучшить (${cost} 💰)
            </button>
          </div>
        </div>
        <div class="sprout-section">
          <h3>⚠️ Опасная зона</h3>
          <div class="sprout-row">
            <button class="sprout-btn sprout-btn-danger" id="sprout-reset-btn">Сбросить прогресс</button>
            <button class="sprout-btn sprout-btn-close" id="sprout-close-btn">Закрыть</button>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(backdrop);

    const close = () => backdrop.remove();
    backdrop.addEventListener('click', e => { if (e.target === backdrop) close(); });
    backdrop.querySelector('#sprout-close-btn').addEventListener('click', close);

    backdrop.querySelector('#sprout-upgrade-btn').addEventListener('click', () => {
      const s = readSave();
      if (!s) return;
      const c = getUpgradeCost();
      if (getMoney(s) < c) return;
      setMoney(s, getMoney(s) - c);
      writeSave(s);
      const meta = getMeta();
      meta.offlineLevel = (meta.offlineLevel || 0) + 1;
      setMeta(meta);
      close();
      showNotification('🚀 Сборщик улучшен!', 'success');
    });

    backdrop.querySelector('#sprout-reset-btn').addEventListener('click', () => {
      if (!confirm('Сбросить весь прогресс? Это действие нельзя отменить.')) return;
      if (!confirm('Точно? Монеты, растения и улучшения будут потеряны.')) return;
      if (SAVE_KEY) localStorage.removeItem(SAVE_KEY);
      localStorage.removeItem(META_KEY);
      localStorage.removeItem(VERSION_KEY);
      location.reload();
    });
  }

  function addSettingsButton() {
    if (document.querySelector('.sprout-settings-btn')) return;
    const btn = document.createElement('button');
    btn.className = 'sprout-settings-btn';
    btn.title = 'Настройки';
    btn.textContent = '⚙️';
    btn.addEventListener('click', openSettings);
    document.body.appendChild(btn);
  }

  // ============ INIT ============
  function init() {
    injectStyles();
    addSettingsButton();
    try { localStorage.setItem(VERSION_KEY, VERSION); } catch (e) {}
    applyOfflineOnLoad();
    window.addEventListener('beforeunload', saveTimestamp);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') saveTimestamp();
    });
    console.log(`[Growing Sprout] Update v${VERSION} loaded`);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => setTimeout(init, 500));
  } else {
    setTimeout(init, 500);
  }
})();
