import { PartyBoard3D } from "./board3d.js?v=2";

/* =========================================================
   大富翁搶答競速 3D — 完整多人連線與遊戲主引擎
   Supabase Realtime (Broadcast + Presence，房主為權威裁判)
   ========================================================= */

const SB_URL = "https://fulzguhwckqbiitffbbo.supabase.co";
const SB_KEY = "sb_publishable_Fl_QfdMozc-6EYZFLEOJkA_1mO_bSdl";
const MAX_PLAYERS = 8;
const MAX_ITEMS = 3;
const BUZZ_MS = 10000;
const ANS_MS = 10000;
const SOLO_MS = 15000;
const REVEAL_MS = 2800;
const CHANCE_MS = 2800;
const BUZZ_WINDOW = 280;

const AVATARS = ["🦊", "🐧", "🐱", "🐶", "🐼", "🐰", "🐸", "🦁"];
const COLORS = ["#ef4444", "#3b82f6", "#10b981", "#f59e0b", "#8b5cf6", "#06b6d4", "#ec4899", "#84cc16"];
const BOT_POOL = [
  { name: "小狐狸", av: "🦊" },
  { name: "企鵝君", av: "🐧" },
  { name: "貓咪隊長", av: "🐱" },
  { name: "柴犬博士", av: "🐶" },
  { name: "熊貓俠", av: "🐼" },
  { name: "兔子糖", av: "🐰" }
];

const QUESTIONS = window.BANK.qs;
const CATS = window.CATS;

// 24 格派對棋盤（順時針）
const TILES = [
  { type: "START",    short: "起點",   icon: "🏁", color: "#f59e0b", badge: "+200" },
  { type: "BUZZ",     short: "搶答",   icon: "⚡", color: "#ef4444", badge: "全場" },
  { type: "ITEM",     short: "道具",   icon: "🎁", color: "#8b5cf6", badge: "抽卡" },
  { type: "CATEGORY", short: "遊戲",   icon: "🎮", color: "#7c3aed", badge: "分類", catIdx: 1 },
  { type: "SOLO",     short: "獨享",   icon: "🎯", color: "#0ea5e9", badge: "個人" },
  { type: "CHANCE",   short: "命運",   icon: "🎴", color: "#f97316", badge: "事件" },
  { type: "CATEGORY", short: "科學",   icon: "🔬", color: "#10b981", badge: "分類", catIdx: 3 },
  { type: "BUZZ",     short: "搶答",   icon: "⚡", color: "#ef4444", badge: "全場" },
  { type: "ITEM",     short: "道具",   icon: "🎁", color: "#8b5cf6", badge: "抽卡" },
  { type: "CATEGORY", short: "動漫",   icon: "✨", color: "#ec4899", badge: "分類", catIdx: 2 },
  { type: "SOLO",     short: "獨享",   icon: "🎯", color: "#0ea5e9", badge: "個人" },
  { type: "CHANCE",   short: "命運",   icon: "🎴", color: "#f97316", badge: "事件" },
  { type: "CATEGORY", short: "電影",   icon: "🎬", color: "#4f46e5", badge: "分類", catIdx: 8 },
  { type: "BUZZ",     short: "搶答",   icon: "⚡", color: "#ef4444", badge: "全場" },
  { type: "ITEM",     short: "道具",   icon: "🎁", color: "#8b5cf6", badge: "抽卡" },
  { type: "CATEGORY", short: "歷史",   icon: "🏛️", color: "#d97706", badge: "分類", catIdx: 4 },
  { type: "SOLO",     short: "獨享",   icon: "🎯", color: "#0ea5e9", badge: "個人" },
  { type: "CHANCE",   short: "命運",   icon: "🎴", color: "#f97316", badge: "事件" },
  { type: "CATEGORY", short: "音樂",   icon: "🎵", color: "#db2777", badge: "分類", catIdx: 7 },
  { type: "BUZZ",     short: "搶答",   icon: "⚡", color: "#ef4444", badge: "全場" },
  { type: "ITEM",     short: "道具",   icon: "🎁", color: "#8b5cf6", badge: "抽卡" },
  { type: "CATEGORY", short: "生活",   icon: "☕", color: "#0284c7", badge: "分類", catIdx: 0 },
  { type: "CATEGORY", short: "地理",   icon: "🌍", color: "#0891b2", badge: "分類", catIdx: 5 },
  { type: "CHANCE",   short: "命運",   icon: "🎴", color: "#f97316", badge: "事件" }
];

// 全部 9 種道具
const ITEMS = {
  double:      { id: "double",      name: "雙倍卡",     icon: "✨", desc: "啟用後，本回合你下一題答對得分 ×2。", mode: "instant" },
  steal:       { id: "steal",       name: "偷分卡",     icon: "🦝", desc: "指定一名對手，偷走 150 分（護盾可擋）。", mode: "target" },
  rob_leader:  { id: "rob_leader",  name: "劫富卡",     icon: "👑", desc: "搶走第一名 200 分（若自己是第一則偷第二名 150 分；護盾可擋）。", mode: "instant" },
  remote_dice: { id: "remote_dice", name: "遙控骰子",   icon: "🎯", desc: "自選骰子點數 1～6 直接前進。", mode: "dice" },
  shield:      { id: "shield",      name: "防護罩",     icon: "🛡️", desc: "套上護盾，擋掉下一次負面道具或扣分命運卡。", mode: "instant" },
  freeze:      { id: "freeze",      name: "凍結卡",     icon: "❄️", desc: "指定一名對手，下一題全場搶答鈕晚 3 秒解鎖（護盾可擋）。", mode: "target" },
  fifty_fifty: { id: "fifty_fifty", name: "刪選項卡",   icon: "✂️", desc: "你下一題作答時自動刪掉 2 個錯誤選項。", mode: "instant" },
  teleport:    { id: "teleport",    name: "傳送卡",     icon: "🌀", desc: "瞬移到棋盤上任意一格並觸發該格效果。", mode: "tile" },
  swap_score:  { id: "swap_score",  name: "分數互換卡", icon: "🔄", desc: "指定一名對手，兩人總分直接互換（護盾可擋）。", mode: "target" }
};
const ITEM_IDS = Object.keys(ITEMS);

