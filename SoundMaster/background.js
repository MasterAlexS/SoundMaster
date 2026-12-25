globalThis.browser = globalThis.browser || chrome;

const DEFAULT_STATE = {
  enabled: false,
  volume: 100,
  extremeMode: false,
  bass: 0,
  bassEnabled: false,
  eq: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  eqEnabled: false,
  balance: 0,
  balanceEnabled: false,
  mono: false,
  compressor: false,
  speed: 1.0,
  speedEnabled: false,
  pitch: 0,
  pitchEnabled: false,
  reverb: false,
  reverbMix: 40
};

function isStateActive(state) {
  if (!state) return false;
  const hasEq = state.eqEnabled !== false && Array.isArray(state.eq) && state.eq.some(v => v !== 0);
  const hasBass = state.bassEnabled !== false && (state.bass || 0) !== 0;
  const hasBalance = state.balanceEnabled !== false && (state.balance || 0) !== 0;
  const hasSpeed = state.speedEnabled !== false && state.speed && state.speed !== 1.0;
  const hasPitch = state.pitchEnabled !== false && state.pitch && state.pitch !== 0;
  const hasReverb = Boolean(state.reverb) && (state.reverbMix ?? 40) > 0;
  return (
    (state.volume !== undefined && state.volume !== 100) ||
    hasBass ||
    hasEq ||
    hasBalance ||
    Boolean(state.mono) ||
    Boolean(state.compressor) ||
    hasSpeed ||
    hasPitch ||
    hasReverb
  );
}

function getPanicStorage() {
  return browser.storage.session || browser.storage.local;
}

async function getMutedPanicIds() {
  try {
    const res = await getPanicStorage().get("mutedTabsByPanic");
    return Array.isArray(res.mutedTabsByPanic) ? res.mutedTabsByPanic : [];
  } catch (e) {
    return [];
  }
}

async function setMutedPanicIds(ids) {
  try {
    if (ids.length === 0) {
      await getPanicStorage().remove("mutedTabsByPanic");
    } else {
      await getPanicStorage().set({ mutedTabsByPanic: ids });
    }
  } catch (e) {}
}

async function recomputeCounters() {
  const allData = await browser.storage.local.get(null);
  let activeTabCount = 0;

  for (const [key, val] of Object.entries(allData)) {
    if (key.startsWith("tab_") && val && val.enabled) {
      activeTabCount++;
    }
  }

  await browser.storage.local.set({ activeTabCount });
}

let disabledCommands = {};
let commandsLoadPromise = null;

function ensureCommandsLoaded() {
  if (!commandsLoadPromise) {
    commandsLoadPromise = browser.storage.local.get(["disabledCommands"]).then(res => {
      disabledCommands = res.disabledCommands || {};
    }).catch(() => {
      disabledCommands = {};
    });
  }
  return commandsLoadPromise;
}

ensureCommandsLoaded();

browser.runtime.onStartup.addListener(async () => {
  const allData = await browser.storage.local.get(null);
  const keysToRemove = Object.keys(allData).filter(key => key.startsWith("tab_") || key === "mutedTabsByPanic" || key === "autoApplyDomainCount");
  if (keysToRemove.length > 0) {
    await browser.storage.local.remove(keysToRemove);
  }
  await recomputeCounters();
});

browser.runtime.onInstalled.addListener(() => {
  browser.storage.local.remove("autoApplyDomainCount").catch(() => {});
  recomputeCounters().catch(() => {});
});

browser.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === "updateBadge") {
    updateTabBadge(message.tabId, message.enabled, message.volume);
    if (message.recompute === true) {
      recomputeCounters().catch(() => {});
    }
  }
  else if (message.action === "panicMute") {
    handlePanicMute().then(sendResponse).catch(() => sendResponse({ isMuted: false, count: 0 }));
    return true;
  }
  else if (message.action === "getPanicState") {
    getMutedPanicIds().then(ids => {
      sendResponse({ isMuted: ids.length > 0, count: ids.length });
    }).catch(() => sendResponse({ isMuted: false, count: 0 }));
    return true;
  }
  else if (message.action === "updateShortcutsState") {
    disabledCommands = message.disabledCommands || {};
    commandsLoadPromise = Promise.resolve();
  }
  else if (message.action === "getContentSettings") {
    handleGetContentSettings(message, sender).then(sendResponse).catch(() => {
      sendResponse(DEFAULT_STATE);
    });
    return true;
  }
  else if (message.action === "syncDomainTabs") {
    handleSyncDomainTabs(message).then(sendResponse).catch(() => sendResponse({ success: false, syncedCount: 0 }));
    return true;
  }
  else if (message.action === "clearSavedDomains") {
    handleClearSavedDomains().then(sendResponse).catch(() => sendResponse({ cleared: 0 }));
    return true;
  }
});

