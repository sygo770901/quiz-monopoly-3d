"use strict";
/* 輕快綜藝合成音效（Web Audio API，零外部音檔） */
(function () {
  var ctx = null;
  /* ===== v33：背景音樂與遊戲音效分開控制（qm3d-audio-v1） ===== */
  var AUDIO_KEY = "qm3d-audio-v1";
  var audio = { bgmOn: true, bgmVol: 100, sfxOn: true, sfxVol: 100 };
  (function loadAudio() {
    var saved = null;
    try { saved = JSON.parse(localStorage.getItem(AUDIO_KEY) || "null"); } catch (e) { saved = null; }
    if (saved && typeof saved === "object") {
      if (typeof saved.bgmOn === "boolean") audio.bgmOn = saved.bgmOn;
      if (typeof saved.sfxOn === "boolean") audio.sfxOn = saved.sfxOn;
      if (isFinite(saved.bgmVol)) audio.bgmVol = clampVol(saved.bgmVol);
      if (isFinite(saved.sfxVol)) audio.sfxVol = clampVol(saved.sfxVol);
    } else if (localStorage.getItem("qm3d-mute") === "1") {
      // 沿用舊版「全部靜音」設定
      audio.bgmOn = false;
      audio.sfxOn = false;
    }
  })();
  function clampVol(v) { v = Math.round(Number(v) || 0); return Math.max(0, Math.min(100, v)); }
  function saveAudio() {
    try { localStorage.setItem(AUDIO_KEY, JSON.stringify(audio)); } catch (e) {}
    try { localStorage.setItem("qm3d-mute", isMutedAll() ? "1" : "0"); } catch (e) {}
  }
  function bgmAudible() { return audio.bgmOn && audio.bgmVol > 0; }
  function sfxAudible() { return audio.sfxOn && audio.sfxVol > 0; }
  function isMutedAll() { return !bgmAudible() && !sfxAudible(); }
  var muted = false; // 舊變數保留：實際判斷改用 bgmAudible / sfxAudible
  var sfxGain = null;
  function ensureSfxBus(c) {
    if (!sfxGain) {
      sfxGain = c.createGain();
      sfxGain.connect(c.destination);
    }
    sfxGain.gain.value = sfxAudible() ? audio.sfxVol / 100 : 0;
    return sfxGain;
  }

  function ensureCtx() {
    if (!sfxAudible()) return null;
    try {
      if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
      if (ctx.state === "suspended") ctx.resume();
      return ctx;
    } catch (e) {
      return null;
    }
  }

  function tone(freq, dur, type, delay, vol, slideTo) {
    var c = ensureCtx();
    if (!c) return;
    var t = c.currentTime + (delay || 0);
    var o = c.createOscillator();
    var g = c.createGain();
    o.type = type || "sine";
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    var v = vol || 0.14;
    g.gain.setValueAtTime(v, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g);
    g.connect(ensureSfxBus(c));
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  function noiseBurst(dur, delay, vol) {
    var c = ensureCtx();
    if (!c) return;
    var t = c.currentTime + (delay || 0);
    var len = Math.max(1, Math.floor(c.sampleRate * dur));
    var buf = c.createBuffer(1, len, c.sampleRate);
    var data = buf.getChannelData(0);
    for (var i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    var src = c.createBufferSource();
    src.buffer = buf;
    var flt = c.createBiquadFilter();
    flt.type = "lowpass";
    flt.frequency.setValueAtTime(900, t);
    flt.frequency.exponentialRampToValueAtTime(120, t + dur);
    var g = c.createGain();
    g.gain.setValueAtTime(vol || 0.22, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(flt);
    flt.connect(g);
    g.connect(ensureSfxBus(c));
    src.start(t);
  }

  /* ===== v16 聖誕八音盒 BGM：Jingle Bells + We Wish You a Merry Christmas ===== */
  var BGM_VOL = 0.80;
  var BGM_BPM = 122;
  var bgmGain = null;
  var bgmTimer = null;
  var bgmPlaying = false;
  var bgmUnlocked = false;
  var bgmStep = 0;
  var bgmNextTime = 0;
  var bgmStepDur = (60 / BGM_BPM) / 2; // 八分音符

  function midiFreq(m) { return 440 * Math.pow(2, (m - 69) / 12); }

  // [midi 或 0=休止, 八分音符長度]
  var JINGLE = [
    [76,2],[76,2],[76,4],
    [76,2],[76,2],[76,4],
    [76,2],[79,2],[72,3],[74,1],
    [76,8],
    [77,2],[77,2],[77,3],[77,1],
    [77,2],[76,2],[76,2],[76,1],[76,1],
    [76,2],[74,2],[74,2],[76,2],
    [74,4],[79,4]
  ];
  var MERRY = [
    [67,2],
    [72,2],[72,1],[74,1],[72,2],[71,2],
    [69,2],[69,2],[69,2],
    [74,2],[74,1],[76,1],[74,2],[72,2],
    [71,2],[67,2],[67,2],
    [69,2],[74,2],[71,2],
    [72,6]
  ];
  var BGM_SCORE = JINGLE.concat(MERRY);
  var BGM_BASS = [48, 48, 53, 55, 48, 53, 55, 48];

  function ensureBgmGraph(c) {
    if (!bgmGain) {
      bgmGain = c.createGain();
      bgmGain.gain.value = 0;
      bgmGain.connect(c.destination);
    }
    return bgmGain;
  }

  function bgmCelesta(c, freq, t, dur) {
    var out = ensureBgmGraph(c);
    var partials = [
      { mul: 1, vol: 0.07, type: "sine" },
      { mul: 2, vol: 0.018, type: "sine" },
      { mul: 3, vol: 0.008, type: "sine" }
    ];
    for (var i = 0; i < partials.length; i++) {
      var o = c.createOscillator();
      var g = c.createGain();
      o.type = partials[i].type;
      o.frequency.setValueAtTime(freq * partials[i].mul, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(partials[i].vol, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g);
      g.connect(out);
      o.start(t);
      o.stop(t + dur + 0.03);
    }
  }

  function bgmBass(c, midi, t, dur) {
    var out = ensureBgmGraph(c);
    var o = c.createOscillator();
    var o2 = c.createOscillator();
    var g = c.createGain();
    o.type = "triangle";
    o2.type = "sine";
    o.frequency.setValueAtTime(midiFreq(midi), t);
    o2.frequency.setValueAtTime(midiFreq(midi + 7), t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.028, t + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    o2.connect(g);
    g.connect(out);
    o.start(t); o2.start(t);
    o.stop(t + dur + 0.02); o2.stop(t + dur + 0.02);
  }

  function scoreEventAt(step) {
    var cursor = 0;
    for (var i = 0; i < BGM_SCORE.length; i++) {
      var len = BGM_SCORE[i][1];
      if (step === cursor) return BGM_SCORE[i];
      cursor += len;
      if (step < cursor) return null;
    }
    return null;
  }

  function scoreLength() {
    var n = 0;
    for (var i = 0; i < BGM_SCORE.length; i++) n += BGM_SCORE[i][1];
    return n;
  }

  var BGM_STEPS = scoreLength();

  function scheduleBgm() {
    if (!bgmPlaying || !ctx || !bgmAudible() || document.hidden) return;
    var horizon = ctx.currentTime + 0.16;
    while (bgmNextTime < horizon) {
      var ev = scoreEventAt(bgmStep);
      if (ev && ev[0]) bgmCelesta(ctx, midiFreq(ev[0]), bgmNextTime, Math.max(0.16, ev[1] * bgmStepDur * 0.92));
      if (bgmStep % 4 === 0) bgmBass(ctx, BGM_BASS[(bgmStep / 4) % BGM_BASS.length], bgmNextTime, bgmStepDur * 3.4);
      bgmStep = (bgmStep + 1) % BGM_STEPS;
      bgmNextTime += bgmStepDur;
    }
    bgmTimer = setTimeout(scheduleBgm, 40);
  }

  function setBgmGain(v) {
    if (!bgmGain || !ctx) return;
    var now = ctx.currentTime;
    bgmGain.gain.cancelScheduledValues(now);
    bgmGain.gain.setTargetAtTime(v, now, 0.03);
  }

  function stopBgm(resetGain) {
    bgmPlaying = false;
    if (bgmTimer) {
      clearTimeout(bgmTimer);
      bgmTimer = null;
    }
    if (resetGain) setBgmGain(0);
  }

  function bgmTargetGain() { return bgmAudible() ? BGM_VOL * (audio.bgmVol / 100) : 0; }

  function startBgm() {
    if (!bgmAudible() || document.hidden || !bgmUnlocked) return;
    var c = ensureCtx();
    if (!c) return;
    ensureBgmGraph(c);
    setBgmGain(bgmTargetGain());
    if (bgmTimer) {
      bgmPlaying = true;
      return;
    }
    bgmPlaying = true;
    if (bgmNextTime < c.currentTime) bgmNextTime = c.currentTime + 0.04;
    scheduleBgm();
  }

  function unlockAudio() {
    bgmUnlocked = true;
    try {
      if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
      if (ctx.state === "suspended") ctx.resume();
      ensureBgmGraph(ctx);
    } catch (e) {}
    startBgm();
  }

  document.addEventListener("visibilitychange", function () {
    if (document.hidden) stopBgm(true);
    else if (bgmAudible() && bgmUnlocked) startBgm();
  });

  var beforeMute = null;
  function applyAudio() {
    if (sfxGain) sfxGain.gain.value = sfxAudible() ? audio.sfxVol / 100 : 0;
    if (!bgmAudible()) {
      stopBgm(true);
    } else if (bgmUnlocked && !document.hidden) {
      if (bgmPlaying) setBgmGain(bgmTargetGain());
      else startBgm();
    }
  }
  function setAllMuted(m) {
    if (m) {
      if (!isMutedAll()) beforeMute = { bgmOn: audio.bgmOn, sfxOn: audio.sfxOn, bgmVol: audio.bgmVol, sfxVol: audio.sfxVol };
      audio.bgmOn = false;
      audio.sfxOn = false;
    } else {
      if (beforeMute) {
        audio.bgmOn = beforeMute.bgmOn;
        audio.sfxOn = beforeMute.sfxOn;
        if (beforeMute.bgmVol > 0) audio.bgmVol = beforeMute.bgmVol;
        if (beforeMute.sfxVol > 0) audio.sfxVol = beforeMute.sfxVol;
        beforeMute = null;
      }
      if (!audio.bgmOn && !audio.sfxOn) { audio.bgmOn = true; audio.sfxOn = true; }
      if (audio.bgmOn && audio.bgmVol === 0) audio.bgmVol = 100;
      if (audio.sfxOn && audio.sfxVol === 0) audio.sfxVol = 100;
    }
    saveAudio();
    if (!m) unlockAudio();
    applyAudio();
  }

  window.QM_SFX = {
    isMuted: function () { return isMutedAll(); },
    toggleMute: function () {
      setAllMuted(!isMutedAll());
      return isMutedAll();
    },
    getAudioSettings: function () {
      return { bgmOn: audio.bgmOn, bgmVol: audio.bgmVol, sfxOn: audio.sfxOn, sfxVol: audio.sfxVol };
    },
    setAudioSettings: function (patch) {
      patch = patch || {};
      if (typeof patch.bgmOn === "boolean") audio.bgmOn = patch.bgmOn;
      if (typeof patch.sfxOn === "boolean") audio.sfxOn = patch.sfxOn;
      if (patch.bgmVol != null && isFinite(patch.bgmVol)) audio.bgmVol = clampVol(patch.bgmVol);
      if (patch.sfxVol != null && isFinite(patch.sfxVol)) audio.sfxVol = clampVol(patch.sfxVol);
      saveAudio();
      applyAudio();
      return this.getAudioSettings();
    },
    setAllMuted: function (m) { setAllMuted(m); return isMutedAll(); },
    sfxGainValue: function () { return sfxGain ? sfxGain.gain.value : (sfxAudible() ? audio.sfxVol / 100 : 0); },
    unlock: unlockAudio,
    startBgm: startBgm,
    bgmState: function () {
      return {
        playing: !!bgmPlaying && bgmAudible() && !document.hidden,
        muted: isMutedAll(),
        bgmAudible: bgmAudible(),
        sfxAudible: sfxAudible(),
        sfxGain: sfxGain ? sfxGain.gain.value : null,
        unlocked: bgmUnlocked,
        scheduler: bgmTimer ? 1 : 0,
        gain: bgmGain ? bgmGain.gain.value : 0,
        ctx: ctx ? ctx.state : "none",
        step: bgmStep
      };
    },
    dice: function () {
      for (var i = 0; i < 7; i++) {
        tone(280 + Math.random() * 520, 0.055, "triangle", i * 0.075, 0.12);
      }
      tone(660, 0.14, "sine", 0.58, 0.16);
    },
    diceLand: function () {
      noiseBurst(0.06, 0, 0.12);
      tone(420, 0.07, "triangle", 0, 0.12, 260);
      tone(880, 0.09, "sine", 0.05, 0.11);
      tone(1320, 0.12, "triangle", 0.1, 0.1);
    },
    hop: function () {
      tone(420, 0.09, "sine", 0, 0.12, 680);
    },
    lap: function () {
      tone(523, 0.11, "triangle", 0, 0.16);
      tone(659, 0.11, "triangle", 0.09, 0.16);
      tone(784, 0.12, "triangle", 0.18, 0.16);
      tone(1046, 0.28, "sine", 0.27, 0.18);
    },
    buzz: function () {
      tone(880, 0.14, "square", 0, 0.11);
      tone(1320, 0.18, "square", 0.07, 0.11);
    },
    good: function () {
      tone(587, 0.12, "sine", 0, 0.15);
      tone(880, 0.14, "sine", 0.09, 0.16);
      tone(1174, 0.26, "sine", 0.18, 0.18);
    },
    bad: function () {
      tone(240, 0.22, "sawtooth", 0, 0.11, 180);
      tone(175, 0.3, "sawtooth", 0.12, 0.11, 125);
    },
    item: function () {
      tone(660, 0.08, "sine", 0, 0.13);
      tone(880, 0.08, "sine", 0.07, 0.13);
      tone(1320, 0.18, "triangle", 0.14, 0.15);
    },
    zap: function () {
      tone(920, 0.16, "sawtooth", 0, 0.1, 220);
      tone(540, 0.18, "square", 0.08, 0.09, 180);
    },
    shield: function () {
      tone(440, 0.14, "sine", 0, 0.14, 880);
      tone(880, 0.2, "triangle", 0.1, 0.14, 660);
    },
    chance: function () {
      tone(523, 0.09, "triangle", 0, 0.14);
      tone(659, 0.09, "triangle", 0.08, 0.14);
      tone(587, 0.09, "triangle", 0.16, 0.14);
      tone(784, 0.2, "triangle", 0.24, 0.16);
    },
    tick: function () {
      tone(1100, 0.04, "square", 0, 0.06);
    },
    bombTick: function (urgent) {
      tone(urgent ? 1240 : 880, 0.055, "square", 0, urgent ? 0.09 : 0.06);
      tone(urgent ? 920 : 640, 0.045, "triangle", 0.07, 0.05);
    },
    pass: function () {
      tone(523, 0.07, "sine", 0, 0.13, 784);
      tone(784, 0.12, "triangle", 0.06, 0.14, 1046);
    },
    minePlant: function () {
      tone(320, 0.08, "triangle", 0, 0.13, 210);
      tone(880, 0.06, "sine", 0.09, 0.09);
    },
    explosion: function () {
      noiseBurst(0.45, 0, 0.24);
      tone(150, 0.36, "sawtooth", 0, 0.18, 42);
      tone(95, 0.42, "triangle", 0.05, 0.16, 36);
    },
    duel: function () {
      tone(440, 0.11, "sawtooth", 0, 0.11);
      tone(554, 0.11, "sawtooth", 0.11, 0.11);
      tone(659, 0.11, "sawtooth", 0.22, 0.12);
      tone(880, 0.26, "triangle", 0.33, 0.15);
    },
    fever: function () {
      tone(587, 0.09, "triangle", 0, 0.14);
      tone(740, 0.09, "triangle", 0.08, 0.14);
      tone(880, 0.09, "triangle", 0.16, 0.15);
      tone(1174, 0.24, "sine", 0.24, 0.17);
    },
    emote: function (id) {
      if (id === "ez") {
        tone(523, 0.08, "triangle", 0, 0.11, 659);
        tone(784, 0.12, "sine", 0.08, 0.12);
      } else if (id === "lol") {
        tone(620, 0.06, "sine", 0, 0.11, 820);
        tone(700, 0.06, "sine", 0.08, 0.11, 900);
        tone(780, 0.08, "sine", 0.16, 0.11, 980);
      } else if (id === "omg") {
        tone(720, 0.18, "sawtooth", 0, 0.09, 280);
      } else if (id === "bring") {
        tone(392, 0.09, "square", 0, 0.09);
        tone(587, 0.15, "square", 0.09, 0.10);
      } else if (id === "clap") {
        noiseBurst(0.05, 0, 0.11);
        noiseBurst(0.05, 0.09, 0.11);
        noiseBurst(0.06, 0.18, 0.13);
      } else {
        tone(520, 0.14, "sine", 0, 0.11, 360);
        tone(360, 0.2, "sine", 0.13, 0.11, 240);
      }
    },
    coop: function () {
      tone(392, 0.1, "triangle", 0, 0.13);
      tone(523, 0.1, "triangle", 0.09, 0.14);
      tone(659, 0.12, "sine", 0.18, 0.15);
      tone(784, 0.22, "sine", 0.28, 0.16);
    },
    splitCheer: function () {
      tone(523, 0.1, "triangle", 0, 0.15);
      tone(659, 0.1, "triangle", 0.09, 0.15);
      tone(784, 0.12, "triangle", 0.18, 0.16);
      tone(1046, 0.28, "sine", 0.28, 0.18);
    },
    betray: function () {
      tone(740, 0.12, "sawtooth", 0, 0.11, 420);
      tone(311, 0.18, "square", 0.1, 0.1, 180);
      tone(196, 0.28, "sawtooth", 0.2, 0.12, 110);
    },
    bust: function () {
      noiseBurst(0.28, 0, 0.2);
      tone(220, 0.22, "sawtooth", 0, 0.14, 90);
      tone(140, 0.32, "triangle", 0.08, 0.14, 60);
    },
    heckle: function (id) {
      if (id === "tomato") {
        noiseBurst(0.11, 0, 0.14);
        tone(290, 0.14, "sawtooth", 0.02, 0.11, 95);
      } else if (id === "firework") {
        tone(520, 0.11, "sine", 0, 0.09, 1280);
        tone(988, 0.09, "triangle", 0.11, 0.12);
        tone(1318, 0.14, "sine", 0.16, 0.12);
      } else {
        tone(520, 0.07, "sine", 0, 0.10, 620);
        tone(640, 0.09, "sine", 0.10, 0.10, 740);
      }
    },
    win: function () {
      var notes = [523, 659, 784, 1046, 784, 1046];
      var delays = [0, 0.11, 0.22, 0.33, 0.48, 0.6];
      for (var i = 0; i < notes.length; i++) {
        tone(notes[i], i === notes.length - 1 ? 0.45 : 0.14, "triangle", delays[i], 0.16);
      }
    },
    boxAppear: function () {
      tone(392, 0.1, "triangle", 0, 0.13);
      tone(523, 0.1, "triangle", 0.09, 0.14);
      tone(784, 0.18, "sine", 0.18, 0.16);
      tone(1046, 0.22, "sine", 0.28, 0.14);
    },
    bidTick: function () {
      tone(980, 0.045, "square", 0, 0.055);
    },
    bidRaise: function () {
      tone(660, 0.07, "triangle", 0, 0.13, 880);
      tone(990, 0.12, "sine", 0.06, 0.15, 1320);
    },
    boxShake: function () {
      tone(240, 0.08, "triangle", 0, 0.1, 180);
      tone(280, 0.08, "triangle", 0.1, 0.1, 200);
      tone(320, 0.1, "triangle", 0.2, 0.11, 240);
    },
    jackpot: function () {
      tone(523, 0.1, "triangle", 0, 0.15);
      tone(659, 0.1, "triangle", 0.09, 0.15);
      tone(784, 0.12, "triangle", 0.18, 0.16);
      tone(1046, 0.16, "sine", 0.28, 0.18);
      tone(1318, 0.32, "sine", 0.4, 0.18);
    },
    trapLaugh: function () {
      tone(520, 0.08, "sine", 0, 0.12, 740);
      tone(740, 0.08, "sine", 0.09, 0.12, 520);
      tone(420, 0.1, "triangle", 0.18, 0.12, 280);
      tone(180, 0.28, "sawtooth", 0.28, 0.11, 90);
    },
    passWhoosh: function () {
      tone(480, 0.22, "sine", 0, 0.1, 160);
      tone(220, 0.28, "triangle", 0.08, 0.09, 90);
    },
    voteLock: function () {
      tone(740, 0.07, "triangle", 0, 0.13, 980);
      tone(1180, 0.12, "sine", 0.06, 0.14);
    },
    voteTick: function (urgent) {
      tone(urgent ? 1180 : 860, 0.05, "square", 0, urgent ? 0.08 : 0.055);
      tone(urgent ? 760 : 540, 0.04, "triangle", 0.05, 0.04);
    },
    voteReveal: function () {
      tone(392, 0.1, "triangle", 0, 0.13);
      tone(523, 0.1, "triangle", 0.1, 0.14);
      tone(659, 0.12, "triangle", 0.2, 0.15);
      tone(880, 0.22, "sine", 0.32, 0.16);
    },
    slotPull: function () {
      noiseBurst(0.08, 0, 0.16);
      tone(180, 0.09, "square", 0, 0.12, 90);
      tone(420, 0.12, "triangle", 0.08, 0.11, 260);
      tone(760, 0.16, "sine", 0.16, 0.1, 1180);
    },
    slotTick: function () {
      tone(980, 0.035, "square", 0, 0.045);
      tone(640, 0.03, "triangle", 0.02, 0.035);
    },
    slotStop: function (idx) {
      var n = Math.max(0, Math.min(2, Number(idx) || 0));
      tone(520 + n * 140, 0.08, "triangle", 0, 0.13);
      tone(780 + n * 160, 0.12, "sine", 0.05, 0.12);
    },
    slotJackpot: function () {
      tone(523, 0.1, "triangle", 0, 0.15);
      tone(659, 0.1, "triangle", 0.09, 0.15);
      tone(784, 0.12, "triangle", 0.18, 0.16);
      tone(1046, 0.16, "sine", 0.28, 0.18);
      tone(1318, 0.22, "sine", 0.4, 0.16);
      tone(1568, 0.34, "triangle", 0.54, 0.16);
    },
    sprint: function () {
      tone(392, 0.09, "square", 0, 0.1);
      tone(523, 0.09, "square", 0.09, 0.1);
      tone(659, 0.09, "square", 0.18, 0.1);
      tone(784, 0.12, "triangle", 0.27, 0.13);
      tone(1046, 0.16, "triangle", 0.38, 0.14);
      tone(1318, 0.34, "sine", 0.5, 0.15);
      tone(1568, 0.3, "triangle", 0.62, 0.1);
    },
    yourTurn: function () {
      // 清脆的上行鈴聲，提醒「輪到你擲骰了」
      tone(784, 0.16, "sine", 0, 0.16);
      tone(1046, 0.16, "sine", 0.13, 0.16);
      tone(1318, 0.34, "triangle", 0.26, 0.15);
      tone(1568, 0.42, "sine", 0.27, 0.08);
    },
    slotBomb: function () {
      tone(420, 0.1, "sawtooth", 0, 0.12, 260);
      tone(260, 0.14, "square", 0.1, 0.11, 140);
      tone(140, 0.28, "sawtooth", 0.22, 0.12, 70);
      noiseBurst(0.16, 0.18, 0.14);
    },
    balloonPop: function () {
      noiseBurst(0.18, 0, 0.24);
      tone(280, 0.12, "sawtooth", 0, 0.18, 52);
      tone(140, 0.18, "triangle", 0.03, 0.16, 38);
    },
    cashOut: function () {
      tone(880, 0.08, "triangle", 0, 0.14);
      tone(1175, 0.11, "sine", 0.07, 0.15);
      tone(1568, 0.18, "sine", 0.14, 0.13);
    },
    mineDig: function () {
      noiseBurst(0.04, 0, 0.11);
      tone(620, 0.06, "square", 0, 0.09, 880);
      tone(1180, 0.1, "sine", 0.05, 0.11);
    },
    mineCollapse: function () {
      noiseBurst(0.26, 0, 0.2);
      tone(150, 0.22, "sawtooth", 0, 0.16, 52);
      tone(98, 0.26, "triangle", 0.08, 0.15, 42);
    }
  };
})();