const CHANCE_CARDS = [
  { id: "redpacket", icon: "🧧", title: "幸運紅包",   desc: "撿到派對紅包，直接加分！",             delta: "+150 分" },
  { id: "party",     icon: "🎉", title: "全員同樂",   desc: "派對氣氛嗨翻天，全場每人加 50 分！",   delta: "全員 +50 分" },
  { id: "rocket",    icon: "🚀", title: "火箭推進",   desc: "踩到加速墊，往前再衝 3 格！",          delta: "前進 3 格" },
  { id: "banana",    icon: "🍌", title: "踩到香蕉皮", desc: "滑了一跤，往後退 2 格！",              delta: "後退 2 格" },
  { id: "ambush",    icon: "⚡", title: "偷襲第一名", desc: "從領先者身上偷走 100 分！",            delta: "偷取 100 分" },
  { id: "fine",      icon: "💸", title: "意外罰款",   desc: "亂丟派對彩帶被罰款 100 分（護盾可擋）", delta: "-100 分" },
  { id: "freeitem",  icon: "🎁", title: "神秘補給",   desc: "獲得 1 張免費隨機道具卡！",            delta: "道具 +1" }
];

const params = new URLSearchParams(location.search);
const DEBUG = params.get("debug") === "1";

const sb = window.supabase.createClient(SB_URL, SB_KEY, {
  realtime: { params: { eventsPerSecond: 30 } }
});

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const rid = (n) => {
  const a = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let s = "";
  for (let i = 0; i < n; i++) s += a[Math.floor(Math.random() * a.length)];
  return s;
};
const hash = (s) => {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
};
const shuffle = (arr) => {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const randItem = () => ITEM_IDS[Math.floor(Math.random() * ITEM_IDS.length)];

let myId = sessionStorage.getItem("qm3d-id");
if (!myId) {
  myId = Math.random().toString(36).slice(2, 10);
  sessionStorage.setItem("qm3d-id", myId);
}
const myAvatar = AVATARS[hash(myId) % AVATARS.length];

/* ---------- UI 通用 ---------- */
let curScreen = "lobby";
let toastTimer = null;
function toast(msg) {
  const el = $("toast");
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 2600);
}

let board3d = null;
function ensureBoard3D() {
  if (!board3d) {
    board3d = new PartyBoard3D($("board-canvas"), TILES);
  } else {
    board3d.resize();
  }
}

function showScreen(name) {
  ["lobby", "room", "game", "result"].forEach((s) => {
    $("scr-" + s).classList.toggle("hidden", s !== name);
  });
  if (curScreen !== name) window.scrollTo(0, 0);
  curScreen = name;
  if (name === "game") {
    requestAnimationFrame(() => {
      ensureBoard3D();
      board3d.resetCamera();
      if (S) board3d.syncPlayers(S.roster, currentTurnPlayer()?.id);
    });
  }
}

function syncMuteBtn() {
  $("btn-mute").textContent = window.QM_SFX.isMuted() ? "🔇" : "🔊";
}
$("btn-mute").addEventListener("click", () => {
  window.QM_SFX.toggleMute();
  syncMuteBtn();
});
syncMuteBtn();

$("btn-cam-reset").addEventListener("click", () => {
  if (board3d) board3d.resetCamera();
});

/* ---------- 大廳 Presence ---------- */
$("nick").value = localStorage.getItem("qm3d-name") || "";
function myName() { return ($("nick").value || "").trim().slice(0, 10); }
function needName() {
  const n = myName();
  if (!n) {
    $("lobby-err").textContent = "先輸入暱稱，朋友才認得你。";
    $("nick").focus();
    return null;
  }
  localStorage.setItem("qm3d-name", n);
  $("lobby-err").textContent = "";
  return n;
}

let lobbyCh = null;
let lobbyReady = false;
let lastLobbyMeta = "";
let lastLobbyTrack = 0;
let lobbyTrackTimer = null;

function joinLobby() {
  if (lobbyCh) return;
  lobbyReady = false;
  lobbyCh = sb.channel("qm3d-lobby", { config: { presence: { key: myId } } });
  lobbyCh.on("presence", { event: "sync" }, renderRoomList);
  lobbyCh.subscribe((st) => {
    if (st === "SUBSCRIBED") {
      lobbyReady = true;
      $("lobby-status").textContent = "● 即時連線";
      $("lobby-status").classList.add("on");
      publishLobby();
      renderRoomList();
    } else if (st === "CHANNEL_ERROR" || st === "TIMED_OUT") {
      $("lobby-status").textContent = "連線不穩，重試中…";
      $("lobby-status").classList.remove("on");
    }
  });
}

function leaveLobby() {
  if (lobbyCh) {
    sb.removeChannel(lobbyCh);
    lobbyCh = null;
    lobbyReady = false;
  }
}

function publishLobby() {
  if (R && S && S.hostId === myId) {
    if (!lobbyCh) { joinLobby(); return; }
    if (!lobbyReady) return;
    const totalN = S.status === "lobby"
      ? Math.max(1, presentList().length + (S.bots ? S.bots.length : 0))
      : Math.max(1, S.roster.length);
    const meta = { room: R.code, host: myName() || "房主", n: totalN, max: MAX_PLAYERS, status: S.status };
    const key = JSON.stringify(meta);
    if (key === lastLobbyMeta) return;
    const wait = lastLobbyTrack + 7000 - Date.now();
    if (wait > 0) {
      clearTimeout(lobbyTrackTimer);
      lobbyTrackTimer = setTimeout(publishLobby, wait + 50);
      return;
    }
    lastLobbyMeta = key;
    lastLobbyTrack = Date.now();
    lobbyCh.track(meta);
  } else if (lobbyCh && lobbyReady && lastLobbyMeta) {
    clearTimeout(lobbyTrackTimer);
    lastLobbyMeta = "";
    lobbyCh.untrack();
  }
}