async function handleGetContentSettings(message, sender) {
  if (!sender.tab || typeof sender.tab.id !== "number") {
    return DEFAULT_STATE;
  }

  const tabId = sender.tab.id;
  const storageKey = `tab_${tabId}`;
  const hostname = typeof message.hostname === "string" && message.hostname ? message.hostname : "";
  const domainKey = hostname ? `domain_${hostname}` : null;

  const keysToGet = domainKey ? [storageKey, domainKey] : [storageKey];
  const res = await browser.storage.local.get(keysToGet);
  let state = res[storageKey];
  const domainData = domainKey ? res[domainKey] : null;

  if (sender.frameId === 0) {
    // Domain change auto-reset in top frame
    if (state && hostname && state.hostname && state.hostname !== hostname) {
      if (domainData && domainData.autoApply && isStateActive(domainData)) {
        state = { ...DEFAULT_STATE, ...domainData, enabled: true, hostname };
        await browser.storage.local.set({ [storageKey]: state });
        updateTabBadge(tabId, true, state.volume);
        await recomputeCounters();
        browser.tabs.sendMessage(tabId, { action: "updateVolume", ...state }).catch(() => {});
        return state;
      } else {
        await browser.storage.local.remove(storageKey);
        updateTabBadge(tabId, false, 100);
        await recomputeCounters();
        browser.tabs.sendMessage(tabId, { action: "updateVolume", ...DEFAULT_STATE }).catch(() => {});
        return DEFAULT_STATE;
      }
    }

    // Fresh tab auto-apply
    if (!state && domainData && domainData.autoApply && isStateActive(domainData)) {
      state = { ...DEFAULT_STATE, ...domainData, enabled: true, hostname };
      await browser.storage.local.set({ [storageKey]: state });
      updateTabBadge(tabId, true, state.volume);
      await recomputeCounters();
      browser.tabs.sendMessage(tabId, { action: "updateVolume", ...state }).catch(() => {});
      return state;
    }
  }

  if (state) {
    const fullState = { ...DEFAULT_STATE, ...state };
    if (sender.frameId === 0) {
      updateTabBadge(tabId, fullState.enabled, fullState.volume);
    }
    return fullState;
  }

  return DEFAULT_STATE;
}

async function handleSyncDomainTabs(message) {
  const { domain, state } = message;
  if (!domain) return { success: false, syncedCount: 0 };

  const domainKey = `domain_${domain}`;
  const existingRes = await browser.storage.local.get(domainKey);
  const existingAutoApply = Boolean(existingRes[domainKey]?.autoApply);

  const fullState = { ...DEFAULT_STATE, ...state, hostname: domain };
  const tabs = await browser.tabs.query({});
  const storageUpdates = {};

  if (isStateActive(fullState)) {
    storageUpdates[domainKey] = { ...fullState, autoApply: existingAutoApply };
  }

  let syncedCount = 0;
  for (const tab of tabs) {
    if (tab.discarded || !tab.url || typeof tab.id !== "number") continue;
    try {
      const u = new URL(tab.url);
      if (u.hostname === domain) {
        storageUpdates[`tab_${tab.id}`] = fullState;
        updateTabBadge(tab.id, fullState.enabled, fullState.volume);
        browser.tabs.sendMessage(tab.id, {
          action: "updateVolume",
          ...fullState
        }).catch(async () => {
          if (browser.scripting && browser.scripting.executeScript) {
            try {
              await browser.scripting.executeScript({
                target: { tabId: tab.id, allFrames: true },
                files: ["content.js"]
              });
              await browser.tabs.sendMessage(tab.id, {
                action: "updateVolume",
                ...fullState
              }).catch(() => {});
            } catch (e) {}
          }
        });
        syncedCount++;
      }
    } catch (e) {}
  }

  if (Object.keys(storageUpdates).length > 0) {
    await browser.storage.local.set(storageUpdates);
  }
  await recomputeCounters();
  return { success: true, syncedCount };
}

async function handleClearSavedDomains() {
  const allData = await browser.storage.local.get(null);
  const domainKeys = Object.keys(allData).filter(k => k.startsWith("domain_"));
  if (domainKeys.length > 0) {
    await browser.storage.local.remove(domainKeys);
  }
  return { cleared: domainKeys.length };
}

