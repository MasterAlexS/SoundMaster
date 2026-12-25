(() => {
  if (globalThis.__soundMasterLoaded) return;
  globalThis.__soundMasterLoaded = true;

  globalThis.browser = globalThis.browser || chrome;

  let audioCtx = null;
  let inputBus = null;
  let bassNode = null;
  let pitchNode = null;
  let pitchInputBus = null;
  let pitchOutputBus = null;
  let pitchDryGain = null;
  let pitchWetGain = null;
  let eqNodes = [];
  let reverbNode = null;
  let reverbDryGain = null;
  let reverbWetGain = null;
  let preReverbBus = null;
  let gainNode = null;
  let compressorNode = null;
  let softClipperNode = null;
  let monoNode = null;
  let pannerNode = null;
  let outputTrimGain = null;

  const elementSources = new WeakMap();
  const originalRates = new WeakMap();
  const activeElements = new Set();
  const trackedMedia = new Set();
  const deferredElements = new Set();
  const statusFlags = { corsBlocked: false, mediaConflict: false };

  let unlockListenersAttached = false;
  let capturePlayAttached = false;
  let lastRoutingKey = "";
  let rebuildGeneration = 0;
  let rebuildTimer = null;
  let hookTimeout = null;
  let observerInstance = null;

  let currentVolume = 100;
  let currentBass = 0;
  let isBassEnabled = false;
  let currentEQ = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  let isEqEnabled = false;
  let currentBalance = 0;
  let isBalanceEnabled = false;
  let isMono = false;
  let isCompressorEnabled = false;
  let isBoostEnabled = false;
  let isReverbEnabled = false;
  let currentReverbMix = 40;
  let currentSpeed = 1.0;
  let isSpeedEnabled = false;
  let currentPitch = 0;
  let isPitchEnabled = false;
  let isBypassed = false;

  const eqFrequencies = [32, 64, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];

  function isExtensionAlive() {
    try {
      return Boolean(globalThis.browser && browser.runtime && browser.runtime.id);
    } catch (e) {
      return false;
    }
  }

  function handleOrphanedScript() {
    isBoostEnabled = false;
    isBypassed = false;
    currentVolume = 100;
    currentSpeed = 1.0;
    isSpeedEnabled = false;
    applySpeedAndPitch();
    trackedMedia.clear();
    activeElements.clear();
    deferredElements.clear();
    if (audioCtx) {
      updateAudioNodes();
    }
    stopObserver();
    removeUnlockListeners();
    globalThis.__soundMasterLoaded = false;
  }

  function needsWebAudio() {
    if (!isBoostEnabled) return false;
    const hasEq = isEqEnabled && currentEQ.some(v => v !== 0);
    const hasBass = isBassEnabled && currentBass !== 0;
    const hasBalance = isBalanceEnabled && currentBalance !== 0;
    const hasPitch = isPitchEnabled && currentPitch !== 0;
    const hasReverb = isReverbEnabled && currentReverbMix > 0;
    return (
      currentVolume !== 100 ||
      hasBass ||
      hasEq ||
      hasBalance ||
      isMono ||
      isCompressorEnabled ||
      hasPitch ||
      hasReverb
    );
  }

  function resumeAudioContext() {
    if (!isExtensionAlive()) {
      handleOrphanedScript();
      return;
    }
    if (!audioCtx) return;
    if (audioCtx.state === "suspended") {
      attachUnlockListeners();
      audioCtx.resume().then(() => {
        if (audioCtx && audioCtx.state === "running") {
          removeUnlockListeners();
          flushDeferredElements();
        }
      }).catch(() => {});
    } else if (audioCtx.state === "running") {
      removeUnlockListeners();
      flushDeferredElements();
    }
  }

  function onVisibilityChange() {
    if (document.visibilityState === "visible") resumeAudioContext();
  }

  function attachUnlockListeners() {
    if (unlockListenersAttached) return;
    unlockListenersAttached = true;
    document.addEventListener("visibilitychange", onVisibilityChange);
    document.addEventListener("click", resumeAudioContext, { passive: true });
    document.addEventListener("keydown", resumeAudioContext, { passive: true });
    document.addEventListener("pointerdown", resumeAudioContext, { passive: true });
    document.addEventListener("touchstart", resumeAudioContext, { passive: true });
  }

  function removeUnlockListeners() {
    if (!unlockListenersAttached) return;
    unlockListenersAttached = false;
    document.removeEventListener("visibilitychange", onVisibilityChange);
    document.removeEventListener("click", resumeAudioContext);
    document.removeEventListener("keydown", resumeAudioContext);
    document.removeEventListener("pointerdown", resumeAudioContext);
    document.removeEventListener("touchstart", resumeAudioContext);
  }

  let cachedSoftClipperCurve = null;

  function makeSoftClipperCurve() {
    if (cachedSoftClipperCurve) return cachedSoftClipperCurve;
    const samples = 2048;
    const curve = new Float32Array(samples);
    const knee = 0.85;
    for (let i = 0; i < samples; i++) {
      const x = (i * 2) / (samples - 1) - 1;
      const absX = Math.abs(x);
      if (absX <= knee) {
        curve[i] = x;
      } else {
        const excess = (absX - knee) / (1 - knee);
        const shaped = knee + (1 - knee) * Math.tanh(excess);
        curve[i] = x < 0 ? -shaped : shaped;
      }
    }
    cachedSoftClipperCurve = curve;
    return curve;
  }

  function initAudioContext() {
    if (!audioCtx) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      audioCtx = new AudioContextClass();

      inputBus = audioCtx.createGain();

      bassNode = audioCtx.createBiquadFilter();
      bassNode.type = "lowshelf";
      bassNode.frequency.value = 150;

      eqNodes = eqFrequencies.map((freq, index) => {
        const node = audioCtx.createBiquadFilter();
        if (index === 0) node.type = "lowshelf";
        else if (index === 9) node.type = "highshelf";
        else {
          node.type = "peaking";
          node.Q.value = Math.SQRT2;
        }
        node.frequency.value = freq;
        return node;
      });

      preReverbBus = audioCtx.createGain();
      gainNode = audioCtx.createGain();

      compressorNode = audioCtx.createDynamicsCompressor();
      compressorNode.threshold.value = -1.5;
      compressorNode.knee.value = 3;
      compressorNode.ratio.value = 20;
      compressorNode.attack.value = 0.001;
      compressorNode.release.value = 0.15;

      softClipperNode = audioCtx.createWaveShaper();
      softClipperNode.curve = makeSoftClipperCurve();
      softClipperNode.oversample = "4x";

      monoNode = audioCtx.createGain();
      monoNode.channelCount = 1;
      monoNode.channelCountMode = "explicit";
      monoNode.channelInterpretation = "speakers";

      pannerNode = audioCtx.createStereoPanner();
      outputTrimGain = audioCtx.createGain();
      outputTrimGain.gain.value = 1;

      attachUnlockListeners();
      rebuildAudioGraph(true);
    }
  }

  function ensureReverbInitialized() {
    if (!reverbNode && audioCtx) {
      reverbNode = audioCtx.createConvolver();
      reverbNode.buffer = generateConcertHallReverb(audioCtx);
      reverbDryGain = audioCtx.createGain();
      reverbWetGain = audioCtx.createGain();
      reverbDryGain.gain.value = 1;
      reverbWetGain.gain.value = 0;
    }
  }

  function ensurePitchInitialized() {
    if (!pitchNode && audioCtx) {
      pitchNode = new Jungle(audioCtx);
      pitchInputBus = audioCtx.createGain();
      pitchOutputBus = audioCtx.createGain();
      pitchDryGain = audioCtx.createGain();
      pitchWetGain = audioCtx.createGain();
      pitchDryGain.gain.value = 0;
      pitchWetGain.gain.value = 1;

      pitchInputBus.connect(pitchDryGain);
      pitchDryGain.connect(pitchOutputBus);

      pitchInputBus.connect(pitchNode.input);
      pitchNode.output.connect(pitchWetGain);
      pitchWetGain.connect(pitchOutputBus);
    }
  }

  function disposePitch() {
    if (pitchNode) {
      try { pitchInputBus.disconnect(); } catch (e) {}
      try { pitchDryGain.disconnect(); } catch (e) {}
      try { pitchWetGain.disconnect(); } catch (e) {}
      try { pitchOutputBus.disconnect(); } catch (e) {}
      pitchNode.dispose();
      pitchNode = null;
      pitchInputBus = null;
      pitchOutputBus = null;
      pitchDryGain = null;
      pitchWetGain = null;
    }
  }

  function generateConcertHallReverb(ctx) {
    const sampleRate = ctx.sampleRate;
    const duration = 2.6;
    const length = Math.floor(sampleRate * duration);
    const impulse = ctx.createBuffer(2, length, sampleRate);
    const left = impulse.getChannelData(0);
    const right = impulse.getChannelData(1);

    const earlyReflections = [
      { delayMs: 18, gainL: 0.75, gainR: 0.45 },
      { delayMs: 29, gainL: 0.40, gainR: 0.70 },
      { delayMs: 41, gainL: 0.60, gainR: 0.35 },
      { delayMs: 54, gainL: 0.30, gainR: 0.55 },
      { delayMs: 68, gainL: 0.48, gainR: 0.28 },
      { delayMs: 83, gainL: 0.25, gainR: 0.42 }
    ];

    for (const er of earlyReflections) {
      const idx = Math.floor((er.delayMs / 1000) * sampleRate);
      const burstLen = Math.floor(0.003 * sampleRate);
      for (let j = 0; j < burstLen && (idx + j) < length; j++) {
        const env = Math.sin((j / burstLen) * Math.PI);
        left[idx + j] += (Math.random() * 2 - 1) * er.gainL * env;
        right[idx + j] += (Math.random() * 2 - 1) * er.gainR * env;
      }
    }

    const preDelaySamples = Math.floor(0.022 * sampleRate);
    let lastL = 0;
    let lastR = 0;
    const damping = 0.42;

    for (let i = preDelaySamples; i < length; i++) {
      const t = (i - preDelaySamples) / sampleRate;
      const attackEnv = Math.min(1, t / 0.015);
      const decay = (0.65 * Math.exp(-t / 0.38) + 0.35 * Math.exp(-t / 0.85)) * attackEnv;

      const rawL = (Math.random() * 2 - 1) * decay;
      const rawR = (Math.random() * 2 - 1) * decay;

      lastL = lastL + damping * (rawL - lastL);
      lastR = lastR + damping * (rawR - lastR);

      left[i] += lastL;
      right[i] += lastR;
    }

    return impulse;
  }

  function getRoutingSignature() {
    if (!needsWebAudio()) return "BYPASS";
    const useBass = isBassEnabled && currentBass !== 0 ? 1 : 0;
    const usePitch = isPitchEnabled && currentPitch !== 0 ? 1 : 0;
    const useEq = isEqEnabled && currentEQ.some(v => v !== 0) ? 1 : 0;
    const useRev = isReverbEnabled && currentReverbMix > 0 ? 1 : 0;
    const useComp = isCompressorEnabled ? 1 : 0;
    const useMono = isMono ? 1 : 0;
    return `${useBass}-${usePitch}-${useEq}-${useRev}-${useComp}-${useMono}`;
  }

  function applyAudioConnections(currentKey) {
    if (!audioCtx) return;

    const usePitch = currentKey !== "BYPASS" && isPitchEnabled && currentPitch !== 0;
    const useRev = currentKey !== "BYPASS" && isReverbEnabled && currentReverbMix > 0;

    if (usePitch) ensurePitchInitialized();
    else disposePitch();

    if (useRev) ensureReverbInitialized();

    const allNodes = [
      inputBus,
      bassNode,
      pitchOutputBus,
      ...eqNodes,
      preReverbBus,
      reverbNode,
      reverbDryGain,
      reverbWetGain,
      gainNode,
      compressorNode,
      softClipperNode,
      monoNode,
      pannerNode,
      outputTrimGain
    ];

    for (const node of allNodes) {
      if (node) {
        try { node.disconnect(); } catch (e) {}
      }
    }

    if (currentKey === "BYPASS") {
      inputBus.connect(outputTrimGain);
      outputTrimGain.connect(audioCtx.destination);
      return;
    }

    const chain = [];

    if (isBassEnabled && currentBass !== 0) {
      chain.push({ in: bassNode, out: bassNode });
    }

    if (usePitch && pitchInputBus && pitchOutputBus) {
      chain.push({ in: pitchInputBus, out: pitchOutputBus });
    }

    const hasActiveEq = isEqEnabled && currentEQ.some(v => v !== 0);
    if (hasActiveEq) {
      for (let i = 0; i < 9; i++) {
        eqNodes[i].connect(eqNodes[i + 1]);
      }
      chain.push({ in: eqNodes[0], out: eqNodes[9] });
    }

    chain.push({ in: preReverbBus, out: preReverbBus });

    inputBus.connect(chain[0].in);

    for (let i = 0; i < chain.length - 1; i++) {
      chain[i].out.connect(chain[i + 1].in);
    }

    if (useRev && reverbNode && reverbDryGain && reverbWetGain) {
      preReverbBus.connect(reverbDryGain);
      reverbDryGain.connect(gainNode);
      preReverbBus.connect(reverbNode);
      reverbNode.connect(reverbWetGain);
      reverbWetGain.connect(gainNode);
    } else {
      preReverbBus.connect(gainNode);
    }

    let lastOut = gainNode;

    if (isCompressorEnabled) {
      lastOut.connect(compressorNode);
      compressorNode.connect(softClipperNode);
      lastOut = softClipperNode;
    }

    if (isMono) {
      lastOut.connect(monoNode);
      lastOut = monoNode;
    }

    lastOut.connect(pannerNode);
    pannerNode.connect(outputTrimGain);
    outputTrimGain.connect(audioCtx.destination);
  }

  function applyNodeParameters() {
    if (!audioCtx) return;

    const now = audioCtx.currentTime;
    const active = isBoostEnabled && !isBypassed;

    gainNode.gain.setTargetAtTime(active ? (currentVolume / 100) : 1, now, 0.015);
    bassNode.gain.setTargetAtTime(active && isBassEnabled ? currentBass : 0, now, 0.015);

    if (eqNodes.length === 10) {
      for (let i = 0; i < 10; i++) {
        const targetEqGain = (active && isEqEnabled) ? (currentEQ[i] || 0) : 0;
        eqNodes[i].gain.setTargetAtTime(targetEqGain, now, 0.015);
      }
    }

    pannerNode.pan.setTargetAtTime(active && isBalanceEnabled ? currentBalance : 0, now, 0.015);

    if (reverbWetGain && reverbDryGain) {
      if (active && isReverbEnabled && currentReverbMix > 0) {
        const mix = Math.min(100, Math.max(0, currentReverbMix)) / 100;
        const dry = Math.cos(mix * Math.PI * 0.4);
        const wet = Math.sin(mix * Math.PI * 0.45) * 0.85;
        reverbDryGain.gain.setTargetAtTime(dry, now, 0.015);
        reverbWetGain.gain.setTargetAtTime(wet, now, 0.015);
      } else {
        reverbDryGain.gain.setTargetAtTime(1, now, 0.015);
        reverbWetGain.gain.setTargetAtTime(0, now, 0.015);
      }
    }

    if (compressorNode && softClipperNode) {
      if (active && isCompressorEnabled) {
        compressorNode.threshold.setTargetAtTime(-1.5, now, 0.015);
        compressorNode.ratio.setTargetAtTime(20, now, 0.015);
        if (!softClipperNode.curve) softClipperNode.curve = makeSoftClipperCurve();
      } else {
        compressorNode.threshold.setTargetAtTime(0, now, 0.015);
        compressorNode.ratio.setTargetAtTime(1, now, 0.015);
        softClipperNode.curve = null;
      }
    }

    if (monoNode) {
      monoNode.channelCount = (active && isMono) ? 1 : 2;
      monoNode.channelCountMode = (active && isMono) ? "explicit" : "max";
    }

    if (pitchNode && pitchDryGain && pitchWetGain) {
      if (active && isPitchEnabled && currentPitch !== 0) {
        const pitchRatio = Math.pow(2, currentPitch / 12);
        const mult = (pitchRatio - 1) * 2;
        pitchNode.setPitchOffset(mult);
        pitchDryGain.gain.setTargetAtTime(0, now, 0.010);
        pitchWetGain.gain.setTargetAtTime(1, now, 0.010);
      } else {
        pitchDryGain.gain.setTargetAtTime(1, now, 0.010);
        pitchWetGain.gain.setTargetAtTime(0, now, 0.010);
      }
    }
  }

  function rebuildAudioGraph(immediate = false) {
    if (!audioCtx) return;

    const currentKey = getRoutingSignature();
    if (!immediate && currentKey === lastRoutingKey) {
      return;
    }
    lastRoutingKey = currentKey;

    if (immediate || audioCtx.state !== "running") {
      clearTimeout(rebuildTimer);
      rebuildGeneration++;
      applyAudioConnections(currentKey);
      applyNodeParameters();
      if (outputTrimGain) {
        outputTrimGain.gain.setValueAtTime(1, audioCtx.currentTime);
      }
      return;
    }

    // Soft mute -> swap routing -> apply params -> unmute to prevent audible pops
    const gen = ++rebuildGeneration;
    clearTimeout(rebuildTimer);
    const now = audioCtx.currentTime;
    outputTrimGain.gain.cancelScheduledValues(now);
    outputTrimGain.gain.setTargetAtTime(0, now, 0.003);

    rebuildTimer = setTimeout(() => {
      if (gen !== rebuildGeneration || !audioCtx) return;
      applyAudioConnections(lastRoutingKey);
      applyNodeParameters();
      const t = audioCtx.currentTime;
      outputTrimGain.gain.cancelScheduledValues(t);
      outputTrimGain.gain.setValueAtTime(0, t);
      outputTrimGain.gain.setTargetAtTime(1, t, 0.004);
    }, 10);
  }

  function updateAudioNodes() {
    if (!audioCtx) return;
    resumeAudioContext();

    rebuildAudioGraph(false);
    applyNodeParameters();
  }

  let wasSpeedOverridden = false;

  function applyPreservesPitch(el) {
    if (el.preservesPitch !== true) {
      el.preservesPitch = true;
      if (el.mozPreservesPitch !== undefined) el.mozPreservesPitch = true;
      if (el.webkitPreservesPitch !== undefined) el.webkitPreservesPitch = true;
    }
  }

  function applySpeedAndPitch() {
    const shouldOverride = isBoostEnabled && isSpeedEnabled && currentSpeed !== 1.0 && !isBypassed;
    if (!shouldOverride && !wasSpeedOverridden) return;
    pruneDisconnectedElements();
    const mediaEls = trackedMedia.size > 0 ? trackedMedia : findAllMediaElements(document);

    const applyToElement = (el) => {
      if (shouldOverride) {
        if (!originalRates.has(el)) {
          originalRates.set(el, el.playbackRate || 1.0);
        }
        if (el.playbackRate !== currentSpeed) {
          el.playbackRate = currentSpeed;
        }
        applyPreservesPitch(el);
      } else {
        const orig = originalRates.has(el) ? originalRates.get(el) : 1.0;
        originalRates.delete(el);
        if (el.playbackRate !== orig) {
          el.playbackRate = orig;
        }
      }
    };

    for (const el of mediaEls) applyToElement(el);
    wasSpeedOverridden = shouldOverride;
  }

  function createFadeBuffer(context, activeTime, fadeTime) {
    const length = Math.floor(activeTime * context.sampleRate);
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const p = buffer.getChannelData(0);
    const fadeLength = Math.floor(fadeTime * context.sampleRate);
    const fadeIndex1 = fadeLength;
    const fadeIndex2 = length - fadeLength;
    for (let i = 0; i < length; ++i) {
      if (i < fadeIndex1) p[i] = Math.sqrt(i / fadeLength);
      else if (i >= fadeIndex2) p[i] = Math.sqrt(1 - (i - fadeIndex2) / fadeLength);
      else p[i] = 1;
    }
    return buffer;
  }

  function createDelayTimeBuffer(context, activeTime, shiftUp) {
    const length = Math.floor(activeTime * context.sampleRate);
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const p = buffer.getChannelData(0);
    for (let i = 0; i < length; ++i) {
      p[i] = shiftUp ? (length - i) / length : i / length;
    }
    return buffer;
  }

  function Jungle(context) {
    this.context = context;
    const delayTime = 0.040;
    const fadeTime = 0.020;
    const bufferTime = 0.040;
    const input = context.createGain();
    const output = context.createGain();
    this.input = input;
    this.output = output;

    const mod1 = context.createBufferSource();
    const mod2 = context.createBufferSource();
    const mod3 = context.createBufferSource();
    const mod4 = context.createBufferSource();
    const shiftDownBuffer = createDelayTimeBuffer(context, bufferTime, false);
    const shiftUpBuffer = createDelayTimeBuffer(context, bufferTime, true);
    mod1.buffer = shiftDownBuffer;
    mod2.buffer = shiftDownBuffer;
    mod3.buffer = shiftUpBuffer;
    mod4.buffer = shiftUpBuffer;
    mod1.loop = true;
    mod2.loop = true;
    mod3.loop = true;
    mod4.loop = true;

    const mod1Gain = context.createGain();
    const mod2Gain = context.createGain();
    const mod3Gain = context.createGain();
    mod3Gain.gain.value = 0;
    const mod4Gain = context.createGain();
    mod4Gain.gain.value = 0;

    mod1.connect(mod1Gain);
    mod2.connect(mod2Gain);
    mod3.connect(mod3Gain);
    mod4.connect(mod4Gain);

    const modGain1 = context.createGain();
    const modGain2 = context.createGain();
    const delay1 = context.createDelay();
    const delay2 = context.createDelay();
    mod1Gain.connect(modGain1);
    mod2Gain.connect(modGain2);
    mod3Gain.connect(modGain1);
    mod4Gain.connect(modGain2);
    modGain1.connect(delay1.delayTime);
    modGain2.connect(delay2.delayTime);

    const fade1 = context.createBufferSource();
    const fade2 = context.createBufferSource();
    const fadeBuffer = createFadeBuffer(context, bufferTime, fadeTime);
    fade1.buffer = fadeBuffer;
    fade2.buffer = fadeBuffer;
    fade1.loop = true;
    fade2.loop = true;

    const mix1 = context.createGain();
    const mix2 = context.createGain();
    mix1.gain.value = 0;
    mix2.gain.value = 0;
    fade1.connect(mix1.gain);
    fade2.connect(mix2.gain);

    input.connect(delay1);
    input.connect(delay2);
    delay1.connect(mix1);
    delay2.connect(mix2);
    mix1.connect(output);
    mix2.connect(output);

    const t = context.currentTime + 0.050;
    const t2 = t + bufferTime - fadeTime;
    mod1.start(t);
    mod2.start(t2);
    mod3.start(t);
    mod4.start(t2);
    fade1.start(t);
    fade2.start(t2);

    this.sources = [mod1, mod2, mod3, mod4, fade1, fade2];
    this.internalNodes = [input, output, mod1Gain, mod2Gain, mod3Gain, mod4Gain, modGain1, modGain2, delay1, delay2, mix1, mix2];
    this.modGain1 = modGain1;
    this.modGain2 = modGain2;
    this.mod1Gain = mod1Gain;
    this.mod2Gain = mod2Gain;
    this.mod3Gain = mod3Gain;
    this.mod4Gain = mod4Gain;
    this.delayTime = delayTime;
    this.setDelay(delayTime);
  }

  Jungle.prototype.setDelay = function (delayTime) {
    const now = this.context.currentTime;
    this.modGain1.gain.setTargetAtTime(0.5 * delayTime, now, 0.010);
    this.modGain2.gain.setTargetAtTime(0.5 * delayTime, now, 0.010);
  };

  Jungle.prototype.setPitchOffset = function (mult) {
    const now = this.context.currentTime;
    if (mult > 0) {
      this.mod1Gain.gain.setTargetAtTime(0, now, 0.010);
      this.mod2Gain.gain.setTargetAtTime(0, now, 0.010);
      this.mod3Gain.gain.setTargetAtTime(1, now, 0.010);
      this.mod4Gain.gain.setTargetAtTime(1, now, 0.010);
    } else {
      this.mod1Gain.gain.setTargetAtTime(1, now, 0.010);
      this.mod2Gain.gain.setTargetAtTime(1, now, 0.010);
      this.mod3Gain.gain.setTargetAtTime(0, now, 0.010);
      this.mod4Gain.gain.setTargetAtTime(0, now, 0.010);
    }
    this.setDelay(this.delayTime * Math.abs(mult));
  };

  Jungle.prototype.dispose = function () {
    for (const src of this.sources) {
      try { src.stop(); } catch (e) {}
      try { src.disconnect(); } catch (e) {}
    }
    for (const node of this.internalNodes) {
      try { node.disconnect(); } catch (e) {}
    }
  };

  function canSafelyConnectMedia(el) {
    if (el.srcObject) return true;
    const src = el.currentSrc || el.getAttribute("src") || el.src;
    if (!src) return null;
    if (src.startsWith("blob:") || src.startsWith("data:") || src.startsWith("mediastream:")) {
      return true;
    }
    try {
      const url = new URL(src, window.location.href);
      if (url.origin === window.location.origin) return true;
    } catch (e) {
      return true;
    }
    if (el.crossOrigin) return true;
    statusFlags.corsBlocked = true;
    return false;
  }

  function findAllMediaElements(root, result = []) {
    if (!root) return result;
    if (root.nodeName === "VIDEO" || root.nodeName === "AUDIO") {
      result.push(root);
    }
    if (root.shadowRoot) {
      findAllMediaElements(root.shadowRoot, result);
    }
    const doc = root.ownerDocument || (root.nodeType === 9 ? root : document);
    if (!doc || !doc.createTreeWalker) return result;
    const walker = doc.createTreeWalker(root, NodeFilter.SHOW_ELEMENT);
    let node = walker.nextNode();
    while (node) {
      if (node.nodeName === "VIDEO" || node.nodeName === "AUDIO") {
        result.push(node);
      }
      if (node.shadowRoot) {
        findAllMediaElements(node.shadowRoot, result);
      }
      node = walker.nextNode();
    }
    return result;
  }

  function bindSpeedListeners(el) {
    if (el.dataset.smSpeedBound) return;
    el.dataset.smSpeedBound = "1";

    const enforceSpeed = (e) => {
      const shouldOverride = isBoostEnabled && isSpeedEnabled && currentSpeed !== 1.0 && !isBypassed;
      if (shouldOverride) {
        if (!originalRates.has(e.target) && e.target.playbackRate !== currentSpeed) {
          originalRates.set(e.target, e.target.playbackRate || 1.0);
        }
        if (e.target.playbackRate !== currentSpeed) {
          e.target.playbackRate = currentSpeed;
        }
        applyPreservesPitch(e.target);
      }
    };

    el.addEventListener("ratechange", enforceSpeed);
    el.addEventListener("play", enforceSpeed);
    el.addEventListener("playing", enforceSpeed);
    el.addEventListener("loadeddata", enforceSpeed);
    el.addEventListener("loadedmetadata", enforceSpeed);
  }

  function pruneDisconnectedElements() {
    if (activeElements.size === 0 && deferredElements.size === 0 && trackedMedia.size === 0) return;
    for (const el of activeElements) {
      if (!el.isConnected) {
        const entry = elementSources.get(el);
        if (entry && entry.connected) {
          try { entry.source.disconnect(); } catch (e) {}
          entry.connected = false;
        }
        activeElements.delete(el);
      }
    }
    for (const el of deferredElements) {
      if (!el.isConnected) deferredElements.delete(el);
    }
    for (const el of trackedMedia) {
      if (!el.isConnected) trackedMedia.delete(el);
    }
  }

  function connectMediaElement(el) {
    if (!isExtensionAlive()) {
      handleOrphanedScript();
      return false;
    }

    bindSpeedListeners(el);
    trackedMedia.add(el);

    if (!needsWebAudio()) {
      return false;
    }

    const existing = elementSources.get(el);
    if (existing) {
      if (!existing.connected) {
        initAudioContext();
        if (audioCtx.state === "suspended" && !el.paused) {
          deferredElements.add(el);
          attachUnlockListeners();
          return false;
        }
        try {
          existing.source.connect(inputBus);
          existing.connected = true;
          activeElements.add(el);
          return true;
        } catch (e) {}
      }
      return false;
    }

    const corsCheck = canSafelyConnectMedia(el);
    if (corsCheck === null) {
      if (!el.dataset.smWaitMeta) {
        el.dataset.smWaitMeta = "1";
        el.addEventListener("loadedmetadata", () => {
          delete el.dataset.smWaitMeta;
          if (isBoostEnabled && needsWebAudio()) connectMediaElement(el);
        }, { once: true });
      }
      return false;
    }
    if (corsCheck === false) {
      return false;
    }

    initAudioContext();

    if (audioCtx.state === "suspended" && !el.paused) {
      deferredElements.add(el);
      attachUnlockListeners();
      return false;
    }

    try {
      const source = audioCtx.createMediaElementSource(el);
      source.connect(inputBus);
      elementSources.set(el, { source, connected: true });
      activeElements.add(el);

      if (!el.dataset.smEmptiedBound) {
        el.dataset.smEmptiedBound = "1";
        el.addEventListener("emptied", () => {
          if (!el.isConnected) {
            const entry = elementSources.get(el);
            if (entry && entry.connected) {
              try { entry.source.disconnect(); } catch (e) {}
              entry.connected = false;
              activeElements.delete(el);
            }
          }
        });
      }
      return true;
    } catch (error) {
      if (error && error.name === "InvalidStateError") {
        statusFlags.mediaConflict = true;
      }
      console.warn("Sound Master: Could not hook media element.", error);
      return false;
    }
  }

  function flushDeferredElements() {
    if (!isBoostEnabled || deferredElements.size === 0 || !audioCtx || audioCtx.state !== "running") return;
    const toConnect = Array.from(deferredElements);
    deferredElements.clear();
    for (const el of toConnect) {
      if (el.isConnected) connectMediaElement(el);
    }
  }

  function hookMediaElements() {
    pruneDisconnectedElements();
    const mediaEls = findAllMediaElements(document);
    let newlyHooked = false;
    for (let i = 0; i < mediaEls.length; i++) {
      if (connectMediaElement(mediaEls[i])) {
        newlyHooked = true;
      }
    }
    applySpeedAndPitch();
    if (newlyHooked || deferredElements.size > 0) {
      resumeAudioContext();
    }
  }

  function onCapturePlay(e) {
    if (!isBoostEnabled) return;
    const target = (typeof e.composedPath === "function" ? e.composedPath()[0] : null) || e.target;
    if (target && (target.nodeName === "VIDEO" || target.nodeName === "AUDIO")) {
      const connected = connectMediaElement(target);
      applySpeedAndPitch();
      if (connected || deferredElements.size > 0) resumeAudioContext();
    }
  }

  function startObserver() {
    if (!capturePlayAttached) {
      document.addEventListener("play", onCapturePlay, true);
      capturePlayAttached = true;
    }
    if (!observerInstance && document.body) {
      observerInstance = new MutationObserver((mutations) => {
        if (!isExtensionAlive()) {
          handleOrphanedScript();
          return;
        }
        let hasPotentialMedia = false;
        let hasRemovals = false;
        for (const mutation of mutations) {
          if (!hasRemovals && mutation.removedNodes.length > 0) {
            hasRemovals = true;
          }
          if (!hasPotentialMedia) {
            for (const node of mutation.addedNodes) {
              if (node.nodeType !== 1) continue;
              if (node.nodeName === "VIDEO" || node.nodeName === "AUDIO") {
                hasPotentialMedia = true;
                break;
              }
              if (node.shadowRoot || (node.querySelector && node.querySelector("video, audio"))) {
                hasPotentialMedia = true;
                break;
              }
            }
          }
        }

        if (hasRemovals) {
          pruneDisconnectedElements();
        }
        if (hasPotentialMedia) {
          clearTimeout(hookTimeout);
          hookTimeout = setTimeout(hookMediaElements, 300);
        }
      });
      observerInstance.observe(document.body, { childList: true, subtree: true });
    }
  }

  function stopObserver() {
    clearTimeout(hookTimeout);
    hookTimeout = null;
    if (capturePlayAttached) {
      document.removeEventListener("play", onCapturePlay, true);
      capturePlayAttached = false;
    }
    if (observerInstance) {
      observerInstance.disconnect();
      observerInstance = null;
    }
  }

  function applySettingsObject(settings) {
    if (settings.volume !== undefined) currentVolume = settings.volume;
    if (settings.enabled !== undefined) isBoostEnabled = Boolean(settings.enabled);
    if (settings.bass !== undefined) currentBass = settings.bass;
    if (settings.bassEnabled !== undefined) isBassEnabled = Boolean(settings.bassEnabled);
    if (settings.eq !== undefined) currentEQ = settings.eq;
    if (settings.eqEnabled !== undefined) isEqEnabled = Boolean(settings.eqEnabled);
    if (settings.balance !== undefined) currentBalance = settings.balance;
    if (settings.balanceEnabled !== undefined) isBalanceEnabled = Boolean(settings.balanceEnabled);
    if (settings.mono !== undefined) isMono = Boolean(settings.mono);
    if (settings.compressor !== undefined) isCompressorEnabled = Boolean(settings.compressor);
    if (settings.speed !== undefined) currentSpeed = settings.speed;
    if (settings.speedEnabled !== undefined) isSpeedEnabled = Boolean(settings.speedEnabled);
    if (settings.pitch !== undefined && typeof settings.pitch === "number") currentPitch = settings.pitch;
    if (settings.pitchEnabled !== undefined) isPitchEnabled = Boolean(settings.pitchEnabled);
    if (settings.reverb !== undefined) isReverbEnabled = Boolean(settings.reverb);
    if (settings.reverbMix !== undefined && typeof settings.reverbMix === "number") {
      currentReverbMix = Math.min(100, Math.max(0, settings.reverbMix));
    }
  }

  async function autoInit() {
    if (!isExtensionAlive()) return;
    try {
      const hostname = window.location.hostname || "";
      const domainKey = hostname ? `domain_${hostname}` : null;
      const keys = ["activeTabCount"];
      if (domainKey) keys.push(domainKey);

      const preCheck = await browser.storage.local.get(keys);
      const hasActive = (preCheck.activeTabCount || 0) > 0;
      const hasAutoApply = Boolean(domainKey && preCheck[domainKey]?.autoApply);
      if (!hasActive && !hasAutoApply) return;

      const settings = await browser.runtime.sendMessage({
        action: "getContentSettings",
        hostname
      });
      if (settings && settings.enabled) {
        applySettingsObject(settings);
        isBypassed = false;
        if (needsWebAudio()) {
          initAudioContext();
          updateAudioNodes();
        }
        hookMediaElements();
        startObserver();
      }
    } catch (e) {}
  }

  browser.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (!isExtensionAlive()) {
      handleOrphanedScript();
      return false;
    }

    if (message.action === "ping") {
      sendResponse({ ok: true, hostname: window.location.hostname || "", ...statusFlags });
      return false;
    }

    if (message.action === "updateVolume") {
      const wasBoostEnabled = isBoostEnabled;
      const wasWebAudioNeeded = needsWebAudio();
      isBypassed = false;
      applySettingsObject(message);

      if (isBoostEnabled) {
        const nowNeedsWebAudio = needsWebAudio();
        if (nowNeedsWebAudio) {
          initAudioContext();
          updateAudioNodes();
        } else if (audioCtx) {
          updateAudioNodes();
        }
        if (!wasBoostEnabled || !observerInstance || (!wasWebAudioNeeded && nowNeedsWebAudio)) {
          hookMediaElements();
          startObserver();
        } else {
          applySpeedAndPitch();
        }
      } else {
        deferredElements.clear();
        pruneDisconnectedElements();
        if (audioCtx) updateAudioNodes();
        applySpeedAndPitch();
        trackedMedia.clear();
        stopObserver();
      }
      sendResponse({ ok: true, ...statusFlags });
      return false;
    }

    if (message.action === "bypassFilters") {
      isBypassed = Boolean(message.bypassed);
      if (audioCtx) updateAudioNodes();
      applySpeedAndPitch();
      return false;
    }
  });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", autoInit, { once: true });
  } else {
    autoInit();
  }
})();