function lobbyRooms() {
  if (!lobbyCh) return [];
  const st = lobbyCh.presenceState();
  const seen = {};
  const out = [];
  Object.keys(st).forEach((k) => {
    (st[k] || []).forEach((m) => {
      if (m.room && !seen[m.room]) { seen[m.room] = 1; out.push(m); }
    });
  });
  return out.sort((a, b) => (a.status === "lobby" ? 0 : 1) - (b.status === "lobby" ? 0 : 1) || a.room.localeCompare(b.room));
}

function renderRoomList() {
  const rooms = lobbyRooms();
  if (!rooms.length) {
    $("room-list").innerHTML = '<div class="empty">目前沒有房間，按「開新房間」開第一間吧！</div>';
    return;
  }
  $("room-list").innerHTML = rooms.map((m) => {
    const full = m.n >= (m.max || MAX_PLAYERS);
    const tag = m.status === "lobby"
      ? '<span class="tag wait">等待中</span>'
      : '<span class="tag play">遊戲中</span>';
    return '<button type="button" class="room-item" data-room="' + esc(m.room) + '"' + (full ? " disabled" : "") + '>' +
      '<span class="rc">' + esc(m.room) + '</span>' +
      '<span class="rh">房主：' + esc(m.host || "?") + '</span>' + tag +
      '<span class="rn">' + m.n + "/" + (m.max || MAX_PLAYERS) + "</span></button>";
  }).join("");
  $("room-list").querySelectorAll(".room-item").forEach((b) => {
    b.addEventListener("click", () => {
      if (needName()) enterRoom(b.getAttribute("data-room"), false);
    });
  });
}

/* ---------- 房間連線與狀態 ---------- */
let R = null; // 本地連線
let S = null; // 房主廣播的權威狀態
const L = {
  lastAnimSeq: 0,
  lastBannerSeq: 0,
  lastPhaseKey: "",
  deadline: 0,
  dur: 0,
  openedAt: 0,
  buzzedKey: "",
  lastTickSec: -1,
  modalItemIdx: -1
};

function baseUrl() { return location.origin + location.pathname; }
function roomLink(code) { return baseUrl() + "?room=" + code; }

function freshState() {
  return {
    v: 0,
    hostId: myId,
    status: "lobby", // lobby | playing | result
    settings: { maxRounds: 5, targetScore: 2000 },
    bots: [],        // 等待室中的電腦對手 [{ id, name, av }]
    roster: [],      // 遊戲中玩家 [{ id, name, av, isBot, pos, score, laps, turnsDone, items, shield, doubleNext, fiftyFifty, frozen, right, itemsUsed }]
    turnIdx: 0,
    phase: "turn_ready", // turn_ready | moving | quiz | chance | result
    banner: "",
    bannerSeq: 0,
    animSeq: 0,
    anim: null,
    q: null,
    chance: null,
    usedQs: [],
    endReason: ""
  };
}

function isHost() { return !!(S && S.hostId === myId); }
function presentList() {
  if (!R) return [];
  return Object.keys(R.present)
    .map((k) => R.present[k])
    .sort((a, b) => (a.joinedAt - b.joinedAt) || (a.id < b.id ? -1 : 1));
}
function currentTurnPlayer() {
  if (!S || !S.roster.length) return null;
  return S.roster[S.turnIdx % S.roster.length] || null;
}
function rosterP(id) { return S ? S.roster.find((p) => p.id === id) : null; }
function nameOf(id) {
  const p = rosterP(id) || (R && R.present[id]);
  return p ? p.name : "玩家";
}

function enterRoom(code, asHost) {
  leaveRoom(true);
  const name = myName();
  R = { code, ch: null, present: {}, joinedAt: Date.now(), seenHost: false, asHost, gotState: false, ready: false };
  S = asHost ? freshState() : null;
  if (!asHost) leaveLobby();

  const keep = [];
  if (DEBUG) keep.push("debug=1");
  history.replaceState(null, "", "?room=" + code + (keep.length ? "&" + keep.join("&") : ""));

  const ch = sb.channel("qm3d-room-" + code, {
    config: { presence: { key: myId }, broadcast: { self: false } }
  });
  R.ch = ch;
  ch.on("presence", { event: "sync" }, onPresence);
  ch.on("broadcast", { event: "state" }, (m) => onState(m.payload));
  ch.on("broadcast", { event: "intent" }, (m) => { if (isHost()) onIntent(m.payload); });
  ch.on("broadcast", { event: "hello" }, () => { if (isHost()) pushState(); });

  ch.subscribe((st) => {
    if (!R || R.ch !== ch) return;
    if (st === "SUBSCRIBED") {
      ch.track({ id: myId, name, av: myAvatar, joinedAt: R.joinedAt });
      if (isHost()) {
        pushState();
        publishLobby();
      } else {
        ch.send({ type: "broadcast", event: "hello", payload: { from: myId } });
        setTimeout(() => {
          if (R && R.ch === ch && !R.gotState) {
            const c = R.code;
            leaveRoom();
            toast("找不到房間 " + c + "，可能已經解散了。");
          }
        }, 6500);
      }
    } else if (st === "CHANNEL_ERROR" || st === "TIMED_OUT") {
      toast("連線不穩，重新連線中…");
    }
  });

  $("room-code").textContent = code;
  $("hud-code").textContent = code;
  $("btn-line").href = "https://social-plugins.line.me/lineit/share?url=" + encodeURIComponent(roomLink(code));
  if (navigator.share) $("btn-native-share").classList.remove("hidden");
  showScreen("room");
  render();
}

