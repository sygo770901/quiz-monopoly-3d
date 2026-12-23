"use strict";
/* 輕快綜藝合成音效（Web Audio API，零外部音檔） */
(function () {
  var ctx = null;
  var muted = localStorage.getItem("qm3d-mute") === "1";

  function ensureCtx() {
    if (muted) return null;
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
    g.connect(c.destination);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  window.QM_SFX = {
    isMuted: function () { return muted; },
    toggleMute: function () {
      muted = !muted;
      localStorage.setItem("qm3d-mute", muted ? "1" : "0");
      return muted;
    },
    dice: function () {
      for (var i = 0; i < 7; i++) {
        tone(280 + Math.random() * 520, 0.055, "triangle", i * 0.075, 0.12);
      }
      tone(660, 0.14, "sine", 0.58, 0.16);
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
    win: function () {
      var notes = [523, 659, 784, 1046, 784, 1046];
      var delays = [0, 0.11, 0.22, 0.33, 0.48, 0.6];
      for (var i = 0; i < notes.length; i++) {
        tone(notes[i], i === notes.length - 1 ? 0.45 : 0.14, "triangle", delays[i], 0.16);
      }
    }
  };
})();