browser.commands.onCommand.addListener(async (command) => {
  await ensureCommandsLoaded();
  if (disabledCommands[command]) return;

  if (command === "panic-mute") {
    await handlePanicMute();
    return;
  }

  const tabs = await browser.tabs.query({ active: true, currentWindow: true });
  if (!tabs || tabs.length === 0) return;
  const currentTab = tabs[0];
  const tabId = currentTab.id;
  const storageKey = `tab_${tabId}`;

  let hostname = "";
  let isInjectable = false;
  try {
    if (currentTab.url) {
      const parsedUrl = new URL(currentTab.url);
      isInjectable = parsedUrl.protocol === "http:" || parsedUrl.protocol === "https:" || parsedUrl.protocol === "file:";
      hostname = parsedUrl.hostname || "";
    }
  } catch (e) {}
  if (!isInjectable) return;

  const data = await browser.storage.local.get([storageKey]);
  const savedTab = data[storageKey];
  const isStaleDomain = Boolean(savedTab && savedTab.hostname && hostname && savedTab.hostname !== hostname);
  const state = isStaleDomain ? { ...DEFAULT_STATE } : { ...DEFAULT_STATE, ...(savedTab || {}) };
  if (hostname) state.hostname = hostname;

  if (command === "toggle-boost") {
    state.enabled = !state.enabled;
    if (state.enabled && !isStateActive(state)) {
      state.volume = 110;
    }
  } else if (command === "volume-up") {
    state.volume = Math.min(state.extremeMode ? 1000 : 600, state.volume + 10);
    state.enabled = isStateActive(state);
  } else if (command === "volume-down") {
    state.volume = Math.max(0, state.volume - 10);
    state.enabled = isStateActive(state);
  }

  const dataToSave = { [storageKey]: state };
  if (hostname && isStateActive(state)) {
    const domKey = `domain_${hostname}`;
    const existingDom = await browser.storage.local.get(domKey);
    dataToSave[domKey] = {
      ...state,
      autoApply: Boolean(existingDom[domKey]?.autoApply)
    };
  }

  await browser.storage.local.set(dataToSave);
  updateTabBadge(tabId, state.enabled, state.volume);
  await recomputeCounters();

  browser.runtime.sendMessage({
    action: "stateUpdatedFromBackground",
    tabId: tabId,
    state: state
  }).catch(() => {});

  await browser.tabs.sendMessage(tabId, {
    action: "updateVolume",
    ...state
  }).catch(async () => {
    if (browser.scripting && browser.scripting.executeScript) {
      try {
        await browser.scripting.executeScript({
          target: { tabId, allFrames: true },
          files: ["content.js"]
        });
        await browser.tabs.sendMessage(tabId, {
          action: "updateVolume",
          ...state
        }).catch(() => {});
      } catch (e) {}
    }
  });
});

async function handlePanicMute() {
  const tabs = await browser.tabs.query({ active: true, currentWindow: true });
  const activeTabId = tabs[0]?.id;
  const storedMutedIds = await getMutedPanicIds();

  if (storedMutedIds.length > 0) {
    let unmutedCount = 0;
    for (const id of storedMutedIds) {
      try {
        await browser.tabs.update(id, { muted: false });
        unmutedCount++;
      } catch (e) {}
    }
    await setMutedPanicIds([]);
    return { isMuted: false, count: unmutedCount };
  }

  const audibleTabs = await browser.tabs.query({ audible: true });
  const newlyMuted = [];
  for (const tab of audibleTabs) {
    if (tab.id !== activeTabId && !(tab.mutedInfo && tab.mutedInfo.muted)) {
      try {
        await browser.tabs.update(tab.id, { muted: true });
        newlyMuted.push(tab.id);
      } catch (e) {}
    }
  }

  await setMutedPanicIds(newlyMuted);
  return { isMuted: newlyMuted.length > 0, count: newlyMuted.length };
}

function updateTabBadge(tabId, enabled, volume) {
  if (typeof tabId !== "number") return;

  if (enabled) {
    if (volume === 0) {
      browser.action.setBadgeText({ text: "M", tabId }).catch(() => {});
      browser.action.setBadgeBackgroundColor({ color: "#666666", tabId }).catch(() => {});
      try {
        if (browser.action.setBadgeTextColor) {
          browser.action.setBadgeTextColor({ color: "#ffffff", tabId }).catch(() => {});
        }
      } catch (e) {}
      return;
    }

    const text = volume === 100 ? "FX" : (volume >= 1000 ? "1K" : volume.toString());
    browser.action.setBadgeText({ text, tabId }).catch(() => {});

    let r, g;
    if (volume <= 100) {
      r = 0; g = 255;
    } else if (volume <= 600) {
      r = Math.round(((volume - 100) / 500) * 255);
      g = 255;
    } else {
      r = 255;
      g = Math.round(255 - ((volume - 600) / 400) * 255);
    }

    browser.action.setBadgeBackgroundColor({ color: [r, g, 0, 255], tabId }).catch(() => {});
    try {
      if (browser.action.setBadgeTextColor) {
        const textColor = g < 110 ? "#ffffff" : "#000000";
        browser.action.setBadgeTextColor({ color: textColor, tabId }).catch(() => {});
      }
    } catch (e) {}
  } else {
    browser.action.setBadgeText({ text: "", tabId }).catch(() => {});
  }
}

browser.tabs.onUpdated.addListener(async (tabId, changeInfo) => {
  if (!changeInfo || !changeInfo.url) return;
  let isInjectable = false;
  try {
    const parsedUrl = new URL(changeInfo.url);
    isInjectable = parsedUrl.protocol === "http:" || parsedUrl.protocol === "https:" || parsedUrl.protocol === "file:";
  } catch (e) {}
  if (isInjectable) return;

  const key = `tab_${tabId}`;
  const res = await browser.storage.local.get(key);
  if (res[key]) {
    await browser.storage.local.remove(key);
    updateTabBadge(tabId, false, 100);
    await recomputeCounters();
  }
});

browser.tabs.onRemoved.addListener(async (tabId) => {
  await browser.storage.local.remove(`tab_${tabId}`);
  const mutedIds = await getMutedPanicIds();
  if (mutedIds.includes(tabId)) {
    await setMutedPanicIds(mutedIds.filter(id => id !== tabId));
  }
  await recomputeCounters();
});