function leaveRoom(silent) {
  stopHostTimer();
  clearBotTimers();
  if (R && R.ch) {
    try { R.ch.untrack(); } catch (e) {}
    sb.removeChannel(R.ch);
  }
  const wasHost = isHost();
  R = null;
  S = null;
  L.lastAnimSeq = 0;
  L.lastBannerSeq = 0;
  L.lastPhaseKey = "";
  L.modalItemIdx = -1;
  closeItemModal();
  clearTimeout(lobbyTrackTimer);
  if (wasHost && lobbyCh && lobbyReady && lastLobbyMeta) {
    lastLobbyMeta = "";
    lobbyCh.untrack();
  }
  if (!silent) {
    history.replaceState(null, "", location.pathname + (DEBUG ? "?debug=1" : ""));
    showScreen("lobby");
    joinLobby();
    renderRoomList();
  }
}

window.addEventListener("pagehide", () => {
  if (R && R.ch) { try { R.ch.untrack(); } catch (e) {} }
});

function onPresence() {
  if (!R) return;
  const st = R.ch.presenceState();
  const p = {};
  Object.keys(st).forEach((k) => {
    const m = st[k] && st[k][0];
    if (m && m.id) p[m.id] = m;
  });
  const prev = R.present;
  R.present = p;

  if (p[myId]) {
    const order = presentList().map((x) => x.id);
    if (order.indexOf(myId) >= MAX_PLAYERS) {
      leaveRoom();
      toast("房間已滿（最多 " + MAX_PLAYERS + " 人）");
      return;
    }
  }
  if (S && p[S.hostId]) R.seenHost = true;
  if (S && !isHost() && R.seenHost && !p[S.hostId]) migrateHost();
  if (isHost()) hostOnPresence(prev, p);

  Object.keys(p).forEach((id) => {
    if (!prev[id] && id !== myId && R.ready) toast((p[id].name || "玩家") + " 加入了房間");
  });
  Object.keys(prev).forEach((id) => {
    if (!p[id] && id !== myId) toast((prev[id].name || "玩家") + " 離開了房間");
  });
  R.ready = true;
  publishLobby();
  render();
}

function migrateHost() {
  const oldName = nameOf(S.hostId);
  const cand = presentList();
  if (!cand.length) return;
  const next = cand[0].id;
  S.hostId = next;
  R.seenHost = false;
  toast("房主 " + oldName + " 離開了，由 " + (next === myId ? "你" : cand[0].name) + " 接手當房主");
  if (next === myId) {
    if (S.status === "playing") {
      S.roster = S.roster.filter((r) => r.isBot || !!R.present[r.id]);
      if (!S.roster.filter((r) => !r.isBot).length) {
        hostEnd("真人玩家已全部離開，本局結束");
      } else {
        S.turnIdx = S.turnIdx % S.roster.length;
        if (S.phase !== "turn_ready") {
          S.phase = "turn_ready";
          S.q = null;
          S.chance = null;
        }
        pushState();
        scheduleBotTurnIfNeeded();
      }
    } else {
      pushState();
    }
    publishLobby();
  }
}

function onState(ns) {
  if (!R) return;
  if (S && ns.hostId !== S.hostId && R.present[S.hostId] && ns.hostId !== myId && S.hostId === myId) return;
  R.gotState = true;
  S = ns;
  if (S.q && typeof S.q.remain === "number") {
    L.deadline = Date.now() + S.q.remain;
    L.dur = S.q.dur || S.q.remain;
  }
  handleClientEffects();
  render();
}

/* ---------- 房主計時器與狀態廣播 ---------- */
const hostTimer = { id: null, deadline: 0 };
function setHostTimer(ms, fn) {
  stopHostTimer();
  hostTimer.deadline = Date.now() + ms;
  hostTimer.id = setTimeout(() => { hostTimer.id = null; fn(); }, ms);
}
function stopHostTimer() {
  if (hostTimer.id) clearTimeout(hostTimer.id);
  hostTimer.id = null;
}
function hostRemain() { return hostTimer.id ? Math.max(0, hostTimer.deadline - Date.now()) : 0; }

let botTimers = [];
function addBotTimer(ms, fn) {
  const id = setTimeout(() => {
    botTimers = botTimers.filter((x) => x !== id);
    fn();
  }, ms);
  botTimers.push(id);
}
function clearBotTimers() {
  botTimers.forEach((id) => clearTimeout(id));
  botTimers = [];
}

function setBanner(msg) {
  S.banner = msg;
  S.bannerSeq++;
}

function pushState() {
  if (!isHost() || !R) return;
  S.v++;
  if (S.q) S.q.remain = hostRemain();
  const snap = JSON.parse(JSON.stringify(S));
  R.ch.send({ type: "broadcast", event: "state", payload: snap });
  R.gotState = true;
  if (S.q) {
    L.deadline = Date.now() + S.q.remain;
    L.dur = S.q.dur || S.q.remain;
  }
  handleClientEffects();
  render();
  publishLobby();
}

function sendIntent(payload) {
  payload.from = myId;
  if (isHost()) onIntent(payload);
  else if (R && R.ch) R.ch.send({ type: "broadcast", event: "intent", payload });
}

