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
    g.connect(c.destination);
    src.start(t);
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
    }
  };
})();
