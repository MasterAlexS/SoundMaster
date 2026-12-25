globalThis.browser = globalThis.browser || chrome;

document.addEventListener("DOMContentLoaded", async () => {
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

  const FORBIDDEN_PRESET_NAMES = new Set(["__proto__", "constructor", "prototype"]);
  const RTL_LANGS = new Set(["ar", "he", "fa"]);

  const masterToggle = document.getElementById("masterToggle");
  const limitToggle = document.getElementById("limitToggle");
  const volumeSlider = document.getElementById("volumeSlider");
  const volumeValue = document.getElementById("volumeValue");
  const applyLastBtn = document.getElementById("applyLastBtn");
  const syncTabsBtn = document.getElementById("syncTabsBtn");
  const syncTabsRow = document.getElementById("syncTabsRow");
  const resetBtn = document.getElementById("resetBtn");
  const resetVolumeBtn = document.getElementById("resetVolumeBtn");
  const activeTabInfo = document.getElementById("activeTabInfo");
  const themeToggle = document.getElementById("themeToggle");
  const lastVolText = document.getElementById("lastVolText");
  const langSelect = document.getElementById("langSelect");
  const autoApplyToggle = document.getElementById("autoApplyToggle");
  const autoApplyRow = document.getElementById("autoApplyRow");
  const clearSitesBtn = document.getElementById("clearSitesBtn");
  const statusBanner = document.getElementById("statusBanner");
  const statusBannerText = document.getElementById("statusBannerText");
  const statusBannerBtn = document.getElementById("statusBannerBtn");
  const presetChips = document.querySelectorAll(".preset-chip");

  const tabBtns = document.querySelectorAll(".tab-btn");
  const tabContents = document.querySelectorAll(".tab-content");
  const tabVolBtn = document.querySelector('.tab-btn[data-target="tab-volume"]');
  const tabEqBtn = document.querySelector('.tab-btn[data-target="tab-eq"]');
  const tabUtilsBtn = document.querySelector('.tab-btn[data-target="tab-utils"]');
  const bassSlider = document.getElementById("bassSlider");
  const bassValue = document.getElementById("bassValue");
  const bassToggle = document.getElementById("bassToggle");
  const eqToggle = document.getElementById("eqToggle");
  const eqSection = document.querySelector(".eq-sliders");
  const eqSliders = document.querySelectorAll(".eq-slider");
  const eqNums = document.querySelectorAll(".eq-num");
  const eqLabels = document.querySelectorAll(".eq-label");
  const eqCurveLine = document.getElementById("eqCurveLine");
  const eqCurveFill = document.getElementById("eqCurveFill");
  const resetEqBtn = document.getElementById("resetEqBtn");
  const importEqBtn = document.getElementById("importEqBtn");
  const exportEqBtn = document.getElementById("exportEqBtn");
  const importEqFile = document.getElementById("importEqFile");
  const balanceSlider = document.getElementById("balanceSlider");
  const balanceValue = document.getElementById("balanceValue");
  const balanceToggle = document.getElementById("balanceToggle");
  const monoToggle = document.getElementById("monoToggle");
  const compressorToggle = document.getElementById("compressorToggle");
  const panicMuteBtn = document.getElementById("panicMuteBtn");

  const eqPresetSelect = document.getElementById("eqPresetSelect");
  const customPresetsGroup = document.getElementById("customPresetsGroup");
  const savePresetBtn = document.getElementById("savePresetBtn");
  const deletePresetBtn = document.getElementById("deletePresetBtn");
  const compareBtn = document.getElementById("compareBtn");
  const speedToggle = document.getElementById("speedToggle");
  const speedSlider = document.getElementById("speedSlider");
  const speedValue = document.getElementById("speedValue");
  const speedMuteWarning = document.getElementById("speedMuteWarning");
  const resetSpeedBtn = document.getElementById("resetSpeedBtn");
  const pitchSlider = document.getElementById("pitchSlider");
  const pitchValue = document.getElementById("pitchValue");
  const resetPitchBtn = document.getElementById("resetPitchBtn");
  const pitchToggle = document.getElementById("pitchToggle");
  const resetBassBtn = document.getElementById("resetBassBtn");
  const resetBalanceBtn = document.getElementById("resetBalanceBtn");
  const reverbToggle = document.getElementById("reverbToggle");
  const reverbSlider = document.getElementById("reverbSlider");
  const reverbValue = document.getElementById("reverbValue");
  const resetReverbBtn = document.getElementById("resetReverbBtn");

  tabBtns.forEach(btn => {
    btn.addEventListener("click", () => {
      tabBtns.forEach(b => b.classList.remove("active"));
      tabContents.forEach(c => c.classList.remove("active"));
      btn.classList.add("active");
      document.getElementById(btn.getAttribute("data-target")).classList.add("active");
    });
  });

  const manageShortcutsLink = document.getElementById("manageShortcutsLink");
  if (manageShortcutsLink) {
    manageShortcutsLink.addEventListener("click", () => {
      const isFirefox = navigator.userAgent.toLowerCase().includes("firefox");
      const note = document.getElementById("shortcutsNote");
      if (isFirefox) {
        if (note) {
          note.textContent = getMessage("firefoxShortcutsNote") ||
            "In Firefox, open about:addons, click the gear icon, and select Manage Extension Shortcuts.";
          note.style.display = note.style.display === "none" ? "block" : "none";
        }
      } else {
        browser.tabs.create({ url: "chrome://extensions/shortcuts" }).catch(() => {
          if (note) {
            note.textContent = getMessage("chromeShortcutsNote") ||
              "Open chrome://extensions/shortcuts in your browser to manage shortcuts.";
            note.style.display = "block";
          }
        });
      }
    });
  }

  let shortcutsLoadGen = 0;

  async function loadShortcutsUI() {
    const gen = ++shortcutsLoadGen;
    let disabledCommands = {};
    const res = await browser.storage.local.get(["disabledCommands"]);
    if (gen !== shortcutsLoadGen) return;
    if (res.disabledCommands) disabledCommands = res.disabledCommands;

    try {
      const commands = await browser.commands.getAll();
      if (gen !== shortcutsLoadGen) return;
      const list = document.getElementById("shortcutsList");
      if (list && commands && commands.length > 0) {
        list.textContent = "";
        const toggleTitle = getMessage("toggleShortcutTitle") || "Toggle this shortcut";
        const notSetText = getMessage("shortcutNotSet") || "Not set";

        commands.forEach(cmd => {
          if (cmd.name === "_execute_action" || cmd.name === "_execute_browser_action") return;
          const li = document.createElement("li");
          const isEnabled = !disabledCommands[cmd.name];

          const infoDiv = document.createElement("div");
          infoDiv.className = "shortcut-info";
          infoDiv.style.opacity = isEnabled ? "1" : "0.5";

          if (cmd.shortcut) {
            const parts = cmd.shortcut.split("+");
            parts.forEach((part, idx) => {
              const kbd = document.createElement("kbd");
              kbd.textContent = part.trim();
              infoDiv.appendChild(kbd);
              if (idx < parts.length - 1) {
                infoDiv.appendChild(document.createTextNode("+"));
              }
            });
          } else {
            const notSetSpan = document.createElement("span");
            notSetSpan.textContent = notSetText;
            infoDiv.appendChild(notSetSpan);
          }

          let desc = cmd.description;
          if (cmd.name === "volume-up") desc = getMessage("shortcutVolUp") || "Vol +";
          if (cmd.name === "volume-down") desc = getMessage("shortcutVolDown") || "Vol -";
          if (cmd.name === "panic-mute") desc = getMessage("shortcutPanicMute") || "Panic Mute";
          if (cmd.name === "toggle-boost") desc = getMessage("shortcutToggle") || "Toggle";

          const descSpan = document.createElement("span");
          descSpan.textContent = `: ${desc}`;
          infoDiv.appendChild(descSpan);

          const switchLabel = document.createElement("label");
          switchLabel.className = "switch small";
          switchLabel.title = toggleTitle;

          const checkbox = document.createElement("input");
          checkbox.type = "checkbox";
          checkbox.checked = isEnabled;
          checkbox.setAttribute("aria-label", `${toggleTitle}: ${desc}`);

          const sliderSpan = document.createElement("span");
          sliderSpan.className = "slider round";

          switchLabel.appendChild(checkbox);
          switchLabel.appendChild(sliderSpan);

          checkbox.addEventListener("change", () => {
            const enabled = checkbox.checked;
            if (enabled) {
              delete disabledCommands[cmd.name];
            } else {
              disabledCommands[cmd.name] = true;
            }
            infoDiv.style.opacity = enabled ? "1" : "0.5";
            browser.storage.local.set({ disabledCommands }).catch(() => {});
            browser.runtime.sendMessage({ action: "updateShortcutsState", disabledCommands }).catch(() => {});
          });

          li.appendChild(infoDiv);
          li.appendChild(switchLabel);
          list.appendChild(li);
        });
      }
    } catch (e) {}
  }

  function eqArraysEqual(arr1, arr2) {
    if (arr1.length !== arr2.length) return false;
    for (let i = 0; i < arr1.length; i++) {
      if (arr1[i] !== arr2[i]) return false;
    }
    return true;
  }

  function getEqValues() {
    return Array.from(eqSliders).map(slider => parseInt(slider.value, 10) || 0);
  }

  function renderEqCurve(values = null) {
    if (!eqCurveLine || !eqCurveFill) return;
    const vals = values || getEqValues();
    const pts = vals.map((v, i) => ({
      x: (i + 0.5) * 30,
      y: 31 - (Math.max(-12, Math.min(12, v)) / 12) * 26
    }));

    let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i === 0 ? 0 : i - 1];
      const p1 = pts[i];
      const p2 = pts[i + 1];
      const p3 = pts[i + 2 < pts.length ? i + 2 : pts.length - 1];
      const cp1x = p1.x + (p2.x - p0.x) / 6;
      const cp1y = p1.y + (p2.y - p0.y) / 6;
      const cp2x = p2.x - (p3.x - p1.x) / 6;
      const cp2y = p2.y - (p3.y - p1.y) / 6;
      d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
    }

    eqCurveLine.setAttribute("d", d);
    eqCurveFill.setAttribute("d", `${d} L ${pts[pts.length - 1].x.toFixed(1)} 31 L ${pts[0].x.toFixed(1)} 31 Z`);
  }

  function updateEqSliderFill(slider, val) {
    const pct = ((Math.max(-12, Math.min(12, Number(val) || 0)) + 12) / 24) * 100;
    slider.style.setProperty("--eq-pct", pct.toFixed(1) + "%");
  }

  function setEqValues(values) {
    if (!values || values.length !== 10) values = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    eqSliders.forEach((slider, i) => {
      slider.value = values[i];
      eqNums[i].value = values[i];
      updateEqSliderFill(slider, values[i]);
    });
    renderEqCurve(values);
  }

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

  function isProcessingNeeded(vol = null) {
    const currentVol = vol !== null ? vol : parseInt(volumeSlider.value, 10);
    const bass = bassToggle.checked ? parseInt(bassSlider.value, 10) : 0;
    const eq = getEqValues();
    const hasEq = eqToggle.checked && eq.some(v => v !== 0);
    const balance = balanceToggle.checked ? parseFloat(balanceSlider.value) : 0;
    const mono = monoToggle.checked;
    const compressor = compressorToggle.checked;
    const currentSpeed = parseFloat(speedSlider.value);
    const isSpeedEnabled = speedToggle.checked;
    const currentPitch = parseInt(pitchSlider.value, 10);
    const isPitchEnabled = pitchToggle.checked;
    const reverbMix = parseInt(reverbSlider.value, 10);
    const reverb = reverbToggle.checked && reverbMix > 0;
    return currentVol !== 100 || bass !== 0 || (currentSpeed !== 1.0 && isSpeedEnabled) || (currentPitch !== 0 && isPitchEnabled) || reverb || hasEq || balance !== 0 || mono || compressor;
  }

  let panicMuteTimeout;
  panicMuteBtn.addEventListener("click", async () => {
    panicMuteBtn.disabled = true;
    try {
      const res = await browser.runtime.sendMessage({ action: "panicMute" });
      const isMuted = Boolean(res && res.isMuted);
      const count = res && typeof res.count === "number" ? res.count : 0;
      if (panicMuteTimeout) clearTimeout(panicMuteTimeout);

      if (isMuted) {
        panicMuteBtn.textContent = `${getMessage("muted") || "Muted!"} (${count})`;
        panicMuteBtn.style.backgroundColor = "";
      } else if (count === 0) {
        panicMuteBtn.textContent = getMessage("noNoisyTabs") || "No other noisy tabs";
        panicMuteBtn.style.backgroundColor = "";
      } else {
        panicMuteBtn.textContent = getMessage("unmuted") || "Unmuted!";
        panicMuteBtn.style.backgroundColor = "var(--accent-color)";
      }

      panicMuteTimeout = setTimeout(() => {
        if (isMuted) {
          panicMuteBtn.textContent = getMessage("panicUnmute") || "Panic Unmute (Others)";
          panicMuteBtn.style.backgroundColor = "var(--accent-color)";
        } else {
          panicMuteBtn.textContent = getMessage("panicMute") || "Panic Mute (Others)";
          panicMuteBtn.style.backgroundColor = "";
        }
      }, 1500);
    } catch (e) {
      panicMuteBtn.textContent = getMessage("panicMute") || "Panic Mute (Others)";
    } finally {
      panicMuteBtn.disabled = false;
    }
  });

  const availableLangs = {
    "auto": "🌐 Auto (Browser)", "en": "🇬🇧 English", "ro": "🇷🇴 Română", "es": "🇪🇸 Español", "fr": "🇫🇷 Français",
    "de": "🇩🇪 Deutsch", "it": "🇮🇹 Italiano", "pt_BR": "🇧🇷 Português", "ru": "🇷🇺 Русский", "zh_CN": "🇨🇳 中文",
    "zh_TW": "🇹🇼 繁體中文",
    "ja": "🇯🇵 日本語", "ko": "🇰🇷 한국어", "ar": "🇸🇦 العربية", "hi": "🇮🇳 हिन्दी", "tr": "🇹🇷 Türkçe",
    "nl": "🇳🇱 Nederlands", "pl": "🇵🇱 Polski", "sv": "🇸🇪 Svenska", "fi": "🇫🇮 Suomi", "da": "🇩🇰 Dansk",
    "no": "🇳🇴 Norsk", "el": "🇬🇷 Ελληνικά", "cs": "🇨🇿 Čeština", "hu": "🇭🇺 Magyar", "bg": "🇧🇬 Български",
    "uk": "🇺🇦 Українська", "hr": "🇭🇷 Hrvatski", "sk": "🇸🇰 Slovenčina", "sl": "🇸🇮 Slovenščina", "sr": "🇷🇸 Српски",
    "id": "🇮🇩 Bahasa Indonesia", "ms": "🇲🇾 Bahasa Melayu", "th": "🇹🇭 ไทย", "vi": "🇻🇳 Tiếng Việt", "he": "🇮🇱 עברית",
    "fa": "🇮🇷 فارسی", "ca": "🇦🇩 Català", "et": "🇪🇪 Eesti", "lt": "🇱🇹 Lietuvių", "lv": "🇱🇻 Latviešu",
    "sw": "🇰🇪 Kiswahili", "am": "🇪🇹 አማርኛ", "bn": "🇧🇩 বাংলা", "fil": "🇵🇭 Filipino", "gu": "🇮🇳 ગુજરાતી",
    "kn": "🇮🇳 ಕನ್ನಡ", "ml": "🇮🇳 മലയാളം", "mr": "🇮🇳 मराठी", "ta": "🇮🇳 தமிழ்", "te": "🇮🇳 తెలుగు"
  };

  const langFragment = document.createDocumentFragment();
  for (const [code, name] of Object.entries(availableLangs)) {
    const opt = document.createElement("option");
    opt.value = code;
    opt.textContent = name;
    langFragment.appendChild(opt);
  }
  langSelect.appendChild(langFragment);

  const [storageData, tabs] = await Promise.all([
    browser.storage.local.get(["themePreference", "languagePreference"]),
    browser.tabs.query({ active: true, currentWindow: true })
  ]);

  let isLightMode = storageData.themePreference === "light";
  let langPref = storageData.languagePreference || "auto";

  langSelect.value = langPref;
  if (isLightMode) document.body.classList.add("light-mode");

  let customMessages = null;
  const i18nElements = document.querySelectorAll("[data-i18n]");
  const i18nTitleElements = document.querySelectorAll("[data-i18n-title]");
  const i18nAriaElements = document.querySelectorAll("[data-i18n-aria]");

  function updateDirection(lang) {
    let effective = lang;
    if (lang === "auto") {
      try {
        effective = (browser.i18n.getUILanguage() || "en").split(/[-_]/)[0].toLowerCase();
      } catch (e) {
        effective = "en";
      }
    }
    const baseLang = effective.split(/[-_]/)[0].toLowerCase();
    document.documentElement.lang = effective;
    document.documentElement.dir = RTL_LANGS.has(baseLang) ? "rtl" : "ltr";
  }

  async function loadTranslations(lang) {
    if (lang === "auto") {
      customMessages = null;
      return;
    }
    try {
      const url = browser.runtime.getURL(`_locales/${lang}/messages.json`);
      const response = await fetch(url);
      customMessages = await response.json();
    } catch (e) {
      console.error("Failed to load language:", lang, e);
      customMessages = null;
    }
  }

  function getMessage(key) {
    if (customMessages && customMessages[key] && customMessages[key].message) {
      return customMessages[key].message;
    }
    return globalThis.browser.i18n.getMessage(key);
  }

  async function refreshPanicButtonState() {
    try {
      const res = await browser.runtime.sendMessage({ action: "getPanicState" });
      const isMutedByPanic = Boolean(res && res.isMuted);
      if (isMutedByPanic) {
        panicMuteBtn.textContent = getMessage("panicUnmute") || "Panic Unmute (Others)";
        panicMuteBtn.style.backgroundColor = "var(--accent-color)";
      } else {
        panicMuteBtn.textContent = getMessage("panicMute") || "Panic Mute (Others)";
        panicMuteBtn.style.backgroundColor = "";
      }
    } catch (e) {
      panicMuteBtn.textContent = getMessage("panicMute") || "Panic Mute (Others)";
      panicMuteBtn.style.backgroundColor = "";
    }
  }

  let activeBanner = null;

  function applyTranslations() {
    updateDirection(langPref);
    i18nElements.forEach(el => {
      const msg = getMessage(el.getAttribute("data-i18n"));
      if (msg) {
        if (el.tagName === "OPTGROUP") {
          el.label = msg;
        } else {
          el.textContent = msg;
        }
      }
    });
    i18nTitleElements.forEach(el => {
      const msg = getMessage(el.getAttribute("data-i18n-title"));
      if (msg) el.title = msg;
    });
    i18nAriaElements.forEach(el => {
      const msg = getMessage(el.getAttribute("data-i18n-aria"));
      if (msg) el.setAttribute("aria-label", msg);
    });
    const bandSuffix = getMessage("eqBandAria") || "Equalizer band (dB)";
    eqLabels.forEach((lbl, idx) => {
      const hz = lbl.textContent;
      eqSliders[idx].setAttribute("aria-label", `${hz} - ${bandSuffix}`);
      eqNums[idx].setAttribute("aria-label", `${hz} - ${bandSuffix}`);
    });
    presetChips.forEach(chip => {
      const prefix = getMessage("quickPresetAria") || "Set volume to";
      chip.setAttribute("aria-label", `${prefix} ${chip.dataset.vol}%`);
    });
    if (activeBanner) {
      statusBannerText.textContent = getMessage(activeBanner.textKey) || activeBanner.textFallback;
      if (activeBanner.btnKey) {
        statusBannerBtn.textContent = getMessage(activeBanner.btnKey) || activeBanner.btnFallback;
      }
    }

    loadShortcutsUI();
  }

  await loadTranslations(langPref);
  applyTranslations();
  await refreshPanicButtonState();

  langSelect.addEventListener("change", async () => {
    langPref = langSelect.value;
    await browser.storage.local.set({ languagePreference: langPref });
    await loadTranslations(langPref);
    applyTranslations();
    const shortcutsNoteEl = document.getElementById("shortcutsNote");
    if (shortcutsNoteEl && shortcutsNoteEl.style.display !== "none") {
      const isFirefox = navigator.userAgent.toLowerCase().includes("firefox");
      shortcutsNoteEl.textContent = isFirefox
        ? (getMessage("firefoxShortcutsNote") || "In Firefox, open about:addons, click the gear icon, and select Manage Extension Shortcuts.")
        : (getMessage("chromeShortcutsNote") || "Open chrome://extensions/shortcuts in your browser to manage shortcuts.");
    }
    await refreshPanicButtonState();
    updateTabInfoDisplay();
  });

  const currentTab = tabs[0];
  let tabId = null;
  let storageKey = null;
  let domainKey = null;
  let currentHostname = "";
  let isTabInjectable = false;
  let contentReady = false;

  function updateTabInfoDisplay() {
    if (!currentTab) {
      activeTabInfo.textContent = getMessage("errorNoTab") || "Error: No active tab found";
      return;
    }
    const activeOnMsg = getMessage("activeOn") || "Active on: ";
    const activeCurrentMsg = getMessage("activeCurrent") || "Active on: current page";
    if (currentHostname) {
      activeTabInfo.textContent = activeOnMsg + currentHostname.replace(/^www\./, "");
    } else {
      activeTabInfo.textContent = activeCurrentMsg;
    }
  }

  if (currentTab) {
    tabId = currentTab.id;
    storageKey = "tab_" + tabId;
    if (currentTab.url) {
      try {
        const urlObj = new URL(currentTab.url);
        isTabInjectable = urlObj.protocol === "http:" || urlObj.protocol === "https:" || urlObj.protocol === "file:";
        if (urlObj.hostname) {
          currentHostname = urlObj.hostname;
          domainKey = "domain_" + currentHostname;
        }
      } catch (e) {}
    }
  }

  function showStatusBanner(textKey, textFallback, btnKey = null, btnFallback = null, onClick = null) {
    activeBanner = { textKey, textFallback, btnKey, btnFallback, onClick };
    statusBannerText.textContent = getMessage(textKey) || textFallback;
    if (btnKey && onClick) {
      statusBannerBtn.textContent = getMessage(btnKey) || btnFallback;
      statusBannerBtn.style.display = "inline-block";
      statusBannerBtn.onclick = onClick;
    } else {
      statusBannerBtn.style.display = "none";
      statusBannerBtn.onclick = null;
    }
    statusBanner.style.display = "flex";
    document.body.classList.add("has-banner");
  }

  function checkContentStatusFlags(res) {
    if (!res) return;
    if (res.mediaConflict) {
      showStatusBanner(
        "bannerConflict",
        "Another audio extension is already controlling this media.",
        "bannerReloadBtn",
        "Reload",
        async () => { await browser.tabs.reload(tabId).catch(() => {}); window.close(); }
      );
    } else if (res.corsBlocked) {
      showStatusBanner("bannerCors", "Audio on this page is blocked by CORS restrictions.");
    } else {
      activeBanner = null;
      statusBanner.style.display = "none";
      document.body.classList.remove("has-banner");
    }
  }

  function applyPingResponse(res) {
    if (!currentHostname && res.hostname) {
      currentHostname = res.hostname;
      domainKey = "domain_" + currentHostname;
    }
    checkContentStatusFlags(res);
  }

  async function ensureContentInjected() {
    if (!tabId || (currentTab && currentTab.url && !isTabInjectable)) {
      if (currentTab) {
        showStatusBanner("bannerRestricted", "Audio control is unavailable on browser system pages.");
      }
      return false;
    }
    try {
      const res = await browser.tabs.sendMessage(tabId, { action: "ping" }, { frameId: 0 });
      if (res && res.ok) {
        applyPingResponse(res);
        return true;
      }
    } catch (e) {}

    if (browser.scripting && browser.scripting.executeScript) {
      try {
        await browser.scripting.executeScript({
          target: { tabId, allFrames: true },
          files: ["content.js"]
        });
        const res = await browser.tabs.sendMessage(tabId, { action: "ping" }, { frameId: 0 });
        if (res && res.ok) {
          applyPingResponse(res);
          return true;
        }
      } catch (e) {}
    }

    if (!currentTab.url) {
      showStatusBanner("bannerRestricted", "Audio control is unavailable on browser system pages.");
    } else {
      showStatusBanner(
        "bannerReload",
        "Reload this tab to activate audio control.",
        "bannerReloadBtn",
        "Reload",
        async () => { await browser.tabs.reload(tabId).catch(() => {}); window.close(); }
      );
    }
    return false;
  }

  contentReady = await ensureContentInjected();
  updateTabInfoDisplay();

  if (!domainKey) {
    if (syncTabsRow) syncTabsRow.style.display = "none";
    if (autoApplyRow) autoApplyRow.style.display = "none";
  }

  let tabState = { ...DEFAULT_STATE };
  let domainState = null;
  let autoApplyEnabled = false;
  let lastNonDefault = { volume: 150, bass: 4, balance: 0.5, speed: 1.5, pitch: 2, reverbMix: 40, eq: [3, 2, 1, 0, 0, 1, 2, 3, 2, 1] };

  if (storageKey) {
    const keysToLoad = [storageKey];
    if (domainKey) keysToLoad.push(domainKey);
    const loadedData = await browser.storage.local.get(keysToLoad);

    if (loadedData[storageKey]) {
      const savedTab = loadedData[storageKey];
      if (!savedTab.hostname || !currentHostname || savedTab.hostname === currentHostname) {
        tabState = { ...tabState, ...savedTab };
      }
    }
    if (domainKey && loadedData[domainKey]) {
      autoApplyEnabled = Boolean(loadedData[domainKey].autoApply);
      if (isStateActive(loadedData[domainKey])) {
        domainState = loadedData[domainKey];
      }
    }
  }

  autoApplyToggle.checked = autoApplyEnabled;
  let lastSavedEnabled = Boolean(tabState.enabled);

  function rememberNonDefaultFromState(state) {
    if (state.volume !== undefined && state.volume !== 100) lastNonDefault.volume = state.volume;
    if (state.bass && state.bass !== 0) lastNonDefault.bass = state.bass;
    if (state.balance && state.balance !== 0) lastNonDefault.balance = state.balance;
    if (state.speed && state.speed !== 1.0) lastNonDefault.speed = state.speed;
    if (state.pitch && state.pitch !== 0) lastNonDefault.pitch = state.pitch;
    if (state.reverbMix && state.reverbMix > 0) lastNonDefault.reverbMix = state.reverbMix;
    if (Array.isArray(state.eq) && state.eq.some(v => v !== 0)) lastNonDefault.eq = [...state.eq];
  }

  function applyStateToUI(state) {
    masterToggle.checked = Boolean(state.enabled);
    limitToggle.checked = Boolean(state.extremeMode);
    volumeSlider.max = state.extremeMode ? "1000" : "600";
    volumeSlider.value = state.volume ?? 100;
    bassSlider.value = state.bass || 0;
    bassToggle.checked = state.bassEnabled !== false && (state.bass || 0) !== 0;
    setEqValues(state.eq || [0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
    const hasNonZeroEq = Array.isArray(state.eq) && state.eq.some(v => v !== 0);
    eqToggle.checked = state.eqEnabled !== false && hasNonZeroEq;
    eqSection.style.opacity = eqToggle.checked ? "1" : "0.5";
    balanceSlider.value = state.balance || 0;
    balanceToggle.checked = state.balanceEnabled !== false && (state.balance || 0) !== 0;
    monoToggle.checked = Boolean(state.mono);
    compressorToggle.checked = Boolean(state.compressor);
    speedSlider.value = state.speed || 1.0;
    const spdVal = parseFloat(speedSlider.value);
    speedValue.textContent = spdVal.toFixed(1) + "x";
    speedToggle.checked = state.speedEnabled !== false && spdVal !== 1.0;
    if (speedMuteWarning) speedMuteWarning.style.display = (spdVal > 4.0 && speedToggle.checked) ? "block" : "none";
    pitchSlider.value = state.pitch || 0;
    const pVal = parseInt(pitchSlider.value, 10) || 0;
    pitchValue.textContent = (pVal > 0 ? "+" + pVal : pVal) + "st";
    pitchToggle.checked = state.pitchEnabled !== false && pVal !== 0;
    const rMix = state.reverbMix ?? 40;
    reverbSlider.value = rMix;
    reverbValue.textContent = rMix + "%";
    reverbToggle.checked = Boolean(state.reverb) && rMix > 0;
    rememberNonDefaultFromState(state);
  }

  applyStateToUI(tabState);

  if (!contentReady) {
    compareBtn.disabled = true;
    masterToggle.disabled = true;
    limitToggle.disabled = true;
    volumeSlider.disabled = true;
    resetVolumeBtn.disabled = true;
    presetChips.forEach(c => { c.disabled = true; });
    resetBtn.disabled = true;
    applyLastBtn.disabled = true;
    if (syncTabsBtn) syncTabsBtn.disabled = true;
    autoApplyToggle.disabled = true;
    compressorToggle.disabled = true;
    bassToggle.disabled = true;
    bassSlider.disabled = true;
    resetBassBtn.disabled = true;
    eqToggle.disabled = true;
    eqPresetSelect.disabled = true;
    savePresetBtn.disabled = true;
    exportEqBtn.disabled = true;
    importEqBtn.disabled = true;
    eqSliders.forEach(s => { s.disabled = true; });
    eqNums.forEach(n => { n.disabled = true; });
    resetEqBtn.disabled = true;
    balanceToggle.disabled = true;
    balanceSlider.disabled = true;
    resetBalanceBtn.disabled = true;
    monoToggle.disabled = true;
    speedToggle.disabled = true;
    speedSlider.disabled = true;
    if (resetSpeedBtn) resetSpeedBtn.disabled = true;
    pitchToggle.disabled = true;
    pitchSlider.disabled = true;
    resetPitchBtn.disabled = true;
    reverbToggle.disabled = true;
    reverbSlider.disabled = true;
    resetReverbBtn.disabled = true;
  }

  browser.runtime.onMessage.addListener((msg) => {
    if (msg.action === "stateUpdatedFromBackground" && msg.state) {
      if (msg.tabId !== undefined && msg.tabId !== tabId) return;
      tabState = { ...tabState, ...msg.state };
      lastSavedEnabled = Boolean(tabState.enabled);
      if (domainKey && isStateActive(tabState)) {
        domainState = { ...tabState, autoApply: autoApplyEnabled };
      }
      applyStateToUI(tabState);
      checkAndSelectMatchingPreset();
      updateUIText();
    }
  });

  function updateBalanceText() {
    const balVal = parseFloat(balanceSlider.value);
    if (balVal === 0) balanceValue.textContent = "C";
    else if (balVal < 0) balanceValue.textContent = "L" + Math.round(Math.abs(balVal) * 100);
    else balanceValue.textContent = "R" + Math.round(balVal * 100);
  }

  function formatStateSummary(state) {
    if (!state) return "100%";
    const parts = [];
    if (state.volume !== undefined && state.volume !== 100) parts.push(state.volume + "%");
    if (state.compressor) parts.push("AD");
    if (state.bassEnabled !== false && state.bass > 0) parts.push("BB " + state.bass + "dB");
    if (state.eqEnabled !== false && state.eq && state.eq.some(v => v !== 0)) parts.push("CEQ");
    if (state.balanceEnabled !== false && state.balance !== 0) {
      const b = state.balance;
      parts.push("B " + (b < 0 ? "L" + Math.round(Math.abs(b) * 100) : "R" + Math.round(b * 100)));
    }
    if (state.mono) parts.push("MM");
    if (state.speedEnabled !== false && state.speed && state.speed !== 1.0) parts.push(Number(state.speed).toFixed(1) + "xS");
    if (state.pitchEnabled !== false && state.pitch && state.pitch !== 0) parts.push((state.pitch > 0 ? "+" + state.pitch : state.pitch) + "stP");
    if (state.reverb && (state.reverbMix ?? 40) > 0) parts.push(`3DR ${state.reverbMix ?? 40}%`);

    return parts.length === 0 ? "100%" : parts.join(", ");
  }

  function updateTabIndicators(currentVol) {
    const enabled = masterToggle.checked;
    const volActive = Boolean((enabled && (currentVol !== 100 || compressorToggle.checked)) || autoApplyToggle.checked);
    const eqActive = Boolean(
      enabled && (
        (bassToggle.checked && parseInt(bassSlider.value, 10) !== 0) ||
        (eqToggle.checked && getEqValues().some(v => v !== 0)) ||
        (balanceToggle.checked && parseFloat(balanceSlider.value) !== 0) ||
        monoToggle.checked
      )
    );
    const utilsActive = Boolean(
      enabled && (
        (speedToggle.checked && parseFloat(speedSlider.value) !== 1.0) ||
        (pitchToggle.checked && parseInt(pitchSlider.value, 10) !== 0) ||
        (reverbToggle.checked && parseInt(reverbSlider.value, 10) > 0)
      )
    );
    if (tabVolBtn) tabVolBtn.classList.toggle("has-active", volActive);
    if (tabEqBtn) tabEqBtn.classList.toggle("has-active", eqActive);
    if (tabUtilsBtn) tabUtilsBtn.classList.toggle("has-active", utilsActive);
  }

  function updateUIText(val = null) {
    const currentVal = val !== null ? val : parseInt(volumeSlider.value, 10);
    volumeValue.textContent = currentVal + "%";

    let hue;
    if (currentVal <= 100) {
      hue = 150;
    } else if (currentVal <= 600) {
      hue = 150 - ((currentVal - 100) / 500) * 90;
    } else {
      hue = 60 - ((currentVal - 600) / 400) * 60;
    }

    const lightness = isLightMode ? 35 : 50;
    const dynamicColor = `hsl(${hue}, 100%, ${lightness}%)`;
    volumeValue.style.color = dynamicColor;
    volumeValue.style.textShadow = `0 0 12px hsla(${hue}, 100%, ${lightness}%, 0.4)`;
    document.documentElement.style.setProperty("--dynamic-accent", dynamicColor);

    presetChips.forEach(chip => {
      const isActive = parseInt(chip.dataset.vol, 10) === currentVal;
      chip.classList.toggle("active", isActive);
      chip.setAttribute("aria-pressed", isActive ? "true" : "false");
    });

    if (lastVolText) {
      lastVolText.textContent = domainState ? formatStateSummary(domainState) : "100%";
    }
    if (contentReady) {
      applyLastBtn.disabled = !domainState;
    }

    bassValue.textContent = bassSlider.value + "dB";
    reverbValue.textContent = reverbSlider.value + "%";
    updateBalanceText();
    updateTabIndicators(currentVal);
  }

  updateUIText();

  function buildCurrentStateObject() {
    const currentVol = parseInt(volumeSlider.value, 10);
    return {
      enabled: masterToggle.checked,
      volume: currentVol,
      extremeMode: limitToggle.checked,
      bass: parseInt(bassSlider.value, 10),
      bassEnabled: bassToggle.checked,
      eq: getEqValues(),
      eqEnabled: eqToggle.checked,
      balance: parseFloat(balanceSlider.value),
      balanceEnabled: balanceToggle.checked,
      mono: monoToggle.checked,
      compressor: compressorToggle.checked,
      speed: parseFloat(speedSlider.value),
      speedEnabled: speedToggle.checked,
      pitch: parseInt(pitchSlider.value, 10),
      pitchEnabled: pitchToggle.checked,
      reverb: reverbToggle.checked,
      reverbMix: parseInt(reverbSlider.value, 10),
      hostname: currentHostname
    };
  }

  let debounceSaveTimer = null;
  let pendingCommitDomain = false;

  async function saveState(commitDomain = true) {
    clearTimeout(debounceSaveTimer);
    debounceSaveTimer = null;
    pendingCommitDomain = false;
    if (!storageKey) return;
    tabState = buildCurrentStateObject();
    rememberNonDefaultFromState(tabState);

    const dataToSave = { [storageKey]: tabState };
    if (commitDomain && domainKey) {
      if (isStateActive(tabState)) {
        domainState = { ...tabState, autoApply: autoApplyToggle.checked };
        dataToSave[domainKey] = domainState;
      } else if (autoApplyToggle.checked) {
        dataToSave[domainKey] = {
          ...(domainState || DEFAULT_STATE),
          autoApply: true
        };
      }
    }

    await browser.storage.local.set(dataToSave);
    updateUIText(tabState.volume);

    if (tabId) {
      browser.tabs.sendMessage(tabId, {
        action: "updateVolume",
        ...tabState
      }).then(checkContentStatusFlags).catch(() => {});

      const shouldRecompute = tabState.enabled !== lastSavedEnabled;
      lastSavedEnabled = tabState.enabled;

      browser.runtime.sendMessage({
        action: "updateBadge",
        tabId: tabId,
        volume: tabState.volume,
        enabled: tabState.enabled,
        recompute: shouldRecompute
      }).catch(() => {});
    }
  }

  function scheduleTabSave(commitDomain = false) {
    pendingCommitDomain = pendingCommitDomain || commitDomain;
    clearTimeout(debounceSaveTimer);
    debounceSaveTimer = setTimeout(() => {
      const shouldCommit = pendingCommitDomain;
      debounceSaveTimer = null;
      pendingCommitDomain = false;
      saveState(shouldCommit).catch(() => {});
    }, commitDomain ? 200 : 150);
  }

  themeToggle.addEventListener("click", () => {
    isLightMode = !isLightMode;
    document.body.classList.toggle("light-mode", isLightMode);
    browser.storage.local.set({ themePreference: isLightMode ? "light" : "dark" }).catch(() => {});
    updateUIText();
  });

  let rafId = null;
  function scheduleLiveUpdate(commitDomain = false) {
    const liveState = buildCurrentStateObject();
    updateUIText(liveState.volume);
    scheduleTabSave(commitDomain);

    if (rafId) return;
    rafId = requestAnimationFrame(() => {
      rafId = null;
      if (!tabId) return;
      const stateToSend = buildCurrentStateObject();

      browser.runtime.sendMessage({
        action: "updateBadge",
        tabId: tabId,
        volume: stateToSend.volume,
        enabled: stateToSend.enabled
      }).catch(() => {});

      browser.tabs.sendMessage(tabId, {
        action: "updateVolume",
        ...stateToSend
      }).then(checkContentStatusFlags).catch(() => {});
    });
  }

  function syncState() {
    clearTimeout(debounceSaveTimer);
    return saveState(true);
  }

  volumeSlider.addEventListener("input", () => {
    const currentVol = parseInt(volumeSlider.value, 10);
    masterToggle.checked = isProcessingNeeded(currentVol);
    scheduleLiveUpdate();
  });
  volumeSlider.addEventListener("change", () => syncState());

  volumeSlider.addEventListener("dblclick", () => {
    if (volumeSlider.disabled) return;
    volumeSlider.value = "100";
    masterToggle.checked = isProcessingNeeded(100);
    saveState(false);
  });

  presetChips.forEach(chip => {
    chip.addEventListener("click", () => {
      const targetVol = parseInt(chip.dataset.vol, 10);
      volumeSlider.value = String(targetVol);
      masterToggle.checked = isProcessingNeeded(targetVol);
      saveState(targetVol !== 100);
    });
  });

  masterToggle.addEventListener("change", () => {
    if (masterToggle.checked && !isProcessingNeeded()) {
      const restore = lastNonDefault.volume !== 100 ? lastNonDefault.volume : 150;
      if (restore > 600) {
        limitToggle.checked = true;
        volumeSlider.max = "1000";
      }
      volumeSlider.value = String(restore);
    }
    saveState(false);
  });

  limitToggle.addEventListener("change", () => {
    const isExtreme = limitToggle.checked;
    volumeSlider.max = isExtreme ? "1000" : "600";
    if (!isExtreme && parseInt(volumeSlider.value, 10) > 600) volumeSlider.value = "600";
    syncState();
  });

  applyLastBtn.addEventListener("click", async () => {
    if (!domainKey) return;
    let dState = domainState;
    if (!dState) {
      const data = await browser.storage.local.get([domainKey]);
      if (data[domainKey] && isStateActive(data[domainKey])) {
        dState = data[domainKey];
      }
    }
    if (!dState || !isStateActive(dState)) return;

    applyStateToUI(dState);
    checkAndSelectMatchingPreset();
    masterToggle.checked = isProcessingNeeded();
    syncState();
  });

  let syncBtnTimeout = null;
  if (syncTabsBtn) {
    syncTabsBtn.addEventListener("click", async () => {
      if (currentHostname) {
        const liveState = buildCurrentStateObject();
        await saveState(true);
        await browser.runtime.sendMessage({
          action: "syncDomainTabs",
          domain: currentHostname,
          state: liveState
        }).catch(() => {});

        clearTimeout(syncBtnTimeout);
        const span = syncTabsBtn.querySelector("[data-i18n='syncTabsText']");
        if (span) span.textContent = getMessage("syncSuccess") || "✓ Synced!";
        syncBtnTimeout = setTimeout(() => {
          if (span) span.textContent = getMessage("syncTabsText") || "Sync All Tabs";
        }, 1500);
      }
    });
  }

  autoApplyToggle.addEventListener("change", async () => {
    if (!domainKey) return;
    autoApplyEnabled = autoApplyToggle.checked;
    const liveState = buildCurrentStateObject();
    const stateToSave = isStateActive(liveState) ? liveState : (domainState || DEFAULT_STATE);
    const record = {
      ...stateToSave,
      autoApply: autoApplyEnabled
    };
    if (isStateActive(stateToSave)) {
      domainState = record;
    }
    await browser.storage.local.set({
      [domainKey]: record
    });
    updateUIText();
  });

  let clearSitesTimer = null;
  clearSitesBtn.addEventListener("click", async () => {
    const titleMsg = getMessage("extName") || "Sound Master";
    const confirmMsg = getMessage("confirmClearSites") || "Clear all saved site settings?";
    const confirmed = await showModal(titleMsg, confirmMsg, "confirm");
    if (!confirmed) return;

    await browser.runtime.sendMessage({ action: "clearSavedDomains" }).catch(() => {});
    domainState = null;
    autoApplyEnabled = false;
    autoApplyToggle.checked = false;
    updateUIText();

    clearTimeout(clearSitesTimer);
    clearSitesBtn.textContent = getMessage("clearSitesDone") || "Saved sites cleared!";
    clearSitesTimer = setTimeout(() => {
      clearSitesBtn.textContent = getMessage("clearSitesBtn") || "Clear saved sites";
    }, 1500);
  });

  function resetAll() {
    applyStateToUI(DEFAULT_STATE);
    eqPresetSelect.value = "custom";
    deletePresetBtn.style.display = "none";
    saveState(false);
  }

  resetBtn.addEventListener("click", resetAll);

  resetVolumeBtn.addEventListener("click", () => {
    volumeSlider.value = "100";
    masterToggle.checked = isProcessingNeeded(100);
    saveState(false);
  });

  bassSlider.addEventListener("input", () => {
    bassToggle.checked = bassSlider.value !== "0";
    masterToggle.checked = isProcessingNeeded();
    scheduleLiveUpdate();
  });
  bassSlider.addEventListener("change", () => syncState());
  bassSlider.addEventListener("dblclick", () => {
    if (bassSlider.disabled) return;
    bassSlider.value = "0";
    bassToggle.checked = false;
    masterToggle.checked = isProcessingNeeded();
    syncState();
  });

  balanceSlider.addEventListener("input", () => {
    updateBalanceText();
    balanceToggle.checked = parseFloat(balanceSlider.value) !== 0;
    masterToggle.checked = isProcessingNeeded();
    scheduleLiveUpdate();
  });
  balanceSlider.addEventListener("change", () => syncState());
  balanceSlider.addEventListener("dblclick", () => {
    if (balanceSlider.disabled) return;
    balanceSlider.value = "0";
    balanceToggle.checked = false;
    masterToggle.checked = isProcessingNeeded();
    syncState();
  });

  monoToggle.addEventListener("change", () => { masterToggle.checked = isProcessingNeeded(); syncState(); });
  compressorToggle.addEventListener("change", () => { masterToggle.checked = isProcessingNeeded(); syncState(); });

  function updateSpeedUI(val) {
    speedValue.textContent = val.toFixed(1) + "x";
    if (speedMuteWarning) {
      speedMuteWarning.style.display = (val > 4.0 && speedToggle.checked) ? "block" : "none";
    }
  }

  speedSlider.addEventListener("input", () => {
    const val = parseFloat(speedSlider.value);
    speedToggle.checked = val !== 1.0;
    updateSpeedUI(val);
    masterToggle.checked = isProcessingNeeded();
    scheduleLiveUpdate();
  });
  speedSlider.addEventListener("change", () => syncState());
  speedSlider.addEventListener("dblclick", () => {
    if (speedSlider.disabled) return;
    speedSlider.value = "1.0";
    speedToggle.checked = false;
    updateSpeedUI(1.0);
    masterToggle.checked = isProcessingNeeded();
    syncState();
  });
  speedToggle.addEventListener("change", () => {
    if (speedToggle.checked && parseFloat(speedSlider.value) === 1.0) {
      speedSlider.value = String(lastNonDefault.speed !== 1.0 ? lastNonDefault.speed : 1.5);
    }
    updateSpeedUI(parseFloat(speedSlider.value));
    masterToggle.checked = isProcessingNeeded();
    syncState();
  });

  if (resetSpeedBtn) {
    resetSpeedBtn.addEventListener("click", () => {
      speedSlider.value = "1.0";
      speedToggle.checked = false;
      updateSpeedUI(1.0);
      masterToggle.checked = isProcessingNeeded();
      syncState();
    });
  }

  resetBassBtn.addEventListener("click", () => {
    bassSlider.value = "0";
    bassToggle.checked = false;
    masterToggle.checked = isProcessingNeeded();
    syncState();
  });

  resetBalanceBtn.addEventListener("click", () => {
    balanceSlider.value = "0";
    balanceToggle.checked = false;
    masterToggle.checked = isProcessingNeeded();
    syncState();
  });

  function updatePitchUI(pVal) {
    pitchValue.textContent = (pVal > 0 ? "+" + pVal : pVal) + "st";
  }

  pitchSlider.addEventListener("input", () => {
    const pVal = parseInt(pitchSlider.value, 10);
    updatePitchUI(pVal);
    pitchToggle.checked = pVal !== 0;
    masterToggle.checked = isProcessingNeeded();
    scheduleLiveUpdate();
  });
  pitchSlider.addEventListener("change", () => syncState());
  pitchSlider.addEventListener("dblclick", () => {
    if (pitchSlider.disabled) return;
    pitchSlider.value = "0";
    updatePitchUI(0);
    pitchToggle.checked = false;
    masterToggle.checked = isProcessingNeeded();
    syncState();
  });
  pitchToggle.addEventListener("change", () => {
    if (pitchToggle.checked && parseInt(pitchSlider.value, 10) === 0) {
      pitchSlider.value = String(lastNonDefault.pitch !== 0 ? lastNonDefault.pitch : 2);
    }
    updatePitchUI(parseInt(pitchSlider.value, 10));
    masterToggle.checked = isProcessingNeeded();
    syncState();
  });

  resetPitchBtn.addEventListener("click", () => {
    pitchSlider.value = "0";
    updatePitchUI(0);
    pitchToggle.checked = false;
    masterToggle.checked = isProcessingNeeded();
    syncState();
  });

  reverbSlider.addEventListener("input", () => {
    const rVal = parseInt(reverbSlider.value, 10);
    reverbValue.textContent = rVal + "%";
    reverbToggle.checked = rVal > 0;
    masterToggle.checked = isProcessingNeeded();
    scheduleLiveUpdate();
  });
  reverbSlider.addEventListener("change", () => syncState());
  reverbSlider.addEventListener("dblclick", () => {
    if (reverbSlider.disabled) return;
    reverbSlider.value = "40";
    reverbValue.textContent = "40%";
    masterToggle.checked = isProcessingNeeded();
    syncState();
  });
  reverbToggle.addEventListener("change", () => {
    if (reverbToggle.checked && parseInt(reverbSlider.value, 10) === 0) {
      const restore = lastNonDefault.reverbMix > 0 ? lastNonDefault.reverbMix : 40;
      reverbSlider.value = String(restore);
      reverbValue.textContent = restore + "%";
    }
    masterToggle.checked = isProcessingNeeded();
    syncState();
  });
  resetReverbBtn.addEventListener("click", () => {
    reverbSlider.value = "40";
    reverbValue.textContent = "40%";
    masterToggle.checked = isProcessingNeeded();
    syncState();
  });

  // Wheel adjustment helper for sliders
  function attachWheelSlider(sliderEl, onValueSet, { requireExactTarget = false } = {}) {
    sliderEl.addEventListener("wheel", (e) => {
      if (sliderEl.disabled) return;
      if (requireExactTarget && e.target !== sliderEl) return;
      e.preventDefault();
      const step = parseFloat(sliderEl.step) || 1;
      const min = parseFloat(sliderEl.min);
      const max = parseFloat(sliderEl.max);
      const cur = parseFloat(sliderEl.value);
      const dir = e.deltaY < 0 ? 1 : -1;
      const decimals = (String(sliderEl.step).split(".")[1] || "").length;
      const next = Number(Math.min(max, Math.max(min, cur + dir * step)).toFixed(decimals));
      if (next === cur) return;
      sliderEl.value = String(next);
      onValueSet(next);
      scheduleLiveUpdate(true);
    }, { passive: false });
  }

  attachWheelSlider(volumeSlider, (v) => { masterToggle.checked = isProcessingNeeded(v); });
  attachWheelSlider(bassSlider, (v) => { bassToggle.checked = v !== 0; masterToggle.checked = isProcessingNeeded(); });
  attachWheelSlider(balanceSlider, (v) => { balanceToggle.checked = v !== 0; updateBalanceText(); masterToggle.checked = isProcessingNeeded(); });
  attachWheelSlider(speedSlider, (v) => { speedToggle.checked = v !== 1.0; updateSpeedUI(v); masterToggle.checked = isProcessingNeeded(); }, { requireExactTarget: true });
  attachWheelSlider(pitchSlider, (v) => { pitchToggle.checked = v !== 0; updatePitchUI(v); masterToggle.checked = isProcessingNeeded(); }, { requireExactTarget: true });
  attachWheelSlider(reverbSlider, (v) => { reverbValue.textContent = v + "%"; reverbToggle.checked = v > 0; masterToggle.checked = isProcessingNeeded(); }, { requireExactTarget: true });

  // A/B Compare (Bypass) with Pointer Events, keyboard, and window blur safety
  let bypassActive = false;
  function sendBypass(isBypassed) {
    if (bypassActive === isBypassed) return;
    bypassActive = isBypassed;
    compareBtn.classList.toggle("active-bypass", isBypassed);
    if (!storageKey || !tabId) return;
    browser.tabs.sendMessage(tabId, { action: "bypassFilters", bypassed: isBypassed }).catch(() => {});
  }

  compareBtn.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || compareBtn.disabled) return;
    try { compareBtn.setPointerCapture(e.pointerId); } catch (err) {}
    sendBypass(true);
  });
  compareBtn.addEventListener("pointerup", () => sendBypass(false));
  compareBtn.addEventListener("pointercancel", () => sendBypass(false));
  compareBtn.addEventListener("lostpointercapture", () => sendBypass(false));
  compareBtn.addEventListener("keydown", (e) => {
    if ((e.key === " " || e.key === "Enter") && !e.repeat) {
      e.preventDefault();
      sendBypass(true);
    }
  });
  compareBtn.addEventListener("keyup", (e) => {
    if (e.key === " " || e.key === "Enter") sendBypass(false);
  });
  window.addEventListener("blur", () => sendBypass(false));
  window.addEventListener("pagehide", () => {
    sendBypass(false);
    if (debounceSaveTimer) {
      saveState(pendingCommitDomain).catch(() => {});
    }
  });

  // Acoustically tuned 10-band equalizer presets ([32Hz, 64Hz, 125Hz, 250Hz, 500Hz, 1kHz, 2kHz, 4kHz, 8kHz, 16kHz])
  const predefinedPresets = {
    acoustic:   [ 3,  3,  2,  0,  0,  1,  3,  4,  3,  2],
    electronic: [ 6,  5,  1, -2, -3,  1,  2,  4,  5,  6],
    pop:        [ 2,  3,  2,  0, -1,  1,  3,  3,  2,  2],
    rock:       [ 5,  4,  3,  1, -1, -1,  2,  3,  4,  5],
    vocal:      [-3, -2,  0,  1,  2,  4,  5,  4,  2,  0],
    treble:     [ 0,  0,  0,  0,  0, -1, -2, -3, -4, -5],
    spoken:     [-6, -4, -2,  0,  1,  3,  5,  4,  1, -2],
    hiphop:     [ 6,  6,  3,  0, -2, -1,  1,  2,  4,  4],
    cinema:     [ 5,  4,  2, -1, -2,  1,  3,  4,  3,  2],
    jazz:       [ 3,  2,  1,  2, -1, -1,  0,  2,  3,  3],
    laptop:     [-6, -3,  3,  4,  2,  1,  3,  4,  3,  1]
  };
  let customPresets = Object.create(null);

  async function loadCustomPresets() {
    const data = await browser.storage.local.get("customEqPresets");
    customPresets = Object.create(null);
    if (data.customEqPresets && typeof data.customEqPresets === "object") {
      for (const [name, vals] of Object.entries(data.customEqPresets)) {
        if (!FORBIDDEN_PRESET_NAMES.has(name) && Array.isArray(vals) && vals.length === 10) {
          customPresets[name] = vals;
        }
      }
    }
    renderCustomPresets();
    checkAndSelectMatchingPreset();
  }

  function renderCustomPresets() {
    customPresetsGroup.textContent = "";
    for (const name of Object.keys(customPresets)) {
      const opt = document.createElement("option");
      opt.value = "custom_" + name;
      opt.textContent = name;
      customPresetsGroup.appendChild(opt);
    }
  }

  loadCustomPresets();

  eqPresetSelect.addEventListener("change", (e) => {
    const val = e.target.value;

    if (val.startsWith("custom_")) {
      deletePresetBtn.style.display = "inline-block";
      const name = val.slice("custom_".length);
      if (Object.prototype.hasOwnProperty.call(customPresets, name)) {
        setEqValues(customPresets[name]);
        eqToggle.checked = customPresets[name].some(v => v !== 0);
        eqSection.style.opacity = eqToggle.checked ? "1" : "0.5";
        masterToggle.checked = isProcessingNeeded();
        syncState();
      }
    } else {
      deletePresetBtn.style.display = "none";
      if (val === "custom") return;
      const preset = predefinedPresets[val];
      if (preset) {
        setEqValues(preset);
        eqToggle.checked = true;
        eqSection.style.opacity = "1";
        masterToggle.checked = isProcessingNeeded();
        syncState();
      }
    }
  });

  const customModalOverlay = document.getElementById("customModalOverlay");
  const modalTitle = document.getElementById("modalTitle");
  const modalMessage = document.getElementById("modalMessage");
  const modalInput = document.getElementById("modalInput");
  const modalTextarea = document.getElementById("modalTextarea");
  const modalExtraRow = document.getElementById("modalExtraRow");
  const modalFileBtn = document.getElementById("modalFileBtn");
  const modalCancel = document.getElementById("modalCancel");
  const modalConfirm = document.getElementById("modalConfirm");

  function showModal(title, message, mode = "confirm") {
    // mode: "confirm" | "prompt" | "alert" | "import"
    return new Promise((resolve) => {
      modalTitle.textContent = title;
      modalMessage.textContent = message;

      modalInput.style.display = mode === "prompt" ? "block" : "none";
      modalTextarea.style.display = mode === "import" ? "block" : "none";
      modalExtraRow.style.display = mode === "import" ? "flex" : "none";
      modalCancel.style.display = mode === "alert" ? "none" : "inline-block";

      if (mode === "prompt") {
        modalInput.value = "";
        setTimeout(() => modalInput.focus(), 40);
      } else if (mode === "import") {
        modalTextarea.value = "";
        setTimeout(() => modalTextarea.focus(), 40);
      } else {
        setTimeout(() => modalConfirm.focus(), 40);
      }

      customModalOverlay.style.display = "flex";

      const cleanup = () => {
        modalCancel.removeEventListener("click", onCancel);
        modalConfirm.removeEventListener("click", onConfirm);
        customModalOverlay.removeEventListener("click", onBackdrop);
        document.removeEventListener("keydown", onKeyDown);
        modalFileBtn.onclick = null;
        customModalOverlay.style.display = "none";
      };

      const onCancel = () => { cleanup(); resolve(null); };
      const onConfirm = () => {
        if (mode === "prompt") {
          const val = modalInput.value;
          cleanup();
          resolve(val);
        } else if (mode === "import") {
          const val = modalTextarea.value;
          cleanup();
          resolve(val);
        } else {
          cleanup();
          resolve(true);
        }
      };
      const onBackdrop = (e) => {
        if (e.target === customModalOverlay) onCancel();
      };
      const onKeyDown = (e) => {
        if (e.key === "Escape") {
          e.preventDefault();
          e.stopPropagation();
          onCancel();
        } else if (e.key === "Enter") {
          if (document.activeElement === modalCancel || document.activeElement === modalFileBtn) {
            return;
          }
          if (mode === "import") {
            if (e.ctrlKey || e.metaKey) {
              e.preventDefault();
              onConfirm();
            }
          } else {
            e.preventDefault();
            onConfirm();
          }
        }
      };

      if (mode === "import") {
        modalFileBtn.onclick = () => {
          cleanup();
          resolve("__FILE__");
          importEqFile.click();
        };
      }

      modalCancel.addEventListener("click", onCancel);
      modalConfirm.addEventListener("click", onConfirm);
      customModalOverlay.addEventListener("click", onBackdrop);
      document.addEventListener("keydown", onKeyDown);
    });
  }

  savePresetBtn.addEventListener("click", async () => {
    const defaultMsg = getMessage("promptPresetName") || "Enter name for new EQ preset:";
    const titleMsg = getMessage("extName") || "Sound Master";
    const name = await showModal(titleMsg, defaultMsg, "prompt");
    if (name === null) return;

    const trimmedName = name.trim();
    if (!trimmedName || trimmedName.length > 40 || FORBIDDEN_PRESET_NAMES.has(trimmedName)) {
      await showModal(titleMsg, getMessage("errorPresetEmpty") || "Please enter a valid preset name (max 40 characters).", "alert");
      return;
    }

    if (Object.prototype.hasOwnProperty.call(customPresets, trimmedName)) {
      const overwrite = await showModal(titleMsg, getMessage("confirmOverwritePreset") || "A preset with this name already exists. Overwrite?", "confirm");
      if (!overwrite) return;
    }

    customPresets[trimmedName] = getEqValues();
    await browser.storage.local.set({ customEqPresets: { ...customPresets } });
    renderCustomPresets();
    eqPresetSelect.value = "custom_" + trimmedName;
    deletePresetBtn.style.display = "inline-block";
  });

  deletePresetBtn.addEventListener("click", async () => {
    const val = eqPresetSelect.value;
    if (val.startsWith("custom_")) {
      const name = val.slice("custom_".length);
      const confirmMsg = getMessage("confirmDeletePreset") || "Delete this preset permanently?";
      const titleMsg = getMessage("extName") || "Sound Master";
      const isConfirmed = await showModal(titleMsg, confirmMsg, "confirm");

      if (isConfirmed) {
        delete customPresets[name];
        await browser.storage.local.set({ customEqPresets: { ...customPresets } });
        renderCustomPresets();
        eqPresetSelect.value = "custom";
        deletePresetBtn.style.display = "none";
      }
    }
  });

  bassToggle.addEventListener("change", () => {
    if (bassToggle.checked && bassSlider.value === "0") {
      bassSlider.value = String(lastNonDefault.bass !== 0 ? lastNonDefault.bass : 4);
    }
    masterToggle.checked = isProcessingNeeded();
    syncState();
  });

  balanceToggle.addEventListener("change", () => {
    if (balanceToggle.checked && parseFloat(balanceSlider.value) === 0) {
      balanceSlider.value = String(lastNonDefault.balance !== 0 ? lastNonDefault.balance : 0.5);
    }
    masterToggle.checked = isProcessingNeeded();
    syncState();
  });

  eqToggle.addEventListener("change", () => {
    const allZero = getEqValues().every(v => v === 0);
    if (eqToggle.checked && allZero) {
      setEqValues(lastNonDefault.eq);
      checkAndSelectMatchingPreset();
    }
    eqSection.style.opacity = eqToggle.checked ? "1" : "0.5";
    masterToggle.checked = isProcessingNeeded();
    syncState();
  });

  resetEqBtn.addEventListener("click", () => {
    setEqValues([0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
    eqToggle.checked = false;
    eqSection.style.opacity = "0.5";
    if (eqPresetSelect.value !== "custom") eqPresetSelect.value = "custom";
    deletePresetBtn.style.display = "none";
    masterToggle.checked = isProcessingNeeded();
    syncState();
  });

  function checkAndSelectMatchingPreset() {
    const currentEq = getEqValues();

    for (const [key, values] of Object.entries(predefinedPresets)) {
      if (eqArraysEqual(currentEq, values)) {
        if (eqPresetSelect.value !== key) {
          eqPresetSelect.value = key;
          deletePresetBtn.style.display = "none";
        }
        return;
      }
    }

    for (const [name, values] of Object.entries(customPresets)) {
      if (eqArraysEqual(currentEq, values)) {
        const val = "custom_" + name;
        if (eqPresetSelect.value !== val) {
          eqPresetSelect.value = val;
          deletePresetBtn.style.display = "inline-block";
        }
        return;
      }
    }

    if (eqPresetSelect.value !== "custom") {
      eqPresetSelect.value = "custom";
      deletePresetBtn.style.display = "none";
    }
  }

  // Unified EQ Band Setter (used by slider, number edit, vertical scrubbing, dblclick, wheel)
  function setEqBand(index, rawValue, { live = true, commitDomain = false } = {}) {
    const clamped = Math.max(-12, Math.min(12, Math.round(Number(rawValue) || 0)));
    eqSliders[index].value = String(clamped);
    eqNums[index].value = String(clamped);
    updateEqSliderFill(eqSliders[index], clamped);
    renderEqCurve();
    checkAndSelectMatchingPreset();

    const allZero = getEqValues().every(v => v === 0);
    if (allZero) {
      eqToggle.checked = false;
      eqSection.style.opacity = "0.5";
    } else if (!eqToggle.checked) {
      eqToggle.checked = true;
      eqSection.style.opacity = "1";
    }
    masterToggle.checked = isProcessingNeeded();

    if (live) scheduleLiveUpdate(commitDomain);
    else syncState();
  }

  eqSliders.forEach((slider, index) => {
    slider.addEventListener("input", () => {
      setEqBand(index, parseInt(slider.value, 10), { live: true });
    });
    slider.addEventListener("change", () => syncState());
    slider.addEventListener("dblclick", () => {
      if (slider.disabled) return;
      setEqBand(index, 0, { live: false });
    });
    slider.addEventListener("wheel", (e) => {
      if (slider.disabled) return;
      e.preventDefault();
      const cur = parseInt(slider.value, 10) || 0;
      const delta = e.deltaY < 0 ? 1 : -1;
      const next = Math.max(-12, Math.min(12, cur + delta));
      if (next === cur) return;
      setEqBand(index, next, { live: true, commitDomain: true });
    }, { passive: false });
  });

  eqLabels.forEach((lbl, index) => {
    lbl.addEventListener("dblclick", () => {
      if (eqSliders[index].disabled) return;
      setEqBand(index, 0, { live: false });
    });
  });

  // EQ Number Vertical Scrubbing (Hold & Drag Up/Down) + Normal Click Manual Typing
  eqNums.forEach((numInput, index) => {
    let preEditValue = 0;
    let committedByEnter = false;

    numInput.addEventListener("focus", () => {
      preEditValue = parseInt(numInput.value, 10) || 0;
      committedByEnter = false;
    });

    numInput.addEventListener("input", () => {
      committedByEnter = false;
    });

    numInput.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 || numInput.disabled) return;
      // Already focused -> allow normal cursor placement / text selection
      if (document.activeElement === numInput) return;

      e.preventDefault();
      try { numInput.setPointerCapture(e.pointerId); } catch (err) {}

      const startY = e.clientY;
      const startVal = parseInt(numInput.value, 10) || 0;
      let isDragging = false;
      let lastApplied = startVal;

      const onMove = (ev) => {
        const deltaY = startY - ev.clientY;
        if (!isDragging && Math.abs(deltaY) < 4) return;
        if (!isDragging) {
          isDragging = true;
          numInput.classList.add("scrubbing");
          document.body.classList.add("is-scrubbing");
        }
        const pxPerStep = ev.shiftKey ? 12 : 6;
        const nextVal = Math.max(-12, Math.min(12, Math.round(startVal + deltaY / pxPerStep)));
        if (nextVal !== lastApplied) {
          lastApplied = nextVal;
          setEqBand(index, nextVal, { live: true });
        }
      };

      const finish = (cancelled) => {
        numInput.removeEventListener("pointermove", onMove);
        numInput.removeEventListener("pointerup", onUp);
        numInput.removeEventListener("pointercancel", onCancel);
        numInput.removeEventListener("lostpointercapture", onLostCapture);
        numInput.classList.remove("scrubbing");
        document.body.classList.remove("is-scrubbing");
        try {
          if (numInput.hasPointerCapture(e.pointerId)) {
            numInput.releasePointerCapture(e.pointerId);
          }
        } catch (err) {}

        if (isDragging) {
          syncState();
        } else if (!cancelled) {
          // Short normal click -> enter manual keyboard edit mode
          preEditValue = parseInt(numInput.value, 10) || 0;
          numInput.focus();
          numInput.select();
        }
      };

      const onUp = () => finish(false);
      const onCancel = () => finish(true);
      const onLostCapture = () => finish(false);

      numInput.addEventListener("pointermove", onMove);
      numInput.addEventListener("pointerup", onUp);
      numInput.addEventListener("pointercancel", onCancel);
      numInput.addEventListener("lostpointercapture", onLostCapture);
    });

    numInput.addEventListener("wheel", (e) => {
      if (numInput.disabled || document.activeElement === numInput) return;
      e.preventDefault();
      const cur = parseInt(numInput.value, 10) || 0;
      const delta = e.deltaY < 0 ? 1 : -1;
      const next = Math.max(-12, Math.min(12, cur + delta));
      if (next === cur) return;
      setEqBand(index, next, { live: true, commitDomain: true });
    }, { passive: false });

    numInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        const raw = numInput.value.trim();
        const parsed = parseInt(raw, 10);
        const committed = Number.isFinite(parsed) ? Math.max(-12, Math.min(12, parsed)) : preEditValue;
        preEditValue = committed;
        committedByEnter = true;
        setEqBand(index, committed, { live: false });
        numInput.blur();
      } else if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        committedByEnter = true;
        setEqBand(index, preEditValue, { live: false });
        numInput.blur();
      }
    });

    numInput.addEventListener("change", () => {
      if (committedByEnter) {
        committedByEnter = false;
        return;
      }
      const raw = numInput.value.trim();
      const parsed = parseInt(raw, 10);
      const safe = Number.isFinite(parsed) ? Math.max(-12, Math.min(12, parsed)) : preEditValue;
      preEditValue = safe;
      setEqBand(index, safe, { live: false });
    });

    numInput.addEventListener("blur", () => {
      committedByEnter = false;
      const raw = numInput.value.trim();
      const parsed = parseInt(raw, 10);
      const safe = Number.isFinite(parsed) ? Math.max(-12, Math.min(12, parsed)) : preEditValue;
      if (String(safe) !== numInput.value) {
        setEqBand(index, safe, { live: false });
      }
    });
  });

  function applyImportedEqJson(rawText) {
    const titleMsg = getMessage("extName") || "Sound Master";
    try {
      const importedEq = JSON.parse(rawText);
      const isValid = Array.isArray(importedEq) &&
        importedEq.length === 10 &&
        importedEq.every(v => typeof v === "number" && Number.isFinite(v));

      if (!isValid) {
        showModal(titleMsg, getMessage("errorInvalidEq") || "Invalid EQ file format.", "alert");
        return;
      }

      const sanitized = importedEq.map(v => Math.max(-12, Math.min(12, Math.round(v))));
      setEqValues(sanitized);
      const hasNonZero = sanitized.some(v => v !== 0);
      eqToggle.checked = hasNonZero;
      eqSection.style.opacity = hasNonZero ? "1" : "0.5";
      checkAndSelectMatchingPreset();
      masterToggle.checked = isProcessingNeeded();
      syncState();
    } catch (err) {
      showModal(titleMsg, getMessage("errorParseEq") || "Error parsing file.", "alert");
    }
  }

  exportEqBtn.addEventListener("click", () => {
    const eq = getEqValues();
    const blob = new Blob([JSON.stringify(eq)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const downloadAnchorNode = document.createElement("a");
    downloadAnchorNode.setAttribute("href", url);
    downloadAnchorNode.setAttribute("download", "soundmaster_eq.json");
    document.body.appendChild(downloadAnchorNode);
    downloadAnchorNode.click();
    downloadAnchorNode.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });

  importEqBtn.addEventListener("click", async () => {
    const titleMsg = getMessage("extName") || "Sound Master";
    const promptMsg = getMessage("importEqPrompt") || "Paste 10-band EQ JSON array (e.g. [0,0,...]) or choose a .json file:";
    const pasted = await showModal(titleMsg, promptMsg, "import");
    if (pasted && pasted !== "__FILE__" && pasted.trim()) {
      applyImportedEqJson(pasted);
    }
  });

  importEqFile.addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      applyImportedEqJson(event.target.result);
    };
    reader.readAsText(file);
    importEqFile.value = "";
  });
});