function hostOnPresence(prev, p) {
  if (!S) return;
  if (S.status === "lobby") {
    // 若真人加入導致超過 8 人，自動移除多餘電腦
    const humans = presentList().length;
    while (humans + S.bots.length > MAX_PLAYERS && S.bots.length) S.bots.pop();
    pushState();
    return;
  }
  if (S.status === "playing") {
    const before = S.roster.length;
    const curId = currentTurnPlayer()?.id;
    S.roster = S.roster.filter((r) => r.isBot || !!p[r.id]);
    if (S.roster.length !== before) {
      if (!S.roster.length) {
        hostEnd("所有玩家已離開");
        return;
      }
      const stillHasCur = S.roster.some((r) => r.id === curId);
      S.turnIdx = S.turnIdx % S.roster.length;
      if (!stillHasCur && S.phase === "turn_ready") {
        setBanner("輪到 " + currentTurnPlayer().name + " 擲骰子！");
        pushState();
        scheduleBotTurnIfNeeded();
      } else {
        pushState();
      }
    }
  }
}

/* ---------- 房主遊戲規則引擎 ---------- */
let buzzPending = [];
let buzzWinTimer = null;

function onIntent(m) {
  if (!isHost() || !S) return;
  if (S.status !== "playing") return;
  const p = rosterP(m.from);
  if (!p) return;

  if (m.type === "roll") {
    if (S.phase !== "turn_ready" || currentTurnPlayer()?.id !== m.from) return;
    hostRoll(m.from, null);
  } else if (m.type === "use_item") {
    if (S.phase !== "turn_ready" || currentTurnPlayer()?.id !== m.from) return;
    hostUseItem(m.from, m.idx, m.targetId, m.val);
  } else if (m.type === "buzz") {
    hostBuzz(m.from, m.rt || 9999);
  } else if (m.type === "answer") {
    hostAnswer(m.from, m.opt);
  }
}

function hostStartGame() {
  if (!isHost() || !S) return;
  const humans = presentList();
  const total = humans.length + S.bots.length;
  if (total < 1) {
    toast("至少需要 1 位玩家");
    return;
  }
  stopHostTimer();
  clearBotTimers();
  S.status = "playing";
  S.phase = "turn_ready";
  S.turnIdx = 0;
  S.q = null;
  S.chance = null;
  S.usedQs = [];
  S.endReason = "";
  S.roster = humans.map((h) => ({
    id: h.id, name: h.name, av: h.av, isBot: false,
    pos: 0, score: 0, laps: 0, turnsDone: 0,
    items: [randItem()], shield: false, doubleNext: false, fiftyFifty: false, frozen: false,
    right: 0, itemsUsed: 0
  })).concat(S.bots.map((b) => ({
    id: b.id, name: b.name, av: b.av, isBot: true,
    pos: 0, score: 0, laps: 0, turnsDone: 0,
    items: [randItem()], shield: false, doubleNext: false, fiftyFifty: false, frozen: false,
    right: 0, itemsUsed: 0
  })));
  setBanner("🎉 遊戲開始！輪到 " + S.roster[0].name + " 擲骰子！");
  pushState();
  scheduleBotTurnIfNeeded();
}

function hostRoll(playerId, forcedDice) {
  const p = rosterP(playerId);
  if (!p) return;
  clearBotTimers();
  const dice = (forcedDice >= 1 && forcedDice <= 6) ? forcedDice : (Math.floor(Math.random() * 6) + 1);
  const from = p.pos;
  const rawTo = from + dice;
  const passedStart = rawTo >= 24 && (rawTo % 24) !== 0;
  const landedStart = (rawTo % 24) === 0;
  const to = rawTo % 24;

  S.phase = "moving";
  p.pos = to;
  let bonusText = "";
  if (passedStart) {
    p.score += 200;
    p.laps++;
    bonusText = " 經過起點 +200 分！";
  } else if (landedStart) {
    p.score += 300;
    p.laps++;
    bonusText = " 踩中起點大獎 +300 分！";
  }

  S.animSeq++;
  S.anim = { seq: S.animSeq, type: "roll", playerId: p.id, dice, from, steps: dice, to, lap: passedStart || landedStart };
  setBanner("🎲 " + p.name + " 擲出 " + dice + " 點！" + bonusText);
  pushState();

  const waitMs = 920 + dice * 250 + 250;
  setHostTimer(waitMs, () => {
    if (checkImmediateScoreEnd()) return;
    hostTriggerTile(p.id, to);
  });
}

function hostUseItem(playerId, idx, targetId, val) {
  const p = rosterP(playerId);
  if (!p || idx < 0 || idx >= p.items.length) return;
  const itemId = p.items[idx];
  const item = ITEMS[itemId];
  if (!item) return;

  const opponents = S.roster.filter((r) => r.id !== p.id);

  // 驗證需要目標的道具
  if (item.mode === "target" && !opponents.length) {
    setBanner("沒有其他對手可以使用 " + item.name + "！");
    pushState();
    return;
  }

  // 移除道具
  p.items.splice(idx, 1);
  p.itemsUsed++;

  if (itemId === "double") {
    p.doubleNext = true;
    setBanner("✨ " + p.name + " 啟用【雙倍卡】！下一題答對得分 ×2！");
    pushState();
    return;
  }

  if (itemId === "shield") {
    p.shield = true;
    setBanner("🛡️ " + p.name + " 套上了【防護罩】！");
    pushState();
    return;
  }

  if (itemId === "fifty_fifty") {
    p.fiftyFifty = true;
    setBanner("✂️ " + p.name + " 啟用【刪選項卡】！下一題自動刪去 2 個錯選項！");
    pushState();
    return;
  }

  if (itemId === "steal") {
    const t = rosterP(targetId) || opponents[0];
    if (t.shield) {
      t.shield = false;
      setBanner("🛡️ " + t.name + " 的防護罩擋掉了 " + p.name + " 的偷分卡！");
    } else {
      const amt = Math.min(150, t.score);
      t.score -= amt;
      p.score += amt;
      setBanner("🦝 " + p.name + " 對 " + t.name + " 使用偷分卡，偷走 " + amt + " 分！");
    }
    pushState();
    checkImmediateScoreEnd();
    return;
  }

  if (itemId === "rob_leader") {
    if (!opponents.length) {
      setBanner("👑 沒有其他對手可以劫富！");
      pushState();
      return;
    }
    const sortedAll = S.roster.slice().sort((a, b) => b.score - a.score);
    const iAmLeader = sortedAll[0].id === p.id;
    const sortedOpp = opponents.slice().sort((a, b) => b.score - a.score);
    const t = sortedOpp[0];
    const want = iAmLeader ? 150 : 200;
    if (t.shield) {
      t.shield = false;
      setBanner("🛡️ " + t.name + " 的防護罩擋掉了 " + p.name + " 的劫富卡！");
    } else {
      const amt = Math.min(want, t.score);
      t.score -= amt;
      p.score += amt;
      setBanner("👑 " + p.name + " 使用劫富卡，從 " + t.name + " 搶走 " + amt + " 分！");
    }
    pushState();
    checkImmediateScoreEnd();
    return;
  }

  if (itemId === "freeze") {
    const t = rosterP(targetId) || opponents[0];
    if (t.shield) {
      t.shield = false;
      setBanner("🛡️ " + t.name + " 的防護罩擋掉了 " + p.name + " 的凍結卡！");
    } else {
      t.frozen = true;
      setBanner("❄️ " + p.name + " 凍結了 " + t.name + "！下一題全場搶答將晚 3 秒解鎖！");
    }
    pushState();
    return;
  }

  if (itemId === "swap_score") {
    const t = rosterP(targetId) || opponents[0];
    if (t.shield) {
      t.shield = false;
      setBanner("🛡️ " + t.name + " 的防護罩擋掉了 " + p.name + " 的分數互換卡！");
    } else {
      const tmp = p.score;
      p.score = t.score;
      t.score = tmp;
      setBanner("🔄 " + p.name + " 與 " + t.name + " 互換總分！");
    }
    pushState();
    checkImmediateScoreEnd();
    return;
  }

  if (itemId === "remote_dice") {
    const d = Math.max(1, Math.min(6, Number(val) || 1));
    hostRoll(p.id, d);
    return;
  }

  if (itemId === "teleport") {
    const to = Math.max(0, Math.min(23, Number(val) || 0));
    S.phase = "moving";
    p.pos = to;
    let extra = "";
    if (to === 0) {
      p.score += 300;
      p.laps++;
      extra = " 獲得起點大獎 +300 分！";
    }
    S.animSeq++;
    S.anim = { seq: S.animSeq, type: "teleport", playerId: p.id, to, lap: to === 0 };
    setBanner("🌀 " + p.name + " 瞬移到 #" + to + " " + TILES[to].short + "！" + extra);
    pushState();
    setHostTimer(750, () => {
      if (checkImmediateScoreEnd()) return;
      hostTriggerTile(p.id, to);
    });
  }
}

function hostTriggerTile(playerId, tileIdx) {
  const p = rosterP(playerId);
  const tile = TILES[tileIdx];
  if (!p || !tile) { hostEndTurn(); return; }

  if (tile.type === "START") {
    setBanner("🏁 " + p.name + " 停在起點，歡呼加分完畢！");
    pushState();
    setHostTimer(1200, hostEndTurn);
    return;
  }

  if (tile.type === "ITEM") {
    if (p.items.length < MAX_ITEMS) {
      const newId = randItem();
      p.items.push(newId);
      setBanner("🎁 " + p.name + " 踩到道具格，獲得【" + ITEMS[newId].icon + " " + ITEMS[newId].name + "】！");
    } else {
      p.score += 80;
      setBanner("🎁 " + p.name + " 道具袋滿了，自動轉換成 +80 分獎金！");
    }
    pushState();
    if (checkImmediateScoreEnd()) return;
    setHostTimer(1500, hostEndTurn);
    return;
  }

  if (tile.type === "CHANCE") {
    hostTriggerChance(p);
    return;
  }

  if (tile.type === "SOLO") {
    hostStartQuiz("SOLO", p.id, null, 150);
    return;
  }

  if (tile.type === "CATEGORY") {
    hostStartQuiz("CATEGORY", p.id, tile.catIdx, 180);
    return;
  }

  // BUZZ
  hostStartQuiz("BUZZ", p.id, null, 150);
}

function hostTriggerChance(p) {
  const card = CHANCE_CARDS[Math.floor(Math.random() * CHANCE_CARDS.length)];
  let desc = card.desc;
  let delta = card.delta;
  let moveSteps = 0;

  if (card.id === "redpacket") {
    p.score += 150;
  } else if (card.id === "party") {
    S.roster.forEach((r) => { r.score += 50; });
  } else if (card.id === "rocket") {
    moveSteps = 3;
  } else if (card.id === "banana") {
    moveSteps = -2;
  } else if (card.id === "ambush") {
    const opp = S.roster.filter((r) => r.id !== p.id).sort((a, b) => b.score - a.score);
    if (opp.length) {
      const t = opp[0];
      if (t.shield) {
        t.shield = false;
        desc = t.name + " 的防護罩擋掉了偷襲！";
        delta = "已抵擋 🛡️";
      } else {
        const amt = Math.min(100, t.score);
        t.score -= amt;
        p.score += amt;
        desc = "從 " + t.name + " 身上偷走 " + amt + " 分！";
        delta = "+" + amt + " 分";
      }
    } else {
      p.score += 80;
      desc = "場上沒有其他對手，改送安慰獎 +80 分！";
      delta = "+80 分";
    }
  } else if (card.id === "fine") {
    if (p.shield) {
      p.shield = false;
      desc = p.name + " 的防護罩擋掉了罰款！";
      delta = "護盾抵擋 🛡️";
    } else {
      const loss = Math.min(100, p.score);
      p.score -= loss;
      delta = "-" + loss + " 分";
    }
  } else if (card.id === "freeitem") {
    if (p.items.length < MAX_ITEMS) {
      const ni = randItem();
      p.items.push(ni);
      desc = "獲得【" + ITEMS[ni].icon + " " + ITEMS[ni].name + "】！";
      delta = ITEMS[ni].icon + " " + ITEMS[ni].name;
    } else {
      p.score += 80;
      desc = "道具袋滿了，改拿 +80 分獎金！";
      delta = "+80 分";
    }
  }

  S.phase = "chance";
  S.chance = { icon: card.icon, title: card.title, desc, delta, playerName: p.name };
  setBanner("🎴 " + p.name + " 抽到命運卡【" + card.title + "】！");
  pushState();

  setHostTimer(CHANCE_MS, () => {
    S.chance = null;
    if (checkImmediateScoreEnd()) return;
    if (moveSteps !== 0) {
      const from = p.pos;
      const rawTo = from + moveSteps;
      const passedStart = moveSteps > 0 && rawTo >= 24;
      const to = ((rawTo % 24) + 24) % 24;
      p.pos = to;
      if (passedStart) { p.score += 200; p.laps++; }
      S.phase = "moving";
      S.animSeq++;
      S.anim = { seq: S.animSeq, type: "move", playerId: p.id, from, steps: moveSteps, to, lap: passedStart };
      setBanner((moveSteps > 0 ? "🚀 " : "🍌 ") + p.name + (moveSteps > 0 ? " 前進 " + moveSteps : " 後退 " + Math.abs(moveSteps)) + " 格！" + (passedStart ? " 經過起點 +200 分！" : ""));
      pushState();
      setHostTimer(Math.abs(moveSteps) * 260 + 500, () => {
        if (checkImmediateScoreEnd()) return;
        hostEndTurn();
      });
    } else {
      hostEndTurn();
    }
  });
}

/* ---------- 題目抽取與搶答流程 ---------- */
function pickQuestionIdx(catIdx) {
  const used = new Set(S.usedQs);
  let pool = [];
  for (let i = 0; i < QUESTIONS.length; i++) {
    if (catIdx != null && QUESTIONS[i][0] !== catIdx) continue;
    if (!used.has(i)) pool.push(i);
  }
  if (!pool.length) {
    S.usedQs = [];
    for (let i = 0; i < QUESTIONS.length; i++) {
      if (catIdx == null || QUESTIONS[i][0] === catIdx) pool.push(i);
    }
  }
  const idx = pool[Math.floor(Math.random() * pool.length)];
  S.usedQs.push(idx);
  return idx;
}

function hostStartQuiz(mode, activePlayerId, catIdx, basePts) {
  const idx = pickQuestionIdx(catIdx);
  const perm = shuffle([0, 1, 2, 3]);
  const frozenIds = [];
  if (mode !== "SOLO") {
    S.roster.forEach((r) => {
      if (r.frozen) { frozenIds.push(r.id); r.frozen = false; }
    });
  }

  S.phase = "quiz";
  S.q = {
    seq: (S.v || 0) + 1,
    mode, // BUZZ | SOLO | CATEGORY
    catIdx,
    idx,
    perm,
    basePts,
    phase: mode === "SOLO" ? "answer" : "buzz", // buzz | answer | reveal
    answering: mode === "SOLO" ? activePlayerId : null,
    locked: [],
    frozenIds,
    eliminated: [],
    chosenOpt: -1,
    winnerId: null,
    pointsAwarded: 0,
    dur: mode === "SOLO" ? SOLO_MS : BUZZ_MS,
    remain: mode === "SOLO" ? SOLO_MS : BUZZ_MS,
    round: 1
  };

  if (mode === "SOLO") {
    applyFiftyFiftyIfArmed(activePlayerId);
    setBanner("🎯 " + nameOf(activePlayerId) + " 個人獨享題！");
    setHostTimer(SOLO_MS, () => hostAnswer(activePlayerId, -1));
    pushState();
    scheduleBotAnswerIfNeeded(activePlayerId);
  } else {
    buzzPending = [];
    if (buzzWinTimer) { clearTimeout(buzzWinTimer); buzzWinTimer = null; }
    const label = mode === "CATEGORY" ? CATS[catIdx].name + "主題搶答！" : "全場搶答！";
    setBanner("⚡ " + label);
    setHostTimer(BUZZ_MS, hostBuzzTimeout);
    pushState();
    scheduleBotBuzzes();
  }
}

function applyFiftyFiftyIfArmed(playerId) {
  const p = rosterP(playerId);
  if (!p || !p.fiftyFifty || !S.q) return;
  p.fiftyFifty = false;
  const wrongIndices = [0, 1, 2, 3].filter((i) => S.q.perm[i] !== 0);
  S.q.eliminated = shuffle(wrongIndices).slice(0, 2);
}

function hostBuzz(playerId, rt) {
  const q = S.q;
  if (!q || q.phase !== "buzz") return;
  if (q.locked.includes(playerId)) return;
  if (buzzPending.some((b) => b.id === playerId)) return;
  buzzPending.push({ id: playerId, rt: Math.max(0, Number(rt) || 9999) });
  if (!buzzWinTimer) {
    buzzWinTimer = setTimeout(() => {
      buzzWinTimer = null;
      if (!S || !S.q || S.q.phase !== "buzz" || !buzzPending.length) return;
      buzzPending.sort((a, b) => a.rt - b.rt);
      const winner = buzzPending[0];
      buzzPending = [];
      clearBotTimers();
      stopHostTimer();
      S.q.phase = "answer";
      S.q.answering = winner.id;
      S.q.eliminated = [];
      S.q.dur = ANS_MS;
      S.q.remain = ANS_MS;
      applyFiftyFiftyIfArmed(winner.id);
      setBanner("⚡ " + nameOf(winner.id) + " 搶答成功！請作答！");
      setHostTimer(ANS_MS, () => hostAnswer(winner.id, -1));
      pushState();
      scheduleBotAnswerIfNeeded(winner.id);
    }, BUZZ_WINDOW);
  }
}

function hostBuzzTimeout() {
  if (!S || !S.q || S.q.phase !== "buzz") return;
  clearBotTimers();
  S.q.phase = "reveal";
  S.q.winnerId = null;
  S.q.pointsAwarded = 0;
  S.q.dur = REVEAL_MS;
  S.q.remain = REVEAL_MS;
  setBanner("⏰ 沒有人搶答，公佈答案！");
  setHostTimer(REVEAL_MS, finishQuiz);
  pushState();
}

function hostAnswer(playerId, opt) {
  const q = S.q;
  if (!q || q.phase !== "answer" || q.answering !== playerId) return;
  stopHostTimer();
  clearBotTimers();
  const p = rosterP(playerId);
  const correct = opt >= 0 && opt < 4 && q.perm[opt] === 0;
  q.chosenOpt = opt;

  if (correct && p) {
    let pts = q.basePts;
    let doubled = false;
    if (p.doubleNext) {
      pts *= 2;
      p.doubleNext = false;
      doubled = true;
    }
    p.score += pts;
    p.right++;
    q.phase = "reveal";
    q.winnerId = p.id;
    q.pointsAwarded = pts;
    q.dur = REVEAL_MS;
    q.remain = REVEAL_MS;
    setBanner("🎉 " + p.name + " 答對了！+" + pts + " 分" + (doubled ? "（雙倍卡 ×2！）" : "！"));
    setHostTimer(REVEAL_MS, finishQuiz);
    pushState();
    return;
  }

  // 答錯或超時
  if (q.mode === "SOLO") {
    q.phase = "reveal";
    q.winnerId = null;
    q.pointsAwarded = 0;
    q.dur = REVEAL_MS;
    q.remain = REVEAL_MS;
    setBanner("❌ " + nameOf(playerId) + (opt < 0 ? " 作答超時！" : " 答錯了！"));
    setHostTimer(REVEAL_MS, finishQuiz);
    pushState();
    return;
  }

  // 全場搶答：鎖定此玩家，還有其他人沒鎖定就重新開放搶答
  if (!q.locked.includes(playerId)) q.locked.push(playerId);
  const remaining = S.roster.filter((r) => !q.locked.includes(r.id));
  if (!remaining.length) {
    q.phase = "reveal";
    q.winnerId = null;
    q.pointsAwarded = 0;
    q.dur = REVEAL_MS;
    q.remain = REVEAL_MS;
    setBanner("❌ 全部答錯，公佈正解！");
    setHostTimer(REVEAL_MS, finishQuiz);
    pushState();
  } else {
    q.phase = "buzz";
    q.answering = null;
    q.chosenOpt = -1;
    q.eliminated = [];
    q.round++;
    q.dur = BUZZ_MS;
    q.remain = BUZZ_MS;
    buzzPending = [];
    setBanner("❌ " + nameOf(playerId) + (opt < 0 ? " 超時！" : " 答錯！") + "重新開放搶答！");
    setHostTimer(BUZZ_MS, hostBuzzTimeout);
    pushState();
    scheduleBotBuzzes();
  }
}

function finishQuiz() {
  if (!S) return;
  S.q = null;
  if (checkImmediateScoreEnd()) return;
  hostEndTurn();
}

function checkImmediateScoreEnd() {
  const target = S.settings.targetScore;
  if (target > 0) {
    const reached = S.roster.find((r) => r.score >= target);
    if (reached) {
      hostEnd("🏆 " + reached.name + " 率先達到目標分數 " + target.toLocaleString() + " 分！");
      return true;
    }
  }
  return false;
}

function hostEndTurn() {
  if (!S || S.status !== "playing") return;
  const cur = currentTurnPlayer();
  if (cur) {
    cur.turnsDone++;
    cur.doubleNext = false;
  }
  if (checkImmediateScoreEnd()) return;

  const maxR = S.settings.maxRounds;
  if (maxR > 0 && S.roster.every((r) => r.turnsDone >= maxR)) {
    hostEnd("🏁 全員完成 " + maxR + " 輪，最終結算！");
    return;
  }

  S.turnIdx = (S.turnIdx + 1) % S.roster.length;
  S.phase = "turn_ready";
  S.q = null;
  S.chance = null;
  const next = currentTurnPlayer();
  setBanner("🎲 輪到 " + next.name + " 擲骰子！");
  pushState();
  scheduleBotTurnIfNeeded();
}

function hostEnd(reason) {
  stopHostTimer();
  clearBotTimers();
  S.status = "result";
  S.phase = "result";
  S.q = null;
  S.chance = null;
  S.endReason = reason || "本局結束";
  pushState();
}

/* ---------- 電腦對手 AI ---------- */
function scheduleBotTurnIfNeeded() {
  if (!isHost() || !S || S.status !== "playing" || S.phase !== "turn_ready") return;
  const cur = currentTurnPlayer();
  if (!cur || !cur.isBot) return;

  addBotTimer(950, () => {
    if (!S || S.status !== "playing" || S.phase !== "turn_ready" || currentTurnPlayer()?.id !== cur.id) return;
    // 電腦有 35% 機率先用一張實用道具
    if (cur.items.length && Math.random() < 0.35) {
      const idx = 0;
      const iid = cur.items[idx];
      const opp = S.roster.filter((r) => r.id !== cur.id).sort((a, b) => b.score - a.score);
      if (iid === "remote_dice") {
        hostUseItem(cur.id, idx, null, Math.floor(Math.random() * 6) + 1);
        return;