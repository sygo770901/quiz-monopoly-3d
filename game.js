import { PartyBoard3D, PAWN_SHAPES, PAWN_COLORS, resolvePawnShape, preloadBoardModels } from "./board3d.js?v=47";

/* =========================================================
   動物大富翁問答派對 — 完整多人連線與遊戲主引擎
   Supabase Realtime (Broadcast + Presence，房主為權威裁判)
   ========================================================= */

const SB_URL = "https://fulzguhwckqbiitffbbo.supabase.co";
const SB_KEY = "sb_publishable_Fl_QfdMozc-6EYZFLEOJkA_1mO_bSdl";
const MAX_PLAYERS = 12;
const MONKEY_MAX_USES = 3;
const MONKEY_PICK_MS = 5000;
const MAX_ITEMS = 3;
const BUZZ_MS = 10000;
const ANS_MS = 10000;
const SOLO_MS = 15000;
const REVEAL_MS = 2800;
const CHANCE_MS = 2800;
const BUZZ_WINDOW = 280;
const DUEL_SETUP_MS = 12000;
const DUEL_BET_MS = 5000;
const BOMB_MS = 6000;
const BOMB_MAX_PASSES = 12;
const BOMB_BOOM_MS = 3500;
const BOMB_PASS_MS = 1200; // 答對後顯示傳棒提示的時間
const MINE_BLAST_MS = 2200; // 踩到地雷後，爆炸提示停留多久才繼續結算原本那格 // 爆炸結果停留時間（原本 2500，拉長讓大家看清楚扣分）
const EMOTE_COOLDOWN_MS = 2000;
const CAT_PICK_MS = 6000;
const SHIELD_COUNTER_MS = 4500;
const FEVER_ANNOUNCE_MS = 5800;
const HECKLE_COOLDOWN_MS = 2500;
const TRUST_PICK_MS = 8000;
const TRUST_QUIZ_MS = 12000;
const TRUST_QUIZ_REVEAL_MS = 2400;
const TRUST_SPLIT_MS = 8000;
const TRUST_REVEAL_MS = 3600;
const TRUST_PRIZE_ONE = 300;
const TRUST_PRIZE_BOTH = 400;
const BLINDBOX_INTRO_MS = 1000;
const BLINDBOX_BID_MS = 5000;
const BLINDBOX_PASS_MS = 2200;
const BLINDBOX_OPEN_MS = 2800;
const BLINDBOX_STEP = 50;
const MINORITY_INTRO_MS = 1000;
const MINORITY_VOTE_MS = 5000;
const MINORITY_REVEAL_MS = 3000;
const MINORITY_WIN_PTS = 150;
const MINORITY_DUEL_PTS = 80;
const SLOT_SHOWCASE_MS = 900;
const SLOT_READY_MS = 8000;
const SLOT_BOT_MS = 1000;
const SLOT_SPIN_MS = 2500;
const SLOT_RESULT_MS = 1800;
const SLOT_EXIT_MS = 600;
const SLOT_SYMBOLS = ["diamond", "coin", "gift", "bomb", "star"];
const SLOT_NON_BOMB = ["diamond", "coin", "gift", "star"];
const SLOT_ICON = { diamond: "💎", coin: "🪙", gift: "🎁", bomb: "💣", star: "⭐" };
const CAT_ICONS = ["🏠", "🎮", "🎌", "🔬", "🏛️", "🌍", "⚽", "🎵", "🎬"];

const HECKLES = [
  { id: "tomato",   icon: "🍅", label: "丟番茄", text: "丟了一顆番茄！" },
  { id: "firework", icon: "🎉", label: "放煙火", text: "放了一發煙火！" },
  { id: "eyes",     icon: "👀", label: "盯著你", text: "正在盯著你看！" }
];
const HECKLE_BY_ID = Object.fromEntries(HECKLES.map((h) => [h.id, h]));

const EMOTES = [
  { id: "ez",    icon: "😎", text: "太簡單" },
  { id: "lol",   icon: "😂", text: "笑死" },
  { id: "omg",   icon: "😱", text: "慘了" },
  { id: "bring", icon: "🔥", text: "來啊" },
  { id: "clap",  icon: "👏", text: "好強" },
  { id: "cry",   icon: "😭", text: "還我分數" }
];
const EMOTE_BY_ID = Object.fromEntries(EMOTES.map((e) => [e.id, e]));

const AVATARS = ["🦊", "🐧", "🐱", "🐶", "🐼", "🐰", "🐻‍❄️", "🐷", "🦁", "🐥", "🐵", "🐘"];
const COLORS = PAWN_COLORS.map((c) => c.hex);
const SHAPE_BY_ID = Object.fromEntries(PAWN_SHAPES.map((s) => [s.id, s]));
const COLOR_BY_ID = Object.fromEntries(PAWN_COLORS.map((c) => [c.id, c]));
function shapeOf(id) { return SHAPE_BY_ID[resolvePawnShape(id)] || PAWN_SHAPES[0]; }

/* ---------- v29: 動物角色被動技能（全自動觸發，房主結算） ---------- */
const CHAR_SKILLS = {
  cat:     { name: "靈巧閃避", desc: "踩到地雷、盲盒陷阱或聖誕炸彈時，扣分減半。" },
  dog:     { name: "尋寶嗅覺", desc: "每次踩到紅利格，額外多撿 +40 分。" },
  penguin: { name: "雪地快手", desc: "全場搶答或隨機分類搶贏並答對時，額外 +30 分。" },
  polar:   { name: "厚皮護體", desc: "開局自帶 1 張護盾，免費擋掉第一次偷分或劫富。" },
  bunny:   { name: "幸運彈跳", desc: "棋盤擲骰擲出 6 點時，額外 +60 分。" },
  fox:     { name: "狡猾老千", desc: "用偷分卡或劫富卡成功時，額外多撈 +40 分。" },
  pig:     { name: "存錢撲滿", desc: "每次經過起點拉霸，不管結果好壞都保底多領 +50 分。" },
  panda:    { name: "沉穩連勝", desc: "連對 2 題以上開始，之後每連對一題額外 +25 分。" },
  lion:     { name: "百獸之王", desc: "贏得 1v1 單挑時，額外 +60 分。" },
  chick:    { name: "再接再厲", desc: "答錯後，下一次答對題目額外 +50 分（答對一次後重置）。" },
  monkey:   { name: "盪來盪去", desc: "棋盤擲骰後，可選擇多走 1 格、少走 1 格或照走（每局最多 3 次）。" },
  elephant: { name: "長鼻超車", desc: "自己在棋盤上往前移動時，每超過一位玩家（不含停在同格）+20 分。" }
};
function skillsOn() { return !S || S.skillsEnabled !== false; }
function skillOf(p) {
  if (!p || !skillsOn()) return null;
  const id = resolvePawnShape(p.shape);
  return CHAR_SKILLS[id] ? id : null;
}
function hasSkill(p, id) { return skillOf(p) === id; }
function markChickWrong(p) {
  if (p && hasSkill(p, "chick")) p.chickRetry = true;
}
function claimChickRight(p) {
  if (p && hasSkill(p, "chick") && p.chickRetry) {
    p.chickRetry = false;
    p.score += 50;
    return 50;
  }
  return 0;
}
function skillLine(shapeId) {
  const id = resolvePawnShape(shapeId);
  const sk = CHAR_SKILLS[id];
  const sh = shapeOf(id);
  return sk ? (sh.icon + " " + sk.name + "：" + sk.desc) : "";
}
// 觸發提示：附加在同步的事件條上，所有玩家都看得到
// 只在標點後換行，避免手機上把詞拆成兩半
function skillLineHtml(shapeId) {
  return esc(skillLine(shapeId)).split(/(?<=[：，、])/).filter(Boolean).map((seg) => '<span class="sk-seg">' + seg + "</span>").join("<wbr>");
}
function skillNote(p, detail) {
  const id = skillOf(p);
  if (!id) return "";
  const sk = CHAR_SKILLS[id];
  return shapeOf(id).icon + " " + p.name + "發動【" + sk.name + "】，" + detail;
}
function appendSkillNote(note, opts) {
  if (!note) return;
  S.banner = (S.banner ? S.banner + "｜" : "") + note;
  if (opts && opts.inlineOnly) return;
  S.skillFxSeq = (S.skillFxSeq || 0) + 1;
  S.lastSkillFx = { seq: S.skillFxSeq, text: note };
}
function preferredShapeId() {
  try { return resolvePawnShape(localStorage.getItem("qm3d-shape") || PAWN_SHAPES[0].id); }
  catch (e) { return PAWN_SHAPES[0].id; }
}
function colorOf(id) { return COLOR_BY_ID[id] || PAWN_COLORS[0]; }
const BOT_POOL = [
  { name: "小狐狸", av: "🦊" },
  { name: "企鵝君", av: "🐧" },
  { name: "貓咪隊長", av: "🐱" },
  { name: "柴犬博士", av: "🐶" },
  { name: "熊貓俠", av: "🐼" },
  { name: "兔子糖", av: "🐰" },
  { name: "北極熊", av: "🐻‍❄️" },
  { name: "小豬仔", av: "🐷" },
  { name: "小獅子", av: "🦁" },
  { name: "小雞仔", av: "🐥" },
  { name: "頑皮猴", av: "🐵" },
  { name: "大象伯", av: "🐘" }
];

const TW_FUN_QUESTIONS = Array.isArray(window.TW_FUN_BANK) ? window.TW_FUN_BANK : [];
const TW_QUESTIONS = (window.TW_BANK && window.TW_BANK.qs) ? window.TW_BANK.qs : [];
const BANK_QUESTIONS = (window.BANK && window.BANK.qs) ? window.BANK.qs : [];
const TW_FUN_LEN = TW_FUN_QUESTIONS.length;
const TW_LEN = TW_QUESTIONS.length;
const EASY_BANK_LEN = BANK_QUESTIONS.reduce((n, q) => n + (q && q[1] === 0 ? 1 : 0), 0);
const TW_FUN_START = 0;
const TW_START = TW_FUN_LEN;
const BANK_START = TW_FUN_LEN + TW_LEN;
const QUESTIONS = TW_FUN_QUESTIONS.concat(TW_QUESTIONS).concat(BANK_QUESTIONS);
const MINORITY_QUESTIONS = Array.isArray(window.MINORITY_QUESTIONS) ? window.MINORITY_QUESTIONS : [];
const CATS = window.CATS;
const DIFF_META = {
  easy: { label: "輕鬆派對", desc: "台灣日常派對題庫 3,000 題" },
  mix:  { label: "綜合混搭", desc: "台灣派對題＋精選簡單題" },
  hard: { label: "硬核挑戰", desc: "完整 3,000 題百科題庫" }
};
const QUIZ_MODE_META = {
  mix: { label: "綜合＋台灣趣味優先", desc: "台灣趣味題優先，並搭配經典台灣題庫" },
  tw_fun: { label: "台灣趣味專場", desc: "只抽 1,500 題台灣趣味題" },
  classic: { label: "經典原題庫", desc: "維持原本台灣題庫＋百科題庫" }
};
const TW_FUN_PACKS = window.TW_FUN_PACKS || {
  meme: { id: "meme", label: "台灣迷因梗", emoji: "🤣" },
  food: { id: "food", label: "夜市美食冷知識", emoji: "🧋" },
  retro: { id: "retro", label: "台灣懷舊回憶殺", emoji: "📺" }
};

// 40 格經典大富翁規模派對棋盤（每邊 10 格，角落：0/10/20/30）
const TILES = [
  // Side 0: #0..#9
  { type: "START",     short: "起點",     icon: "🏁", color: "#f59e0b", badge: "🎰拉霸" },
  { type: "MINIGAME",  short: "小遊戲",   icon: "🎪", color: "#ec4899", badge: "9合1" },
  { type: "ITEM",      short: "道具",     icon: "🎁", color: "#8b5cf6", badge: "抽卡" },
  { type: "CATEGORY",  short: "隨機分類", icon: "🎲", color: "#7c3aed", badge: "抽分類" },
  { type: "SOLO",      short: "獨享",     icon: "🎯", color: "#0ea5e9", badge: "個人" },
  { type: "CHANCE",    short: "命運",     icon: "🎴", color: "#f97316", badge: "事件" },
  { type: "DUEL",      short: "單挑PK",   icon: "⚔️", color: "#e11d48", badge: "1v1" },
  { type: "MINIGAME",  short: "小遊戲",   icon: "🎪", color: "#ec4899", badge: "9合1" },
  { type: "MINE_TILE", short: "佈雷站",   icon: "💥", color: "#475569", badge: "埋雷" },
  { type: "CATEGORY",  short: "隨機分類", icon: "🎲", color: "#ec4899", badge: "抽分類" },
  // Side 1: #10..#19
  { type: "ITEM",      short: "補給站",   icon: "🎁", color: "#7c3aed", badge: "角落" },
  { type: "CHANCE",    short: "命運",     icon: "🎴", color: "#f97316", badge: "事件" },
  { type: "CATEGORY",  short: "隨機分類", icon: "🎲", color: "#4f46e5", badge: "抽分類" },
  { type: "BOMB",      short: "炸彈接力", icon: "💣", color: "#dc2626", badge: "6秒" },
  { type: "TRUST",     short: "信任大考驗", icon: "🤝", color: "#0d9488", badge: "合作" },
  { type: "MINIGAME",  short: "小遊戲",   icon: "🎪", color: "#ec4899", badge: "9合1" },
  { type: "DUEL",      short: "單挑PK",   icon: "⚔️", color: "#e11d48", badge: "1v1" },
  { type: "SOLO",      short: "獨享",     icon: "🎯", color: "#0ea5e9", badge: "個人" },
  { type: "BONUS",     short: "紅利",     icon: "💰", color: "#eab308", badge: "+120" },
  { type: "ITEM",      short: "道具",     icon: "🎁", color: "#8b5cf6", badge: "抽卡" },
  // Side 2: #20..#29
  { type: "MINIGAME",  short: "小遊戲",   icon: "🎪", color: "#db2777", badge: "9合1" },
  { type: "CATEGORY",  short: "隨機分類", icon: "🎲", color: "#d97706", badge: "抽分類" },
  { type: "CHANCE",    short: "命運",     icon: "🎴", color: "#f97316", badge: "事件" },
  { type: "SOLO",      short: "獨享",     icon: "🎯", color: "#0ea5e9", badge: "個人" },
  { type: "BOMB",      short: "炸彈接力", icon: "💣", color: "#dc2626", badge: "6秒" },
  { type: "ITEM",      short: "道具",     icon: "🎁", color: "#8b5cf6", badge: "抽卡" },
  { type: "DUEL",      short: "單挑PK",   icon: "⚔️", color: "#e11d48", badge: "1v1" },
  { type: "CATEGORY",  short: "隨機分類", icon: "🎲", color: "#0284c7", badge: "抽分類" },
  { type: "MINE_TILE", short: "佈雷站",   icon: "💥", color: "#475569", badge: "埋雷" },
  { type: "TRUST",     short: "信任大考驗", icon: "🤝", color: "#0d9488", badge: "合作" },
  // Side 3: #30..#39
  { type: "CHANCE",    short: "命運路口", icon: "🎴", color: "#ea580c", badge: "角落" },
  { type: "CATEGORY",  short: "隨機分類", icon: "🎲", color: "#0891b2", badge: "抽分類" },
  { type: "ITEM",      short: "道具",     icon: "🎁", color: "#8b5cf6", badge: "抽卡" },
  { type: "SOLO",      short: "獨享",     icon: "🎯", color: "#0ea5e9", badge: "個人" },
  { type: "BOMB",      short: "炸彈接力", icon: "💣", color: "#dc2626", badge: "6秒" },
  { type: "MINIGAME",  short: "小遊戲",   icon: "🎪", color: "#ec4899", badge: "9合1" },
  { type: "DUEL",      short: "單挑PK",   icon: "⚔️", color: "#e11d48", badge: "1v1" },
  { type: "TRUST",     short: "信任大考驗", icon: "🤝", color: "#0d9488", badge: "合作" },
  { type: "BONUS",     short: "紅利",     icon: "💰", color: "#eab308", badge: "+120" },
  { type: "CHANCE",    short: "命運",     icon: "🎴", color: "#f97316", badge: "事件" }
];

// 一般道具 + 盲盒限定神級道具
const ITEMS = {
  double:      { id: "double",      name: "雙倍卡",     icon: "✨", desc: "啟用後，本回合你下一題答對得分 ×2。", mode: "instant" },
  steal:       { id: "steal",       name: "偷分卡",     icon: "🦝", desc: "指定一名對手，偷走 150 分（護盾可擋）。", mode: "target" },
  rob_leader:  { id: "rob_leader",  name: "劫富卡",     icon: "👑", desc: "搶走第一名 200 分（若自己是第一則偷第二名 150 分；護盾可擋）。", mode: "instant" },
  remote_dice: { id: "remote_dice", name: "遙控骰子",   icon: "🎯", desc: "自選骰子點數 1～6 直接前進。", mode: "dice" },
  shield:      { id: "shield",      name: "防護罩",     icon: "🛡️", desc: "套上護盾，擋掉下一次負面道具、地雷、炸彈或扣分命運卡。", mode: "instant" },
  freeze:      { id: "freeze",      name: "凍結卡",     icon: "❄️", desc: "指定一名對手，下一題全場搶答鈕晚 3 秒解鎖（護盾可擋）。", mode: "target" },
  fifty_fifty: { id: "fifty_fifty", name: "刪選項卡",   icon: "✂️", desc: "你下一題作答時自動刪掉 2 個錯誤選項。", mode: "instant" },
  teleport:    { id: "teleport",    name: "傳送卡",     icon: "🌀", desc: "隨機傳送到棋盤上另一個格子並觸發效果。", mode: "random_teleport" },
  swap_score:  { id: "swap_score",  name: "分數互換卡", icon: "🔄", desc: "指定一名對手，兩人總分直接互換（護盾可擋）。", mode: "target" },
  landmine:    { id: "landmine",    name: "地雷卡",     icon: "💣", desc: "在目前格子埋下一顆 3D 地雷，之後踩到的人扣 150 分（起點或已有地雷不可埋）。", mode: "instant" },
  assign_cat:  { id: "assign_cat",  name: "指定出題卡", icon: "🎯", desc: "指定一名對手與題目類別，他下一題必考該類別（護盾可擋）。", mode: "target_cat" },
  heist_top:   { id: "heist_top",   name: "財神劫富",   icon: "👑", desc: "盲盒限定！自動鎖定目前積分第一名（若自己是第一則鎖定第二名），立刻吸取對方 150 分（護盾可擋）。", mode: "instant", blindBoxOnly: true },
  golden_double:{ id: "golden_double", name: "黃金倍增券", icon: "⚡", desc: "盲盒限定！發動後，你下一次答題得分（含連勝加成）直接 ×2，並額外獲得 +100 分幸運紅包。", mode: "instant", blindBoxOnly: true }
};
const ITEM_IDS = Object.keys(ITEMS);
const NORMAL_ITEM_IDS = ITEM_IDS.filter((id) => !ITEMS[id].blindBoxOnly);
const BLINDBOX_ITEM_IDS = ITEM_IDS.filter((id) => ITEMS[id].blindBoxOnly);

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
const randItem = () => NORMAL_ITEM_IDS[Math.floor(Math.random() * NORMAL_ITEM_IDS.length)];

/* ---------- v27 尾盤逆轉：🔥 最後衝刺 ×1.5 ＋ 🎁 落後者逆轉補給 ---------- */
const LAST_SPRINT_RATIO = 0.75;
const LAST_SPRINT_MULT = 1.5;
const LAST_SPRINT_ANNOUNCE_MS = 4200;
const UNDERDOG_GAP = 300;
const UNDERDOG_COMEBACK_RATE = 0.72; // 逆轉補給時，抽到翻盤型道具的總機率
const COMEBACK_ITEM_IDS = ["double", "rob_leader", "swap_score", "steal"]; // 雙倍卡、劫富卡、分數互換卡、偷分卡

// 最後衝刺期間，正向得分 ×1.5（房主計算一次，結果同步給所有人）
function sprintBoost(pts) {
  if (!S || !S.lastSprintActive || !(pts > 0)) return pts;
  return Math.round(pts * LAST_SPRINT_MULT);
}
function sprintTag() {
  return S && S.lastSprintActive ? "🔥×1.5" : "";
}
function maybeStartLastSprint() {
  if (!S || S.status !== "playing" || S.lastSprintActive) return;
  const target = S.settings && S.settings.targetScore;
  if (!(target > 0)) return;
  const need = Math.ceil(target * LAST_SPRINT_RATIO);
  if (!S.roster.some((r) => r.score >= need)) return;
  S.lastSprintActive = true;
  S.lastSprintSeq = (S.lastSprintSeq || 0) + 1;
}

// 後半段排名（依分數由高到低，名次 index >= floor(N/2)）且落後榜首 >= 300 分
function isUnderdog(p) {
  if (!S || !p || !S.roster || S.roster.length < 2) return false;
  const sorted = S.roster.slice().sort((a, b) => b.score - a.score);
  const idx = sorted.findIndex((r) => r.id === p.id);
  if (idx < Math.floor(sorted.length / 2)) return false;
  return sorted[0].score - p.score >= UNDERDOG_GAP;
}
function drawItemFor(p) {
  const underdog = isUnderdog(p);
  let id;
  if (!underdog) {
    id = randItem();
  } else if (Math.random() < UNDERDOG_COMEBACK_RATE) {
    id = COMEBACK_ITEM_IDS[Math.floor(Math.random() * COMEBACK_ITEM_IDS.length)];
  } else {
    const others = NORMAL_ITEM_IDS.filter((x) => !COMEBACK_ITEM_IDS.includes(x));
    id = others[Math.floor(Math.random() * others.length)];
  }
  if (underdog) {
    S.underdogSupplySeq = (S.underdogSupplySeq || 0) + 1;
    S.lastUnderdogSupply = { seq: S.underdogSupplySeq, playerId: p.id, itemId: id, isUnderdogSupply: true };
  }
  return { id, underdog };
}
function underdogLabel(id) {
  return "🎁 逆轉補給！抽到【" + ITEMS[id].icon + " " + ITEMS[id].name + "】";
}

let appliedPrefShape = false;
let myId = sessionStorage.getItem("qm3d-id");
// v34：重新整理頁面時，如果網址房號和保存的連線紀錄相同，就沿用原本的角色 id
const V34_SESSION_KEY = "qm3d-session-v1";
const V34_SESSION_TTL = 2 * 60 * 60 * 1000;
function v34LoadSession() {
  try {
    const raw = localStorage.getItem(V34_SESSION_KEY);
    if (!raw) return null;
    const o = JSON.parse(raw);
    if (!o || !o.roomCode || !o.playerId || !o.savedAt) return null;
    if (Date.now() - Number(o.savedAt) > V34_SESSION_TTL) { localStorage.removeItem(V34_SESSION_KEY); return null; }
    return o;
  } catch (e) { return null; }
}
let v34ResumeSession = null;
try {
  const rp = (new URLSearchParams(location.search).get("room") || "").trim().toUpperCase();
  const sv = v34LoadSession();
  if (rp && sv && String(sv.roomCode).toUpperCase() === rp) {
    v34ResumeSession = sv;
    myId = sv.playerId;
    sessionStorage.setItem("qm3d-id", myId);
  }
} catch (e) {}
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
function syncFollowBtn() {
  const btn = $("btn-cam-follow");
  if (!btn || !board3d) return;
  // 按鈕代表「模式」：跟隨模式（即使暫時被手動拖曳暫停）顯示跟隨，全景模式顯示全景
  const followMode = !!board3d.getCameraState().followActive;
  btn.textContent = followMode ? "🎥 跟隨" : "🗺️ 全景";
  btn.classList.toggle("active", followMode);
}

function ensureBoard3D() {
  if (!board3d) {
    board3d = new PartyBoard3D($("board-canvas"), TILES, { onFollowChange: syncFollowBtn });
    if (typeof v34BindBoardTaps === "function") v34BindBoardTaps();
  } else {
    board3d.resize();
  }
  syncFollowBtn();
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
      if (S) board3d.syncPlayers(S.roster, currentTurnPlayer()?.id, followTurnKey());
      board3d.setFollowMode(true, true);
      syncFollowBtn();
    });
  }
}

function syncMuteBtn() {
  const a = window.QM_SFX.getAudioSettings ? window.QM_SFX.getAudioSettings() : null;
  let icon = window.QM_SFX.isMuted() ? "🔇" : "🔊";
  if (a && icon !== "🔇") {
    const bgmOff = !a.bgmOn || a.bgmVol === 0;
    const sfxOff = !a.sfxOn || a.sfxVol === 0;
    if (bgmOff || sfxOff || a.bgmVol < 50 || a.sfxVol < 50) icon = "🔈";
  }
  $("btn-mute").textContent = icon;
}
function unlockGameAudio() {
  if (window.QM_SFX && window.QM_SFX.unlock) window.QM_SFX.unlock();
}
["pointerdown", "touchstart", "keydown"].forEach((ev) => {
  document.addEventListener(ev, unlockGameAudio, { passive: true });
});
$("btn-mute").addEventListener("click", (e) => {
  e.stopPropagation();
  unlockGameAudio();
  toggleAudioPopover();
});
syncMuteBtn();

$("btn-cam-follow").addEventListener("click", () => {
  if (!board3d) return;
  board3d.setFollowMode(!board3d.getCameraState().followActive);
  syncFollowBtn();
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
    const meta = { room: R.code, host: myName() || "房主", n: totalN, max: MAX_PLAYERS, status: S.status, diff: (S.settings && S.settings.difficulty) || "easy" };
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
    const dMeta = DIFF_META[m.diff] || DIFF_META.easy;
    const dTag = '<span class="tag diff">' + esc(dMeta.label) + '</span>';
    return '<button type="button" class="room-item" data-room="' + esc(m.room) + '"' + (full ? " disabled" : "") + '>' +
      '<span class="rc">' + esc(m.room) + '</span>' +
      '<span class="rh">房主：' + esc(m.host || "?") + '</span>' + dTag + tag +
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
  pendingAnims: [],
  animBusy: false,
  holdModalUntil: 0,
  holdTimer: null,
  lastBannerSeq: 0,
  lastPhaseKey: "",
  deadline: 0,
  dur: 0,
  openedAt: 0,
  openedKey: "",
  buzzedKey: "",
  lastTickSec: -1,
  modalItemIdx: -1,
  lastBlastSeq: 0,
  lastMineCount: 0,
  lastDuelPhase: "",
  lastBombKey: "",
  lastEmoteAt: 0,
  emoteCooldowns: {},
  activeEmotes: new Map(),
  emoteRaf: null,
  duelPickOpp: null,
  duelPickStake: 100,
  duelPickCat: null,
  lastTrustKey: "",
  trustPickPartner: null,
  trustMyChoice: "",
  lastLiveItemSeq: 0,
  lastShieldBlockSeq: 0,
  lastHeckleAt: 0,
  heckleCooldowns: {},
  lastBlindBoxKey: "",
  lastBlindBoxBidSeq: 0,
  lastMinorityKey: "",
  minorityMyPick: "",
  lastDice2AnimSeq: 0,
  dice2AnimUntil: 0,
  dice2ShownMineSeq: 0,
  myUniqueSeq: 0,
  myUniquePick: null,
  myMlSeq: 0,
  myMlVote: null,
  myXmasSeq: 0,
  myXmasPick: null
};

function baseUrl() { return location.origin + location.pathname; }
function roomLink(code) { return baseUrl() + "?room=" + code; }

function freshState() {
  return {
    v: 0,
    hostId: myId,
    status: "lobby", // lobby | playing | result
    settings: { maxRounds: 5, targetScore: 2000, difficulty: "easy", quizMode: "mix" },
    skillsEnabled: true,
    picks: {},       // 等待室玩家棋子選擇 { [playerId]: { shape, color } }
    readyMap: {},    // 等待室非房主真人玩家的準備狀態 { [playerId]: boolean }
    bots: [],        // 等待室中的電腦對手 [{ id, name, av, shape, color }]
    roster: [],      // 遊戲中玩家 [{ id, name, av, isBot, pos, score, laps, turnsDone, items, shield, doubleNext, goldenDouble, fiftyFifty, frozen, right, itemsUsed }]
    turnIdx: 0,
    phase: "turn_ready", // turn_ready | moving | quiz | chance | result
    banner: "",
    bannerSeq: 0,
    animSeq: 0,
    anim: null,
    q: null,
    chance: null,
    duel: null,
    bomb: null,
    trust: null,
    mg: null,
    lastMgKind: "",
    mostLikelyUsed: [],
    blindBox: null,
    minority: null,
    minorityUsed: [],
    lastBlindBoxRound: 0,
    catPick: null,
    monkeyPick: null,
    counter: null,
    liveItemSeq: 0,
    lastLiveItem: null,
    shieldBlockSeq: 0,
    skillFxSeq: 0,
    lastSkillFx: null,
    mines: {},
    blastSeq: 0,
    lastBlast: null,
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
function followTurnKey() {
  if (!S || !S.roster.length) return null;
  return S.roster.reduce((n, r) => n + (r.turnsDone || 0), 0) + ":" + (S.turnIdx % S.roster.length);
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
  RC.intentional = false;
  RC.sawOtherHuman = false;
  v34StopReconnect(true);
  appliedPrefShape = false;
  const name = myName();
  R = { code, ch: null, present: {}, joinedAt: Date.now(), seenHost: false, asHost, gotState: false, ready: false };
  S = asHost ? freshState() : null;
  if (asHost && v34ResumeSession && v34ResumeSession.isHost && String(v34ResumeSession.roomCode).toUpperCase() === code) {
    v34RestoreHostSnapshot(code);
  }
  if (!asHost) leaveLobby();

  const keep = [];
  if (DEBUG) keep.push("debug=1");
  history.replaceState(null, "", "?room=" + code + (keep.length ? "&" + keep.join("&") : ""));

  const ch = sb.channel("qm3d-room-" + code, {
    config: { presence: { key: myId }, broadcast: { self: false } }
  });
  R.ch = ch;
  R.gen = (R.gen || 0) + 1;
  const myGen = R.gen;
  R.chanState = "joining";
  ch.on("presence", { event: "sync" }, onPresence);
  ch.on("broadcast", { event: "state" }, (m) => onState(m.payload));
  ch.on("broadcast", { event: "intent" }, (m) => { if (isHost()) onIntent(m.payload); });
  ch.on("broadcast", { event: "hello" }, (m) => { if (isHost()) v34OnHello(m && m.payload); });
  ch.on("broadcast", { event: "emote" }, (m) => onRemoteEmote(m.payload));
  ch.on("broadcast", { event: "chat" }, (m) => onRemoteChat(m.payload));
  ch.on("broadcast", { event: "heckle" }, (m) => onRemoteHeckle(m.payload));
  ch.on("broadcast", { event: "bye" }, (m) => { if (isHost()) v34OnBye(m.payload); else v46OnByeAsGuest(m && m.payload); });

  ch.subscribe((st) => {
    if (!R || R.ch !== ch || R.gen !== myGen) return;
    R.chanState = st;
    if (st === "SUBSCRIBED") {
      v34OnSubscribed();
      ch.track({ id: myId, name, av: myAvatar, joinedAt: R.joinedAt });
      if (isHost()) {
        pushState();
        publishLobby();
      } else {
        ch.send({ type: "broadcast", event: "hello", payload: { from: myId, rejoin: !!R.rejoining } });
        setTimeout(() => {
          if (R && R.ch === ch && !R.gotState && !R.rejoining) {
            const c = R.code;
            leaveRoom();
            toast("找不到房間 " + c + "，可能已經解散了。");
          }
        }, 6500);
      }
    } else if (st === "CHANNEL_ERROR" || st === "TIMED_OUT" || st === "CLOSED") {
      v34OnChannelDown(st);
    }
  });
  v34SaveSession();

  $("room-code").textContent = code;
  $("hud-code").textContent = code;
  $("btn-line").href = "https://social-plugins.line.me/lineit/share?url=" + encodeURIComponent(roomLink(code));
  if (navigator.share) $("btn-native-share").classList.remove("hidden");
  showScreen("room");
  render();
}

function leaveRoom(silent) {
  const v47El = document.getElementById("host-change-notice");
  if (v47El) v47El.hidden = true;
  clearTimeout(v47NoticeTimer);
  if (!silent) {
    v34SendBye();
    v34ClearSession();
    v34StopReconnect(true);
  }
  if (typeof v33Reset === "function") {
    v33Reset();
    V33.myTurn = false;
    setMyTurnCue(false, false);
  }
  stopHostTimer();
  clearBotTimers();
  if (R && R.ch) {
    const oldCh = R.ch;
    try { oldCh.untrack(); } catch (e) {}
    // v46：稍等一下再關閉頻道，確保「離開」通知先送出
    if (!silent) setTimeout(() => { try { sb.removeChannel(oldCh); } catch (e) {} }, 1500);
    else { try { sb.removeChannel(oldCh); } catch (e) {} }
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
    if (m && m.id && !v34LeftOnPurpose.has(m.id)) p[m.id] = m;
  });
  const prev = R.present;
  R.present = p;
  Object.keys(p).forEach((id) => { v46SeenAt[id] = Date.now(); });

  if (p[myId]) {
    const order = presentList().map((x) => x.id);
    if (order.indexOf(myId) >= MAX_PLAYERS) {
      leaveRoom();
      toast("房間已滿（最多 " + MAX_PLAYERS + " 人）");
      return;
    }
  }
  if (S && p[S.hostId]) R.seenHost = true;
  if (S && !isHost() && R.seenHost && !p[S.hostId] && !v46AwaitHost && S.status !== "lobby") {
    // 房主從在線名單消失：先主動要狀態，若已有人接手就能馬上跟上（換房主的等待時間不變）
    const goneId = S.hostId;
    setTimeout(() => { if (R && S && S.hostId === goneId && !R.present[goneId] && !isHost() && R.ch) { try { R.ch.send({ type: "broadcast", event: "hello", payload: { from: myId, rejoin: true, sync: true } }); } catch (e) {} } }, 800);
  }
  if (S && !isHost() && R.seenHost && !p[S.hostId]) {
    // v34：房主可能只是手機切出去一下，先等一段時間再換人當房主
    if (S.status === "playing" && !v34LeftOnPurpose.has(S.hostId)) v34ScheduleHostMigration();
    else migrateHost();
  }
  if (S && p[S.hostId] && v34HostGoneTimer) { clearTimeout(v34HostGoneTimer); v34HostGoneTimer = null; }
  if (isHost()) hostOnPresence(prev, p);

  Object.keys(p).forEach((id) => {
    if (!prev[id] && id !== myId && R.ready) toast((p[id].name || "玩家") + " 加入了房間");
  });
  Object.keys(prev).forEach((id) => {
    if (!p[id] && id !== myId) {
      const inGame = S && S.status === "playing" && S.roster.some((r) => r.id === id && !r.isBot);
      if (inGame && !v34LeftOnPurpose.has(id)) toast("📡 " + (prev[id].name || "玩家") + " 暫時斷線，等待重新連線…");
      else toast((prev[id].name || "玩家") + " 離開了房間");
    }
  });
  if (S && S.status === "playing") {
    Object.keys(prev).forEach((id) => {
      if (!p[id] && S.roster.some((r) => r.id === id && !r.isBot) && !v34Offline[id]) {
        v34Offline[id] = { since: Date.now(), name: prev[id].name || "玩家" };
      }
    });
    S.roster.forEach((r) => {
      if (!r.isBot && p[r.id] && v34Offline[r.id]) {
        delete v34Offline[r.id];
        if (r.id !== myId) toast("🔄 " + r.name + " 重新連線回來了！");
      }
    });
  }
  R.ready = true;
  publishLobby();
  render();
}

// v47：換房主通知獨立放在最上層，不被答題或小遊戲視窗蓋住，也不被其他提示蓋掉
let v47NoticeTimer = null;
let v47NoticeLast = null;
function v47ShowHostNotice(next, name) {
  const key = (R ? R.code : "") + ":" + next;
  const now = Date.now();
  if (v47NoticeLast && v47NoticeLast.key === key && now - v47NoticeLast.at < 5000) return;
  v47NoticeLast = { key, at: now };
  let el = document.getElementById("host-change-notice");
  if (!el) {
    el = document.createElement("div");
    el.id = "host-change-notice";
    el.setAttribute("role", "status");
    el.setAttribute("aria-live", "polite");
    document.body.appendChild(el);
  }
  el.textContent = "房主已離開，換 " + name + " 當房主";
  el.hidden = false;
  clearTimeout(v47NoticeTimer);
  v47NoticeTimer = setTimeout(() => { el.hidden = true; v47NoticeTimer = null; }, 3200);
}

function migrateHost(leftHostId) {
  const oldId = leftHostId || S.hostId;
  const oldName = nameOf(oldId);
  let cand = presentList().filter((c) => c.id !== oldId && !v34LeftOnPurpose.has(c.id));
  // v46：遊戲中依大家共同持有的玩家名單順序決定新房主：第一個非電腦、沒主動離開、且在線或最近看過的人
  if (S.status !== "lobby" && Array.isArray(S.roster)) {
    const base = S.roster.filter((r) => !r.isBot && r.id !== oldId && !v34LeftOnPurpose.has(r.id));
    const now = Date.now();
    const alive = base.filter((r) => (R.present && R.present[r.id]) || (v46SeenAt[r.id] && now - v46SeenAt[r.id] < 20000) || r.id === myId);
    const fromRoster = (alive.length ? alive : base).map((r) => ({ id: r.id, name: r.name }));
    if (fromRoster.length) cand = fromRoster;
  }
  if (!cand.length) return;
  const next = cand[0].id;
  S.hostId = next;
  R.seenHost = false;
  if (v34HostGoneTimer) { clearTimeout(v34HostGoneTimer); v34HostGoneTimer = null; }
  const newName = next === myId ? "你" : cand[0].name;
  v47ShowHostNotice(next, cand[0].name || nameOf(next));
  if (next === myId) {
    if (S.status === "playing") {
      // v46：只移除主動離開的人；暫時斷線的人保留，交給原本的斷線寬限處理
      S.roster = S.roster.filter((r) => r.isBot || (r.id !== oldId && !v34LeftOnPurpose.has(r.id)));
      if (!S.roster.filter((r) => !r.isBot).length) {
        hostEnd("真人玩家已全部離開，本局結束");
      } else {
        S.turnIdx = S.turnIdx % S.roster.length;
        setBanner("房主已離開，換 " + (next === myId ? nameOf(next) : cand[0].name) + " 當房主");
        v46AdoptHostSecrets(v46PendingSecrets);
        v46PendingSecrets = null;
        resumeHostAfterMigration();
      }
    } else {
      if (S.status === "lobby") hostSyncPicks();
      setBanner("房主已離開，換 " + nameOf(next) + " 當房主");
      pushState();
    }
    publishLobby();
  } else if (S.status === "playing" || S.status === "lobby" || S.status === "result") {
    // 其他客人先在本地換上新房主，等新房主廣播
    render();
  }
}

let v46PendingSecrets = null;

function v46HostSecrets() {
  return {
    trust: trustSecrets,
    minority: minoritySecrets,
    rps: mgSecretRpsHands,
    unique: mgSecretUniquePicks,
    likely: mgSecretMostLikelyVotes,
    xmas: mgSecretXmasPicks,
    xmasBombs: mgSecretXmasBombs,
    balloonPop: mgSecretBalloonPopMs,
    balloonStarted: mgSecretBalloonStartedAt,
    buzzPending
  };
}
function v46AdoptHostSecrets(sec) {
  if (!sec) return;
  if (sec.trust) trustSecrets = sec.trust;
  if (sec.minority) minoritySecrets = sec.minority;
  if (sec.rps) mgSecretRpsHands = sec.rps;
  if (sec.unique) mgSecretUniquePicks = sec.unique;
  if (sec.likely) mgSecretMostLikelyVotes = sec.likely;
  if (sec.xmas) mgSecretXmasPicks = sec.xmas;
  if (Array.isArray(sec.xmasBombs)) mgSecretXmasBombs = sec.xmasBombs;
  if (typeof sec.balloonPop === "number") mgSecretBalloonPopMs = sec.balloonPop;
  if (typeof sec.balloonStarted === "number") mgSecretBalloonStartedAt = sec.balloonStarted;
  if (Array.isArray(sec.buzzPending)) buzzPending = sec.buzzPending;
}

function v46Remain(obj, fallback) {
  if (L.deadline && obj && typeof obj.remain === "number") return Math.max(250, L.deadline - Date.now());
  if (obj && typeof obj.remain === "number") return Math.max(250, obj.remain);
  return fallback;
}

function v46ResumeBots() {
  if (!S || S.status !== "playing") return;
  if (S.phase === "turn_ready") scheduleBotTurnIfNeeded();
  if (S.phase === "quiz" && S.q) {
    if (S.q.phase === "buzz") scheduleBotBuzzes();
    else if (S.q.phase === "answer" && S.q.answering) scheduleBotAnswerIfNeeded(S.q.answering);
  }
  if (S.phase === "bomb_relay" && S.bomb && S.bomb.phase === "tick") scheduleBotBombAnswerIfNeeded(S.bomb.holderId);
  if (S.phase === "trust_quiz") scheduleBotTrustAnswers();
  if (S.phase === "trust_split") scheduleBotTrustChoices();
  if (S.phase === "minority_vote") scheduleBotMinorityVotes();
  if (S.phase === "blindbox_bid") scheduleBotBlindBoxBids();
  if (S.phase === "monkey_pick" && S.monkeyPick) {
    const mp = rosterP(S.monkeyPick.playerId);
    if (mp && mp.isBot) {
      addBotTimer(700, () => {
        if (S && S.phase === "monkey_pick" && S.monkeyPick && S.monkeyPick.playerId === mp.id) hostConfirmMonkeyPick(mp.id, botChooseMonkeyDelta(mp, S.monkeyPick.dice));
      });
    }
  }
  if (S.phase === "minigame" && S.mg && S.mg.kind === "memory" && S.mg.sub === "mem_turn" && S.mg.activeId) {
    const bp = rosterP(S.mg.activeId);
    if (bp && bp.isBot) scheduleBotMemFlip(bp.id, S.mg.seq);
  }
}

function resumeHostAfterMigration() {
  if (!isHost() || !S) return;
  stopHostTimer();
  clearBotTimers();
  if (S.status !== "playing") { pushState(); return; }
  const phase = S.phase;
  const later = (ms, fn) => setHostTimer(Math.max(250, ms), () => {
    if (!isHost() || !S || S.status !== "playing") return;
    fn();
  });

  if (phase === "moving") {
    const a = S.anim || {};
    const c = a.cont || {};
    const pid = a.playerId;
    const tile = c.finalTo != null ? c.finalTo : a.to;
    later(900, () => {
      if (S.phase !== "moving") return;
      if (c.slot || a.lap) hostStartSlot(pid, tile, c.chain || 0, c.remainingSteps || a.remainingSteps || 0);
      else hostResolveLanding(pid, tile, c.chain || 0);
    });
  } else if (phase === "chance") {
    const ch = S.chance || {};
    later(v46Remain(ch, 1200), () => {
      const p = rosterP(ch.playerId) || currentTurnPlayer();
      S.chance = null;
      if (checkImmediateScoreEnd()) return;
      const moveSteps = Number(ch.moveSteps) || 0;
      if (!p || moveSteps === 0) { hostEndTurn(); return; }
      const from = p.pos;
      const rawTo = from + moveSteps;
      const N = TILES.length;
      const to = ((rawTo % N) + N) % N;
      const landedStart = moveSteps > 0 && to === 0;
      const passedStart = moveSteps > 0 && rawTo >= N && to !== 0;
      const triggerSlot = landedStart || passedStart;
      const stepsFirst = passedStart ? (N - from) : moveSteps;
      const remainingSteps = passedStart ? (moveSteps - stepsFirst) : 0;
      const firstTo = passedStart ? 0 : to;
      p.pos = firstTo;
      S.phase = "moving";
      S.animSeq++;
      S.anim = { seq: S.animSeq, type: "move", playerId: p.id, from, steps: stepsFirst, to: firstTo, lap: triggerSlot, remainingSteps, cont: { slot: !!triggerSlot, finalTo: to, remainingSteps, chain: (ch.chainDepth || 0) + 1 } };
      pushState();
      setHostTimer(Math.abs(stepsFirst) * 280 + 2300, () => {
        if (triggerSlot) hostStartSlot(p.id, to, (ch.chainDepth || 0) + 1, remainingSteps);
        else hostResolveLanding(p.id, to, (ch.chainDepth || 0) + 1);
      });
    });
  } else if (phase === "monkey_pick" && S.monkeyPick) {
    const pid = S.monkeyPick.playerId;
    later(v46Remain(S.monkeyPick, 1500), () => {
      if (S.phase === "monkey_pick" && S.monkeyPick && S.monkeyPick.playerId === pid) hostConfirmMonkeyPick(pid, 0);
    });
  } else if (phase === "shield_counter" && S.counter) {
    const tid = S.counter.targetId;
    later(v46Remain(S.counter, 1500), () => hostResolveShieldCounter(tid, false));
  } else if (phase === "cat_pick" && S.catPick) {
    later(v46Remain(S.catPick, 1500), () => {
      if (S.phase === "cat_pick" && S.catPick) hostConfirmCatPick(S.catPick.playerId, null);
    });
  } else if (phase === "slot" && S.slot) {
    const st = S.slot.status;
    const ms = v46Remain(S.slot, 1200);
    if (st === "showcase") later(ms, hostBeginSlotReady);
    else if (st === "ready") later(ms, () => hostPullSlot(S.slot && S.slot.playerId, true));
    else if (st === "spinning") later(ms, hostRevealSlot);
    else if (st === "done") later(ms, hostBeginSlotExit);
    else later(ms, hostFinishSlot);
  } else if (phase === "duel_setup" && S.duel) {
    later(v46Remain(S.duel, 1500), () => {
      if (S.phase === "duel_setup" && S.duel) hostConfirmDuel(S.duel.challengerId, S.duel.opponentId, S.duel.stake);
    });
  } else if (phase === "duel_bet") {
    later(v46Remain(S.duel, 1500), hostStartDuelQuiz);
  } else if (phase === "bomb_relay" && S.bomb) {
    const bp = S.bomb.phase;
    const ms = v46Remain(S.bomb, 1500);
    if (bp === "tick") {
      const hid = S.bomb.holderId;
      later(ms, () => hostBombAnswer(hid, -1));
    } else if (bp === "pass") later(ms, hostBombAdvancePass);
    else later(ms, finishBombRelay);
  } else if (phase === "trust_pick" && S.trust) {
    later(v46Remain(S.trust, 1500), () => {
      if (S.phase === "trust_pick" && S.trust) hostConfirmTrustPartner(S.trust.landerId, S.trust.partnerId);
    });
  } else if (phase === "trust_quiz") {
    later(v46Remain(S.trust, 1500), hostResolveTrustQuiz);
  } else if (phase === "trust_quiz_reveal") {
    later(v46Remain(S.trust, 1200), () => {
      if (!S.trust) return;
      if (S.trust.skipSplit) finishTrustTrial();
      else hostStartTrustSplit();
    });
  } else if (phase === "trust_split") {
    later(v46Remain(S.trust, 1500), hostResolveTrustSplit);
  } else if (phase === "trust_reveal") {
    later(v46Remain(S.trust, 1200), finishTrustTrial);
  } else if (phase === "quiz" && S.q) {
    const q = S.q;
    if (q.phase === "reveal") later(v46Remain(q, 1200), finishQuiz);
    else if (q.phase === "buzz") {
      if (buzzPending.length) {
        const qSeq = q.seq, qRound = q.round;
        setTimeout(() => {
          if (!isHost() || !S || !S.q || S.q.seq !== qSeq || S.q.round !== qRound || S.q.phase !== "buzz" || !buzzPending.length) return;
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
          setHostTimer(ANS_MS, () => hostAnswer(winner.id, -1, qSeq, qRound));
          pushState();
          scheduleBotAnswerIfNeeded(winner.id);
        }, 280);
      }
      later(v46Remain(q, 2000), hostBuzzTimeout);
    } else if (q.phase === "answer") {
      const who = q.answering;
      const qSeq = q.seq, qRound = q.round;
      later(v46Remain(q, 2000), () => hostAnswer(who, -1, qSeq, qRound));
    } else later(v46Remain(q, 2000), hostBuzzTimeout);
  } else if (phase === "minority_vote") {
    later(v46Remain(S.minority, 1500), hostSettleMinority);
  } else if (phase === "minority_reveal") {
    later(v46Remain(S.minority, 1200), hostFinishMinority);
  } else if (phase === "blindbox_intro") {
    later(v46Remain(S.blindBox, 1200), hostBeginBlindBoxBid);
  } else if (phase === "blindbox_bid") {
    later(v46Remain(S.blindBox, 1500), hostSettleBlindBox);
  } else if (phase === "blindbox_pass" || phase === "blindbox_open") {
    later(v46Remain(S.blindBox, 1200), hostFinishBlindBox);
  } else if (phase === "minigame" && S.mg) {
    const mg = S.mg;
    const seq = mg.seq;
    const ms = v46Remain(mg, 2000);
    const sub = mg.sub || "";
    if (sub.endsWith("_result") || sub === "mem_result") later(ms, hostFinishMinigame);
    else if (mg.kind === "dice2") {
      if (sub === "dice2_roll" || !sub) later(ms, () => hostMgDice2Finish(seq));
      else later(ms, () => hostMgDice2Settle(seq));
    } else if (mg.kind === "memory") {
      if (sub === "mem_peek") later(ms, () => hostMgMemStartBuzz(seq));
      else if (sub === "mem_buzz") later(ms, () => {
        if (!S.mg || S.mg.seq !== seq || S.mg.sub !== "mem_buzz") return;
        const pick = S.roster[Math.floor(Math.random() * S.roster.length)];
        if (pick) hostMgMemStartTurn(pick.id, "🎲 無人搶答，系統隨機抽出 " + pick.name + " 先手翻牌！");
      });
      else if (sub === "mem_ready") later(ms, () => {
        if (!S.mg || S.mg.seq !== seq || S.mg.sub !== "mem_ready") return;
        hostMgMemStartTurn(mg.nextId || mg.activeId);
      });
      else if (sub === "mem_turn") later(ms, () => {
        if (!S.mg || S.mg.seq !== seq || S.mg.sub !== "mem_turn") return;
        hostMgMemEndTurn(mg.mismatchLock ? "mismatch" : "timeout");
      });
      else later(ms, hostFinishMinigame);
    } else if (mg.kind === "rps") {
      if (sub === "rps_tie") later(ms, () => hostStartMgRps(mg.starterId, (mg.round || 1) + 1));
      else later(ms, () => hostMgRpsFinish(seq));
    } else if (mg.kind === "unique_min") later(ms, () => hostMgUniqueFinish(seq));
    else if (mg.kind === "most_likely") later(ms, () => hostMgMostLikelyFinish(seq));
    else if (mg.kind === "xmas_grid") later(ms, () => hostMgXmasFinish(seq));
    else if (mg.kind === "balloon") {
      if (!mgSecretBalloonStartedAt) {
        const elapsed = Math.max(0, (mg.dur || 0) - (mg.remain || 0));
        mgSecretBalloonStartedAt = Date.now() - elapsed;
      }
      if (!mgSecretBalloonPopMs) mgSecretBalloonPopMs = Math.max(1000, (mg.dur || 12000) - 500);
      const popIn = Math.max(300, mgSecretBalloonPopMs - (Date.now() - mgSecretBalloonStartedAt));
      mgBalloonPopTimer = setTimeout(() => { mgBalloonPopTimer = null; hostMgBalloonFinish(seq, true); }, popIn);
      later(ms, () => hostMgBalloonFinish(seq, true));
    } else if (mg.kind === "mining") later(ms, () => hostMgMiningFinish(seq));
    else later(ms, hostFinishMinigame);
  } else if (phase === "turn_ready") {
    // 等人擲骰，不需計時
  } else {
    later(1500, hostEndTurn);
  }

  v46ResumeBots();
  pushState();
  v46ResendAfterMigration();
}

// v46：接手後補送幾次狀態，漏接的玩家才不會停在舊畫面
function v46ResendAfterMigration() {
  const code = R && R.code;
  [400, 1000, 2000, 3500].forEach((ms) => {
    setTimeout(() => {
      if (!R || R.code !== code || !isHost() || !S) return;
      pushState();
    }, ms);
  });
}

// v46：房主離開後，客人一直補要狀態，直到收到新房主的狀態為止
let v46AwaitHost = null;
let v46AwaitTimer = null;
const v46SeenAt = {};
function v46AwaitNewHostState(oldId) {
  v46FormerHosts.add(oldId);
  v46AwaitHost = { oldId, since: Date.now(), rebuilt: false };
  // 每 700ms 補要一次，直到收到新房主的狀態（最多 30 秒）
  if (v46AwaitTimer) clearInterval(v46AwaitTimer);
  v46AwaitTimer = setInterval(() => {
    if (!v46AwaitHost || v46AwaitHost.oldId !== oldId || !R || !R.ch || isHost() || RC.intentional || Date.now() - v46AwaitHost.since > 30000) {
      clearInterval(v46AwaitTimer); v46AwaitTimer = null; return;
    }
    if (!v34ChannelJoined()) return;
    try { R.ch.send({ type: "broadcast", event: "hello", payload: { from: myId, rejoin: true, sync: true } }); } catch (e) {}
  }, 700);
}

function v46OnByeAsGuest(payload) {
  v46Log("rx bye from " + (payload && payload.from) + " host=" + (S && S.hostId));
  if (!payload || !payload.from || !R || !S) return;
  v34LeftOnPurpose.add(payload.from);
  if (payload.from !== S.hostId) return;
  v46AwaitNewHostState(payload.from);
  if (payload.secrets) v46PendingSecrets = payload.secrets;
  if (R.present[payload.from]) delete R.present[payload.from];
  migrateHost(payload.from);
}

function currentTimedObj() {
  if (!S) return null;
  if (S.phase === "quiz" && S.q) return S.q;
  if ((S.phase === "duel_setup" || S.phase === "duel_bet") && S.duel) return S.duel;
  if (S.phase === "bomb_relay" && S.bomb) return S.bomb;
  if (S.phase === "cat_pick" && S.catPick) return S.catPick;
  if (S.phase === "monkey_pick" && S.monkeyPick) return S.monkeyPick;
  if (S.phase === "shield_counter" && S.counter) return S.counter;
  if (S.phase === "minigame" && S.mg) return S.mg;
  if (S.trust && String(S.phase).indexOf("trust_") === 0) return S.trust;
  if (S.blindBox && String(S.phase).indexOf("blindbox_") === 0) return S.blindBox;
  if (S.minority && String(S.phase).indexOf("minority_") === 0) return S.minority;
  if (S.phase === "slot" && S.slot) return S.slot;
  return null;
}

const v46FormerHosts = new Set();
function v46Log(x) { try { (window.__v46log = window.__v46log || []).push(Math.round(performance.now()) + " " + x); } catch (e) {} }
function onState(ns) {
  if (!R) return;
  if (!ns) return;
  v46Log("rx state h=" + ns.hostId + " v=" + ns.v + " " + ns.status + "/" + ns.phase + " mine=" + (S && S.hostId));
  // v46：已經換過的舊房主，它遲到的狀態一律不收，避免畫面被拉回舊房主
  const v46AwaitingOther = !!(v46AwaitHost && S && ns.hostId !== v46AwaitHost.oldId && !isHost());
  if (S && ns.hostId !== S.hostId && v46FormerHosts.has(ns.hostId) && !v46AwaitingOther) { v46Log("reject former"); return; }
  if (S && ns.hostId !== S.hostId && v34LeftOnPurpose.has(ns.hostId)) { v46Log("reject left"); return; }
  if (S && ns.hostId !== S.hostId && R.present[S.hostId] && !v34LeftOnPurpose.has(S.hostId) && ns.hostId !== myId && S.hostId === myId) return;
  // v46：結算後若有人已接手房主，忽略舊房主遲到的非結算狀態
  if (S && S.status === "result" && ns.status !== "result" && ns.hostId !== S.hostId) return;
  // 忽略延遲抵達的舊狀態封包，避免舊 buzz 蓋掉較新的 answer
  if (S && ns.hostId === S.hostId && typeof ns.v === "number" && typeof S.v === "number" && ns.v <= S.v) return;
  R.gotState = true;
  R.lastStateAt = Date.now();
  if (S && S.hostId && ns.hostId !== S.hostId) v46FormerHosts.add(S.hostId);
  const v47ChangedHost = !!(S && S.hostId && ns.hostId && S.hostId !== ns.hostId && (S.status === "playing" || S.status === "result" || S.status === "lobby"));
  if (v46AwaitHost && ns.hostId !== v46AwaitHost.oldId) { v46AwaitHost = null; if (v46AwaitTimer) { clearInterval(v46AwaitTimer); v46AwaitTimer = null; } }
  S = ns;
  if (v47ChangedHost && ns.status !== "lobby") {
    const nh = (ns.roster || []).find((r) => r.id === ns.hostId) || (R.present && R.present[ns.hostId]);
    v47ShowHostNotice(ns.hostId, nh ? nh.name : "玩家");
  }
  const timedObj = currentTimedObj();
  if (timedObj && typeof timedObj.remain === "number") {
    L.deadline = Date.now() + timedObj.remain;
    L.dur = timedObj.dur || timedObj.remain;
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

// v34：道具使用／被動生效時，記錄一筆白話效果說明（所有玩家同步看到）
function noteItemFx(itemId, text, subjectId) {
  if (!S) return;
  S.itemFxSeq = (S.itemFxSeq || 0) + 1;
  S.lastItemFx = { seq: S.itemFxSeq, itemId, text, subjectId: subjectId || null };
}

function pushState() {
  if (!isHost() || !R) return;
  maybeStartLastSprint();
  S.v++;
  if (S.q) S.q.remain = hostRemain();
  if (S.duel && (S.phase === "duel_setup" || S.phase === "duel_bet")) S.duel.remain = hostRemain();
  if (S.bomb && S.phase === "bomb_relay") S.bomb.remain = hostRemain();
  if (S.catPick && S.phase === "cat_pick") S.catPick.remain = hostRemain();
  if (S.monkeyPick && S.phase === "monkey_pick") S.monkeyPick.remain = hostRemain();
  if (S.counter && S.phase === "shield_counter") S.counter.remain = hostRemain();
  if (S.trust && String(S.phase).indexOf("trust_") === 0) S.trust.remain = hostRemain();
  if (S.mg && S.phase === "minigame") S.mg.remain = hostRemain();
  if (S.blindBox && String(S.phase).indexOf("blindbox_") === 0) S.blindBox.remain = hostRemain();
  if (S.minority && String(S.phase).indexOf("minority_") === 0) S.minority.remain = hostRemain();
  if (S.slot && S.phase === "slot") S.slot.remain = hostRemain();
  const snap = JSON.parse(JSON.stringify(S));
  R.ch.send({ type: "broadcast", event: "state", payload: snap });
  R.gotState = true;
  R.lastStateAt = Date.now();
  const timedObj = currentTimedObj();
  if (timedObj && typeof timedObj.remain === "number") {
    L.deadline = Date.now() + timedObj.remain;
    L.dur = timedObj.dur || timedObj.remain;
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

function hostSyncPicks() {
  if (!S) return;
  if (!S.picks) S.picks = {};
  const humans = presentList();
  const humanIds = new Set(humans.map((h) => h.id));
  // 移除已離開玩家的佔位
  Object.keys(S.picks).forEach((id) => {
    if (!humanIds.has(id)) delete S.picks[id];
  });

  const usedShapes = new Set();
  const usedColors = new Set();

  // 先保留既有有效且不重複的真人選擇
  humans.forEach((h) => {
    const pk = S.picks[h.id];
    if (pk && pk.shape) pk.shape = resolvePawnShape(pk.shape);
    if (pk && SHAPE_BY_ID[pk.shape] && !usedShapes.has(pk.shape)) {
      usedShapes.add(pk.shape);
    } else if (pk) {
      pk.shape = null;
    }
    if (pk && COLOR_BY_ID[pk.color] && !usedColors.has(pk.color)) {
      usedColors.add(pk.color);
    } else if (pk) {
      pk.color = null;
    }
  });

  // 保留既有有效且不重複的電腦選擇
  (S.bots || []).forEach((b) => {
    if (b.shape) b.shape = resolvePawnShape(b.shape);
    if (b.shape && SHAPE_BY_ID[b.shape] && !usedShapes.has(b.shape)) usedShapes.add(b.shape);
    else b.shape = null;
    if (b.color && COLOR_BY_ID[b.color] && !usedColors.has(b.color)) usedColors.add(b.color);
    else b.color = null;
  });

  const nextShape = () => {
    const f = PAWN_SHAPES.find((s) => !usedShapes.has(s.id)) || PAWN_SHAPES[0];
    usedShapes.add(f.id);
    return f.id;
  };
  const nextColor = () => {
    const f = PAWN_COLORS.find((c) => !usedColors.has(c.id)) || PAWN_COLORS[0];
    usedColors.add(f.id);
    return f.id;
  };

  humans.forEach((h) => {
    if (!S.picks[h.id]) S.picks[h.id] = { shape: null, color: null };
    if (!S.picks[h.id].shape) {
      if (h.id === myId) {
        const pref = preferredShapeId();
        if (!usedShapes.has(pref)) {
          usedShapes.add(pref);
          S.picks[h.id].shape = pref;
        }
      }
      if (!S.picks[h.id].shape) S.picks[h.id].shape = nextShape();
    }
    if (!S.picks[h.id].color) S.picks[h.id].color = nextColor();
  });

  (S.bots || []).forEach((b) => {
    if (!b.shape) b.shape = nextShape();
    if (!b.color) b.color = nextColor();
    b.av = shapeOf(b.shape).icon;
  });

  // 同步非房主真人玩家的準備狀態（新加入預設 false，離開自動清除）
  if (!S.readyMap) S.readyMap = {};
  Object.keys(S.readyMap).forEach((id) => {
    if (!humanIds.has(id) || id === S.hostId) delete S.readyMap[id];
  });
  humans.forEach((h) => {
    if (h.id !== S.hostId && typeof S.readyMap[h.id] !== "boolean") {
      S.readyMap[h.id] = false;
    }
  });
}

function hostOnPresence(prev, p) {
  if (!S) return;
  if (S.status === "lobby") {
    // 若真人加入導致超過 8 人，自動移除多餘電腦
    const humans = presentList().length;
    while (humans + S.bots.length > MAX_PLAYERS && S.bots.length) S.bots.pop();
    hostSyncPicks();
    pushState();
    return;
  }
  if (S.status === "playing") {
    const before = S.roster.length;
    const curId = currentTurnPlayer()?.id;
    const nowTs = Date.now();
    S.roster.forEach((r) => {
      if (!r.isBot && !p[r.id] && !v34Offline[r.id]) v34Offline[r.id] = { since: nowTs, name: r.name };
      if (p[r.id]) delete v34Offline[r.id];
    });
    const leavingPlayers = S.roster.filter((r) => {
      if (r.isBot || p[r.id]) return false;
      if (v34LeftOnPurpose.has(r.id)) return true;
      const off = v34Offline[r.id];
      return !off || nowTs - off.since >= V34_OFFLINE_GRACE_MS;
    }).map((leaving) => ({
      id: leaving.id,
      name: leaving && leaving.name ? leaving.name : "玩家"
    }));
    v34ScheduleOfflineSweep();

    leavingPlayers.forEach((leaving) => {
      const playerId = leaving.id;
      buzzPending = buzzPending.filter((b) => b.id !== playerId);
      // DUEL 結算需在移除名單前進行，才能沿用既有勝負與暱稱
      if (S.phase === "quiz" && S.q && S.q.phase === "answer" && S.q.answering === playerId && S.q.mode === "DUEL") {
        stopHostTimer();
        clearBotTimers();
        hostAnswer(playerId, -1, S.q.seq, S.q.round);
      }
    });

    const leavingIds = new Set(leavingPlayers.map((x) => x.id));
    S.roster = S.roster.filter((r) => r.isBot || !!p[r.id] || !leavingIds.has(r.id));
    if (S.roster.length !== before) {
      if (!S.roster.length) {
        hostEnd("所有玩家已離開");
        return;
      }

      if (S.phase === "quiz" && S.q) {
        leavingPlayers.forEach((leaving) => {
          const playerId = leaving.id;
          const leavingName = leaving.name || "玩家";
          if (!S.q) return;
          if (S.q.phase === "answer" && S.q.answering === playerId) {
            stopHostTimer();
            clearBotTimers();
            if (S.q.mode === "SOLO") {
              S.q.phase = "reveal";
              S.q.winnerId = null;
              S.q.pointsAwarded = 0;
              S.q.dur = REVEAL_MS;
              S.q.remain = REVEAL_MS;
              setBanner("🔌 " + leavingName + " 離線，公佈答案！");
              setHostTimer(REVEAL_MS, finishQuiz);
            } else if (S.q.mode !== "DUEL") {
              if (!S.q.locked.includes(playerId)) S.q.locked.push(playerId);
              const remaining = S.roster.filter((r) => !S.q.locked.includes(r.id));
              if (!remaining.length) {
                S.q.phase = "reveal";
                S.q.winnerId = null;
                S.q.pointsAwarded = 0;
                S.q.dur = REVEAL_MS;
                S.q.remain = REVEAL_MS;
                setBanner("🔌 " + leavingName + " 離線，已無可搶答玩家，公佈答案！");
                setHostTimer(REVEAL_MS, finishQuiz);
              } else {
                S.q.phase = "buzz";
                S.q.answering = null;
                S.q.chosenOpt = -1;
                S.q.eliminated = [];
                S.q.round = (S.q.round || 1) + 1;
                S.q.dur = BUZZ_MS;
                S.q.remain = BUZZ_MS;
                buzzPending = [];
                if (buzzWinTimer) { clearTimeout(buzzWinTimer); buzzWinTimer = null; }
                setBanner("🔌 " + leavingName + " 離線！重新開放搶答！");
                setHostTimer(BUZZ_MS, hostBuzzTimeout);
                scheduleBotBuzzes();
              }
            }
          }
        });

        if (S.q && S.q.phase === "buzz") {
          const remainingBuzz = S.roster.filter((r) => !(S.q.locked || []).includes(r.id));
          if (!remainingBuzz.length) {
            stopHostTimer();
            clearBotTimers();
            if (buzzWinTimer) { clearTimeout(buzzWinTimer); buzzWinTimer = null; }
            buzzPending = [];
            const lastLeaving = leavingPlayers[leavingPlayers.length - 1];
            const leavingName = lastLeaving && lastLeaving.name ? lastLeaving.name : "玩家";
            S.q.phase = "reveal";
            S.q.winnerId = null;
            S.q.pointsAwarded = 0;
            S.q.dur = REVEAL_MS;
            S.q.remain = REVEAL_MS;
            setBanner("🔌 " + leavingName + " 離線，已無可搶答玩家，公佈答案！");
            setHostTimer(REVEAL_MS, finishQuiz);
          }
        }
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
  if (m.type === "pick_pawn") {
    if (S.status !== "lobby" || !R || !R.present[m.from]) return;
    hostSyncPicks();
    const takenShapes = new Set();
    const takenColors = new Set();
    Object.entries(S.picks || {}).forEach(([id, pk]) => {
      if (id === m.from || !pk) return;
      if (pk.shape) takenShapes.add(pk.shape);
      if (pk.color) takenColors.add(pk.color);
    });
    (S.bots || []).forEach((b) => {
      if (b.shape) takenShapes.add(b.shape);
      if (b.color) takenColors.add(b.color);
    });
    const cur = S.picks[m.from] || { shape: PAWN_SHAPES[0].id, color: PAWN_COLORS[0].id };
    let changed = false;
    const nextShapeId = m.shape ? resolvePawnShape(m.shape) : null;
    if (nextShapeId && SHAPE_BY_ID[nextShapeId] && !takenShapes.has(nextShapeId) && cur.shape !== nextShapeId) {
      cur.shape = nextShapeId;
      changed = true;
    }
    if (m.color && COLOR_BY_ID[m.color] && !takenColors.has(m.color) && cur.color !== m.color) {
      cur.color = m.color;
      changed = true;
    }
    S.picks[m.from] = cur;
    if (changed) pushState();
    return;
  }
  if (m.type === "set_ready") {
    if (S.status !== "lobby" || !R || !R.present[m.from] || m.from === S.hostId) return;
    if (!S.readyMap) S.readyMap = {};
    const nextReady = !!m.ready;
    if (S.readyMap[m.from] !== nextReady) {
      S.readyMap[m.from] = nextReady;
      pushState();
    }
    return;
  }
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
    hostBuzz(m.from, m.rt || 9999, m.seq, m.round);
  } else if (m.type === "answer") {
    hostAnswer(m.from, m.opt, m.seq, m.round);
  } else if (m.type === "use_live_item") {
    hostUseLiveItem(m.from, m.itemId);
  } else if (m.type === "shield_counter") {
    hostResolveShieldCounter(m.from, !!m.block);
  } else if (m.type === "cat_pick") {
    hostConfirmCatPick(m.from, m.catIdx);
  } else if (m.type === "monkey_pick") {
    hostConfirmMonkeyPick(m.from, m.delta);
  } else if (m.type === "duel_pick") {
    hostConfirmDuel(m.from, m.opponentId, m.stake, m.catIdx);
  } else if (m.type === "duel_bet") {
    hostDuelBet(m.from, m.pick);
  } else if (m.type === "bomb_answer") {
    hostBombAnswer(m.from, m.opt);
  } else if (m.type === "trust_pick") {
    hostConfirmTrustPartner(m.from, m.partnerId);
  } else if (m.type === "trust_answer") {
    hostTrustAnswer(m.from, m.opt);
  } else if (m.type === "trust_choice") {
    hostTrustChoice(m.from, m.choice);
  } else if (m.type === "mg_dice2_roll") {
    hostMgDice2Roll(m.from);
  } else if (m.type === "mg_mem_buzz") {
    hostMgMemBuzz(m.from);
  } else if (m.type === "mg_mem_flip") {
    hostMgMemFlip(m.from, m.idx);
  } else if (m.type === "mg_rps_pick") {
    hostMgRpsPick(m.from, m.hand);
  } else if (m.type === "mg_unique_pick") {
    hostMgUniquePick(m.from, m.num);
  } else if (m.type === "mg_ml_vote") {
    hostMgMostLikelyVote(m.from, m.targetId);
  } else if (m.type === "mg_xmas_pick") {
    hostMgXmasPick(m.from, m.idx);
  } else if (m.type === "mg_balloon_cashout") {
    hostMgBalloonCashout(m.from);
  } else if (m.type === "mg_mining_dig") {
    hostMgMiningDig(m.from);
  } else if (m.type === "mg_mining_escape") {
    hostMgMiningEscape(m.from);
  } else if (m.type === "blindbox_bid") {
    hostBlindBoxBid(m.from);
  } else if (m.type === "minority_vote") {
    hostMinorityVote(m.from, m.pick);
  } else if (m.type === "slot_pull") {
    hostPullSlot(m.from, false);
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
  const unready = humans.filter((h) => h.id !== S.hostId && !(S.readyMap && S.readyMap[h.id]));
  if (unready.length > 0) {
    toast("還有玩家還沒按「準備」：" + unready.map((h) => h.name).join("、"));
    return;
  }
  stopHostTimer();
  clearBotTimers();
  S.status = "playing";
  S.phase = "turn_ready";
  S.turnIdx = 0;
  S.q = null;
  S.chance = null;
  S.duel = null;
  S.bomb = null;
  S.trust = null;
  trustSecrets = {};
  S.catPick = null;
  S.monkeyPick = null;
  S.counter = null;
  S.mg = null;
  S.lastMgKind = "";
  S.mostLikelyUsed = [];
  mostLikelyDeck = [];
  mgSecretUniquePicks = {};
  mgSecretMostLikelyVotes = {};
  mgSecretXmasPicks = {};
  mgSecretXmasBombs = [];
  S.blindBox = null;
  S.minority = null;
  S.slot = null;
  minoritySecrets = {};
  minorityDeck = [];
  S.minorityUsed = [];
  S.lastBlindBoxRound = 0;
  S.lastLiveItem = null;
  S.lastSprintActive = false;
  S.lastSprintSeq = 0;
  S.lastUnderdogSupply = null;
  S.underdogSupplySeq = 0;
  S.mines = {};
  S.lastBlast = null;
  S.usedQs = [];
  S.endReason = "";
  hostSyncPicks();
  S.roster = humans.map((h) => {
    const pk = (S.picks && S.picks[h.id]) || { shape: PAWN_SHAPES[0].id, color: PAWN_COLORS[0].id };
    const sh = shapeOf(pk.shape);
    const co = colorOf(pk.color);
    return {
      id: h.id, name: h.name, av: sh.icon, shape: sh.id, color: co.id, colorHex: co.hex, isBot: false,
      pos: 0, score: 0, laps: 0, turnsDone: 0,
      items: [randItem()], shield: skillsOn() && sh.id === "polar", doubleNext: false, goldenDouble: false, fiftyFifty: false, frozen: false, forcedCat: null,
      chickRetry: false, monkeyLeft: (skillsOn() && sh.id === "monkey") ? MONKEY_MAX_USES : 0,
      right: 0, itemsUsed: 0, streak: 0,
      wrong: 0, bestStreak: 0, fastestBuzzMs: null, minesHit: 0, slotSpins: 0, slotNet: 0
    };
  }).concat(S.bots.map((b) => {
    const sh = shapeOf(b.shape);
    const co = colorOf(b.color);
    return {
      id: b.id, name: b.name, av: sh.icon, shape: sh.id, color: co.id, colorHex: co.hex, isBot: true,
      pos: 0, score: 0, laps: 0, turnsDone: 0,
      items: [randItem()], shield: skillsOn() && sh.id === "polar", doubleNext: false, goldenDouble: false, fiftyFifty: false, frozen: false, forcedCat: null,
      chickRetry: false, monkeyLeft: (skillsOn() && sh.id === "monkey") ? MONKEY_MAX_USES : 0,
      right: 0, itemsUsed: 0, streak: 0,
      wrong: 0, bestStreak: 0, fastestBuzzMs: null, minesHit: 0, slotSpins: 0, slotNet: 0
    };
  }));
  setBanner("🎉 遊戲開始！輪到 " + S.roster[0].name + " 擲骰子！");
  const polars = S.roster.filter((r) => hasSkill(r, "polar"));
  if (polars.length) appendSkillNote("🐻‍❄️ " + polars.map((r) => r.name).join("、") + "發動【厚皮護體】，開局自帶 1 面防護罩！");
  pushState();
  scheduleBotTurnIfNeeded();
}

function botChooseMonkeyDelta(p, dice) {
  const N = TILES.length;
  const deltas = dice > 1 ? [-1, 0, 1] : [0, 1];
  const tileValue = (idx) => {
    if (S.mines && S.mines[idx] && S.mines[idx].ownerId !== p.id) return -80;
    const t = TILES[idx];
    if (!t) return 0;
    if (t.type === "BONUS") return 60;
    if (t.type === "START") return 55;
    if (t.type === "ITEM") return 35;
    if (t.type === "MINIGAME") return 28;
    if (t.type === "SOLO") return 24;
    if (t.type === "CATEGORY" || t.type === "TRUST") return 18;
    if (t.type === "CHANCE" || t.type === "DUEL") return 8;
    if (t.type === "BOMB" || t.type === "MINE_TILE") return -25;
    return 0;
  };
  let best = 0;
  let bestScore = tileValue((p.pos + dice) % N);
  for (const d of deltas) {
    if (d === 0) continue;
    const sc = tileValue((p.pos + dice + d) % N);
    if (sc >= bestScore + 20) {
      bestScore = sc;
      best = d;
    }
  }
  return best;
}

function hostConfirmMonkeyPick(playerId, delta) {
  if (!isHost() || !S || S.phase !== "monkey_pick" || !S.monkeyPick) return;
  const mp = S.monkeyPick;
  if (mp.playerId !== playerId) return;
  stopHostTimer();
  clearBotTimers();
  const p = rosterP(playerId);
  S.monkeyPick = null;
  if (!p) { hostEndTurn(); return; }
  const d = (delta === 1) ? 1 : ((delta === -1 && mp.dice > 1) ? -1 : 0);
  let monkeyNote = "";
  if (d !== 0 && (p.monkeyLeft || 0) > 0) {
    p.monkeyLeft = Math.max(0, (p.monkeyLeft || 0) - 1);
    monkeyNote = skillNote(p, (d > 0 ? "多走 1 格" : "少走 1 格") + "（剩餘 " + p.monkeyLeft + " 次）！");
  }
  hostExecuteRollMove(p, mp.dice, Math.max(1, mp.dice + (monkeyNote ? d : 0)), monkeyNote);
}

function hostExecuteRollMove(p, dice, totalSteps, extraNote) {
  const from = p.pos;
  const N = TILES.length;
  const rawTo = from + totalSteps;
  const passedStart = rawTo >= N && (rawTo % N) !== 0;
  const landedStart = (rawTo % N) === 0;
  const finalTo = rawTo % N;
  const triggerSlot = passedStart || landedStart;
  const stepsFirst = passedStart ? (N - from) : totalSteps;
  const remainingSteps = passedStart ? (totalSteps - stepsFirst) : 0;
  const firstTo = passedStart ? 0 : finalTo;

  // v45 大象【長鼻超車】：向前移動每嚴格超過一位玩家（不含起點同格與終點同格）+20 分
  let elephantNote = "";
  let overtakeInfo = null;
  if (totalSteps > 0 && hasSkill(p, "elephant")) {
    const overtaken = S.roster.filter((r) => {
      if (r.id === p.id) return false;
      const dist = (r.pos - from + N) % N;
      return dist > 0 && dist < totalSteps;
    });
    if (overtaken.length > 0) {
      const pts = overtaken.length * 20;
      p.score += pts;
      const names = overtaken.map((r) => r.name);
      overtakeInfo = { count: overtaken.length, names, pts };
      elephantNote = skillNote(p, "超過 " + names.join("、") + "（共 " + overtaken.length + " 人），+" + pts + " 分！");
    }
  }

  S.phase = "moving";
  p.pos = firstTo;
  let bonusText = "";
  if (triggerSlot) {
    p.laps++;
    bonusText = passedStart
      ? " 🎄 經過起點！先啟動聖誕拉霸機！（剩餘 " + remainingSteps + " 步稍後繼續走）"
      : " 🎄 抵達起點！啟動聖誕拉霸機！";
  }

  let bunnyNote = "";
  if (dice === 6 && hasSkill(p, "bunny")) {
    p.score += 60;
    bunnyNote = skillNote(p, "擲出 6 點，額外 +60 分！");
  }

  S.animSeq++;
  S.anim = { seq: S.animSeq, type: "roll", playerId: p.id, dice, from, steps: stepsFirst, totalSteps, to: firstTo, lap: triggerSlot, remainingSteps, bunnyNote, overtake: overtakeInfo, cont: { slot: !!triggerSlot, finalTo, remainingSteps, chain: 0 } };
  const stepNote = totalSteps !== dice ? ("（調整為前進 " + totalSteps + " 格）") : "";
  setBanner("🎲 " + p.name + " 擲出 " + dice + " 點" + stepNote + "！" + bonusText);
  if (extraNote) appendSkillNote(extraNote);
  if (bunnyNote) appendSkillNote(bunnyNote);
  if (elephantNote) appendSkillNote(elephantNote);
  pushState();

  // 等骰子動畫 + 棋子跳格 + 落點提示（約 1.6 秒）播完
  const waitMs = 3500 + stepsFirst * 300;
  setHostTimer(waitMs, () => {
    if (triggerSlot) hostStartSlot(p.id, finalTo, 0, remainingSteps);
    else hostResolveLanding(p.id, finalTo, 0);
  });
}

function hostRoll(playerId, forcedDice, opts) {
  const p = rosterP(playerId);
  if (!p) return;
  clearBotTimers();
  const dice = (forcedDice >= 1 && forcedDice <= 6) ? forcedDice : (Math.floor(Math.random() * 6) + 1);
  if (hasSkill(p, "monkey") && (p.monkeyLeft || 0) > 0 && !(opts && opts.fromRemote)) {
    S.phase = "monkey_pick";
    S.monkeyPick = {
      seq: (S.animSeq || 0) + 1,
      playerId: p.id,
      dice,
      from: p.pos,
      usesLeft: p.monkeyLeft,
      dur: MONKEY_PICK_MS,
      remain: MONKEY_PICK_MS
    };
    setBanner("🐵 " + p.name + " 擲出 " + dice + " 點！發動【盪來盪去】，選擇是否調整步數…");
    setHostTimer(MONKEY_PICK_MS, () => {
      if (S && S.phase === "monkey_pick" && S.monkeyPick && S.monkeyPick.playerId === p.id) {
        hostConfirmMonkeyPick(p.id, 0);
      }
    });
    pushState();
    if (p.isBot) {
      addBotTimer(700 + Math.random() * 450, () => {
        if (S && S.phase === "monkey_pick" && S.monkeyPick && S.monkeyPick.playerId === p.id) {
          hostConfirmMonkeyPick(p.id, botChooseMonkeyDelta(p, dice));
        }
      });
    }
    return;
  }
  hostExecuteRollMove(p, dice, dice, "");
}

function hostUseItem(playerId, idx, targetId, val) {
  const p = rosterP(playerId);
  if (!p || idx < 0 || idx >= p.items.length) return;
  const itemId = p.items[idx];
  const item = ITEMS[itemId];
  if (!item) return;

  const opponents = S.roster.filter((r) => r.id !== p.id);

  // 驗證需要目標的道具
  if ((item.mode === "target" || item.mode === "target_cat") && !opponents.length) {
    setBanner("沒有其他對手可以使用 " + item.name + "！");
    pushState();
    return;
  }

  // 地雷卡：起點或已有地雷不可重複埋（不消耗卡片）
  if (itemId === "landmine") {
    if (!S.mines) S.mines = {};
    if (p.pos === 0 || S.mines[p.pos]) {
      setBanner("⚠️ 起點或已有地雷的格子不能再埋地雷！");
      pushState();
      return;
    }
  }

  // 移除道具
  p.items.splice(idx, 1);
  p.itemsUsed++;

  if (itemId === "landmine") {
    S.mines[p.pos] = { ownerId: p.id, ownerName: p.name };
    noteItemFx("landmine", "💣 地雷卡生效！" + p.name + " 在 #" + p.pos + " 埋了一顆地雷，之後踩到的人會扣 150 分", p.id);
    setBanner("💣 " + p.name + " 在 #" + p.pos + " 埋下了一顆 3D 地雷！");
    pushState();
    return;
  }

  if (itemId === "double") {
    p.doubleNext = true;
    noteItemFx("double", "✨ 雙倍卡生效！" + p.name + " 下一題答對的得分會變成 2 倍", p.id);
    setBanner("✨ " + p.name + " 啟用【雙倍卡】！下一題答對得分 ×2！");
    pushState();
    return;
  }

  if (itemId === "shield") {
    p.shield = true;
    noteItemFx("shield", "🛡️ 防護罩生效！" + p.name + " 已套上護盾，會擋掉下一次扣分或攻擊", p.id);
    setBanner("🛡️ " + p.name + " 套上了【防護罩】！");
    pushState();
    return;
  }

  if (itemId === "fifty_fifty") {
    p.fiftyFifty = true;
    noteItemFx("fifty_fifty", "✂️ 刪選項卡生效！" + p.name + " 下一題作答時會自動刪掉 2 個錯誤選項", p.id);
    setBanner("✂️ " + p.name + " 啟用【刪選項卡】！下一題自動刪去 2 個錯選項！");
    pushState();
    return;
  }

  if (itemId === "steal") {
    const t = rosterP(targetId) || opponents[0];
    hostTryTargetedAttack(p, t, "steal", null);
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
    hostTryTargetedAttack(p, t, "rob_leader", want);
    return;
  }

  if (itemId === "heist_top") {
    if (!opponents.length) {
      setBanner("👑 沒有其他對手可以財神劫富！");
      pushState();
      return;
    }
    const sortedAll = S.roster.slice().sort((a, b) => b.score - a.score);
    const iAmLeader = sortedAll[0].id === p.id;
    const sortedOpp = opponents.slice().sort((a, b) => b.score - a.score);
    const t = iAmLeader ? (sortedOpp[0] || sortedAll[1]) : sortedAll[0];
    hostTryTargetedAttack(p, t, "heist_top", 150);
    return;
  }

  if (itemId === "golden_double") {
    p.goldenDouble = true;
    noteItemFx("golden_double", "⚡ 黃金倍增券生效！" + p.name + " 下一次答題得分 ×2，還多拿 +100 分紅包", p.id);
    setBanner("⚡ " + p.name + " 啟用【黃金倍增券】！下一次答題得分 ×2，再送 +100 分紅包！");
    pushState();
    return;
  }

  if (itemId === "freeze") {
    const t = rosterP(targetId) || opponents[0];
    hostTryTargetedAttack(p, t, "freeze", null);
    return;
  }

  if (itemId === "swap_score") {
    const t = rosterP(targetId) || opponents[0];
    hostTryTargetedAttack(p, t, "swap_score", null);
    return;
  }

  if (itemId === "assign_cat") {
    const t = rosterP(targetId) || opponents[0];
    const picked = validCategoryPickForMode(val);
    const cIdx = picked != null ? picked : randomCategoryPickForMode();
    hostTryTargetedAttack(p, t, "assign_cat", cIdx);
    return;
  }

  if (itemId === "remote_dice") {
    const d = Math.max(1, Math.min(6, Number(val) || 1));
    noteItemFx("remote_dice", "🎯 遙控骰子生效！" + p.name + " 指定骰出 " + d + " 點，前進 " + d + " 格", p.id);
    hostRoll(p.id, d, { fromRemote: true });
    return;
  }

  if (itemId === "teleport") {
    const from = p.pos;
    const candidates = [];
    for (let ti = 0; ti < TILES.length; ti++) {
      if (ti !== from) candidates.push(ti);
    }
    let to = candidates[Math.floor(Math.random() * candidates.length)];
    if (forcedTeleportTo != null && candidates.includes(forcedTeleportTo)) to = forcedTeleportTo;
    forcedTeleportTo = null;
    S.phase = "moving";
    p.pos = to;
    let extra = "";
    if (to === 0) {
      p.laps++;
      extra = " 傳送到起點，準備拉霸！";
    }
    S.animSeq++;
    S.anim = { seq: S.animSeq, type: "teleport", playerId: p.id, from, to, lap: to === 0, cont: { slot: to === 0, finalTo: to, remainingSteps: 0, chain: 0 } };
    noteItemFx("teleport", "🌀 傳送卡生效！" + p.name + " 被隨機傳送到 #" + to + "「" + TILES[to].short + "」，並觸發那一格的效果", p.id);
    setBanner("🌀 " + p.name + " 隨機傳送到 #" + to + "「" + TILES[to].short + "」！" + extra);
    pushState();
    setHostTimer(2700, () => {
      if (to === 0) hostStartSlot(p.id, to, 0);
      else hostResolveLanding(p.id, to, 0);
    });
  }
}

/* ---------- v11: 目標攻擊＋即時防護罩反制＋題中道具 ---------- */
function hostTryTargetedAttack(p, t, itemId, val) {
  const item = ITEMS[itemId];
  if (!p || !t || !item) return;
  if (t.shield) {
    t.shield = false;
    S.shieldBlockSeq = (S.shieldBlockSeq || 0) + 1;
    noteItemFx("shield", "🛡️ 防護罩生效！幫 " + t.name + " 擋掉了 " + p.name + " 的" + item.name + "！", t.id);
    setBanner("🛡️ " + t.name + " 的防護罩擋掉了 " + p.name + " 的" + item.name + "！");
    pushState();
    return;
  }
  if (t.items && t.items.includes("shield")) {
    S.phase = "shield_counter";
    S.counter = {
      seq: (S.v || 0) + 1,
      attackerId: p.id,
      targetId: t.id,
      itemId,
      itemName: item.name,
      itemIcon: item.icon,
      val: val == null ? null : val,
      dur: SHIELD_COUNTER_MS,
      remain: SHIELD_COUNTER_MS
    };
    setBanner("⚡ " + p.name + " 對 " + t.name + " 使用【" + item.name + "】！等待 " + t.name + " 是否發動 🛡️ 防護罩…");
    setHostTimer(SHIELD_COUNTER_MS, () => hostResolveShieldCounter(t.id, false));
    pushState();
    if (t.isBot) {
      const chance = ["swap_score", "rob_leader", "steal", "heist_top"].includes(itemId) ? 0.75 : 0.5;
      addBotTimer(1300, () => {
        if (S && S.phase === "shield_counter" && S.counter && S.counter.targetId === t.id) {
          hostResolveShieldCounter(t.id, Math.random() < chance);
        }
      });
    }
    return;
  }
  hostExecuteAttack(p, t, itemId, val);
}

function foxBonus(p, t, amt) {
  if (!p || !t || !(amt > 0) || !hasSkill(p, "fox")) return;
  const extra = Math.min(40, Math.max(0, t.score));
  if (extra <= 0) return;
  t.score -= extra;
  p.score += extra;
  appendSkillNote(skillNote(p, "額外多撈 +" + extra + " 分！"));
}

function hostExecuteAttack(p, t, itemId, val) {
  if (!p || !t) { pushState(); return; }
  if (itemId === "steal") {
    const amt = Math.min(150, t.score);
    t.score -= amt;
    p.score += amt;
    noteItemFx("steal", "🦝 偷分卡生效！" + p.name + " 從 " + t.name + " 身上偷走 " + amt + " 分", p.id);
    setBanner("🦝 " + p.name + " 對 " + t.name + " 使用偷分卡，偷走 " + amt + " 分！");
    foxBonus(p, t, amt);
    pushState();
    checkImmediateScoreEnd();
  } else if (itemId === "rob_leader") {
    const want = Number(val) || 200;
    const amt = Math.min(want, t.score);
    t.score -= amt;
    p.score += amt;
    noteItemFx("rob_leader", "👑 劫富卡生效！" + p.name + " 從 " + t.name + " 身上搶走 " + amt + " 分", p.id);
    setBanner("👑 " + p.name + " 使用劫富卡，從 " + t.name + " 搶走 " + amt + " 分！");
    foxBonus(p, t, amt);
    pushState();
    checkImmediateScoreEnd();
  } else if (itemId === "heist_top") {
    const want = Number(val) || 150;
    const amt = Math.min(want, t.score);
    t.score -= amt;
    p.score += amt;
    noteItemFx("heist_top", "👑 財神劫富生效！" + p.name + " 從 " + t.name + " 身上吸取 " + amt + " 分", p.id);
    setBanner("👑 " + p.name + " 發動【財神劫富】，從 " + t.name + " 吸取 " + amt + " 分！");
    pushState();
    checkImmediateScoreEnd();
  } else if (itemId === "freeze") {
    t.frozen = true;
    noteItemFx("freeze", "❄️ 凍結卡生效！" + t.name + " 在下一題全場搶答時，搶答鈕會晚 3 秒才能按", t.id);
    setBanner("❄️ " + p.name + " 凍結了 " + t.name + "！下一題全場搶答將晚 3 秒解鎖！");
    pushState();
  } else if (itemId === "swap_score") {
    const tmp = p.score;
    p.score = t.score;
    t.score = tmp;
    noteItemFx("swap_score", "🔄 分數互換卡生效！" + p.name + " 和 " + t.name + " 的總分互換了", p.id);
    setBanner("🔄 " + p.name + " 與 " + t.name + " 互換總分！");
    pushState();
    checkImmediateScoreEnd();
  } else if (itemId === "assign_cat") {
    const pickedApply = validCategoryPickForMode(val);
    const cIdx = pickedApply != null ? pickedApply : randomCategoryPickForMode();
    t.forcedCat = cIdx;
    noteItemFx("assign_cat", "🎯 指定出題卡生效！" + t.name + " 下一題一定會考【" + categoryPickLabel(cIdx) + "】", t.id);
    setBanner("🎯 " + p.name + " 對 " + t.name + " 使用【指定出題卡】！下一題必考【" + categoryPickLabel(cIdx) + "】！");
    pushState();
  }
}

function hostResolveShieldCounter(playerId, useShield) {
  if (!S || S.phase !== "shield_counter" || !S.counter || S.counter.targetId !== playerId) return;
  stopHostTimer();
  clearBotTimers();
  const c = S.counter;
  const p = rosterP(c.attackerId);
  const t = rosterP(c.targetId);
  S.counter = null;
  S.phase = "turn_ready";

  if (useShield && t && t.items && t.items.includes("shield")) {
    t.items.splice(t.items.indexOf("shield"), 1);
    t.itemsUsed++;
    S.shieldBlockSeq = (S.shieldBlockSeq || 0) + 1;
    noteItemFx("shield", "🛡️ 防護罩生效！幫 " + t.name + " 擋掉了 " + (p ? p.name : "對手") + " 的【" + c.itemName + "】！", t.id);
    setBanner("🛡️ " + t.name + " 即時發動防護罩，擋掉了 " + (p ? p.name : "對手") + " 的【" + c.itemName + "】！");
    pushState();
  } else {
    hostExecuteAttack(p, t, c.itemId, c.val);
  }

  if (S.status === "playing" && S.phase === "turn_ready" && p && p.isBot && currentTurnPlayer()?.id === p.id) {
    addBotTimer(700, () => {
      if (S && S.status === "playing" && S.phase === "turn_ready" && currentTurnPlayer()?.id === p.id) {
        hostRoll(p.id, null);
      }
    });
  }
}

function hostUseLiveItem(playerId, itemId) {
  if (!isHost() || !S || S.status !== "playing") return;
  const p = rosterP(playerId);
  if (!p || !p.items || !p.items.includes(itemId)) return;

  if (itemId === "fifty_fifty") {
    if (S.phase === "quiz" && S.q && S.q.phase === "answer" && S.q.answering === playerId && (!S.q.eliminated || !S.q.eliminated.length)) {
      p.items.splice(p.items.indexOf("fifty_fifty"), 1);
      p.itemsUsed++;
      const wrongIndices = [0, 1, 2, 3].filter((i) => S.q.perm[i] !== 0);
      S.q.eliminated = shuffle(wrongIndices).slice(0, 2);
      S.liveItemSeq = (S.liveItemSeq || 0) + 1;
      noteItemFx("fifty_fifty", "✂️ 刪選項卡生效！幫 " + p.name + " 刪掉了 2 個錯誤選項", p.id);
      S.lastLiveItem = { seq: S.liveItemSeq, playerId, itemId, text: "✂️ " + p.name + " 臨場使用【刪選項卡】，刪去 2 個錯選項！" };
      setBanner(S.lastLiveItem.text);
      pushState();
      return;
    }
    if (S.phase === "bomb_relay" && S.bomb && S.bomb.phase === "tick" && S.bomb.holderId === playerId && (!S.bomb.eliminated || !S.bomb.eliminated.length)) {
      p.items.splice(p.items.indexOf("fifty_fifty"), 1);
      p.itemsUsed++;
      const wrongIndices = [0, 1, 2, 3].filter((i) => S.bomb.perm[i] !== 0);
      S.bomb.eliminated = shuffle(wrongIndices).slice(0, 2);
      S.liveItemSeq = (S.liveItemSeq || 0) + 1;
      noteItemFx("fifty_fifty", "✂️ 刪選項卡生效！幫 " + p.name + " 刪掉了 2 個錯誤選項", p.id);
      S.lastLiveItem = { seq: S.liveItemSeq, playerId, itemId, text: "✂️ " + p.name + " 在炸彈接力使用【刪選項卡】！" };
      setBanner(S.lastLiveItem.text);
      pushState();
      return;
    }
    if (S.phase === "trust_quiz" && S.trust && isTrustMember(playerId) && S.trust.answers[playerId] == null) {
      const elim = (S.trust.eliminated && S.trust.eliminated[playerId]) || [];
      if (!elim.length) {
        p.items.splice(p.items.indexOf("fifty_fifty"), 1);
        p.itemsUsed++;
        const wrongIndices = [0, 1, 2, 3].filter((i) => S.trust.perm[i] !== 0);
        if (!S.trust.eliminated) S.trust.eliminated = {};
        S.trust.eliminated[playerId] = shuffle(wrongIndices).slice(0, 2);
        S.liveItemSeq = (S.liveItemSeq || 0) + 1;
        noteItemFx("fifty_fifty", "✂️ 刪選項卡生效！幫 " + p.name + " 刪掉了 2 個錯誤選項", p.id);
        S.lastLiveItem = { seq: S.liveItemSeq, playerId, itemId, text: "✂️ " + p.name + " 在信任大考驗使用【刪選項卡】！" };
        setBanner(S.lastLiveItem.text);
        pushState();
        return;
      }
    }
  }

  if (itemId === "double") {
    if (S.phase === "quiz" && S.q && !p.doubleNext) {
      const canInBuzz = S.q.phase === "buzz" && !S.q.locked.includes(playerId) &&
        (S.q.mode !== "DUEL" || !S.q.duel || playerId === S.q.duel.challengerId || playerId === S.q.duel.opponentId);
      const canInAns = S.q.phase === "answer" && S.q.answering === playerId;
      if (canInBuzz || canInAns) {
        p.items.splice(p.items.indexOf("double"), 1);
        p.itemsUsed++;
        p.doubleNext = true;
        S.liveItemSeq = (S.liveItemSeq || 0) + 1;
        noteItemFx("double", "✨ 雙倍卡生效！" + p.name + " 這題答對的得分會變成 2 倍", p.id);
        S.lastLiveItem = { seq: S.liveItemSeq, playerId, itemId, text: "✨ " + p.name + " 臨場啟用【雙倍卡】！這題答對得分 ×2！" };
        setBanner(S.lastLiveItem.text);
        pushState();
      }
    }
  }

  if (itemId === "golden_double") {
    if (S.phase === "quiz" && S.q && !p.goldenDouble) {
      const canInBuzz = S.q.phase === "buzz" && !S.q.locked.includes(playerId) &&
        (S.q.mode !== "DUEL" || !S.q.duel || playerId === S.q.duel.challengerId || playerId === S.q.duel.opponentId);
      const canInAns = S.q.phase === "answer" && S.q.answering === playerId;
      if (canInBuzz || canInAns) {
        p.items.splice(p.items.indexOf("golden_double"), 1);
        p.itemsUsed++;
        p.goldenDouble = true;
        S.liveItemSeq = (S.liveItemSeq || 0) + 1;
        noteItemFx("golden_double", "⚡ 黃金倍增券生效！" + p.name + " 這題答對得分 ×2，還多拿 +100 分紅包", p.id);
        S.lastLiveItem = { seq: S.liveItemSeq, playerId, itemId, text: "⚡ " + p.name + " 臨場啟用【黃金倍增券】！這題答對得分 ×2 再 +100！" };
        setBanner(S.lastLiveItem.text);
        pushState();
      }
    }
  }
}

/* ---------- v11: 個人獨享格自選類別 ---------- */
function hostStartCatPick(playerId, basePts) {
  const p = rosterP(playerId);
  if (!p) { hostEndTurn(); return; }
  S.phase = "cat_pick";
  S.catPick = {
    playerId: p.id,
    basePts: basePts || 150,
    dur: CAT_PICK_MS,
    remain: CAT_PICK_MS
  };
  setBanner("🎯 " + p.name + " 踩到個人獨享格！請選擇題目類別！");
  setHostTimer(CAT_PICK_MS, () => {
    if (S && S.phase === "cat_pick" && S.catPick) {
      hostConfirmCatPick(S.catPick.playerId, null);
    }
  });
  pushState();
  if (p.isBot) {
    addBotTimer(1100, () => {
      if (S && S.phase === "cat_pick" && S.catPick && S.catPick.playerId === p.id) {
        hostConfirmCatPick(p.id, randomCategoryPickForMode());
      }
    });
  }
}

function hostConfirmCatPick(playerId, catIdx) {
  if (!S || S.phase !== "cat_pick" || !S.catPick || S.catPick.playerId !== playerId) return;
  stopHostTimer();
  clearBotTimers();
  const basePts = S.catPick.basePts || 150;
  S.catPick = null;
  hostStartQuiz("SOLO", playerId, normalizeCategoryPick(catIdx), basePts);
}

function hostTriggerTile(playerId, tileIdx, chainDepth) {
  const p = rosterP(playerId);
  const tile = TILES[tileIdx];
  if (!p || !tile) { hostEndTurn(); return; }

  if (tile.type === "START") {
    setBanner("🏁 " + p.name + " 停在起點，拉霸結束，準備下一回合！");
    pushState();
    setHostTimer(1200, hostEndTurn);
    return;
  }

  if (tile.type === "BONUS") {
    p.score += 120;
    setBanner("💰 " + p.name + " 踩到紅利格，直接獲得 +120 分！");
    if (hasSkill(p, "dog")) {
      p.score += 40;
      appendSkillNote(skillNote(p, "額外多撿 +40 分！"));
    }
    pushState();
    if (checkImmediateScoreEnd()) return;
    setHostTimer(1500, hostEndTurn);
    return;
  }

  if (tile.type === "ITEM") {
    if (p.items.length < MAX_ITEMS) {
      const draw = drawItemFor(p);
      const newId = draw.id;
      p.items.push(newId);
      setBanner(draw.underdog
        ? ("🎁 " + p.name + " 踩到道具格，逆轉補給！抽到【" + ITEMS[newId].icon + " " + ITEMS[newId].name + "】！")
        : ("🎁 " + p.name + " 踩到道具格，獲得【" + ITEMS[newId].icon + " " + ITEMS[newId].name + "】！"));
    } else {
      p.score += 80;
      setBanner("🎁 " + p.name + " 道具袋滿了，自動轉換成 +80 分獎金！");
    }
    pushState();
    if (checkImmediateScoreEnd()) return;
    setHostTimer(1500, hostEndTurn);
    return;
  }

  if (tile.type === "MINE_TILE") {
    if (!S.mines) S.mines = {};
    S.mines[tileIdx] = { ownerId: p.id, ownerName: p.name };
    setBanner("💣 " + p.name + " 在佈雷站埋下了一顆地雷，下一個踩到的人就慘了！");
    pushState();
    setHostTimer(1600, hostEndTurn);
    return;
  }

  if (tile.type === "DUEL") {
    hostStartDuelSetup(p.id);
    return;
  }

  if (tile.type === "BOMB") {
    hostStartBombRelay(p.id);
    return;
  }

  if (tile.type === "TRUST") {
    hostStartTrustTrial(p.id);
    return;
  }

  if (tile.type === "MINIGAME") {
    hostStartMinigame(p.id);
    return;
  }

  if (tile.type === "CHANCE") {
    hostTriggerChance(p, chainDepth || 0);
    return;
  }

  if (tile.type === "SOLO") {
    if (validCategoryPickForMode(p.forcedCat) != null) {
      const fc = validCategoryPickForMode(p.forcedCat);
      p.forcedCat = null;
      hostStartQuiz("SOLO", p.id, fc, 150, null, "🎯 指定出題生效！本題必考【" + categoryPickLabel(fc) + "】！");
    } else {
      hostStartCatPick(p.id, 150);
    }
    return;
  }

  if (tile.type === "CATEGORY") {
    hostStartQuiz("CATEGORY", p.id, randomCategoryPickForMode(), 180);
    return;
  }

  // BUZZ (including Corner #20 Super Buzz with pts: 250)
  hostStartQuiz("BUZZ", p.id, null, tile.pts || 150);
}

// 命運卡移動（香蕉皮後退／火箭前進）或傳送卡落地後，要結算「新格子」的效果；先結算地雷引爆。
const MAX_TILE_CHAIN = 1;
let forcedChanceId = null;   // 僅 debug=1 測試用
let forcedTeleportTo = null; // 僅 debug=1 測試用
let trustSecrets = {};       // 房主私有：平分／獨吞選擇，揭曉前不廣播
let debugHoldTrustBots = false;
let forcedBlindBoxPrize = null; // 僅 debug=1 測試用
let debugHoldBlindBoxBots = false;
let blindBoxAdvanceTurn = true;
let minoritySecrets = {};    // 房主私有：揭曉前不廣播投票內容
let minorityDeck = [];       // 房主私有：少數派題庫洗牌佇列
let debugHoldMinorityBots = false;

function hostResolveLanding(playerId, tileIdx, chainDepth, skipMine) {
  chainDepth = chainDepth || 0;
  const p = rosterP(playerId);
  if (!skipMine && p && S.mines && S.mines[tileIdx]) {
    const mine = S.mines[tileIdx];
    delete S.mines[tileIdx];
    S.blastSeq = (S.blastSeq || 0) + 1;
    const blocked = !!p.shield;
    const beforeScore = p.score;
    let loss = 0;
    if (blocked) {
      p.shield = false;
      noteItemFx("shield", "🛡️ 防護罩生效！幫 " + p.name + " 擋掉這次地雷扣分！", p.id);
      setBanner("🛡️ " + p.name + " 的防護罩擋掉了 " + mine.ownerName + " 埋的地雷！");
    } else {
      loss = Math.min(p.score, 150);
      let catNote = "";
      if (loss > 0 && hasSkill(p, "cat")) {
        const halved = Math.round(loss / 2);
        catNote = skillNote(p, "扣分減半（" + loss + " → " + halved + " 分）！");
        loss = halved;
      }
      p.score -= loss;
      setBanner("💥 " + p.name + " 踩到 " + mine.ownerName + " 埋的地雷！扣 " + loss + " 分！");
      appendSkillNote(catNote, { inlineOnly: true });
      S.lastBlast = { seq: S.blastSeq, tileIdx, victimId: p.id, victimName: p.name, ownerName: mine.ownerName, blocked, loss, beforeScore, afterScore: p.score, skillNote: catNote };
    }
    if (!blocked && loss > 0) p.minesHit = (p.minesHit || 0) + 1;
    if (blocked) S.lastBlast = { seq: S.blastSeq, tileIdx, victimId: p.id, victimName: p.name, ownerName: mine.ownerName, blocked, loss, beforeScore, afterScore: p.score, skillNote: "" };
    pushState();
    setHostTimer(MINE_BLAST_MS, () => {
      if (checkImmediateScoreEnd()) return;
      hostResolveLanding(playerId, tileIdx, chainDepth, true);
    });
    return;
  }
  const tile = TILES[tileIdx];
  if (tile && tile.type === "CHANCE" && chainDepth >= MAX_TILE_CHAIN) {
    setBanner("🎴 " + (p ? p.name : "玩家") + " 又停在命運格，本回合不再抽卡，回合結束。");
    pushState();
    setHostTimer(1500, hostEndTurn);
    return;
  }
  hostTriggerTile(playerId, tileIdx, chainDepth);
}

/* ---------- v23: 經過起點・歡樂拉霸機 ---------- */
let forcedSlotKind = null; // 僅 debug=1 測試用

function pickSlotSymbol(list) {
  return list[Math.floor(Math.random() * list.length)];
}

function shuffleSlot(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = a[i];
    a[i] = a[j];
    a[j] = tmp;
  }
  return a;
}

function makeSlotReels(kind) {
  if (kind === "diamond3") return ["diamond", "diamond", "diamond"];
  if (kind === "coin3") return ["coin", "coin", "coin"];
  if (kind === "gift3") return ["gift", "gift", "gift"];
  if (kind === "bomb3") return ["bomb", "bomb", "bomb"];
  if (kind === "pair") {
    const match = pickSlotSymbol(SLOT_NON_BOMB);
    let other = pickSlotSymbol(SLOT_SYMBOLS);
    while (other === match) other = pickSlotSymbol(SLOT_SYMBOLS);
    const reels = [match, match, other];
    return shuffleSlot(reels);
  }
  const pool = shuffleSlot(SLOT_SYMBOLS).slice(0, 3);
  return pool;
}

function rollSlotOutcome() {
  if (forcedSlotKind) {
    const kind = forcedSlotKind;
    forcedSlotKind = null;
    return { kind, reels: makeSlotReels(kind) };
  }
  const r = Math.random();
  let kind = "miss";
  if (r < 0.06) kind = "diamond3";
  else if (r < 0.16) kind = "coin3";
  else if (r < 0.26) kind = "gift3";
  else if (r < 0.62) kind = "pair";
  else if (r < 0.80) kind = "bomb3";
  return { kind, reels: makeSlotReels(kind) };
}

function describeSlotOutcome(kind, p, itemId) {
  if (kind === "diamond3") {
    if (!p || p.score <= 0) return { title: "💎💎💎 分數加倍大獎！", detail: "目前 0 分，保底 +200 分！", jackpot: true };
    return { title: "💎💎💎 分數 ×2 加倍大獎！", detail: "目前分數加倍，最多 +600 分！", jackpot: true };
  }
  if (kind === "coin3") return { title: "🪙🪙🪙 金幣大獎！", detail: "", jackpot: true };
  if (kind === "gift3") {
    const item = itemId && ITEMS[itemId] ? ITEMS[itemId] : null;
    return {
      title: "🎁🎁🎁 聖誕驚喜箱！",
      detail: item ? ("隨機獲得【" + item.icon + " " + item.name + "】") : "道具袋滿了，改領分數",
      jackpot: true
    };
  }
  if (kind === "pair") return { title: "二連中獎！", detail: "", jackpot: false };
  if (kind === "bomb3") return { title: "💣💣💣 炸彈三連・分數倒扣！", detail: "最低扣到 0 分", jackpot: false, bomb: true };
  return { title: "沒連線・安慰獎", detail: "", jackpot: false };
}

function applySlotOutcome(p, kind) {
  const before = p.score;
  let delta = 0;
  let itemId = null;
  let slotUnderdog = false;
  if (kind === "diamond3") {
    delta = before <= 0 ? 200 : Math.min(before, 600);
    p.score = before + delta;
  } else if (kind === "coin3") {
    delta = 300;
    p.score += 300;
  } else if (kind === "gift3") {
    delta = 100;
    p.score += 100;
    if (p.items.length < MAX_ITEMS) {
      const slotDraw = drawItemFor(p);
      itemId = slotDraw.id;
      slotUnderdog = slotDraw.underdog;
      p.items.push(itemId);
    }
  } else if (kind === "pair") {
    delta = 120;
    p.score += 120;
  } else if (kind === "bomb3") {
    delta = -Math.min(before, 150);
    p.score = Math.max(0, before - 150);
  } else {
    delta = 50;
    p.score += 50;
  }
  p.slotSpins = (p.slotSpins || 0) + 1;
  p.slotNet = (p.slotNet || 0) + delta;
  const info = describeSlotOutcome(kind, { score: before }, itemId);
  let detail = info.detail;
  if (slotUnderdog && itemId) detail = underdogLabel(itemId);
  return { kind, delta, itemId, before, after: p.score, title: info.title, detail, jackpot: !!info.jackpot, bomb: !!info.bomb, isUnderdogSupply: slotUnderdog };
}

function hostStartSlot(playerId, pendingTilePos, chainDepth, remainingSteps) {
  if (!isHost() || !S || S.status !== "playing") return;
  const p = rosterP(playerId);
  if (!p) {
    hostResolveLanding(playerId, pendingTilePos, chainDepth || 0);
    return;
  }
  stopHostTimer();
  clearBotTimers();
  const remSteps = Math.max(0, Number(remainingSteps) || 0);
  S.phase = "slot";
  S.slot = {
    seq: (S.v || 0) + 1,
    playerId: p.id,
    playerName: p.name,
    playerAv: p.av,
    status: "showcase",
    reels: ["star", "coin", "gift"],
    outcome: null,
    pendingTilePos: pendingTilePos,
    remainingSteps: remSteps,
    chainDepth: chainDepth || 0,
    dur: SLOT_SHOWCASE_MS,
    remain: SLOT_SHOWCASE_MS
  };
  setBanner(remSteps > 0
    ? ("🎄 " + p.name + " 經過起點！先啟動聖誕拉霸機！（剩餘 " + remSteps + " 步稍後繼續走）")
    : ("🎄 " + p.name + " 抵達起點！啟動聖誕拉霸機！"));
  setHostTimer(SLOT_SHOWCASE_MS, hostBeginSlotReady);
  pushState();
}

function hostBeginSlotReady() {
  if (!isHost() || !S || S.status !== "playing" || S.phase !== "slot" || !S.slot || S.slot.status !== "showcase") return;
  const p = rosterP(S.slot.playerId);
  S.slot.status = "ready";
  S.slot.dur = SLOT_READY_MS;
  S.slot.remain = SLOT_READY_MS;
  setBanner("🎰 " + (p ? p.name : "玩家") + " 請拉桿開獎！");
  setHostTimer(SLOT_READY_MS, () => hostPullSlot(S.slot && S.slot.playerId, true));
  pushState();
  if (p && p.isBot) {
    addBotTimer(SLOT_BOT_MS, () => {
      if (S && S.status === "playing" && S.phase === "slot" && S.slot && S.slot.status === "ready" && S.slot.playerId === p.id) {
        hostPullSlot(p.id, false);
      }
    });
  }
}

function hostPullSlot(playerId, auto) {
  if (!isHost() || !S || S.status !== "playing" || S.phase !== "slot" || !S.slot || S.slot.status !== "ready") return;
  if (playerId && S.slot.playerId !== playerId) return;
  stopHostTimer();
  clearBotTimers();
  const rolled = rollSlotOutcome();
  S.slot.status = "spinning";
  S.slot.reels = rolled.reels;
  S.slot.kind = rolled.kind;
  S.slot.dur = SLOT_SPIN_MS;
  S.slot.remain = SLOT_SPIN_MS;
  S.slot.auto = !!auto;
  setBanner("🎰 " + (S.slot.playerName || nameOf(S.slot.playerId)) + " 拉下拉桿，轉輪飛轉中！");
  setHostTimer(SLOT_SPIN_MS, hostRevealSlot);
  pushState();
}

function hostRevealSlot() {
  if (!isHost() || !S || S.status !== "playing" || S.phase !== "slot" || !S.slot || S.slot.status !== "spinning") return;
  const p = rosterP(S.slot.playerId);
  if (!p) {
    const pending = S.slot.pendingTilePos;
    const chain = S.slot.chainDepth || 0;
    const pid = S.slot.playerId;
    S.slot = null;
    hostResolveLanding(pid, pending, chain);
    return;
  }
  const outcome = applySlotOutcome(p, S.slot.kind || "miss");
  S.slot.status = "done";
  S.slot.outcome = outcome;
  S.slot.dur = SLOT_RESULT_MS;
  S.slot.remain = SLOT_RESULT_MS;
  let pigNote = "";
  if (hasSkill(p, "pig")) {
    p.score += 50;
    p.slotNet = (p.slotNet || 0) + 50;
    outcome.pigBonus = 50;
    outcome.after = p.score;
    pigNote = skillNote(p, "保底多領 +50 分！");
  }
  const deltaTxt = (outcome.delta > 0 ? "+" : "") + outcome.delta + " 分";
  setBanner("🎰 " + p.name + " 拉霸結果：" + outcome.title + "（" + deltaTxt + "）");
  appendSkillNote(pigNote);
  pushState();
  setHostTimer(SLOT_RESULT_MS, hostBeginSlotExit);
}

function hostBeginSlotExit() {
  if (!isHost() || !S || S.status !== "playing" || S.phase !== "slot" || !S.slot || S.slot.status !== "done") return;
  S.slot.status = "exit";
  S.slot.dur = SLOT_EXIT_MS;
  S.slot.remain = SLOT_EXIT_MS;
  pushState();
  setHostTimer(SLOT_EXIT_MS, hostFinishSlot);
}

function hostFinishSlot() {
  if (!isHost() || !S || !S.slot) return;
  const pending = S.slot.pendingTilePos;
  const remSteps = S.slot.remainingSteps || 0;
  const chain = S.slot.chainDepth || 0;
  const pid = S.slot.playerId;
  S.slot = null;
  if (S.status !== "playing") return;
  if (checkImmediateScoreEnd()) return;
  if (remSteps > 0) {
    const p = rosterP(pid);
    if (!p) { hostEndTurn(); return; }
    p.pos = pending;
    S.phase = "moving";
    S.animSeq++;
    S.anim = { seq: S.animSeq, type: "resume", playerId: pid, from: 0, steps: remSteps, to: pending, lap: false, remainingSteps: 0, cont: { slot: false, finalTo: pending, remainingSteps: 0, chain } };
    setBanner("🚶 " + p.name + " 拉霸結束，繼續走完剩餘 " + remSteps + " 步！");
    pushState();
    setHostTimer(remSteps * 300 + 2100, () => hostResolveLanding(pid, pending, chain));
    return;
  }
  hostResolveLanding(pid, pending, chain);
}

/* ---------- Feature A: 1v1 單挑 PK 與場外下注 ---------- */
function hostStartDuelSetup(challengerId) {
  const p = rosterP(challengerId);
  const opponents = S.roster.filter((r) => r.id !== challengerId);
  if (!p || !opponents.length) {
    setBanner("⚔️ 單人練習模式！改觸發 200 分高分獨享題！");
    hostStartQuiz("SOLO", challengerId, null, 200);
    return;
  }
  S.phase = "duel_setup";
  S.duel = {
    challengerId: p.id,
    opponentId: opponents[0].id,
    stake: 100,
    catIdx: null,
    bets: {},
    dur: DUEL_SETUP_MS,
    remain: DUEL_SETUP_MS
  };
  setBanner("⚔️ " + p.name + " 踩到 1v1 單挑格！請點名對手並選擇押注分數！");
  setHostTimer(DUEL_SETUP_MS, () => {
    if (S && S.phase === "duel_setup" && S.duel) {
      hostConfirmDuel(S.duel.challengerId, S.duel.opponentId, S.duel.stake);
    }
  });
  pushState();
  if (p.isBot) {
    const bestOpp = opponents.slice().sort((a, b) => b.score - a.score)[0];
    const botStake = p.score >= 200 ? 200 : 100;
    addBotTimer(1100, () => {
      if (S && S.phase === "duel_setup" && S.duel && S.duel.challengerId === p.id) {
        hostConfirmDuel(p.id, bestOpp.id, botStake);
      }
    });
  }
}

function hostConfirmDuel(playerId, opponentId, stake, catIdx) {
  if (!S || S.phase !== "duel_setup" || !S.duel || S.duel.challengerId !== playerId) return;
  const opp = S.roster.find((r) => r.id === opponentId && r.id !== playerId) || S.roster.find((r) => r.id !== playerId);
  if (!opp) { hostEndTurn(); return; }
  stopHostTimer();
  clearBotTimers();
  const validStake = [100, 200, 300].includes(Number(stake)) ? Number(stake) : 100;
  const validCat = validCategoryPickForMode(catIdx);
  S.duel.opponentId = opp.id;
  S.duel.stake = validStake;
  S.duel.catIdx = validCat;
  S.duel.bets = {};

  const spectators = S.roster.filter((r) => r.id !== playerId && r.id !== opp.id);
  if (!spectators.length) {
    hostStartDuelQuiz();
    return;
  }
  S.phase = "duel_bet";
  S.duel.dur = DUEL_BET_MS;
  S.duel.remain = DUEL_BET_MS;
  setBanner("🎲 場外下注！" + nameOf(playerId) + " vs " + opp.name + "（押注 " + validStake + " 分），旁觀者可免費猜誰贏，搶答中直到勝負揭曉前都能押！");
  setHostTimer(DUEL_BET_MS, hostStartDuelQuiz);
  pushState();

  spectators.filter((r) => r.isBot).forEach((bot) => {
    addBotTimer(700 + Math.floor(Math.random() * 1400), () => {
      if (S && S.phase === "duel_bet" && S.duel) {
        const pick = Math.random() < 0.5 ? playerId : opp.id;
        hostDuelBet(bot.id, pick);
      }
    });
  });
}

function hostDuelBet(playerId, pick) {
  if (!S) return;
  if (S.phase === "duel_bet" && S.duel) {
    if (playerId === S.duel.challengerId || playerId === S.duel.opponentId) return;
    if (pick !== S.duel.challengerId && pick !== S.duel.opponentId) return;
    S.duel.bets[playerId] = pick;
    pushState();
    return;
  }
  const q = S.q;
  if (S.phase === "quiz" && q && q.mode === "DUEL" && q.duel && !q.resolved && q.phase !== "reveal") {
    const d = q.duel;
    if (playerId === d.challengerId || playerId === d.opponentId) return;
    if (pick !== d.challengerId && pick !== d.opponentId) return;
    if (!d.bets) d.bets = {};
    d.bets[playerId] = pick;
    pushState();
  }
}

function hostStartDuelQuiz() {
  if (!S || !S.duel) return;
  stopHostTimer();
  clearBotTimers();
  const d = S.duel;
  const ch = rosterP(d.challengerId);
  let chosenCat = d.catIdx != null ? d.catIdx : null;
  let forcedNote = "";
  if (ch && validCategoryPickForMode(ch.forcedCat) != null) {
    chosenCat = validCategoryPickForMode(ch.forcedCat);
    ch.forcedCat = null;
    forcedNote = "🎯 指定出題生效！本題必考【" + categoryPickLabel(chosenCat) + "】！";
  }
  hostStartQuiz("DUEL", d.challengerId, chosenCat, d.stake, {
    challengerId: d.challengerId,
    opponentId: d.opponentId,
    stake: d.stake,
    bets: Object.assign({}, d.bets || {})
  }, forcedNote);
}

/* ---------- Feature B2: 限時炸彈接力題 ---------- */
function hostStartBombRelay(startPlayerId) {
  let holderIdx = S.roster.findIndex((r) => r.id === startPlayerId);
  if (holderIdx < 0) holderIdx = 0;
  const holder = S.roster[holderIdx];
  let bombCat = null;
  let forcedNote = "";
  if (holder && validCategoryPickForMode(holder.forcedCat) != null) {
    bombCat = validCategoryPickForMode(holder.forcedCat);
    holder.forcedCat = null;
    forcedNote = "（🎯 指定出題生效：必考【" + categoryPickLabel(bombCat) + "】！）";
  }
  const idx = pickQuestionIdx(bombCat);
  const perm = shuffle([0, 1, 2, 3]);
  let eliminated = [];
  if (holder && holder.fiftyFifty) {
    holder.fiftyFifty = false;
    eliminated = shuffle([0, 1, 2, 3].filter((i) => perm[i] !== 0)).slice(0, 2);
  }
  S.phase = "bomb_relay";
  S.bomb = {
    seq: (S.v || 0) + 1,
    pass: 0,
    holderIdx,
    holderId: holder.id,
    idx,
    perm,
    eliminated,
    phase: "tick", // tick | boom | fizzle
    chosenOpt: -1,
    victimId: null,
    blocked: false,
    loss: 0,
    dur: BOMB_MS,
    remain: BOMB_MS
  };
  setBanner("💣 限時炸彈接力！炸彈在 " + holder.name + " 手上，6 秒內快答！" + forcedNote);
  setHostTimer(BOMB_MS, () => hostBombAnswer(holder.id, -1));
  pushState();
  scheduleBotBombAnswerIfNeeded(holder.id);
}

function hostBombAnswer(playerId, opt) {
  if (!S || S.phase !== "bomb_relay" || !S.bomb || S.bomb.phase !== "tick" || S.bomb.holderId !== playerId) return;
  stopHostTimer();
  clearBotTimers();
  const b = S.bomb;
  const p = rosterP(playerId);
  const correct = opt >= 0 && opt < 4 && b.perm[opt] === 0;

  if (correct && p) {
    const bombPts = sprintBoost(50);
    b.sprintBoosted = !!sprintTag();
    p.score += bombPts;
    const bombChickBonus = claimChickRight(p);
    p.right++;
    b.pass++;
    if (checkImmediateScoreEnd()) return;
    if (b.pass >= BOMB_MAX_PASSES) {
      const fizzlePts = sprintBoost(50);
      b.fizzlePts = fizzlePts;
      S.roster.forEach((r) => { r.score += fizzlePts; });
      b.phase = "fizzle";
      b.dur = 2400;
      b.remain = 2400;
      setBanner("🎉 炸彈接力連過 " + BOMB_MAX_PASSES + " 關安全熄火！全員 +" + fizzlePts + " 分" + (sprintTag() ? "（" + sprintTag() + "）" : "") + "！");
      setHostTimer(2400, finishBombRelay);
      pushState();
      return;
    }
    // v10: 答對先停 1.2 秒顯示「答對 +50、炸彈傳給下一位」，再換下一題
    const nextIdx = (b.holderIdx + 1) % S.roster.length;
    b.phase = "pass";
    b.chosenOpt = opt;
    b.passerId = p.id;
    b.nextHolderIdx = nextIdx;
    b.nextHolderId = S.roster[nextIdx].id;
    b.dur = BOMB_PASS_MS;
    b.remain = BOMB_PASS_MS;
    setBanner("✅ " + p.name + " 答對 +" + bombPts + " 分" + (sprintTag() ? "（" + sprintTag() + "）" : "") + "！💣 炸彈傳給 " + nameOf(b.nextHolderId) + "！");
    if (bombChickBonus) appendSkillNote(skillNote(p, "再接再厲答對，額外 +50 分！"));
    setHostTimer(BOMB_PASS_MS, hostBombAdvancePass);
    pushState();
    return;
  }

  // 答錯或超時 -> BOOM
  markChickWrong(p);
  b.phase = "boom";
  b.chosenOpt = opt;
  b.victimId = playerId;
  b.reason = opt < 0 ? "timeout" : "wrong";
  b.beforeScore = p ? p.score : 0;
  b.dur = BOMB_BOOM_MS;
  b.remain = BOMB_BOOM_MS;
  if (p && p.shield) {
    p.shield = false;
    b.blocked = true;
    b.loss = 0;
    noteItemFx("shield", "🛡️ 防護罩生效！幫 " + p.name + " 擋掉這次炸彈扣分！", p.id);
    setBanner("🛡️ " + p.name + " 的防護罩擋掉了炸彈爆炸！");
  } else if (p) {
    const loss = Math.min(p.score, 200);
    p.score -= loss;
    b.blocked = false;
    b.loss = loss;
    setBanner("💥 BOOM！" + p.name + (opt < 0 ? " 超時" : " 答錯") + "炸彈爆炸，扣 " + loss + " 分！");
  }
  b.afterScore = p ? p.score : 0;
  setHostTimer(BOMB_BOOM_MS, finishBombRelay);
  pushState();
}

/* v10: 連續答對 3 題進入狂熱 → 全房系統公告（同步給所有玩家） */
function feverAnnounceText(name) {
  return "🔥 系統公告：" + name + " 已連續答對 3 題！進入狂熱模式（接下來答對 1.5 倍分）！";
}
function hostFeverAnnounce(p, keepBanner) {
  if (!p) return;
  S.feverSeq = (S.feverSeq || 0) + 1;
  S.feverAnnounce = { seq: S.feverSeq, playerId: p.id, name: p.name, text: feverAnnounceText(p.name) };
  if (!keepBanner) setBanner(feverAnnounceText(p.name));
}

function hostBombAdvancePass() {
  if (!S || S.status !== "playing" || S.phase !== "bomb_relay" || !S.bomb || S.bomb.phase !== "pass") return;
  const b = S.bomb;
  b.holderIdx = b.nextHolderIdx;
  b.holderId = b.nextHolderId;
  b.phase = "tick";
  b.seq++;
  const nextHolder = rosterP(b.holderId);
  b.idx = pickQuestionIdx(null);
  b.perm = shuffle([0, 1, 2, 3]);
  b.eliminated = [];
  if (nextHolder && nextHolder.fiftyFifty) {
    nextHolder.fiftyFifty = false;
    b.eliminated = shuffle([0, 1, 2, 3].filter((i) => b.perm[i] !== 0)).slice(0, 2);
  }
  b.chosenOpt = -1;
  b.dur = BOMB_MS;
  b.remain = BOMB_MS;
  setBanner("💣 炸彈傳給 " + nameOf(b.holderId) + "！6 秒內快答！");
  setHostTimer(BOMB_MS, () => hostBombAnswer(b.holderId, -1));
  pushState();
  scheduleBotBombAnswerIfNeeded(b.holderId);
}

function finishBombRelay() {
  if (!S) return;
  S.bomb = null;
  if (checkImmediateScoreEnd()) return;
  hostEndTurn();
}

/* ---------- v13: 信任大考驗（合作答題＋平分／獨吞） ---------- */
function isTrustMember(playerId) {
  return !!(S && S.trust && (playerId === S.trust.landerId || playerId === S.trust.partnerId));
}

function trustCorrectOpt() {
  return S && S.trust ? S.trust.perm.indexOf(0) : -1;
}

function hostStartTrustTrial(playerId) {
  const p = rosterP(playerId);
  const others = S.roster.filter((r) => r.id !== playerId);
  if (!p) { hostEndTurn(); return; }
  if (!others.length) {
    setBanner("🤝 單人練習模式！信任大考驗改為 200 分獨享獎勵題！");
    hostStartQuiz("SOLO", playerId, null, 200);
    return;
  }
  trustSecrets = {};
  S.phase = "trust_pick";
  S.trust = {
    seq: (S.v || 0) + 1,
    landerId: p.id,
    partnerId: others[0].id,
    idx: -1,
    perm: [0, 1, 2, 3],
    answers: {},
    eliminated: {},
    results: {},
    prizePool: 0,
    picked: {},
    choices: {},
    payouts: {},
    outcome: "",
    skipSplit: false,
    forcedNote: "",
    dur: TRUST_PICK_MS,
    remain: TRUST_PICK_MS
  };
  setBanner("🤝 " + p.name + " 踩到信任大考驗！請選擇一位合作隊友！");
  setHostTimer(TRUST_PICK_MS, () => {
    if (S && S.phase === "trust_pick" && S.trust) {
      hostConfirmTrustPartner(S.trust.landerId, S.trust.partnerId);
    }
  });
  pushState();
  if (p.isBot && !debugHoldTrustBots) {
    const pick = others[Math.floor(Math.random() * others.length)];
    addBotTimer(1100, () => {
      if (S && S.phase === "trust_pick" && S.trust && S.trust.landerId === p.id) {
        hostConfirmTrustPartner(p.id, pick.id);
      }
    });
  }
}

function hostConfirmTrustPartner(playerId, partnerId) {
  if (!S || S.phase !== "trust_pick" || !S.trust || S.trust.landerId !== playerId) return;
  const partner = S.roster.find((r) => r.id === partnerId && r.id !== playerId) || S.roster.find((r) => r.id !== playerId);
  if (!partner) { hostEndTurn(); return; }
  stopHostTimer();
  clearBotTimers();
  S.trust.partnerId = partner.id;
  hostStartTrustQuiz();
}

function hostStartTrustQuiz() {
  if (!S || !S.trust) return;
  const t = S.trust;
  const lander = rosterP(t.landerId);
  let catIdx = null;
  let forcedNote = "";
  if (lander && validCategoryPickForMode(lander.forcedCat) != null) {
    catIdx = validCategoryPickForMode(lander.forcedCat);
    lander.forcedCat = null;
    forcedNote = "🎯 指定出題生效！本題必考【" + categoryPickLabel(catIdx) + "】！";
  }
  t.idx = pickQuestionIdx(catIdx);
  t.perm = shuffle([0, 1, 2, 3]);
  t.answers = {};
  t.eliminated = {};
  t.results = {};
  t.prizePool = 0;
  t.picked = {};
  t.choices = {};
  t.payouts = {};
  t.outcome = "";
  t.skipSplit = false;
  t.forcedNote = forcedNote;
  t.seq++;
  [t.landerId, t.partnerId].forEach((pid) => {
    const pl = rosterP(pid);
    if (pl && pl.fiftyFifty) {
      pl.fiftyFifty = false;
      t.eliminated[pid] = shuffle([0, 1, 2, 3].filter((i) => t.perm[i] !== 0)).slice(0, 2);
    }
  });
  S.phase = "trust_quiz";
  t.dur = TRUST_QUIZ_MS;
  t.remain = TRUST_QUIZ_MS;
  setBanner((forcedNote ? forcedNote + " " : "") + "🤝 " + nameOf(t.landerId) + " 與 " + nameOf(t.partnerId) + " 同時作答信任大考驗！");
  setHostTimer(TRUST_QUIZ_MS, hostResolveTrustQuiz);
  pushState();
  scheduleBotTrustAnswers();
}

function hostTrustAnswer(playerId, opt) {
  if (!S || S.phase !== "trust_quiz" || !S.trust || !isTrustMember(playerId)) return;
  if (S.trust.answers[playerId] != null) return;
  const n = Number(opt);
  S.trust.answers[playerId] = (n >= 0 && n < 4) ? n : -1;
  const bothDone = S.trust.answers[S.trust.landerId] != null && S.trust.answers[S.trust.partnerId] != null;
  if (bothDone) {
    stopHostTimer();
    clearBotTimers();
    hostResolveTrustQuiz();
    return;
  }
  pushState();
}

function hostResolveTrustQuiz() {
  if (!S || S.phase !== "trust_quiz" || !S.trust) return;
  stopHostTimer();
  clearBotTimers();
  const t = S.trust;
  [t.landerId, t.partnerId].forEach((pid) => {
    if (t.answers[pid] == null) t.answers[pid] = -1;
    const opt = t.answers[pid];
    const p = rosterP(pid);
    const correct = opt >= 0 && opt < 4 && t.perm[opt] === 0;
    t.results[pid] = opt < 0 ? "timeout" : (correct ? "right" : "wrong");
    if (p) {
      if (correct) {
        p.right++;
        p.streak = (p.streak || 0) + 1;
        if (p.streak === 3) hostFeverAnnounce(p, true);
      } else {
        p.streak = 0;
      }
    }
  });
  const trustPandaNotes = [];
  [t.landerId, t.partnerId].forEach((pid) => {
    const p = rosterP(pid);
    if (p && t.results[pid] === "right" && p.streak >= 2 && hasSkill(p, "panda")) {
      p.score += 25;
      trustPandaNotes.push(skillNote(p, "連對 " + p.streak + " 題額外 +25 分！"));
    }
    if (p && t.results[pid] === "right") {
      if (claimChickRight(p)) trustPandaNotes.push(skillNote(p, "再接再厲答對，額外 +50 分！"));
    } else if (p) {
      markChickWrong(p);
    }
  });
  const rightCount = [t.landerId, t.partnerId].filter((pid) => t.results[pid] === "right").length;
  t.prizePool = rightCount === 2 ? TRUST_PRIZE_BOTH : (rightCount === 1 ? TRUST_PRIZE_ONE : 0);
  t.skipSplit = rightCount === 0;
  S.phase = "trust_quiz_reveal";
  t.dur = TRUST_QUIZ_REVEAL_MS;
  t.remain = TRUST_QUIZ_REVEAL_MS;
  if (t.skipSplit) {
    setBanner("🤝 兩人都答錯，直接跳過平分／獨吞！");
  } else {
    setBanner("🤝 合作成功！共享獎金池 " + t.prizePool + " 分，準備秘密選擇平分或獨吞！");
  }
  trustPandaNotes.forEach((n) => appendSkillNote(n));
  setHostTimer(TRUST_QUIZ_REVEAL_MS, () => {
    if (!S || !S.trust) return;
    if (S.trust.skipSplit) finishTrustTrial();
    else hostStartTrustSplit();
  });
  pushState();
}

function hostStartTrustSplit() {
  if (!S || !S.trust) return;
  trustSecrets = {};
  S.trust.picked = {};
  S.trust.choices = {};
  S.phase = "trust_split";
  S.trust.dur = TRUST_SPLIT_MS;
  S.trust.remain = TRUST_SPLIT_MS;
  S.trust.seq++;
  setBanner("🤫 " + nameOf(S.trust.landerId) + " 與 " + nameOf(S.trust.partnerId) + " 正在秘密選擇平分或獨吞…");
  setHostTimer(TRUST_SPLIT_MS, hostResolveTrustSplit);
  pushState();
  scheduleBotTrustChoices();
}

function hostTrustChoice(playerId, choice) {
  if (!S || S.phase !== "trust_split" || !S.trust || !isTrustMember(playerId)) return;
  if (S.trust.picked[playerId]) return;
  const pick = choice === "steal" ? "steal" : "split";
  trustSecrets[playerId] = pick;
  S.trust.picked[playerId] = true;
  const bothDone = S.trust.picked[S.trust.landerId] && S.trust.picked[S.trust.partnerId];
  if (bothDone) {
    stopHostTimer();
    clearBotTimers();
    hostResolveTrustSplit();
    return;
  }
  pushState();
}

function hostResolveTrustSplit() {
  if (!S || S.phase !== "trust_split" || !S.trust) return;
  stopHostTimer();
  clearBotTimers();
  const t = S.trust;
  [t.landerId, t.partnerId].forEach((pid) => {
    if (!trustSecrets[pid]) trustSecrets[pid] = "split";
    t.picked[pid] = true;
  });
  const a = t.landerId;
  const b = t.partnerId;
  const ca = trustSecrets[a];
  const cb = trustSecrets[b];
  t.choices = { [a]: ca, [b]: cb };
  const pool = t.prizePool || 0;
  let pa = 0;
  let pb = 0;
  if (ca === "split" && cb === "split") {
    t.outcome = "both_split";
    pa = Math.floor(pool / 2);
    pb = pool - pa;
  } else if (ca === "steal" && cb === "steal") {
    t.outcome = "both_steal";
  } else {
    t.outcome = "one_steal";
    if (ca === "steal") pa = pool;
    else pb = pool;
  }
  pa = sprintBoost(pa);
  pb = sprintBoost(pb);
  t.payouts = { [a]: pa, [b]: pb };
  const lander = rosterP(a);
  const partner = rosterP(b);
  t.sprintBoosted = !!sprintTag() && (pa > 0 || pb > 0);
  if (lander) lander.score += pa;
  if (partner) partner.score += pb;
  S.phase = "trust_reveal";
  t.dur = TRUST_REVEAL_MS;
  t.remain = TRUST_REVEAL_MS;
  t.seq++;
  if (t.outcome === "both_split") {
    setBanner("🤝 兩人都選平分！" + nameOf(a) + " +" + pa + "、" + nameOf(b) + " +" + pb + "！");
  } else if (t.outcome === "both_steal") {
    setBanner("💥 兩人都想獨吞！貪婪翻車，雙方都拿 0 分！");
  } else {
    const stealer = ca === "steal" ? a : b;
    const splitter = ca === "steal" ? b : a;
    setBanner("😈 " + nameOf(stealer) + " 選擇獨吞，拿走全部 " + pool + " 分！" + nameOf(splitter) + " 選擇平分，得到 0 分！");
  }
  setHostTimer(TRUST_REVEAL_MS, finishTrustTrial);
  pushState();
}

function finishTrustTrial() {
  if (!S) return;
  S.trust = null;
  trustSecrets = {};
  if (checkImmediateScoreEnd()) return;
  hostEndTurn();
}

function scheduleBotTrustAnswers() {
  if (!isHost() || !S || S.phase !== "trust_quiz" || !S.trust || debugHoldTrustBots) return;
  const seq = S.trust.seq;
  [S.trust.landerId, S.trust.partnerId].forEach((pid) => {
    const p = rosterP(pid);
    if (!p || !p.isBot) return;
    addBotTimer(1400 + Math.floor(Math.random() * 1800), () => {
      if (!S || S.phase !== "trust_quiz" || !S.trust || S.trust.seq !== seq || S.trust.answers[pid] != null) return;
      const correctIdx = trustCorrectOpt();
      const elim = (S.trust.eliminated && S.trust.eliminated[pid]) || [];
      const valid = [0, 1, 2, 3].filter((i) => !elim.includes(i));
      const pick = Math.random() < 0.65 ? correctIdx : valid[Math.floor(Math.random() * valid.length)];
      hostTrustAnswer(pid, pick);
    });
  });
}

function scheduleBotTrustChoices() {
  if (!isHost() || !S || S.phase !== "trust_split" || !S.trust || debugHoldTrustBots) return;
  const seq = S.trust.seq;
  [S.trust.landerId, S.trust.partnerId].forEach((pid) => {
    const p = rosterP(pid);
    if (!p || !p.isBot) return;
    addBotTimer(900 + Math.floor(Math.random() * 1600), () => {
      if (!S || S.phase !== "trust_split" || !S.trust || S.trust.seq !== seq || S.trust.picked[pid]) return;
      hostTrustChoice(pid, Math.random() < 0.30 ? "steal" : "split");
    });
  });
}

function scheduleBotBombAnswerIfNeeded(playerId) {
  const p = rosterP(playerId);
  if (!isHost() || !p || !p.isBot || !S || S.phase !== "bomb_relay" || !S.bomb) return;
  const bSeq = S.bomb.seq;
  // 第 1 棒多等一下，確保落點提示播完、大家先看清楚題目，電腦才作答（仍遠小於 6 秒）
  const botDelay = S.bomb.pass === 0
    ? 2200 + Math.floor(Math.random() * 1200)
    : 1500 + Math.floor(Math.random() * 1400);
  addBotTimer(botDelay, () => {
    if (!S || S.phase !== "bomb_relay" || !S.bomb || S.bomb.seq !== bSeq || S.bomb.phase !== "tick" || S.bomb.holderId !== playerId) return;
    const correctIdx = S.bomb.perm.indexOf(0);
    const pick = Math.random() < 0.70 ? correctIdx : ((correctIdx + 1 + Math.floor(Math.random() * 3)) % 4);
    hostBombAnswer(playerId, pick);
  });
}


/* ---------- v43 🎪 小遊戲格 9 合 1 引擎 ---------- */
const MEM_ICONS = ["🍕", "🐱", "🚀", "🎸", "🍩", "🐼", "⚽", "👑", "🌈", "🌵"];
const RPS_META = {
  scissors: { id: "scissors", icon: "✌️", label: "剪刀" },
  rock:     { id: "rock",     icon: "✊", label: "石頭" },
  paper:    { id: "paper",    icon: "🖐️", label: "布" }
};
const RPS_RESULT_MS = 4200;
const RPS_KEYS = ["scissors", "rock", "paper"];
const MG_KINDS = ["dice2", "memory", "rps", "minority", "unique_min", "most_likely", "xmas_grid", "balloon", "mining"];
const BALLOON_MAX_MS = 11500;
const BALLOON_POP_MIN_MS = 3500;
const BALLOON_POP_MAX_MS = 10500;
const BALLOON_RESULT_MS = 4800;
const BALLOON_MAX_BASE_PTS = 300;
const MINING_PLAY_MS = 15000;
const MINING_RESULT_MS = 4800;
const MINING_LAYER_PTS = 40;
const MINING_RISKS = [0.08, 0.16, 0.26, 0.38, 0.52, 0.66, 0.78, 0.88];
const UNIQUE_MIN_PICK_MS = 12000;
const UNIQUE_MIN_RESULT_MS = 4800;
const UNIQUE_MIN_WIN_PTS = 200;
const MOST_LIKELY_PICK_MS = 12000;
const MOST_LIKELY_RESULT_MS = 5200;
const MOST_LIKELY_TOP_PTS = 120;
const MOST_LIKELY_MATCH_PTS = 100;
const XMAS_GRID_PICK_MS = 12000;
const XMAS_GRID_RESULT_MS = 5200;
const XMAS_GIFT_PTS = 150;
const XMAS_BOMB_LOSS = 80;
let forcedMinigameKind = null;     // 僅 debug=1 測試用
let debugHoldMgBots = false;       // 僅 debug=1 測試用
let forcedXmasBombs = null;        // 僅 debug=1 測試用
let mgSecretRpsHands = {};         // 房主私有：開牌前不廣播給其他玩家
let mgBotMemPartner = null;        // 電腦記憶配對目標索引
let mgSecretUniquePicks = {};      // 房主私有：獨一無二最小數秘密選擇
let mgSecretMostLikelyVotes = {};  // 房主私有：誰最可能秘密投票
let mostLikelyDeck = [];           // 房主私有：誰最可能題庫洗牌佇列
let mgSecretXmasPicks = {};        // 房主私有：聖誕九宮格秘密選擇
let mgSecretXmasBombs = [];        // 房主私有：聖誕九宮格炸彈格索引（2 顆）
let mgSecretBalloonPopMs = 0;      // 房主私有：氣球膽小鬼秘密爆點（毫秒）
let mgSecretBalloonStartedAt = 0;  // 房主私有：氣球開始充氣時間戳
let mgBalloonPopTimer = null;      // 房主私有：氣球引爆計時器
let forcedBalloonPopMs = null;     // 僅 debug=1 測試用
let forcedMiningRolls = null;      // 僅 debug=1 測試用

function calcBalloonPts(elapsedMs, sprintMult) {
  const sec = Math.max(0, (Number(elapsedMs) || 0) / 1000);
  const base = Math.min(BALLOON_MAX_BASE_PTS, Math.round((20 + sec * 28) / 5) * 5);
  return Math.round(base * (sprintMult || 1));
}
function clearBalloonPopTimer() {
  if (mgBalloonPopTimer) clearTimeout(mgBalloonPopTimer);
  mgBalloonPopTimer = null;
}

function shuffleArr(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = a[i]; a[i] = a[j]; a[j] = tmp;
  }
  return a;
}

function hostStartMinigame(playerId) {
  stopHostTimer();
  clearBotTimers();
  let kind;
  if (DEBUG && forcedMinigameKind && MG_KINDS.includes(forcedMinigameKind)) {
    kind = forcedMinigameKind;
  } else {
    const pool = S.lastMgKind ? MG_KINDS.filter((k) => k !== S.lastMgKind) : MG_KINDS;
    kind = pool[Math.floor(Math.random() * pool.length)];
  }
  forcedMinigameKind = null;
  S.lastMgKind = kind;
  if (kind === "minority") {
    hostStartMinority(playerId);
    return;
  }
  S.mgSeq = (S.mgSeq || 0) + 1;
  S.phase = "minigame";
  if (kind === "dice2") hostStartMgDice2(playerId);
  else if (kind === "memory") hostStartMgMemory(playerId);
  else if (kind === "rps") hostStartMgRps(playerId);
  else if (kind === "unique_min") hostStartMgUniqueMin(playerId);
  else if (kind === "most_likely") hostStartMgMostLikely(playerId);
  else if (kind === "balloon") hostStartMgBalloon(playerId);
  else if (kind === "mining") hostStartMgMining(playerId);
  else hostStartMgXmasGrid(playerId);
}

function hostFinishMinigame() {
  if (!S || S.status !== "playing") return;
  stopHostTimer();
  clearBotTimers();
  S.mg = null;
  mgSecretRpsHands = {};
  mgBotMemPartner = null;
  mgSecretUniquePicks = {};
  mgSecretMostLikelyVotes = {};
  mgSecretXmasPicks = {};
  mgSecretXmasBombs = [];
  clearBalloonPopTimer();
  mgSecretBalloonPopMs = 0;
  mgSecretBalloonStartedAt = 0;
  if (checkImmediateScoreEnd()) return;
  hostEndTurn();
}

/* --- 1. 🎲 兩顆骰子比大小 --- */
function hostStartMgDice2(starterId) {
  const seq = S.mgSeq;
  S.mg = {
    seq,
    kind: "dice2",
    sub: "dice2_roll",
    starterId,
    dur: 10000,
    remain: 10000,
    rolls: {},
    rollSeq: 0,
    winners: [],
    awardEach: 0
  };
  setBanner("🎲 小遊戲：兩顆骰子比大小！10 秒內擲出最高點數拿 +150 分！");
  setHostTimer(10000, () => hostMgDice2Finish(seq));
  pushState();
  S.roster.filter((r) => r.isBot).forEach((bot) => {
    const delay = 800 + Math.floor(Math.random() * 1400);
    addBotTimer(delay, () => hostMgDice2Roll(bot.id));
  });
}

let forcedDice2Pair = null; // 僅 debug=1 測試用
function bunnyDoublesBonus() { /* v30: 小兔子技能改為棋盤擲骰出 6 點 +60 分 */ }

function hostMgDice2Roll(playerId) {
  if (!isHost() || !S || S.phase !== "minigame" || !S.mg || S.mg.kind !== "dice2" || S.mg.sub !== "dice2_roll") return;
  if (!rosterP(playerId) || S.mg.rolls[playerId]) return;
  const forced = forcedDice2Pair;
  forcedDice2Pair = null;
  const d1 = forced ? forced[0] : 1 + Math.floor(Math.random() * 6);
  const d2 = forced ? forced[1] : 1 + Math.floor(Math.random() * 6);
  S.mg.rolls[playerId] = { d1, d2, sum: d1 + d2 };
  S.mg.rollSeq = (S.mg.rollSeq || 0) + 1;
  bunnyDoublesBonus(rosterP(playerId), d1, d2);
  const allDone = S.roster.every((r) => !!S.mg.rolls[r.id]);
  if (allDone) {
    const seq = S.mg.seq;
    pushState();
    setHostTimer(1200, () => hostMgDice2Finish(seq));
  } else {
    pushState();
  }
}

function hostMgDice2Finish(expectedSeq) {
  if (!isHost() || !S || S.phase !== "minigame" || !S.mg || S.mg.kind !== "dice2" || S.mg.sub !== "dice2_roll") return;
  if (expectedSeq && S.mg.seq !== expectedSeq) return;
  stopHostTimer();
  clearBotTimers();
  let filled = false;
  S.roster.forEach((r) => {
    if (!S.mg.rolls[r.id]) {
      const d1 = 1 + Math.floor(Math.random() * 6);
      const d2 = 1 + Math.floor(Math.random() * 6);
      S.mg.rolls[r.id] = { d1, d2, sum: d1 + d2 };
      bunnyDoublesBonus(r, d1, d2);
      filled = true;
    }
  });
  if (filled) {
    S.mg.rollSeq = (S.mg.rollSeq || 0) + 1;
    const seq = S.mg.seq;
    pushState();
    setHostTimer(1200, () => hostMgDice2Settle(seq));
    return;
  }
  hostMgDice2Settle(S.mg.seq);
}

function hostMgDice2Settle(expectedSeq) {
  if (!isHost() || !S || S.phase !== "minigame" || !S.mg || S.mg.kind !== "dice2" || S.mg.sub !== "dice2_roll") return;
  if (expectedSeq && S.mg.seq !== expectedSeq) return;
  stopHostTimer();
  S.roster.forEach((r) => {
    if (!S.mg.rolls[r.id]) S.mg.rolls[r.id] = { d1: 1, d2: 1, sum: 2 };
  });
  let maxSum = 0;
  S.roster.forEach((r) => {
    if (S.mg.rolls[r.id].sum > maxSum) maxSum = S.mg.rolls[r.id].sum;
  });
  const winners = S.roster.filter((r) => S.mg.rolls[r.id].sum === maxSum).map((r) => r.id);
  const awardEach = sprintBoost(Math.round(150 / Math.max(1, winners.length)));
  S.mg.sprintBoosted = !!sprintTag();
  winners.forEach((wid) => {
    const wp = rosterP(wid);
    if (wp) wp.score += awardEach;
  });
  S.mg.sub = "dice2_result";
  S.mg.winners = winners;
  S.mg.awardEach = awardEach;
  S.mg.maxSum = maxSum;
  S.mg.dur = 3500;
  const winNames = winners.map(nameOf).join("、");
  setBanner("🎲 骰子比大小揭曉！" + winNames + " 擲出最高 " + maxSum + " 點，獲得 +" + awardEach + " 分！");
  setHostTimer(3500, hostFinishMinigame);
  pushState();
}

/* --- 2. 🃏 記憶翻牌接力（20 張牌 / 10 秒記 / 5 秒搶 / 15 秒翻 / 3 秒緩衝） --- */
function hostStartMgMemory(starterId) {
  const seq = S.mgSeq;
  const deck = shuffleArr(MEM_ICONS.concat(MEM_ICONS)).map((icon) => ({ icon, matchedBy: null }));
  const scores = {};
  const pairs = {};
  S.roster.forEach((r) => { scores[r.id] = 0; pairs[r.id] = 0; });
  S.mg = {
    seq,
    kind: "memory",
    sub: "mem_peek",
    starterId,
    dur: 10000,
    remain: 10000,
    cards: deck,
    open: [],
    activeId: null,
    usedIds: [],
    scores,
    pairs,
    buzzWinnerId: null,
    mismatchLock: false,
    lastMatch: null,
    lastMismatchSeq: 0,
    noticeSeq: 0,
    noticeText: ""
  };
  mgBotMemPartner = null;
  setBanner("🃏 小遊戲：記憶翻牌接力！全場 10 秒記憶 20 張牌！");
  setHostTimer(10000, () => hostMgMemStartBuzz(seq));
  pushState();
}

function hostMgMemStartBuzz(expectedSeq) {
  if (!isHost() || !S || S.phase !== "minigame" || !S.mg || S.mg.kind !== "memory" || S.mg.sub !== "mem_peek") return;
  if (expectedSeq && S.mg.seq !== expectedSeq) return;
  stopHostTimer();
  clearBotTimers();
  const seq = S.mg.seq;
  S.mg.sub = "mem_buzz";
  S.mg.dur = 5000;
  S.mg.open = [];
  setBanner("⚡ 牌蓋上了！5 秒搶答先手翻牌權！");
  setHostTimer(5000, () => {
    if (!S || !S.mg || S.mg.seq !== seq || S.mg.sub !== "mem_buzz") return;
    const pick = S.roster[Math.floor(Math.random() * S.roster.length)];
    if (pick) {
      S.mg.buzzWinnerId = pick.id;
      hostMgMemStartTurn(pick.id, "🎲 無人搶答，系統隨機抽出 " + pick.name + " 先手翻牌！");
    } else {
      hostFinishMinigame();
    }
  });
  pushState();
  S.roster.filter((r) => r.isBot).forEach((bot) => {
    const delay = 1200 + Math.floor(Math.random() * 2000);
    addBotTimer(delay, () => hostMgMemBuzz(bot.id));
  });
}

function hostMgMemBuzz(playerId) {
  if (!isHost() || !S || S.phase !== "minigame" || !S.mg || S.mg.kind !== "memory" || S.mg.sub !== "mem_buzz") return;
  const p = rosterP(playerId);
  if (!p) return;
  stopHostTimer();
  clearBotTimers();
  S.mg.buzzWinnerId = playerId;
  hostMgMemStartTurn(playerId, "⚡ " + p.name + " 搶到先手！15 秒翻牌開始（每配對 +50 分）！");
}

function hostMgMemStartReady(nextId) {
  if (!isHost() || !S || S.phase !== "minigame" || !S.mg || S.mg.kind !== "memory") return;
  stopHostTimer();
  clearBotTimers();
  const seq = S.mg.seq;
  const nextName = nameOf(nextId);
  S.mg.sub = "mem_ready";
  S.mg.activeId = nextId;
  S.mg.open = [];
  S.mg.mismatchLock = false;
  S.mg.dur = 3000;
  S.mg.noticeSeq = (S.mg.noticeSeq || 0) + 1;
  S.mg.noticeText = "🔔 系統通知：下一位翻牌是【" + nextName + "】！3 秒緩衝準備中…";
  setBanner(S.mg.noticeText);
  setHostTimer(3000, () => {
    if (!S || !S.mg || S.mg.seq !== seq || S.mg.sub !== "mem_ready") return;
    hostMgMemStartTurn(nextId);
  });
  pushState();
}

function hostMgMemStartTurn(playerId, customBanner) {
  if (!isHost() || !S || S.phase !== "minigame" || !S.mg || S.mg.kind !== "memory") return;
  stopHostTimer();
  clearBotTimers();
  const seq = S.mg.seq;
  mgBotMemPartner = null;
  S.mg.sub = "mem_turn";
  S.mg.activeId = playerId;
  S.mg.open = [];
  S.mg.mismatchLock = false;
  S.mg.dur = 15000;
  setBanner(customBanner || ("🃏 輪到 " + nameOf(playerId) + " 翻牌！限時 15 秒，每配對 +50 分！"));
  setHostTimer(15000, () => {
    if (!S || !S.mg || S.mg.seq !== seq || S.mg.sub !== "mem_turn" || S.mg.activeId !== playerId) return;
    hostMgMemEndTurn("timeout");
  });
  pushState();
  const p = rosterP(playerId);
  if (p && p.isBot) scheduleBotMemFlip(playerId, seq);
}

function scheduleBotMemFlip(botId, seq) {
  addBotTimer(850, () => {
    if (!isHost() || !S || S.phase !== "minigame" || !S.mg || S.mg.seq !== seq || S.mg.sub !== "mem_turn" || S.mg.activeId !== botId || S.mg.mismatchLock) return;
    const avail = [];
    S.mg.cards.forEach((c, i) => {
      if (!c.matchedBy && !S.mg.open.includes(i)) avail.push(i);
    });
    if (!avail.length) return;
    let pickIdx = avail[Math.floor(Math.random() * avail.length)];
    if (S.mg.open.length === 0) {
      mgBotMemPartner = null;
      if (Math.random() < 0.5) {
        const first = avail[Math.floor(Math.random() * avail.length)];
        const partner = avail.find((j) => j !== first && S.mg.cards[j].icon === S.mg.cards[first].icon);
        if (partner != null) {
          pickIdx = first;
          mgBotMemPartner = partner;
        }
      }
    } else if (S.mg.open.length === 1) {
      if (mgBotMemPartner != null && avail.includes(mgBotMemPartner)) {
        pickIdx = mgBotMemPartner;
      }
      mgBotMemPartner = null;
    }
    hostMgMemFlip(botId, pickIdx);
    if (S && S.mg && S.mg.seq === seq && S.mg.sub === "mem_turn" && S.mg.activeId === botId && !S.mg.mismatchLock) {
      scheduleBotMemFlip(botId, seq);
    }
  });
}

function hostMgMemFlip(playerId, idx) {
  if (!isHost() || !S || S.phase !== "minigame" || !S.mg || S.mg.kind !== "memory" || S.mg.sub !== "mem_turn") return;
  if (S.mg.activeId !== playerId || S.mg.mismatchLock) return;
  const i = Number(idx);
  if (!Number.isInteger(i) || i < 0 || i >= S.mg.cards.length) return;
  if (S.mg.cards[i].matchedBy || S.mg.open.includes(i)) return;
  S.mg.open.push(i);
  if (S.mg.open.length === 1) {
    pushState();
    return;
  }
  if (S.mg.open.length >= 2) {
    const a = S.mg.open[0];
    const b = S.mg.open[1];
    const ca = S.mg.cards[a];
    const cb = S.mg.cards[b];
    if (ca.icon === cb.icon) {
      ca.matchedBy = playerId;
      cb.matchedBy = playerId;
      S.mg.open = [];
      const p = rosterP(playerId);
      const memPts = sprintBoost(50);
      if (p) p.score += memPts;
      S.mg.scores[playerId] = (S.mg.scores[playerId] || 0) + memPts;
      S.mg.lastMatchPts = memPts;
      S.mg.pairs[playerId] = (S.mg.pairs[playerId] || 0) + 1;
      S.mg.lastMatch = { seq: ((S.mg.lastMatch && S.mg.lastMatch.seq) || 0) + 1, playerId, icon: ca.icon };
      setBanner("✨ " + nameOf(playerId) + " 成功配對 " + ca.icon + "！立刻 +" + memPts + " 分" + (sprintTag() ? "（" + sprintTag() + "）" : "") + "，繼續翻牌！");
      if (S.mg.cards.every((c) => !!c.matchedBy)) {
        hostMgMemFinish();
      } else {
        pushState();
      }
    } else {
      S.mg.mismatchLock = true;
      S.mg.lastMismatchSeq = (S.mg.lastMismatchSeq || 0) + 1;
      const seq = S.mg.seq;
      const curActive = playerId;
      setBanner("💥 " + nameOf(playerId) + " 翻錯了！換下一位上場！");
      setHostTimer(850, () => {
        if (!S || !S.mg || S.mg.seq !== seq || S.mg.sub !== "mem_turn" || S.mg.activeId !== curActive) return;
        hostMgMemEndTurn("mismatch");
      });
      pushState();
    }
  }
}

function hostMgMemEndTurn(reason) {
  if (!isHost() || !S || S.phase !== "minigame" || !S.mg || S.mg.kind !== "memory" || S.mg.sub !== "mem_turn") return;
  stopHostTimer();
  clearBotTimers();
  const endedId = S.mg.activeId;
  S.mg.open = [];
  S.mg.mismatchLock = false;
  if (endedId && !S.mg.usedIds.includes(endedId)) S.mg.usedIds.push(endedId);
  const allMatched = S.mg.cards.every((c) => !!c.matchedBy);
  const remaining = S.roster.filter((r) => !S.mg.usedIds.includes(r.id));
  if (allMatched || !remaining.length) {
    hostMgMemFinish();
    return;
  }
  const next = remaining[Math.floor(Math.random() * remaining.length)];
  hostMgMemStartReady(next.id);
}

function hostMgMemFinish() {
  if (!isHost() || !S || S.phase !== "minigame" || !S.mg || S.mg.kind !== "memory") return;
  stopHostTimer();
  clearBotTimers();
  S.mg.sub = "mem_result";
  S.mg.open = [];
  S.mg.mismatchLock = false;
  S.mg.dur = 3500;
  const totalPairs = S.mg.cards.filter((c) => !!c.matchedBy).length / 2;
  setBanner("🃏 記憶翻牌接力結束！全場共配對 " + totalPairs + "/10 組！");
  setHostTimer(3500, hostFinishMinigame);
  pushState();
}

/* --- 3. ✌️ 猜拳大亂鬥 --- */
function rpsBeats(a, b) {
  return (a === "rock" && b === "scissors") || (a === "scissors" && b === "paper") || (a === "paper" && b === "rock");
}

function hostStartMgRps(starterId, roundNum) {
  if (roundNum && roundNum > 1) {
    S.mgSeq = (S.mgSeq || 0) + 1;
  }
  const seq = S.mgSeq;
  const round = roundNum || 1;
  mgSecretRpsHands = {};
  S.mg = {
    seq,
    kind: "rps",
    sub: "rps_pick",
    round,
    rematch: false,
    tieReason: null,
    starterId,
    dur: 5000,
    remain: 5000,
    pickedIds: [],
    hands: {},
    results: {},
    winHand: null
  };
  setBanner(round > 1
    ? ("✌️ 猜拳第 " + round + " 輪加賽！全場 5 秒重新出拳分勝負！")
    : "✌️ 小遊戲：猜拳大亂鬥！不分莊家，全場 5 秒秘密出拳！");
  setHostTimer(5000, () => hostMgRpsFinish(seq));
  pushState();
  if (!debugHoldMgBots) {
    S.roster.filter((r) => r.isBot).forEach((bot) => {
      const delay = 700 + Math.floor(Math.random() * 1300);
      const hand = RPS_KEYS[Math.floor(Math.random() * 3)];
      addBotTimer(delay, () => hostMgRpsPick(bot.id, hand));
    });
  }
}

function hostMgRpsPick(playerId, hand) {
  if (!isHost() || !S || S.phase !== "minigame" || !S.mg || S.mg.kind !== "rps" || S.mg.sub !== "rps_pick") return;
  if (!rosterP(playerId) || !RPS_META[hand] || S.mg.pickedIds.includes(playerId)) return;
  mgSecretRpsHands[playerId] = hand;
  S.mg.pickedIds.push(playerId);
  if (S.roster.every((r) => S.mg.pickedIds.includes(r.id))) {
    const seq = S.mg.seq;
    pushState();
    setHostTimer(400, () => hostMgRpsFinish(seq));
  } else {
    pushState();
  }
}

// v38：多人猜拳不分莊家。全場只出 1 種拳、或剪刀石頭布 3 種同時出現 → 平手重猜；剛好 2 種拳 → 出贏的那拳的人獲勝。
function hostMgRpsFinish(expectedSeq) {
  if (!isHost() || !S || S.phase !== "minigame" || !S.mg || S.mg.kind !== "rps" || S.mg.sub !== "rps_pick") return;
  if (expectedSeq && S.mg.seq !== expectedSeq) return;
  stopHostTimer();
  clearBotTimers();
  S.roster.forEach((r) => {
    if (!mgSecretRpsHands[r.id]) {
      mgSecretRpsHands[r.id] = RPS_KEYS[Math.floor(Math.random() * 3)];
    }
    if (!S.mg.pickedIds.includes(r.id)) S.mg.pickedIds.push(r.id);
  });
  S.mg.hands = Object.assign({}, mgSecretRpsHands);
  const distinct = RPS_KEYS.filter((k) => S.roster.some((r) => S.mg.hands[r.id] === k));
  const results = {};
  S.mg.sub = "rps_result";
  S.mg.winHand = null;
  S.mg.tieReason = null;

  if (S.roster.length >= 2 && distinct.length !== 2) {
    const nextRound = (S.mg.round || 1) + 1;
    S.roster.forEach((r) => { results[r.id] = { outcome: "tie", delta: 0 }; });
    S.mg.results = results;
    S.mg.rematch = true;
    S.mg.tieReason = distinct.length >= 3 ? "three" : "same";
    S.mg.dur = 1800;
    S.mg.remain = 1800;
    const why = S.mg.tieReason === "three" ? "剪刀、石頭、布同時出現" : "全場出一樣";
    setBanner("🤝 " + why + "，平手！進入第 " + nextRound + " 輪加賽，再猜一次！");
    const starterId = S.mg.starterId;
    setHostTimer(1800, () => {
      if (!isHost() || !S || S.status !== "playing" || S.phase !== "minigame") return;
      hostStartMgRps(starterId, nextRound);
    });
    pushState();
    return;
  }

  let winHand = null;
  if (distinct.length === 2) {
    winHand = rpsBeats(distinct[0], distinct[1]) ? distinct[0] : distinct[1];
  } else if (distinct.length === 1 && S.roster.length < 2) {
    winHand = null; // 只有 1 位玩家時沒有對手，不分勝負
  }
  S.mg.winHand = winHand;
  const winBits = [];
  S.roster.forEach((r) => {
    const h = S.mg.hands[r.id];
    if (winHand && h === winHand) {
      const rpsWin = sprintBoost(100);
      r.score += rpsWin;
      results[r.id] = { outcome: "win", delta: rpsWin };
      winBits.push(r.name + " +" + rpsWin);
    } else if (winHand) {
      results[r.id] = { outcome: "lose", delta: 0 };
    } else {
      results[r.id] = { outcome: "tie", delta: 0 };
    }
  });
  S.mg.results = results;
  S.mg.rematch = false;
  S.mg.dur = RPS_RESULT_MS;
  S.mg.remain = RPS_RESULT_MS;
  setBanner(winHand
    ? ("✌️ 猜拳開牌！" + RPS_META[winHand].icon + RPS_META[winHand].label + " 獲勝！" + winBits.join("、") + " 分！")
    : "✌️ 猜拳開牌！這回合大家都沒得分！");
  setHostTimer(RPS_RESULT_MS, hostFinishMinigame);
  pushState();
}

/* --- 4. 🔢 獨一無二最小數 (v30) --- */
function hostStartMgUniqueMin(starterId) {
  const seq = S.mgSeq;
  mgSecretUniquePicks = {};
  const maxNum = S.roster.length <= 3 ? 5 : 8;
  S.mg = {
    seq,
    kind: "unique_min",
    sub: "unique_pick",
    starterId,
    maxNum,
    dur: UNIQUE_MIN_PICK_MS,
    remain: UNIQUE_MIN_PICK_MS,
    pickedIds: [],
    picks: {},
    counts: {},
    winnerId: null,
    winNum: null,
    award: 0,
    sprintBoosted: false
  };
  setBanner("🔢 小遊戲：獨一無二最小數！從 1～" + maxNum + " 秘密選一個不撞號的最小數字拿 +" + sprintBoost(UNIQUE_MIN_WIN_PTS) + " 分！");
  setHostTimer(UNIQUE_MIN_PICK_MS, () => hostMgUniqueFinish(seq));
  pushState();
  if (!debugHoldMgBots) {
    S.roster.filter((r) => r.isBot).forEach((bot, i) => {
      const delay = 900 + i * 260 + Math.floor(Math.random() * 1800);
      const r1 = 1 + Math.floor(Math.random() * maxNum);
      const r2 = 1 + Math.floor(Math.random() * maxNum);
      const pick = Math.random() < 0.6 ? Math.min(r1, r2) : r1;
      addBotTimer(Math.min(delay, UNIQUE_MIN_PICK_MS - 400), () => hostMgUniquePick(bot.id, pick));
    });
  }
}

function hostMgUniquePick(playerId, num) {
  if (!isHost() || !S || S.phase !== "minigame" || !S.mg || S.mg.kind !== "unique_min" || S.mg.sub !== "unique_pick") return;
  const n = Math.floor(Number(num));
  if (!rosterP(playerId) || !(n >= 1 && n <= S.mg.maxNum) || S.mg.pickedIds.includes(playerId)) return;
  mgSecretUniquePicks[playerId] = n;
  S.mg.pickedIds.push(playerId);
  if (S.roster.every((r) => S.mg.pickedIds.includes(r.id))) {
    const seq = S.mg.seq;
    pushState();
    setHostTimer(400, () => hostMgUniqueFinish(seq));
  } else {
    pushState();
  }
}

function hostMgUniqueFinish(expectedSeq) {
  if (!isHost() || !S || S.phase !== "minigame" || !S.mg || S.mg.kind !== "unique_min" || S.mg.sub !== "unique_pick") return;
  if (expectedSeq && S.mg.seq !== expectedSeq) return;
  stopHostTimer();
  clearBotTimers();
  const maxNum = S.mg.maxNum || 5;
  S.roster.forEach((r) => {
    if (!mgSecretUniquePicks[r.id]) {
      mgSecretUniquePicks[r.id] = 1 + Math.floor(Math.random() * maxNum);
    }
    if (!S.mg.pickedIds.includes(r.id)) S.mg.pickedIds.push(r.id);
  });
  const picks = Object.assign({}, mgSecretUniquePicks);
  const counts = {};
  S.roster.forEach((r) => {
    const v = picks[r.id];
    counts[v] = (counts[v] || 0) + 1;
  });
  let winNum = null;
  for (let n = 1; n <= maxNum; n++) {
    if (counts[n] === 1) {
      winNum = n;
      break;
    }
  }
  let winnerId = null;
  let award = 0;
  let sprintBoosted = false;
  let msg = "🔢 全員撞號！本回合沒人得分 😂";
  if (winNum != null) {
    const winner = S.roster.find((r) => picks[r.id] === winNum);
    if (winner) {
      winnerId = winner.id;
      award = sprintBoost(UNIQUE_MIN_WIN_PTS);
      sprintBoosted = !!sprintTag();
      winner.score += award;
      msg = "🔢 獨一無二最小數！" + winner.name + " 選了【" + winNum + "】奪冠，獲得 +" + award + " 分" + (sprintBoosted ? "（🔥×1.5）" : "") + "！";
    }
  }
  S.mg.picks = picks;
  S.mg.counts = counts;
  S.mg.winnerId = winnerId;
  S.mg.winNum = winNum;
  S.mg.award = award;
  S.mg.sprintBoosted = sprintBoosted;
  S.mg.sub = "unique_result";
  S.mg.dur = UNIQUE_MIN_RESULT_MS;
  S.mg.remain = UNIQUE_MIN_RESULT_MS;
  setBanner(msg);
  pushState();
  setHostTimer(UNIQUE_MIN_RESULT_MS, hostFinishMinigame);
}

/* --- 5. 🗳️ 誰最可能？ (v30) --- */
function pickMostLikelyPrompt() {
  const bank = (Array.isArray(window.MOST_LIKELY_PROMPTS) && window.MOST_LIKELY_PROMPTS.length)
    ? window.MOST_LIKELY_PROMPTS
    : ["誰最可能今天這場大富翁靠神逆轉奪冠？"];
  if (!Array.isArray(S.mostLikelyUsed)) S.mostLikelyUsed = [];
  if (!mostLikelyDeck.length) {
    const unused = [];
    for (let i = 0; i < bank.length; i++) {
      if (!S.mostLikelyUsed.includes(i)) unused.push(i);
    }
    const base = unused.length ? unused : bank.map((_, i) => i);
    if (!unused.length) S.mostLikelyUsed = [];
    mostLikelyDeck = shuffleArr(base);
  }
  const idx = mostLikelyDeck.pop();
  S.mostLikelyUsed.push(idx);
  return bank[idx] || bank[0];
}

function hostStartMgMostLikely(starterId) {
  const seq = S.mgSeq;
  mgSecretMostLikelyVotes = {};
  const prompt = pickMostLikelyPrompt();
  S.mg = {
    seq,
    kind: "most_likely",
    sub: "ml_pick",
    starterId,
    prompt,
    dur: MOST_LIKELY_PICK_MS,
    remain: MOST_LIKELY_PICK_MS,
    votedIds: [],
    votes: {},
    tally: {},
    topIds: [],
    topAward: sprintBoost(MOST_LIKELY_TOP_PTS),
    matchAward: sprintBoost(MOST_LIKELY_MATCH_PTS),
    deltas: {},
    breakdown: {},
    sprintBoosted: !!sprintTag()
  };
  setBanner("🗳️ 小遊戲：誰最可能？「" + prompt + "」快投下你的一票！");
  setHostTimer(MOST_LIKELY_PICK_MS, () => hostMgMostLikelyFinish(seq));
  pushState();
  if (!debugHoldMgBots) {
    S.roster.filter((r) => r.isBot).forEach((bot, i) => {
      const delay = 900 + i * 280 + Math.floor(Math.random() * 1800);
      const target = S.roster[Math.floor(Math.random() * S.roster.length)];
      addBotTimer(Math.min(delay, MOST_LIKELY_PICK_MS - 400), () => hostMgMostLikelyVote(bot.id, target.id));
    });
  }
}

function hostMgMostLikelyVote(playerId, targetId) {
  if (!isHost() || !S || S.phase !== "minigame" || !S.mg || S.mg.kind !== "most_likely" || S.mg.sub !== "ml_pick") return;
  if (!rosterP(playerId) || !rosterP(targetId) || S.mg.votedIds.includes(playerId)) return;
  mgSecretMostLikelyVotes[playerId] = targetId;
  S.mg.votedIds.push(playerId);
  if (S.roster.every((r) => S.mg.votedIds.includes(r.id))) {
    const seq = S.mg.seq;
    pushState();
    setHostTimer(400, () => hostMgMostLikelyFinish(seq));
  } else {
    pushState();
  }
}

function hostMgMostLikelyFinish(expectedSeq) {
  if (!isHost() || !S || S.phase !== "minigame" || !S.mg || S.mg.kind !== "most_likely" || S.mg.sub !== "ml_pick") return;
  if (expectedSeq && S.mg.seq !== expectedSeq) return;
  stopHostTimer();
  clearBotTimers();
  S.roster.forEach((r) => {
    if (!mgSecretMostLikelyVotes[r.id] || !rosterP(mgSecretMostLikelyVotes[r.id])) {
      const randT = S.roster[Math.floor(Math.random() * S.roster.length)];
      mgSecretMostLikelyVotes[r.id] = randT.id;
    }
    if (!S.mg.votedIds.includes(r.id)) S.mg.votedIds.push(r.id);
  });
  const votes = Object.assign({}, mgSecretMostLikelyVotes);
  const tally = {};
  S.roster.forEach((r) => { tally[r.id] = 0; });
  S.roster.forEach((r) => {
    const tId = votes[r.id];
    if (tally[tId] != null) tally[tId]++;
  });
  let maxVotes = 0;
  S.roster.forEach((r) => {
    if (tally[r.id] > maxVotes) maxVotes = tally[r.id];
  });
  const topIds = S.roster.filter((r) => tally[r.id] === maxVotes && maxVotes > 0).map((r) => r.id);
  const topAward = sprintBoost(MOST_LIKELY_TOP_PTS);
  const matchAward = sprintBoost(MOST_LIKELY_MATCH_PTS);
  const sprintBoosted = !!sprintTag();
  const deltas = {};
  const breakdown = {};
  S.roster.forEach((r) => {
    const isTop = topIds.includes(r.id);
    const matched = topIds.includes(votes[r.id]);
    const parts = [];
    let d = 0;
    if (isTop) { d += topAward; parts.push("焦點 +" + topAward); }
    if (matched) { d += matchAward; parts.push("最懂 +" + matchAward); }
    if (d > 0) r.score += d;
    deltas[r.id] = d;
    breakdown[r.id] = parts.join(" · ");
  });
  const topNames = topIds.map((id) => nameOf(id)).join("、");
  const msg = "🗳️ 誰最可能開票！最高票【" + topNames + "】（" + maxVotes + " 票）獲焦點獎 +" + topAward + "，投中者獲最懂大家獎 +" + matchAward + (sprintBoosted ? "（🔥×1.5）" : "") + "！";
  S.mg.votes = votes;
  S.mg.tally = tally;
  S.mg.topIds = topIds;
  S.mg.topAward = topAward;
  S.mg.matchAward = matchAward;
  S.mg.deltas = deltas;
  S.mg.breakdown = breakdown;
  S.mg.sprintBoosted = sprintBoosted;
  S.mg.sub = "ml_result";
  S.mg.dur = MOST_LIKELY_RESULT_MS;
  S.mg.remain = MOST_LIKELY_RESULT_MS;
  setBanner(msg);
  pushState();
  setHostTimer(MOST_LIKELY_RESULT_MS, hostFinishMinigame);
}

/* --- 6. 🎁 聖誕九宮格（3×3 避炸彈） (v30) --- */
function hostStartMgXmasGrid(starterId) {
  const seq = S.mgSeq;
  mgSecretXmasPicks = {};
  if (DEBUG && Array.isArray(forcedXmasBombs) && forcedXmasBombs.length === 2) {
    mgSecretXmasBombs = forcedXmasBombs.map((n) => Math.max(0, Math.min(8, Math.floor(Number(n)))));
    forcedXmasBombs = null;
  } else {
    mgSecretXmasBombs = shuffleArr([0, 1, 2, 3, 4, 5, 6, 7, 8]).slice(0, 2);
  }
  S.mg = {
    seq,
    kind: "xmas_grid",
    sub: "xmas_pick",
    starterId,
    dur: XMAS_GRID_PICK_MS,
    remain: XMAS_GRID_PICK_MS,
    pickedIds: [],
    picks: {},
    bombs: [],
    results: {},
    skillNotes: [],
    giftPts: sprintBoost(XMAS_GIFT_PTS),
    bombLoss: XMAS_BOMB_LOSS,
    sprintBoosted: !!sprintTag()
  };
  setBanner("🎁 小遊戲：聖誕九宮格！9 盒藏著 7 份禮物（+" + sprintBoost(XMAS_GIFT_PTS) + "）與 2 顆炸彈（-" + XMAS_BOMB_LOSS + "），快選一盒！");
  setHostTimer(XMAS_GRID_PICK_MS, () => hostMgXmasFinish(seq));
  pushState();
  if (!debugHoldMgBots) {
    S.roster.filter((r) => r.isBot).forEach((bot, i) => {
      const delay = 800 + i * 260 + Math.floor(Math.random() * 1700);
      const cell = Math.floor(Math.random() * 9);
      addBotTimer(Math.min(delay, XMAS_GRID_PICK_MS - 400), () => hostMgXmasPick(bot.id, cell));
    });
  }
}

function hostMgXmasPick(playerId, idx) {
  if (!isHost() || !S || S.phase !== "minigame" || !S.mg || S.mg.kind !== "xmas_grid" || S.mg.sub !== "xmas_pick") return;
  const c = Math.floor(Number(idx));
  if (!rosterP(playerId) || !(c >= 0 && c <= 8) || S.mg.pickedIds.includes(playerId)) return;
  mgSecretXmasPicks[playerId] = c;
  S.mg.pickedIds.push(playerId);
  if (S.roster.every((r) => S.mg.pickedIds.includes(r.id))) {
    const seq = S.mg.seq;
    pushState();
    setHostTimer(400, () => hostMgXmasFinish(seq));
  } else {
    pushState();
  }
}

function hostMgXmasFinish(expectedSeq) {
  if (!isHost() || !S || S.phase !== "minigame" || !S.mg || S.mg.kind !== "xmas_grid" || S.mg.sub !== "xmas_pick") return;
  if (expectedSeq && S.mg.seq !== expectedSeq) return;
  stopHostTimer();
  clearBotTimers();
  S.roster.forEach((r) => {
    if (mgSecretXmasPicks[r.id] == null) {
      mgSecretXmasPicks[r.id] = Math.floor(Math.random() * 9);
    }
    if (!S.mg.pickedIds.includes(r.id)) S.mg.pickedIds.push(r.id);
  });
  const picks = Object.assign({}, mgSecretXmasPicks);
  const bombs = mgSecretXmasBombs.slice();
  const giftAward = sprintBoost(XMAS_GIFT_PTS);
  const sprintBoosted = !!sprintTag();
  const results = {};
  const giftNames = [];
  const bombNames = [];
  const extraNotes = [];

  S.roster.forEach((r) => {
    const cell = picks[r.id];
    const isBomb = bombs.includes(cell);
    if (!isBomb) {
      r.score += giftAward;
      giftNames.push(r.name);
      results[r.id] = { cell, outcome: "gift", delta: giftAward, note: "🎁 開到禮物 +" + giftAward + (sprintBoosted ? "（🔥×1.5）" : "") };
    } else if (r.shield) {
      r.shield = false;
      S.shieldBlockSeq = (S.shieldBlockSeq || 0) + 1;
      noteItemFx("shield", "🛡️ 防護罩生效！幫 " + r.name + " 擋掉這次聖誕炸彈扣分！", r.id);
      extraNotes.push("🛡️ " + r.name + " 的防護罩擋下了聖誕炸彈！");
      results[r.id] = { cell, outcome: "shield", delta: 0, note: "🛡️ 防護罩擋下炸彈！" };
    } else {
      let loss = Math.min(r.score, XMAS_BOMB_LOSS);
      let catHalved = false;
      if (loss > 0 && hasSkill(r, "cat")) {
        const halved = Math.round(loss / 2);
        catHalved = true;
        extraNotes.push(skillNote(r, "聖誕炸彈扣分減半（" + loss + " → " + halved + " 分）！"));
        loss = halved;
      }
      r.score -= loss;
      bombNames.push(r.name);
      results[r.id] = {
        cell,
        outcome: catHalved ? "bomb_cat" : "bomb",
        delta: -loss,
        note: catHalved
          ? "🐱 靈巧閃避！扣分減半 -" + loss
          : (loss > 0 ? "💣 踩到炸彈 -" + loss : "💣 踩到炸彈（0 分保底）")
      };
    }
  });

  S.mg.picks = picks;
  S.mg.bombs = bombs;
  S.mg.results = results;
  S.mg.skillNotes = extraNotes;
  S.mg.giftPts = giftAward;
  S.mg.sprintBoosted = sprintBoosted;
  S.mg.sub = "xmas_result";
  S.mg.dur = XMAS_GRID_RESULT_MS;
  S.mg.remain = XMAS_GRID_RESULT_MS;
  let msg = "🎁 聖誕九宮格開箱！" + (giftNames.length ? giftNames.join("、") + " 開到禮物 +" + giftAward + "！" : "全場都踩到炸彈！");
  if (bombNames.length && giftNames.length) msg += " 💣 " + bombNames.join("、") + " 踩到炸彈！";
  setBanner(msg);
  extraNotes.forEach((n) => appendSkillNote(n, { inlineOnly: true }));
  pushState();
  setHostTimer(XMAS_GRID_RESULT_MS, hostFinishMinigame);
}

/* --- 8. 🎈 氣球膽小鬼（全場共用氣球自動充氣・見好就收） --- */
function hostStartMgBalloon(starterId) {
  const seq = S.mgSeq;
  clearBalloonPopTimer();
  if (DEBUG && forcedBalloonPopMs != null && Number.isFinite(Number(forcedBalloonPopMs))) {
    mgSecretBalloonPopMs = Math.max(400, Math.min(BALLOON_MAX_MS - 100, Math.floor(Number(forcedBalloonPopMs))));
    forcedBalloonPopMs = null;
  } else {
    mgSecretBalloonPopMs = BALLOON_POP_MIN_MS + Math.floor(Math.random() * (BALLOON_POP_MAX_MS - BALLOON_POP_MIN_MS));
  }
  mgSecretBalloonStartedAt = Date.now();
  const sprintMult = sprintTag() ? LAST_SPRINT_MULT : 1;
  S.mg = {
    seq,
    kind: "balloon",
    sub: "balloon_inflate",
    starterId,
    dur: BALLOON_MAX_MS,
    remain: BALLOON_MAX_MS,
    sprintMult,
    sprintBoosted: !!sprintTag(),
    maxPts: Math.round(BALLOON_MAX_BASE_PTS * sprintMult),
    popped: false,
    popElapsedMs: 0,
    popPts: 0,
    cashed: {},
    results: {}
  };
  setBanner("🎈 小遊戲：氣球膽小鬼！氣球越吹越大、獎金一直跳，隨時按「見好就收」，爆掉本局 0 分！");
  setHostTimer(BALLOON_MAX_MS, () => hostMgBalloonFinish(seq, true));
  mgBalloonPopTimer = setTimeout(() => {
    mgBalloonPopTimer = null;
    hostMgBalloonFinish(seq, true);
  }, mgSecretBalloonPopMs);
  pushState();
  if (!debugHoldMgBots) {
    S.roster.filter((r) => r.isBot).forEach((bot) => {
      const delay = 2200 + Math.floor(Math.random() * 7000);
      addBotTimer(delay, () => hostMgBalloonCashout(bot.id));
    });
  }
}

function hostMgBalloonCashout(playerId) {
  if (!isHost() || !S || S.phase !== "minigame" || !S.mg || S.mg.kind !== "balloon" || S.mg.sub !== "balloon_inflate") return;
  if (!rosterP(playerId) || S.mg.cashed[playerId]) return;
  const elapsedMs = Math.max(0, Date.now() - mgSecretBalloonStartedAt);
  if (elapsedMs >= mgSecretBalloonPopMs) return;
  const pts = calcBalloonPts(elapsedMs, S.mg.sprintMult);
  S.mg.cashed[playerId] = { pts, elapsedMs };
  if (S.roster.every((r) => !!S.mg.cashed[r.id])) {
    const seq = S.mg.seq;
    clearBalloonPopTimer();
    pushState();
    setHostTimer(450, () => hostMgBalloonFinish(seq, false));
  } else {
    pushState();
  }
}

function hostMgBalloonFinish(expectedSeq, didPop) {
  if (!isHost() || !S || S.phase !== "minigame" || !S.mg || S.mg.kind !== "balloon" || S.mg.sub !== "balloon_inflate") return;
  if (expectedSeq && S.mg.seq !== expectedSeq) return;
  clearBalloonPopTimer();
  stopHostTimer();
  clearBotTimers();
  const elapsedMs = Math.max(0, Date.now() - mgSecretBalloonStartedAt);
  const popPts = calcBalloonPts(elapsedMs, S.mg.sprintMult);
  const results = {};
  const cashedNames = [];
  const poppedNames = [];
  S.roster.forEach((r) => {
    const c = S.mg.cashed[r.id];
    if (c) {
      r.score += c.pts;
      results[r.id] = { status: "cashed", delta: c.pts, note: "安全下車" };
      cashedNames.push(r.name + "(+" + c.pts + ")");
    } else {
      results[r.id] = { status: "popped", delta: 0, note: "💥 爆掉 0 分" };
      poppedNames.push(r.name);
    }
  });
  S.mg.sub = "balloon_result";
  S.mg.popped = !!didPop;
  S.mg.popElapsedMs = elapsedMs;
  S.mg.popPts = popPts;
  S.mg.results = results;
  S.mg.dur = BALLOON_RESULT_MS;
  S.mg.remain = BALLOON_RESULT_MS;
  if (didPop) {
    setBanner("💥 氣球爆了！安全下車：" + (cashedNames.length ? cashedNames.join("、") : "無") + (poppedNames.length ? "｜爆掉 0 分：" + poppedNames.join("、") : ""));
  } else {
    setBanner("🎉 氣球膽小鬼全員安全下車！" + cashedNames.join("、"));
  }
  setHostTimer(BALLOON_RESULT_MS, hostFinishMinigame);
  pushState();
}

/* --- 9. ⛏️ 貪心挖礦（各自往深層挖寶石・塌方風險遞增） --- */
function hostStartMgMining(starterId) {
  const seq = S.mgSeq;
  const stepPts = sprintBoost(MINING_LAYER_PTS);
  const players = {};
  S.roster.forEach((r) => {
    players[r.id] = { depth: 0, haul: 0, status: "digging", lastMsg: "準備開挖！第 1 層風險只有 8%", actionSeq: 0 };
  });
  S.mg = {
    seq,
    kind: "mining",
    sub: "mining_dig",
    starterId,
    dur: MINING_PLAY_MS,
    remain: MINING_PLAY_MS,
    stepPts,
    sprintBoosted: !!sprintTag(),
    risks: MINING_RISKS.slice(),
    players,
    results: {}
  };
  setBanner("⛏️ 小遊戲：貪心挖礦！15 秒內決定挖多深，越深塌方機率越高，見好就收帶走寶石！");
  setHostTimer(MINING_PLAY_MS, () => hostMgMiningFinish(seq));
  pushState();
  if (!debugHoldMgBots) {
    S.roster.filter((r) => r.isBot).forEach((bot) => {
      const targetDepth = 2 + Math.floor(Math.random() * 4);
      const stepBot = () => {
        if (!isHost() || !S || S.phase !== "minigame" || !S.mg || S.mg.kind !== "mining" || S.mg.sub !== "mining_dig" || S.mg.seq !== seq) return;
        const ps = S.mg.players[bot.id];
        if (!ps || ps.status !== "digging") return;
        if (ps.depth >= targetDepth) {
          hostMgMiningEscape(bot.id);
          return;
        }
        hostMgMiningDig(bot.id);
        const after = S.mg && S.mg.players && S.mg.players[bot.id];
        if (after && after.status === "digging") {
          const nextDelay = 1100 + Math.floor(Math.random() * 450);
          addBotTimer(nextDelay, stepBot);
        }
      };
      const firstDelay = 900 + Math.floor(Math.random() * 800);
      addBotTimer(firstDelay, stepBot);
    });
  }
}

function hostMgMiningDig(playerId) {
  if (!isHost() || !S || S.phase !== "minigame" || !S.mg || S.mg.kind !== "mining" || S.mg.sub !== "mining_dig") return;
  const ps = S.mg.players && S.mg.players[playerId];
  if (!ps || ps.status !== "digging" || ps.depth >= MINING_RISKS.length) return;
  const risk = MINING_RISKS[ps.depth];
  const roll = (DEBUG && Array.isArray(forcedMiningRolls) && forcedMiningRolls.length > 0)
    ? Number(forcedMiningRolls.shift())
    : Math.random();
  ps.actionSeq = (ps.actionSeq || 0) + 1;
  if (roll < risk) {
    ps.haul = 0;
    ps.status = "collapsed";
    ps.lastMsg = "🪨 轟隆！礦坑塌方，本局 0 分！";
  } else {
    ps.depth += 1;
    ps.haul += S.mg.stepPts;
    if (ps.depth >= MINING_RISKS.length) {
      ps.status = "escaped";
      ps.lastMsg = "👑 挖穿第 8 層大寶藏！安全帶走 +" + ps.haul + " 分！";
    } else {
      ps.lastMsg = "💎 挖到寶石！+" + S.mg.stepPts + " 分（目前 +" + ps.haul + " 分）";
    }
  }
  if (S.roster.every((r) => S.mg.players[r.id] && S.mg.players[r.id].status !== "digging")) {
    const seq = S.mg.seq;
    pushState();
    setHostTimer(550, () => hostMgMiningFinish(seq));
  } else {
    pushState();
  }
}

function hostMgMiningEscape(playerId) {
  if (!isHost() || !S || S.phase !== "minigame" || !S.mg || S.mg.kind !== "mining" || S.mg.sub !== "mining_dig") return;
  const ps = S.mg.players && S.mg.players[playerId];
  if (!ps || ps.status !== "digging" || ps.depth < 1) return;
  ps.status = "escaped";
  ps.actionSeq = (ps.actionSeq || 0) + 1;
  ps.lastMsg = "💰 抱著寶石安全逃出！帶走 +" + ps.haul + " 分";
  if (S.roster.every((r) => S.mg.players[r.id] && S.mg.players[r.id].status !== "digging")) {
    const seq = S.mg.seq;
    pushState();
    setHostTimer(550, () => hostMgMiningFinish(seq));
  } else {
    pushState();
  }
}

function hostMgMiningFinish(expectedSeq) {
  if (!isHost() || !S || S.phase !== "minigame" || !S.mg || S.mg.kind !== "mining" || S.mg.sub !== "mining_dig") return;
  if (expectedSeq && S.mg.seq !== expectedSeq) return;
  stopHostTimer();
  clearBotTimers();
  const results = {};
  const escapedNames = [];
  const collapsedNames = [];
  S.roster.forEach((r) => {
    const ps = S.mg.players[r.id] || { depth: 0, haul: 0, status: "digging" };
    if (ps.status === "collapsed") {
      results[r.id] = { status: "collapsed", depth: ps.depth, delta: 0, note: "🪨 塌方 0 分" };
      collapsedNames.push(r.name);
    } else if (ps.haul > 0) {
      const timedOut = ps.status === "digging";
      ps.status = "escaped";
      r.score += ps.haul;
      results[r.id] = {
        status: "escaped",
        depth: ps.depth,
        delta: ps.haul,
        note: timedOut ? "⏰ 第 " + ps.depth + " 層安全帶走" : "第 " + ps.depth + " 層安全逃出"
      };
      escapedNames.push(r.name + "(+" + ps.haul + ")");
    } else {
      results[r.id] = { status: "none", depth: 0, delta: 0, note: "未開挖 0 分" };
    }
  });
  S.mg.sub = "mining_result";
  S.mg.results = results;
  S.mg.dur = MINING_RESULT_MS;
  S.mg.remain = MINING_RESULT_MS;
  setBanner("⛏️ 貪心挖礦結算！帶走寶石：" + (escapedNames.length ? escapedNames.join("、") : "無") + (collapsedNames.length ? "｜塌方 0 分：" + collapsedNames.join("、") : ""));
  setHostTimer(MINING_RESULT_MS, hostFinishMinigame);
  pushState();
}

function hostTriggerChance(p, chainDepth) {
  chainDepth = chainDepth || 0;
  let card = CHANCE_CARDS[Math.floor(Math.random() * CHANCE_CARDS.length)];
  if (forcedChanceId) {
    card = CHANCE_CARDS.find((c) => c.id === forcedChanceId) || card;
    forcedChanceId = null;
  }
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
        noteItemFx("shield", "🛡️ 防護罩生效！幫 " + t.name + " 擋掉這次偷襲扣分！", t.id);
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
      noteItemFx("shield", "🛡️ 防護罩生效！幫 " + p.name + " 擋掉這次罰款扣分！", p.id);
      desc = p.name + " 的防護罩擋掉了罰款！";
      delta = "護盾抵擋 🛡️";
    } else {
      const loss = Math.min(100, p.score);
      p.score -= loss;
      delta = "-" + loss + " 分";
    }
  } else if (card.id === "freeitem") {
    if (p.items.length < MAX_ITEMS) {
      const chanceDraw = drawItemFor(p);
      const ni = chanceDraw.id;
      p.items.push(ni);
      desc = chanceDraw.underdog ? (underdogLabel(ni) + "！") : ("獲得【" + ITEMS[ni].icon + " " + ITEMS[ni].name + "】！");
      delta = chanceDraw.underdog ? ("🎁 逆轉補給 " + ITEMS[ni].icon + " " + ITEMS[ni].name) : (ITEMS[ni].icon + " " + ITEMS[ni].name);
    } else {
      p.score += 80;
      desc = "道具袋滿了，改拿 +80 分獎金！";
      delta = "+80 分";
    }
  }

  S.phase = "chance";
  S.chance = { icon: card.icon, title: card.title, desc, delta, playerName: p.name, playerId: p.id, moveSteps, chainDepth };
  setBanner("🎴 " + p.name + " 抽到命運卡【" + card.title + "】！");
  pushState();

  setHostTimer(CHANCE_MS, () => {
    S.chance = null;
    if (checkImmediateScoreEnd()) return;
    if (moveSteps !== 0) {
      const from = p.pos;
      const rawTo = from + moveSteps;
      const N = TILES.length;
      const to = ((rawTo % N) + N) % N;
      // 繞圈獎勵只算「往前」經過或踩中起點；後退（香蕉皮）一律不給
      const landedStart = moveSteps > 0 && to === 0;
      const passedStart = moveSteps > 0 && rawTo >= N && to !== 0;
      const triggerSlot = landedStart || passedStart;
      const stepsFirst = passedStart ? (N - from) : moveSteps;
      const remainingSteps = passedStart ? (moveSteps - stepsFirst) : 0;
      const firstTo = passedStart ? 0 : to;
      p.pos = firstTo;
      let lapText = "";
      if (triggerSlot) {
        p.laps++;
        lapText = passedStart
          ? " 🎄 經過起點！先啟動聖誕拉霸機！（剩餘 " + remainingSteps + " 步稍後繼續走）"
          : " 🎄 抵達起點！啟動聖誕拉霸機！";
      }
      S.phase = "moving";
      S.animSeq++;
      S.anim = { seq: S.animSeq, type: "move", playerId: p.id, from, steps: stepsFirst, to: firstTo, lap: triggerSlot, remainingSteps, cont: { slot: !!triggerSlot, finalTo: to, remainingSteps, chain: chainDepth + 1 } };
      setBanner((moveSteps > 0 ? "🚀 " : "🍌 ") + p.name + (moveSteps > 0 ? " 前進 " + moveSteps : " 後退 " + Math.abs(moveSteps)) + " 格！" + lapText);
      pushState();
      // 移動動畫＋落點提示播完後，若經過起點先拉霸，再繼續走剩餘步數
      setHostTimer(Math.abs(stepsFirst) * 280 + 2300, () => {
        if (triggerSlot) hostStartSlot(p.id, to, chainDepth + 1, remainingSteps);
        else hostResolveLanding(p.id, to, chainDepth + 1);
      });
    } else {
      hostEndTurn();
    }
  });
}

/* ---------- 題目抽取與搶答流程 ---------- */
function quizModeOf() {
  const mode = S && S.settings && S.settings.quizMode;
  if (mode === "tw_fun" || mode === "classic" || mode === "mix") return mode;
  return "mix";
}

function fmtBankCount(n) {
  return Number(n || 0).toLocaleString("en-US");
}

function quizModeHintText() {
  const mode = quizModeOf();
  const diff = (S && S.settings && S.settings.difficulty) || "easy";
  const tw = TW_LEN;
  const fun = TW_FUN_LEN;
  const easyBank = EASY_BANK_LEN;
  if (mode === "tw_fun") {
    return "題庫（台灣趣味專場）：只抽台灣趣味 1,500 題（迷因・美食・懷舊），不套用難度。";
  }
  if (mode === "classic") {
    if (diff === "mix") {
      return "題庫（經典原題庫・綜合混搭）：台灣日常 3,000 題＋精選百科 " + fmtBankCount(easyBank) + " 題，共 " + fmtBankCount(tw + easyBank) + " 題。";
    }
    if (diff === "hard") return "題庫（經典原題庫・硬核挑戰）：百科挑戰 3,000 題。";
    return "題庫（經典原題庫・輕鬆派對）：台灣日常 3,000 題。";
  }
  if (diff === "mix") {
    return "題庫（綜合＋趣味優先・綜合混搭）：台灣日常 3,000 題＋精選百科 " + fmtBankCount(easyBank) + " 題＋台灣趣味 1,500 題，共 " + fmtBankCount(tw + easyBank + fun) + " 題。";
  }
  if (diff === "hard") {
    return "題庫（綜合＋趣味優先・硬核挑戰）：百科挑戰 3,000 題＋台灣趣味 1,500 題，共 4,500 題。";
  }
  return "題庫（綜合＋趣味優先・輕鬆派對）：台灣日常 3,000 題＋台灣趣味 1,500 題，共 4,500 題。";
}

function isFunQuestionIdx(i) { return i >= TW_FUN_START && i < TW_START; }
function isTwQuestionIdx(i) { return i >= TW_START && i < BANK_START; }
function isBankQuestionIdx(i) { return i >= BANK_START; }

function inDiffPool(i, diff) {
  if (diff === "easy") return isTwQuestionIdx(i);
  if (diff === "mix") return isTwQuestionIdx(i) || (isBankQuestionIdx(i) && QUESTIONS[i][1] === 0);
  return isBankQuestionIdx(i);
}

function collectQuestionPool(pred, catIdx, unusedOnly) {
  const used = unusedOnly ? new Set(S.usedQs || []) : null;
  const pool = [];
  for (let i = 0; i < QUESTIONS.length; i++) {
    if (!pred(i)) continue;
    if (catIdx != null && QUESTIONS[i][0] !== catIdx) continue;
    if (used && used.has(i)) continue;
    pool.push(i);
  }
  return pool;
}

function pickFromQuestionPools(pools) {
  for (let p = 0; p < pools.length; p++) {
    const pool = pools[p];
    if (pool && pool.length) {
      const idx = pool[Math.floor(Math.random() * pool.length)];
      if (!Array.isArray(S.usedQs)) S.usedQs = [];
      S.usedQs.push(idx);
      return idx;
    }
  }
  const fallback = Math.floor(Math.random() * Math.max(1, QUESTIONS.length));
  if (!Array.isArray(S.usedQs)) S.usedQs = [];
  S.usedQs.push(fallback);
  return fallback;
}

function resetUsedFor(pred) {
  S.usedQs = (S.usedQs || []).filter((i) => !pred(i));
}

const FUN_CAT_BASE = 100;
const TW_FUN_SUBCATS = Array.isArray(window.TW_FUN_SUBCATS) ? window.TW_FUN_SUBCATS : [];
const TW_FUN_SUBCAT = Array.isArray(window.TW_FUN_SUBCAT) ? window.TW_FUN_SUBCAT : [];

function isClassicCatPick(catIdx) {
  const n = Number(catIdx);
  return Number.isInteger(n) && n >= 0 && n < CATS.length;
}

function isFunSubPick(catIdx) {
  const n = Number(catIdx);
  return Number.isInteger(n) && n >= FUN_CAT_BASE && n < FUN_CAT_BASE + TW_FUN_SUBCATS.length;
}

function funSubIndexOfPick(catIdx) {
  return Number(catIdx) - FUN_CAT_BASE;
}

function funSubOfQuestionIdx(i) {
  if (!isFunQuestionIdx(i)) return -1;
  const sub = TW_FUN_SUBCAT[i - TW_FUN_START];
  return Number.isInteger(sub) ? sub : -1;
}

function categoryPickLabel(catIdx) {
  if (isFunSubPick(catIdx)) {
    const sub = TW_FUN_SUBCATS[funSubIndexOfPick(catIdx)];
    return sub ? (sub.emoji + " " + sub.name) : "台灣趣味分類";
  }
  if (isClassicCatPick(catIdx) && CATS[catIdx]) return CATS[catIdx].name;
  return "分類";
}

function categoryBankSubtitle(mode) {
  if (mode === "classic") return "目前題庫：經典原題庫";
  if (mode === "tw_fun") return "目前題庫：台灣趣味專場";
  return "目前題庫：綜合＋台灣趣味優先";
}

function categoryPickChoices(mode) {
  const classic = CATS.map((c, ci) => ({ code: ci, label: (CAT_ICONS[ci] || "🏷️") + " " + c.name, group: "classic" }));
  const fun = TW_FUN_SUBCATS.map((c, i) => ({ code: FUN_CAT_BASE + i, label: c.emoji + " " + c.name, group: "fun" }));
  if (mode === "classic") return classic;
  if (mode === "tw_fun") return fun;
  return classic.concat(fun);
}

function mapClassicCatToFunPick(catIdx) {
  const map = { 0: 0, 1: 5, 2: 5, 3: 0, 4: 3, 5: 1, 6: 5, 7: 4, 8: 3 };
  const sub = map[catIdx];
  if (sub == null || !TW_FUN_SUBCATS[sub]) return null;
  return FUN_CAT_BASE + sub;
}

function normalizeCategoryPick(catIdx) {
  if (catIdx == null || catIdx === "") return null;
  const n = Number(catIdx);
  if (!Number.isFinite(n) || n < 0) return null;
  const mode = quizModeOf();
  if (mode === "classic") return isClassicCatPick(n) ? n : null;
  if (mode === "tw_fun") {
    if (isFunSubPick(n)) return n;
    if (isClassicCatPick(n)) return mapClassicCatToFunPick(n);
    return null;
  }
  if (isClassicCatPick(n) || isFunSubPick(n)) return n;
  return null;
}

// v35：只接受目前題庫可選的類別代碼（tw_fun 只收台灣趣味子分類、mix 收經典＋台灣趣味），否則回傳 null
function validCategoryPickForMode(catIdx) {
  if (catIdx == null || catIdx === "") return null;
  const n = Number(catIdx);
  if (!Number.isInteger(n)) return null;
  return categoryPickChoices(quizModeOf()).some((c) => c.code === n) ? n : null;
}

function randomCategoryPickForMode() {
  const choices = categoryPickChoices(quizModeOf());
  if (!choices.length) return Math.floor(Math.random() * CATS.length);
  return choices[Math.floor(Math.random() * choices.length)].code;
}

function collectFunSubPool(subIdx, unusedOnly) {
  const used = unusedOnly ? new Set(S.usedQs || []) : null;
  const pool = [];
  for (let i = TW_FUN_START; i < TW_START; i++) {
    if (funSubOfQuestionIdx(i) !== subIdx) continue;
    if (used && used.has(i)) continue;
    pool.push(i);
  }
  return pool;
}

function pickFunSubQuestion(subIdx) {
  let pool = collectFunSubPool(subIdx, true);
  if (!pool.length) {
    resetUsedFor(isFunQuestionIdx);
    pool = collectFunSubPool(subIdx, false);
  }
  if (!pool.length) pool = collectQuestionPool(isFunQuestionIdx, null, false);
  return pickFromQuestionPools([pool]);
}

function pickQuestionIdx(catIdx) {
  const mode = quizModeOf();
  if (isFunSubPick(catIdx) && TW_FUN_LEN > 0 && mode !== "classic") {
    return pickFunSubQuestion(funSubIndexOfPick(catIdx));
  }
  if (mode === "tw_fun" && TW_FUN_LEN > 0) {
    let pool = collectQuestionPool(isFunQuestionIdx, catIdx, true);
    if (!pool.length) pool = collectQuestionPool(isFunQuestionIdx, null, true);
    if (!pool.length) {
      resetUsedFor(isFunQuestionIdx);
      pool = collectQuestionPool(isFunQuestionIdx, catIdx, false);
      if (!pool.length) pool = collectQuestionPool(isFunQuestionIdx, null, false);
    }
    return pickFromQuestionPools([pool]);
  }

  if (mode === "mix" && TW_FUN_LEN > 0) {
    const diff = (S.settings && S.settings.difficulty) || "easy";
    const preferFun = Math.random() < 0.65;
    const inClassic = (i) => inDiffPool(i, diff);
    const funCat = collectQuestionPool(isFunQuestionIdx, catIdx, true);
    const classicCat = collectQuestionPool(inClassic, catIdx, true);
    const funAny = collectQuestionPool(isFunQuestionIdx, null, true);
    const classicAny = collectQuestionPool(inClassic, null, true);
    if (preferFun && funCat.length) return pickFromQuestionPools([funCat]);
    if (classicCat.length) return pickFromQuestionPools([classicCat]);
    if (funCat.length) return pickFromQuestionPools([funCat]);
    if (preferFun && funAny.length) return pickFromQuestionPools([funAny]);
    if (classicAny.length) return pickFromQuestionPools([classicAny]);
    if (funAny.length) return pickFromQuestionPools([funAny]);
    resetUsedFor((i) => isFunQuestionIdx(i) || inClassic(i));
    return pickFromQuestionPools([
      collectQuestionPool(isFunQuestionIdx, catIdx, false),
      collectQuestionPool(inClassic, catIdx, false),
      collectQuestionPool(isFunQuestionIdx, null, false),
      collectQuestionPool(inClassic, null, false)
    ]);
  }

  const diff = (S.settings && S.settings.difficulty) || "easy";
  let pool = collectQuestionPool((i) => inDiffPool(i, diff), catIdx, true);
  if (!pool.length) {
    resetUsedFor((i) => inDiffPool(i, diff));
    pool = collectQuestionPool((i) => inDiffPool(i, diff), catIdx, false);
  }
  if (!pool.length) pool = collectQuestionPool(() => true, catIdx, false);
  return pickFromQuestionPools([pool]);
}

function funPackOf(qq) {
  if (!qq || qq[2] !== -2) return null;
  const packId = qq[8];
  return (packId && TW_FUN_PACKS[packId]) ? TW_FUN_PACKS[packId] : null;
}

function quizCatHtml(qq, forcedNote) {
  const cat = (qq && CATS[qq[0]]) || { name: "分類" };
  const pickedFun = S && S.q && isFunSubPick(S.q.catIdx) ? TW_FUN_SUBCATS[funSubIndexOfPick(S.q.catIdx)] : null;
  let html = pickedFun
    ? ("分類：" + esc(pickedFun.emoji + " " + pickedFun.name))
    : ("分類：" + esc((CAT_ICONS[qq[0]] || "🏷️") + " " + cat.name));
  const pack = funPackOf(qq);
  if (pack) html += ' <span class="quiz-pack-pill">' + esc(pack.emoji + " " + pack.label) + "</span>";
  if (forcedNote) html += " · 🎯 指定出題";
  return html;
}

function hostStartQuiz(mode, activePlayerId, catIdx, basePts, duelInfo, forcedNote) {
  if (!forcedNote && activePlayerId) {
    const ap = rosterP(activePlayerId);
    if (ap && validCategoryPickForMode(ap.forcedCat) != null) {
      catIdx = validCategoryPickForMode(ap.forcedCat);
      ap.forcedCat = null;
      forcedNote = "🎯 指定出題生效！本題必考【" + categoryPickLabel(catIdx) + "】！";
    }
  }
  const idx = pickQuestionIdx(catIdx);
  const perm = shuffle([0, 1, 2, 3]);
  const frozenIds = [];
  if (mode !== "SOLO" && mode !== "DUEL") {
    S.roster.forEach((r) => {
      if (r.frozen) { frozenIds.push(r.id); r.frozen = false; }
    });
  }

  S.phase = "quiz";
  S.q = {
    seq: (S.v || 0) + 1,
    mode, // BUZZ | SOLO | CATEGORY | DUEL
    duel: duelInfo || null,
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
    fever: false,
    bounty: 0,
    bountyVictims: [],
    duelSummary: "",
    forcedNote: forcedNote || "",
    dur: mode === "SOLO" ? SOLO_MS : BUZZ_MS,
    remain: mode === "SOLO" ? SOLO_MS : BUZZ_MS,
    round: 1
  };

  if (mode === "SOLO") {
    applyFiftyFiftyIfArmed(activePlayerId);
    setBanner((forcedNote ? forcedNote + " " : "") + "🎯 " + nameOf(activePlayerId) + " 個人獨享題" + (catIdx != null ? "（" + categoryPickLabel(catIdx) + "）" : "") + "！");
    const qSeq = S.q.seq, qRound = S.q.round;
    setHostTimer(SOLO_MS, () => hostAnswer(activePlayerId, -1, qSeq, qRound));
    pushState();
    scheduleBotAnswerIfNeeded(activePlayerId);
  } else {
    buzzPending = [];
    if (buzzWinTimer) { clearTimeout(buzzWinTimer); buzzWinTimer = null; }
    const label = mode === "DUEL"
      ? ("⚔️ 1v1 單挑！" + nameOf(duelInfo.challengerId) + " vs " + nameOf(duelInfo.opponentId) + "（押注 " + duelInfo.stake + " 分）")
      : (mode === "CATEGORY"
        ? ((forcedNote ? "" : "🎲 隨機抽中") + "【" + categoryPickLabel(catIdx) + "】主題搶答！")
        : (basePts >= 250 ? "超級搶答（+250 分）！" : "全場搶答！"));
    setBanner((forcedNote ? forcedNote + " " : "") + (mode === "DUEL" ? "" : "⚡ ") + label);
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

function hostBuzz(playerId, rt, seq, round) {
  const q = S.q;
  if (!q || q.phase !== "buzz") return;
  if (seq != null && seq !== q.seq) return;
  if (round != null && round !== q.round) return;
  if (q.mode === "DUEL" && q.duel && playerId !== q.duel.challengerId && playerId !== q.duel.opponentId) return;
  if (q.locked.includes(playerId)) return;
  if (q.round === 1 && Array.isArray(q.frozenIds) && q.frozenIds.includes(playerId)) return;
  if (buzzPending.some((b) => b.id === playerId)) return;
  buzzPending.push({ id: playerId, rt: Math.max(0, Number(rt) || 9999) });
  if (!buzzWinTimer) {
    const qSeq = q.seq, qRound = q.round;
    buzzWinTimer = setTimeout(() => {
      buzzWinTimer = null;
      if (!S || !S.q || S.q.seq !== qSeq || S.q.round !== qRound || S.q.phase !== "buzz" || !buzzPending.length) {
        buzzPending = [];
        return;
      }
      buzzPending.sort((a, b) => a.rt - b.rt);
      const winner = buzzPending[0];
      buzzPending = [];
      const wp = rosterP(winner.id);
      if (wp && Number.isFinite(winner.rt) && winner.rt > 0 && winner.rt < 9000) {
        if (!wp.fastestBuzzMs || winner.rt < wp.fastestBuzzMs) wp.fastestBuzzMs = Math.round(winner.rt);
      }
      clearBotTimers();
      stopHostTimer();
      S.q.phase = "answer";
      S.q.answering = winner.id;
      S.q.eliminated = [];
      S.q.dur = ANS_MS;
      S.q.remain = ANS_MS;
      applyFiftyFiftyIfArmed(winner.id);
      setBanner("⚡ " + nameOf(winner.id) + " 搶答成功！請作答！");
      setHostTimer(ANS_MS, () => hostAnswer(winner.id, -1, qSeq, qRound));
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

function hostAnswer(playerId, opt, seq, round) {
  const q = S.q;
  if (!q || q.phase !== "answer" || q.answering !== playerId) return;
  if (seq != null && seq !== q.seq) return;
  if (round != null && round !== q.round) return;
  stopHostTimer();
  clearBotTimers();
  const p = rosterP(playerId);
  const correct = opt >= 0 && opt < 4 && q.perm[opt] === 0;
  q.chosenOpt = opt;

  // 1v1 單挑 PK 結算（答對贏押注，答錯或超時直接送分給對手）
  if (q.mode === "DUEL" && q.duel) {
    const d = q.duel;
    const otherId = playerId === d.challengerId ? d.opponentId : d.challengerId;
    const winner = rosterP(correct ? playerId : otherId);
    const loser = rosterP(correct ? otherId : playerId);
    const stake = d.stake || 100;
    const loserLoss = loser ? Math.min(loser.score, stake) : 0;
    if (loser) loser.score -= loserLoss;
    let bountyTotal = 0;
    const bountyVictims = [];
    const winGain = sprintBoost(stake);
    const duelBoosted = !!sprintTag();
    if (winner) {
      winner.score += winGain;
      if (correct) {
        winner.right++;
        winner.streak = (winner.streak || 0) + 1;
        winner.bestStreak = Math.max(winner.bestStreak || 0, winner.streak);
        if (loser && (loser.streak || 0) >= 3) {
          loser.streak = 0;
          bountyTotal += sprintBoost(100);
          bountyVictims.push(loser.name);
          winner.score += bountyTotal;
        }
      }
    }
    let duelPandaBonus = 0;
    if (correct && winner && winner.streak >= 2 && hasSkill(winner, "panda")) {
      duelPandaBonus = 25;
      winner.score += duelPandaBonus;
    }
    let duelLionBonus = 0;
    if (winner && hasSkill(winner, "lion")) {
      duelLionBonus = 60;
      winner.score += duelLionBonus;
    }
    let duelChickBonus = 0;
    if (correct && winner) duelChickBonus = claimChickRight(winner);
    if (!correct && loser) loser.streak = 0;
    if (!correct && p) {
      p.wrong = (p.wrong || 0) + 1;
      markChickWrong(p);
    }

    // 場外下注結算：猜中者 +80 分，猜錯不扣分
    const betWinners = [];
    Object.entries(d.bets || {}).forEach(([sid, pick]) => {
      if (winner && pick === winner.id) {
        const sp = rosterP(sid);
        if (sp) { sp.score += sprintBoost(80); betWinners.push(sp.name); }
      }
    });

    const betText = betWinners.length ? ("｜下注猜中 +" + sprintBoost(80) + "：" + betWinners.join("、")) : "";
    const bountyText = bountyTotal > 0 ? ("｜💰 終結賞金 +" + bountyTotal) : "";
    const summary = correct
      ? ("⚔️ " + winner.name + " 單挑獲勝 +" + winGain + " 分" + (duelBoosted ? "（" + sprintTag() + "）" : "") + "（" + loser.name + " -" + loserLoss + "）" + bountyText + betText)
      : ("💥 " + loser.name + (opt < 0 ? " 超時" : " 答錯") + "送分！" + winner.name + " 獲勝 +" + winGain + " 分" + (duelBoosted ? "（" + sprintTag() + "）" : "") + betText);

    q.phase = "reveal";
    q.resolved = true;
    q.winnerId = winner ? winner.id : null;
    q.pointsAwarded = winGain;
    q.sprintBoosted = duelBoosted;
    q.bounty = bountyTotal;
    q.bountyVictims = bountyVictims;
    q.duelSummary = summary;
    q.dur = REVEAL_MS;
    q.remain = REVEAL_MS;
    setBanner(winner && winner.streak === 3 ? summary + "｜" + feverAnnounceText(winner.name) : summary);
    if (duelPandaBonus) appendSkillNote(skillNote(winner, "連對 " + winner.streak + " 題額外 +25 分！"));
    if (duelLionBonus) appendSkillNote(skillNote(winner, "贏得單挑額外 +60 分！"));
    if (duelChickBonus) appendSkillNote(skillNote(winner, "再接再厲答對，額外 +50 分！"));
    if (winner && winner.streak === 3) hostFeverAnnounce(winner, true);
    setHostTimer(REVEAL_MS, finishQuiz);
    pushState();
    return;
  }

  if (correct && p) {
    p.streak = (p.streak || 0) + 1;
    p.bestStreak = Math.max(p.bestStreak || 0, p.streak);
    const isFever = p.streak >= 3;
    let pts = q.basePts;
    if (isFever) pts = Math.round(pts * 1.5);
    let doubled = false;
    if (p.doubleNext) {
      pts *= 2;
      p.doubleNext = false;
      doubled = true;
    }
    let golden = false;
    if (p.goldenDouble) {
      pts *= 2;
      pts += 100;
      p.goldenDouble = false;
      golden = true;
    }
    const sprintBoosted = !!sprintTag();
    pts = sprintBoost(pts);
    p.score += pts;
    p.right++;
    let penguinBonus = 0;
    if ((q.mode === "BUZZ" || q.mode === "CATEGORY") && hasSkill(p, "penguin")) {
      penguinBonus = 30;
      p.score += penguinBonus;
    }
    let pandaBonus = 0;
    if (p.streak >= 2 && hasSkill(p, "panda")) {
      pandaBonus = 25;
      p.score += pandaBonus;
    }
    const chickBonus = claimChickRight(p);

    // 終結別人的連勝狂熱 -> 賞金 +100 分（共用題：BUZZ / CATEGORY）
    let bountyTotal = 0;
    const bountyVictims = [];
    if (q.mode !== "SOLO") {
      S.roster.forEach((r) => {
        if (r.id !== p.id && (r.streak || 0) >= 3) {
          r.streak = 0;
          bountyTotal += sprintBoost(100);
          bountyVictims.push(r.name);
        }
      });
      if (bountyTotal > 0) p.score += bountyTotal;
    }

    q.phase = "reveal";
    q.winnerId = p.id;
    q.pointsAwarded = pts;
    q.sprintBoosted = sprintBoosted;
    q.fever = isFever;
    q.bounty = bountyTotal;
    q.bountyVictims = bountyVictims;
    q.dur = REVEAL_MS;
    q.remain = REVEAL_MS;
    const tags = [];
    if (isFever) tags.push("🔥 狂熱 ×1.5");
    if (doubled) tags.push("✨ 雙倍卡 ×2");
    if (golden) tags.push("⚡ 黃金倍增券 ×2 +100");
    if (sprintBoosted) tags.push("🔥 最後衝刺 ×1.5");
    if (bountyTotal > 0) tags.push("💰 終結 " + bountyVictims.join("、") + " 賞金 +" + bountyTotal);
    setBanner("🎉 " + p.name + " 答對了！+" + pts + " 分" + (tags.length ? "（" + tags.join(" · ") + "）" : "！"));
    if (penguinBonus) appendSkillNote(skillNote(p, "搶答快手額外 +30 分！"));
    if (pandaBonus) appendSkillNote(skillNote(p, "連對 " + p.streak + " 題額外 +25 分！"));
    if (chickBonus) appendSkillNote(skillNote(p, "再接再厲答對，額外 +50 分！"));
    if (p.streak === 3) {
      setBanner(S.banner + "｜" + feverAnnounceText(p.name));
      hostFeverAnnounce(p, true);
    }
    setHostTimer(REVEAL_MS, finishQuiz);
    pushState();
    return;
  }

  // 答錯或超時：連勝歸零
  const brokeFever = !!(p && (p.streak || 0) >= 3);
  if (p) p.streak = 0;
  if (p) p.wrong = (p.wrong || 0) + 1;
  markChickWrong(p);
  const breakNote = brokeFever ? (" ❄️ 連勝中斷！") : "";

  if (q.mode === "SOLO") {
    q.phase = "reveal";
    q.winnerId = null;
    q.pointsAwarded = 0;
    q.dur = REVEAL_MS;
    q.remain = REVEAL_MS;
    setBanner("❌ " + nameOf(playerId) + (opt < 0 ? " 作答超時！" : " 答錯了！") + breakNote);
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
    setBanner("❌ 全部答錯，公佈正解！" + breakNote);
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
    setBanner("❌ " + nameOf(playerId) + (opt < 0 ? " 超時！" : " 答錯！") + breakNote + "重新開放搶答！");
    setHostTimer(BUZZ_MS, hostBuzzTimeout);
    pushState();
    scheduleBotBuzzes();
  }
}

function finishQuiz() {
  if (!S) return;
  S.q = null;
  S.duel = null;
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

  const completedRound = justCompletedRound();
  if (completedRound && shouldTriggerBlindBox(completedRound) && S.lastBlindBoxRound !== completedRound) {
    S.lastBlindBoxRound = completedRound;
    hostStartBlindBox(true);
    return;
  }

  hostAdvanceToNextTurn();
}

function justCompletedRound() {
  if (!S || !S.roster.length) return 0;
  const first = S.roster[0].turnsDone || 0;
  if (first <= 0) return 0;
  return S.roster.every((r) => (r.turnsDone || 0) === first) ? first : 0;
}

function shouldTriggerBlindBox(completedRound) {
  const maxR = S.settings.maxRounds;
  if (maxR > 0 && completedRound >= maxR) return false;
  if (maxR === 3) return completedRound === 1 || completedRound === 2;
  if (maxR === 5) return completedRound === 2 || completedRound === 4;
  if (maxR === 8) return completedRound === 3 || completedRound === 6;
  return completedRound > 0 && completedRound % 3 === 0;
}

function hostAdvanceToNextTurn() {
  if (!S || S.status !== "playing") return;
  S.turnIdx = (S.turnIdx + 1) % S.roster.length;
  S.phase = "turn_ready";
  S.q = null;
  S.chance = null;
  S.duel = null;
  S.bomb = null;
  S.trust = null;
  trustSecrets = {};
  S.mg = null;
  S.blindBox = null;
  S.minority = null;
  S.slot = null;
  minoritySecrets = {};
  const next = currentTurnPlayer();
  setBanner("🎲 輪到 " + next.name + " 擲骰子！");
  pushState();
  scheduleBotTurnIfNeeded();
}


// v46：結算狀態補送兩次，避免最後一包廣播遺失時有人停在遊戲畫面
function v46ResendResult() {
  const code = R && R.code;
  [500, 1200, 2400, 4000, 7000, 12000].forEach((ms) => {
    setTimeout(() => {
      if (!R || R.code !== code || !isHost() || !S || S.status !== "result") return;
      pushState();
    }, ms);
  });
}
function hostEnd(reason) {
  stopHostTimer();
  clearBotTimers();
  S.status = "result";
  S.phase = "result";
  S.q = null;
  S.chance = null;
  S.duel = null;
  S.bomb = null;
  S.trust = null;
  trustSecrets = {};
  S.mg = null;
  S.blindBox = null;
  S.minority = null;
  S.slot = null;
  minoritySecrets = {};
  S.endReason = reason || "本局結束";
  pushState();
  v46ResendResult();
}

/* ---------- v15: 少數派二選一（小遊戲格全場秘密投票） ---------- */
function pickMinorityQuestion() {
  const bank = MINORITY_QUESTIONS;
  if (!bank.length) return { q: "今晚要不要吃宵夜？", a: "吃！", b: "忍住不吃" };
  if (!minorityDeck.length) {
    minorityDeck = shuffle(bank.map((_, i) => i));
  }
  const idx = minorityDeck.pop();
  if (!S.minorityUsed) S.minorityUsed = [];
  S.minorityUsed.push(idx);
  return bank[idx] || bank[0];
}

function hostStartMinority(landerId) {
  if (!isHost() || !S || S.status !== "playing") return;
  stopHostTimer();
  clearBotTimers();
  minoritySecrets = {};
  const item = pickMinorityQuestion();
  S.phase = "minority_vote";
  S.minority = {
    seq: (S.v || 0) + 1,
    landerId: landerId || (currentTurnPlayer() && currentTurnPlayer().id) || myId,
    q: item.q,
    a: item.a,
    b: item.b,
    voted: {},
    votedCount: 0,
    total: S.roster.length,
    votes: null,
    aCount: 0,
    bCount: 0,
    outcome: "",
    winners: [],
    award: 0,
    resultText: "",
    dur: MINORITY_VOTE_MS,
    remain: MINORITY_VOTE_MS
  };
  setBanner("⚖️ 少數派二選一！全場 5 秒秘密投票，選人少的那邊贏分！");
  setHostTimer(MINORITY_VOTE_MS, hostSettleMinority);
  pushState();
  scheduleBotMinorityVotes();
}

function hostMinorityVote(playerId, pick) {
  if (!isHost() || !S || S.phase !== "minority_vote" || !S.minority) return;
  const p = rosterP(playerId);
  if (!p) return;
  if (S.minority.voted && S.minority.voted[playerId]) return;
  const side = pick === "B" ? "B" : (pick === "A" ? "A" : "");
  if (!side) return;
  minoritySecrets[playerId] = side;
  if (!S.minority.voted) S.minority.voted = {};
  S.minority.voted[playerId] = true;
  S.minority.votedCount = Object.keys(S.minority.voted).length;
  pushState();
}

function scheduleBotMinorityVotes() {
  if (!isHost() || !S || S.phase !== "minority_vote" || !S.minority || debugHoldMinorityBots) return;
  const seq = S.minority.seq;
  const bots = S.roster.filter((r) => r.isBot);
  bots.forEach((bot, i) => {
    const bias = 0.28 + Math.random() * 0.44;
    const delay = 700 + i * 380 + Math.floor(Math.random() * 1600);
    addBotTimer(Math.min(delay, MINORITY_VOTE_MS - 280), () => {
      if (!S || S.phase !== "minority_vote" || !S.minority || S.minority.seq !== seq) return;
      if (S.minority.voted && S.minority.voted[bot.id]) return;
      hostMinorityVote(bot.id, Math.random() < bias ? "A" : "B");
    });
  });
}

function hostSettleMinority() {
  if (!isHost() || !S || !S.minority || S.phase !== "minority_vote") return;
  stopHostTimer();
  clearBotTimers();
  const votes = {};
  let aCount = 0;
  let bCount = 0;
  let valid = 0;
  S.roster.forEach((p) => {
    const v = minoritySecrets[p.id];
    if (v === "A" || v === "B") {
      votes[p.id] = v;
      valid++;
      if (v === "A") aCount++;
      else bCount++;
    } else {
      votes[p.id] = "";
    }
  });

  const n = S.roster.length;
  let outcome = "draw";
  let winners = [];
  let award = 0;
  let resultText = "🤝 平手／全員一致！本回合不加分";
  let minoritySide = "";

  if (n === 2) {
    const v0 = votes[S.roster[0].id];
    const v1 = votes[S.roster[1].id];
    if (v0 && v1 && v0 !== v1) {
      outcome = "duel_split";
      winners = [S.roster[0].id, S.roster[1].id];
      award = MINORITY_DUEL_PTS;
      resultText = "⚡ 1v1 雙人分歧！雙方各得 +80 分";
    } else if (!v0 || !v1) {
      resultText = "有人棄權，本回合不加分";
    }
  } else if (valid === 0 || aCount === bCount || aCount === 0 || bCount === 0) {
    outcome = "draw";
  } else {
    minoritySide = aCount < bCount ? "A" : "B";
    outcome = "minority";
    award = MINORITY_WIN_PTS;
    S.roster.forEach((p) => {
      if (votes[p.id] === minoritySide) winners.push(p.id);
    });
    resultText = "⚖️ 少數派勝出！" + (minoritySide === "A" ? S.minority.a : S.minority.b) + " 各得 +150 分";
  }

  award = sprintBoost(award);
  const minorityBoosted = !!sprintTag() && award > 0;
  if (minorityBoosted) resultText += "（" + sprintTag() + " → 各 +" + award + "）";
  winners.forEach((id) => {
    const p = rosterP(id);
    if (p && award) p.score += award;
  });

  S.phase = "minority_reveal";
  S.minority.votes = votes;
  S.minority.aCount = aCount;
  S.minority.bCount = bCount;
  S.minority.outcome = outcome;
  S.minority.winners = winners;
  S.minority.award = award;
  S.minority.sprintBoosted = minorityBoosted;
  S.minority.minoritySide = minoritySide;
  S.minority.resultText = resultText;
  S.minority.dur = MINORITY_REVEAL_MS;
  S.minority.remain = MINORITY_REVEAL_MS;
  setBanner(resultText);
  pushState();
  setHostTimer(MINORITY_REVEAL_MS, hostFinishMinority);
}

function hostFinishMinority() {
  if (!S) return;
  S.minority = null;
  minoritySecrets = {};
  if (checkImmediateScoreEnd()) return;
  hostEndTurn();
}

/* ---------- v14: 神秘盲盒競標（固定輪數全場事件） ---------- */
function hostStartBlindBox(advanceAfter) {
  if (!isHost() || !S || S.status !== "playing") return;
  stopHostTimer();
  clearBotTimers();
  blindBoxAdvanceTurn = advanceAfter !== false;
  S.phase = "blindbox_intro";
  S.blindBox = {
    seq: (S.v || 0) + 1,
    sub: "intro",
    bid: 0,
    bidderId: null,
    winnerId: null,
    paid: 0,
    prize: null,
    bidSeq: 0,
    dur: BLINDBOX_INTRO_MS,
    remain: BLINDBOX_INTRO_MS
  };
  setBanner("🎁 神秘盲盒競標！全場準備喊價！");
  setHostTimer(BLINDBOX_INTRO_MS, hostBeginBlindBoxBid);
  pushState();
}

function hostBeginBlindBoxBid() {
  if (!S || !S.blindBox || S.phase !== "blindbox_intro") return;
  S.phase = "blindbox_bid";
  S.blindBox.sub = "bid";
  S.blindBox.dur = BLINDBOX_BID_MS;
  S.blindBox.remain = BLINDBOX_BID_MS;
  S.blindBox.seq++;
  setBanner("🎁 神秘盲盒競標開始！5 秒內每次 +50 分往上搶！");
  setHostTimer(BLINDBOX_BID_MS, hostSettleBlindBox);
  pushState();
  scheduleBotBlindBoxBids();
}

function hostBlindBoxBid(playerId) {
  if (!isHost() || !S || S.phase !== "blindbox_bid" || !S.blindBox) return;
  const p = rosterP(playerId);
  if (!p) return;
  if (S.blindBox.bidderId === playerId) return;
  const nextBid = (S.blindBox.bid || 0) + BLINDBOX_STEP;
  if (p.score < nextBid) return;
  S.blindBox.bid = nextBid;
  S.blindBox.bidderId = playerId;
  S.blindBox.bidSeq = (S.blindBox.bidSeq || 0) + 1;
  setBanner("📣 " + p.name + " 喊價 " + nextBid + " 分！目前最高！");
  pushState();
}

function scheduleBotBlindBoxBids() {
  if (!isHost() || !S || S.phase !== "blindbox_bid" || !S.blindBox || debugHoldBlindBoxBots) return;
  const seq = S.blindBox.seq;
  S.roster.filter((r) => r.isBot).forEach((bot) => {
    const ratio = 0.4 + Math.random() * 0.2;
    const cap = Math.floor((bot.score * ratio) / BLINDBOX_STEP) * BLINDBOX_STEP;
    if (cap < BLINDBOX_STEP) return;
    const attempts = Math.random() < 0.35 ? 1 : (Math.random() < 0.7 ? 2 : 3);
    for (let k = 0; k < attempts; k++) {
      const delay = 900 + k * (850 + Math.floor(Math.random() * 500)) + Math.floor(Math.random() * 350);
      if (delay >= BLINDBOX_BID_MS - 250) continue;
      addBotTimer(delay, () => {
        if (!S || !S.blindBox || S.blindBox.seq !== seq || S.phase !== "blindbox_bid") return;
        if (S.blindBox.bidderId === bot.id) return;
        const nextBid = (S.blindBox.bid || 0) + BLINDBOX_STEP;
        if (nextBid > cap || bot.score < nextBid) return;
        if (Math.random() < 0.22) return;
        hostBlindBoxBid(bot.id);
      });
    }
  });
}

function rollBlindBoxPrize() {
  if (forcedBlindBoxPrize) {
    const forced = forcedBlindBoxPrize;
    forcedBlindBoxPrize = null;
    return forced;
  }
  const r = Math.random();
  if (r < 0.28) {
    const itemId = BLINDBOX_ITEM_IDS[Math.floor(Math.random() * BLINDBOX_ITEM_IDS.length)];
    return { kind: "legend", itemIds: [itemId] };
  }
  if (r < 0.58) {
    const two = Math.random() < 0.32;
    const itemIds = [randItem()];
    if (two) itemIds.push(randItem());
    return { kind: "item", itemIds };
  }
  if (r < 0.82) {
    return Math.random() < 0.5
      ? { kind: "jackpot", scoreDelta: 300, title: "💎 黃金寶箱！", desc: "直接獲得 +300 分" }
      : { kind: "jackpot", scoreDelta: 220, title: "🎉 暴富大紅包！", desc: "直接獲得 +220 分" };
  }
  return Math.random() < 0.5
    ? { kind: "trap", scoreDelta: 0, title: "🤡 空盒大笑話！", desc: "裡面只有一張紙條：『謝謝惠顧』(+0 分)" }
    : { kind: "trap", scoreDelta: -50, title: "💣 整人彈簧盒！", desc: "被嚇一跳再扣 50 分" };
}

function grantBlindBoxItems(p, itemIds, compensate) {
  const got = [];
  let leftover = 0;
  (itemIds || []).forEach((iid) => {
    if (p.items.length < MAX_ITEMS) {
      p.items.push(iid);
      got.push(iid);
    } else {
      leftover++;
    }
  });
  if (leftover > 0) p.score += sprintBoost(compensate * leftover);
  return { got, leftover, compensate: leftover > 0 ? sprintBoost(compensate * leftover) : 0 };
}

function applyBlindBoxPrize(winner, raw) {
  const prize = {
    kind: raw.kind,
    title: raw.title || "",
    desc: raw.desc || "",
    icon: "🎁",
    itemIds: raw.itemIds || [],
    scoreDelta: raw.scoreDelta || 0,
    compensate: 0
  };
  if (raw.kind === "legend" || raw.kind === "item") {
    const compensateEach = raw.kind === "legend" ? 250 : 80;
    const granted = grantBlindBoxItems(winner, raw.itemIds, compensateEach);
    prize.itemIds = granted.got;
    prize.compensate = granted.compensate;
    if (granted.got.length) {
      const names = granted.got.map((id) => ITEMS[id].icon + " " + ITEMS[id].name).join("、");
      prize.icon = ITEMS[granted.got[0]].icon;
      prize.title = raw.kind === "legend" ? "👑 盲盒限定神級道具！" : "🎁 實用道具卡！";
      prize.desc = "獲得【" + names + "】" + (granted.compensate ? "，其餘格子已滿改送 +" + granted.compensate + " 分" : "，已收入道具欄！");
    } else {
      prize.icon = "💰";
      prize.title = "🎒 道具欄滿了！";
      prize.desc = "改送 +" + granted.compensate + " 分補償，沒有白標！";
      prize.scoreDelta = granted.compensate;
    }
  } else if (raw.kind === "jackpot") {
    const jp = sprintBoost(raw.scoreDelta);
    winner.score += jp;
    prize.icon = raw.scoreDelta >= 300 ? "💎" : "🎉";
    prize.title = raw.title;
    prize.desc = jp !== raw.scoreDelta ? ("直接獲得 +" + jp + " 分（🔥 最後衝刺 ×1.5）") : raw.desc;
    prize.scoreDelta = jp;
    prize.sprintBoosted = jp !== raw.scoreDelta;
  } else {
    let loss = raw.scoreDelta < 0 ? Math.min(winner.score, Math.abs(raw.scoreDelta)) : 0;
    let catHalved = false;
    if (loss > 0 && hasSkill(winner, "cat")) {
      loss = Math.round(loss / 2);
      catHalved = true;
    }
    winner.score -= loss;
    prize.icon = raw.scoreDelta < 0 ? "💣" : "🤡";
    prize.title = raw.title;
    prize.desc = raw.scoreDelta < 0 ? ("被嚇一跳，扣 " + loss + " 分！" + (catHalved ? "（🐱 靈巧閃避：扣分減半）" : "")) : raw.desc;
    prize.catHalved = catHalved;
    prize.scoreDelta = -loss;
  }
  return prize;
}

function hostSettleBlindBox() {
  if (!S || !S.blindBox || S.phase !== "blindbox_bid") return;
  stopHostTimer();
  clearBotTimers();
  const bb = S.blindBox;
  if (!bb.bidderId || !bb.bid) {
    S.phase = "blindbox_pass";
    bb.sub = "pass";
    bb.dur = BLINDBOX_PASS_MS;
    bb.remain = BLINDBOX_PASS_MS;
    bb.seq++;
    setBanner("💨 流標！沒人敢標，神秘盲盒溜走了");
    setHostTimer(BLINDBOX_PASS_MS, hostFinishBlindBox);
    pushState();
    return;
  }
  const winner = rosterP(bb.bidderId);
  if (!winner) {
    S.phase = "blindbox_pass";
    bb.sub = "pass";
    bb.dur = BLINDBOX_PASS_MS;
    bb.remain = BLINDBOX_PASS_MS;
    bb.seq++;
    setBanner("💨 流標！沒人敢標，神秘盲盒溜走了");
    setHostTimer(BLINDBOX_PASS_MS, hostFinishBlindBox);
    pushState();
    return;
  }
  const paid = Math.min(winner.score, bb.bid);
  winner.score -= paid;
  bb.paid = paid;
  bb.winnerId = winner.id;
  bb.prize = applyBlindBoxPrize(winner, rollBlindBoxPrize());
  if (bb.prize && bb.prize.catHalved) {
    bb.prize.skillNote = skillNote(winner, "盲盒陷阱扣分減半！");
    appendSkillNote(bb.prize.skillNote, { inlineOnly: true });
  }
  S.phase = "blindbox_open";
  bb.sub = "open";
  bb.dur = BLINDBOX_OPEN_MS;
  bb.remain = BLINDBOX_OPEN_MS;
  bb.seq++;
  setBanner("🎁 " + winner.name + " 以 " + paid + " 分得標！開箱揭曉中…");
  setHostTimer(BLINDBOX_OPEN_MS, hostFinishBlindBox);
  pushState();
}

function hostFinishBlindBox() {
  if (!S || S.status !== "playing") return;
  stopHostTimer();
  clearBotTimers();
  S.blindBox = null;
  if (checkImmediateScoreEnd()) return;
  if (blindBoxAdvanceTurn) {
    hostAdvanceToNextTurn();
    return;
  }
  S.phase = "turn_ready";
  const cur = currentTurnPlayer();
  setBanner("🎲 輪到 " + (cur ? cur.name : "玩家") + " 擲骰子！");
  pushState();
  scheduleBotTurnIfNeeded();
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
      } else if (iid === "teleport") {
        hostUseItem(cur.id, idx, null, null);
        return;
      } else if (["steal", "freeze", "swap_score", "assign_cat"].includes(iid) && opp.length) {
        if (iid === "assign_cat") {
          hostUseItem(cur.id, idx, opp[0].id, randomCategoryPickForMode());
        } else if (iid !== "swap_score" || opp[0].score > cur.score + 100) {
          hostUseItem(cur.id, idx, opp[0].id, null);
        }
      } else if (iid === "landmine") {
        if (cur.pos !== 0 && !(S.mines && S.mines[cur.pos])) hostUseItem(cur.id, idx, null, null);
      } else if (["double", "shield", "fifty_fifty", "rob_leader", "heist_top", "golden_double"].includes(iid)) {
        hostUseItem(cur.id, idx, null, null);
      }
    }
    if (S.status === "playing" && S.phase === "turn_ready" && currentTurnPlayer()?.id === cur.id) {
      addBotTimer(650, () => {
        if (S && S.status === "playing" && S.phase === "turn_ready" && currentTurnPlayer()?.id === cur.id) {
          hostRoll(cur.id, null);
        }
      });
    }
  });
}

function scheduleBotBuzzes() {
  if (!isHost() || !S || !S.q || S.q.phase !== "buzz") return;
  const qSeq = S.q.seq;
  const qRound = S.q.round;
  S.roster.filter((r) => r.isBot && !S.q.locked.includes(r.id) && (S.q.mode !== "DUEL" || !S.q.duel || r.id === S.q.duel.challengerId || r.id === S.q.duel.opponentId)).forEach((bot) => {
    const isFrozen = S.q.frozenIds.includes(bot.id) && qRound === 1;
    const delay = (isFrozen ? 3200 : 1200) + Math.floor(Math.random() * 2400);
    addBotTimer(delay, () => {
      if (S && S.q && S.q.seq === qSeq && S.q.round === qRound && S.q.phase === "buzz") {
        hostBuzz(bot.id, delay);
      }
    });
  });
}

function scheduleBotAnswerIfNeeded(playerId) {
  const p = rosterP(playerId);
  if (!isHost() || !p || !p.isBot || !S.q) return;
  const qSeq = S.q.seq;
  const qRound = S.q.round;
  addBotTimer(1200 + Math.floor(Math.random() * 1400), () => {
    if (!S || !S.q || S.q.seq !== qSeq || S.q.round !== qRound || S.q.phase !== "answer" || S.q.answering !== playerId) return;
    const correctIdx = S.q.perm.indexOf(0);
    const valid = [0, 1, 2, 3].filter((i) => !S.q.eliminated.includes(i));
    const pick = Math.random() < 0.65 ? correctIdx : valid[Math.floor(Math.random() * valid.length)];
    hostAnswer(playerId, pick);
  });
}

/* ---------- 客戶端動畫與音效同步 ---------- */
function handleClientEffects() {
  if (!S) return;
  if (S.status === "playing") {
    if (curScreen !== "game") showScreen("game");
    if (board3d) {
      board3d.syncPlayers(S.roster, currentTurnPlayer()?.id, followTurnKey());
      board3d.syncMines(S.mines || {});
    }
    const mineCnt = Object.keys(S.mines || {}).length;
    if (mineCnt > L.lastMineCount) window.QM_SFX.minePlant();
    L.lastMineCount = mineCnt;
    if (S.lastBlast && S.lastBlast.seq > L.lastBlastSeq) {
      L.lastBlastSeq = S.lastBlast.seq;
      if (board3d) board3d.playBlast(S.lastBlast.tileIdx, !!S.lastBlast.blocked);
      if (S.lastBlast.blocked) window.QM_SFX.shield();
      else window.QM_SFX.explosion();
      showBlastCallout(S.lastBlast, MINE_BLAST_MS + 300);
    }
  } else if (S.status === "result") {
    if (curScreen !== "result") {
      showScreen("result");
      window.QM_SFX.win();
    }
  } else if (S.status === "lobby") {
    if (curScreen !== "room") showScreen("room");
  }

  // 執行 3D 動畫（排隊播放：同一時間只播一段，棋子不會先瞬移到終點）
  if (S.anim && S.anim.seq > L.lastAnimSeq) {
    L.lastAnimSeq = S.anim.seq;
    if (board3d) { if (L.pendingAnims.length >= 1) L.pendingAnims.splice(0, L.pendingAnims.length); L.pendingAnims.push(S.anim); }
    else if (S.anim.type === "roll" || S.anim.type === "move") L.holdModalUntil = 0;
  }
  if (board3d && S.status === "playing") {
    const next = L.pendingAnims[0];
    if (next && (next.type === "roll" || next.type === "move")) board3d.holdPawn(next.playerId, next.from);
    board3d.syncPlayers(S.roster, currentTurnPlayer()?.id, followTurnKey());
    if (!L.animBusy) playNextAnim();
  } else if (board3d && L.pendingAnims.length) {
    L.pendingAnims.length = 0;
  }

  // 音效觸發
  if (S.q) {
    const pk = S.q.seq + ":" + S.q.phase + ":" + S.q.round;
    if (pk !== L.lastPhaseKey) {
      L.lastPhaseKey = pk;
      if (S.q.phase === "buzz") {
        L.buzzedKey = "";
      } else if (S.q.phase === "answer") {
        window.QM_SFX.buzz();
      } else if (S.q.phase === "reveal") {
        if (S.q.winnerId) window.QM_SFX.good();
        else window.QM_SFX.bad();
      }
    }
  } else {
    L.lastPhaseKey = "";
  }

  if (S.phase === "chance" && S.bannerSeq !== L.lastBannerSeq) {
    window.QM_SFX.chance();
  }
  if ((S.phase === "duel_setup" || S.phase === "duel_bet") && S.phase !== L.lastDuelPhase) {
    L.lastDuelPhase = S.phase;
    if (S.phase === "duel_setup") {
      L.duelPickOpp = S.duel ? S.duel.opponentId : null;
      L.duelPickStake = 100;
      L.duelPickCat = null;
      window.QM_SFX.duel();
    }
  } else if (S.phase !== "duel_setup" && S.phase !== "duel_bet") {
    L.lastDuelPhase = "";
  }
  if (S.phase === "bomb_relay" && S.bomb) {
    const bk = S.bomb.seq + ":" + S.bomb.phase;
    if (bk !== L.lastBombKey) {
      L.lastBombKey = bk;
      if (S.bomb.phase === "pass") window.QM_SFX.pass();
      else if (S.bomb.phase === "boom") {
        if (S.bomb.blocked) window.QM_SFX.shield();
        else window.QM_SFX.explosion();
        const bv = rosterP(S.bomb.victimId);
        if (board3d && bv) board3d.playBlast(bv.pos, !!S.bomb.blocked);
      } else if (S.bomb.phase === "fizzle") window.QM_SFX.good();
    }
  } else {
    L.lastBombKey = "";
  }
  if (S.trust && String(S.phase).indexOf("trust_") === 0) {
    const tk = S.trust.seq + ":" + S.phase + ":" + (S.trust.outcome || "");
    if (tk !== L.lastTrustKey) {
      L.lastTrustKey = tk;
      if (S.phase === "trust_pick") {
        L.trustPickPartner = S.trust.partnerId;
        L.trustMyChoice = "";
      } else if (S.phase === "trust_quiz") {
        window.QM_SFX.coop();
      } else if (S.phase === "trust_quiz_reveal") {
        if (S.trust.skipSplit) window.QM_SFX.bad();
        else window.QM_SFX.good();
      } else if (S.phase === "trust_split") {
        L.trustMyChoice = "";
      } else if (S.phase === "trust_reveal") {
        if (S.trust.outcome === "both_split") window.QM_SFX.splitCheer();
        else if (S.trust.outcome === "one_steal") window.QM_SFX.betray();
        else window.QM_SFX.bust();
      }
    }
  } else {
    L.lastTrustKey = "";
  }
  if (S.q && S.q.phase === "reveal" && S.q.fever && S.bannerSeq !== L.lastBannerSeq) {
    const fw = rosterP(S.q.winnerId);
    if (!fw || (fw.streak || 0) !== 3) window.QM_SFX.fever(); // 第 3 題由系統公告播放號角，避免重複
  }
  if (S.status === "playing" && S.feverAnnounce && S.feverAnnounce.seq > (L.lastFeverSeq || 0)) {
    L.lastFeverSeq = S.feverAnnounce.seq;
    window.QM_SFX.fever();
    showFeverAnnounce(S.feverAnnounce, FEVER_ANNOUNCE_MS);
  }
  if (!S.lastSprintSeq) L.lastSprintSeq = 0;
  if (!S.underdogSupplySeq) L.lastUnderdogSeq = 0;
  if (S.status === "playing" && S.lastSprintSeq > (L.lastSprintSeq || 0)) {
    L.lastSprintSeq = S.lastSprintSeq;
    if (window.QM_SFX && window.QM_SFX.sprint) window.QM_SFX.sprint();
    showSprintAnnounce(LAST_SPRINT_ANNOUNCE_MS);
  }
  if (S.lastUnderdogSupply && S.lastUnderdogSupply.seq > (L.lastUnderdogSeq || 0)) {
    L.lastUnderdogSeq = S.lastUnderdogSupply.seq;
    const us = S.lastUnderdogSupply;
    const uit = ITEMS[us.itemId];
    if (uit) toast("🎁 " + nameOf(us.playerId) + " 逆轉補給！抽到【" + uit.icon + " " + uit.name + "】");
  }
  if (S.lastLiveItem && S.lastLiveItem.seq > (L.lastLiveItemSeq || 0)) {
    L.lastLiveItemSeq = S.lastLiveItem.seq;
    window.QM_SFX.item();
    toast(S.lastLiveItem.text);
  }
  if ((S.skillFxSeq || 0) > (L.lastSkillFxSeq || 0)) {
    L.lastSkillFxSeq = S.skillFxSeq;
    if (S.status === "playing" && S.lastSkillFx && S.lastSkillFx.text) toast(S.lastSkillFx.text);
  }

  if ((S.shieldBlockSeq || 0) > (L.lastShieldBlockSeq || 0)) {
    L.lastShieldBlockSeq = S.shieldBlockSeq;
    window.QM_SFX.shield();
  }
  if (S.minority && String(S.phase).indexOf("minority_") === 0) {
    const mk = S.minority.seq + ":" + S.phase;
    if (mk !== L.lastMinorityKey) {
      L.lastMinorityKey = mk;
      if (S.phase === "minority_vote") {
        L.minorityMyPick = "";
        window.QM_SFX.chance();
      } else if (S.phase === "minority_reveal") {
        window.QM_SFX.voteReveal();
        if (S.minority.outcome === "minority" || S.minority.outcome === "duel_split") window.QM_SFX.good();
      }
    }
  } else {
    L.lastMinorityKey = "";
  }
  if (S.blindBox && String(S.phase).indexOf("blindbox_") === 0) {
    const bk = S.blindBox.seq + ":" + S.phase + ":" + (S.blindBox.sub || "");
    if (bk !== L.lastBlindBoxKey) {
      L.lastBlindBoxKey = bk;
      if (S.phase === "blindbox_intro") window.QM_SFX.boxAppear();
      else if (S.phase === "blindbox_bid") window.QM_SFX.item();
      else if (S.phase === "blindbox_pass") window.QM_SFX.passWhoosh();
      else if (S.phase === "blindbox_open") {
        window.QM_SFX.boxShake();
        const prize = S.blindBox.prize;
        setTimeout(() => {
          if (!prize) return;
          if (prize.kind === "trap") window.QM_SFX.trapLaugh();
          else if (prize.kind === "jackpot" || prize.kind === "legend") window.QM_SFX.jackpot();
          else window.QM_SFX.good();
        }, 1200);
      }
    }
    if ((S.blindBox.bidSeq || 0) > (L.lastBlindBoxBidSeq || 0)) {
      L.lastBlindBoxBidSeq = S.blindBox.bidSeq;
      window.QM_SFX.bidRaise();
    }
  } else {
    L.lastBlindBoxKey = "";
  }
  if (S.phase === "minigame" && S.mg) {
    const mk = S.mg.seq + ":" + S.mg.sub;
    if (mk !== L.lastMgKey) {
      L.lastMgKey = mk;
      if (S.mg.sub === "dice2_result" || S.mg.sub === "mem_result" || S.mg.sub === "rps_result") window.QM_SFX.good();
      else if (S.mg.sub === "mem_ready") { window.QM_SFX.buzz(); if (S.mg.noticeText) toast(S.mg.noticeText); }
      else if (S.mg.sub === "mem_buzz") window.QM_SFX.chance();
      else if (S.mg.sub === "dice2_roll" || S.mg.sub === "rps_pick" || S.mg.sub === "mem_peek") window.QM_SFX.item();
    }
    if (S.mg.lastMatch && S.mg.lastMatch.seq > (L.lastMgMatchSeq || 0)) {
      L.lastMgMatchSeq = S.mg.lastMatch.seq;
      window.QM_SFX.good();
    }
    if ((S.mg.lastMismatchSeq || 0) > (L.lastMgMismatchSeq || 0)) {
      L.lastMgMismatchSeq = S.mg.lastMismatchSeq;
      window.QM_SFX.bad();
    }
  } else {
    L.lastMgKey = "";
  }
  if (S.slot && S.phase === "slot") {
    const sk = S.slot.seq + ":" + S.slot.status;
    if (sk !== L.lastSlotKey) {
      L.lastSlotKey = sk;
      if (S.slot.status === "showcase" && board3d && board3d.showSlotShowcase) {
        board3d.showSlotShowcase(S.slot.playerId);
        if (window.QM_SFX.item) window.QM_SFX.item();
      } else if ((S.slot.status === "ready" || S.slot.status === "spinning" || S.slot.status === "done") && board3d && board3d.holdSlotHover) {
        board3d.holdSlotHover(S.slot.playerId);
        if (S.slot.status === "ready" && window.QM_SFX.item) window.QM_SFX.item();
      }
      if (S.slot.status === "done") {
        if (S.slot.outcome && S.slot.outcome.bomb && window.QM_SFX.slotBomb) window.QM_SFX.slotBomb();
        else if (S.slot.outcome && S.slot.outcome.jackpot && window.QM_SFX.slotJackpot) window.QM_SFX.slotJackpot();
        else if (window.QM_SFX.good) window.QM_SFX.good();
      }
      if (S.slot.status === "exit" && board3d && board3d.hideSlotShowcase) board3d.hideSlotShowcase();
    }
  } else {
    if (L.lastSlotKey && board3d && board3d.hideSlotShowcase) board3d.hideSlotShowcase();
    L.lastSlotKey = "";
  }
  L.lastBannerSeq = S.bannerSeq || 0;
}


function tileLabel(t) {
  if (t.type === "START") return "🏁 起點";
  if (t.type === "BUZZ") return t.pts >= 250 ? "⚡ 超級搶答 (+250)" : "⚡ 全場搶答";
  if (t.type === "SOLO") return "🎯 個人獨享題";
  if (t.type === "CATEGORY") return "🎲 隨機分類";
  if (t.type === "ITEM") return "🎁 道具格";
  if (t.type === "DUEL") return "⚔️ 1v1 單挑 PK";
  if (t.type === "BOMB") return "💣 限時炸彈接力";
  if (t.type === "TRUST") return "🤝 信任大考驗";
  if (t.type === "MINE_TILE") return "💥 佈雷站";
  if (t.type === "BONUS") return "💰 紅利格 (+120)";
  if (t.type === "MINIGAME") return "🎪 小遊戲格";
  return "🎴 機會命運";
}
function tileNext(t) {
  if (t.type === "START") return "歡樂拉霸機！";
  if (t.type === "BUZZ") return "準備搶答！";
  if (t.type === "SOLO") return "只有他能作答！";
  if (t.type === "CATEGORY") {
    if (!S) return "依目前題庫隨機抽一類，全場搶答！";
    const mode = quizModeOf();
    const count = mode === "tw_fun" ? 6 : (mode === "classic" ? 9 : 15);
    return "從 " + count + " 大分類隨機抽一類，全場搶答！";
  }
  if (t.type === "ITEM") return "抽一張道具！";
  if (t.type === "DUEL") return "點名對手單挑押注！";
  if (t.type === "BOMB") return "6 秒接力快問快答！";
  if (t.type === "TRUST") return "找隊友合作答題，再秘密平分或獨吞！";
  if (t.type === "MINE_TILE") return "在這裡埋下地雷！";
  if (t.type === "BONUS") return "直接領取紅利分數！";
  if (t.type === "MINIGAME") return "隨機挑戰 9 合 1 派對小遊戲！";
  return "抽一張命運卡！";
}

let calloutTimer = null;
function showLandCallout(html, ms) {
  let el = document.getElementById("land-callout");
  if (!el) {
    el = document.createElement("div");
    el.id = "land-callout";
    el.className = "land-callout";
    $("scr-game").appendChild(el);
  }
  const bc = document.getElementById("blast-callout");
  if (bc && !bc.classList.contains("hidden")) return; // 地雷爆炸提示顯示中，不再蓋上落點提示
  el.innerHTML = html;
  el.classList.remove("hidden");
  el.classList.remove("pop");
  void el.offsetWidth;
  el.classList.add("pop");
  clearTimeout(calloutTimer);
  calloutTimer = setTimeout(() => el.classList.add("hidden"), ms || 1700);
}

let feverAnnounceTimer = null;
let feverFadeTimer = null;
function showFeverAnnounce(fa, ms) {
  const dur = ms || FEVER_ANNOUNCE_MS;
  let el = document.getElementById("fever-announce");
  if (!el) {
    el = document.createElement("div");
    el.id = "fever-announce";
    $("scr-game").appendChild(el);
  }
  el.className = "fever-announce";
  el.innerHTML = '<div class="fa-icon">🔥</div><div class="fa-text">' + esc((fa.text || feverAnnounceText(fa.name || "玩家")).replace(/^🔥\s*/, "")) + '</div><div class="fa-halo">👑</div>';
  void el.offsetWidth;
  el.classList.add("run");
  clearTimeout(feverFadeTimer);
  clearTimeout(feverAnnounceTimer);
  feverFadeTimer = setTimeout(() => el.classList.add("fade-out"), Math.max(400, dur - 360));
  feverAnnounceTimer = setTimeout(() => el.classList.add("hidden"), dur);
}

let sprintAnnounceTimer = null;
let sprintFadeTimer = null;
function showSprintAnnounce(ms) {
  const dur = ms || LAST_SPRINT_ANNOUNCE_MS;
  let el = document.getElementById("sprint-announce");
  if (!el) {
    el = document.createElement("div");
    el.id = "sprint-announce";
    $("scr-game").appendChild(el);
  }
  el.className = "sprint-announce";
  el.innerHTML = '<div class="sa-title">🔥 最後衝刺！ 🔥</div><div class="sa-sub">所有答題與小遊戲得分 ×1.5！</div>';
  void el.offsetWidth;
  el.classList.add("run");
  clearTimeout(sprintFadeTimer);
  clearTimeout(sprintAnnounceTimer);
  sprintFadeTimer = setTimeout(() => el.classList.add("fade-out"), Math.max(400, dur - 360));
  sprintAnnounceTimer = setTimeout(() => el.classList.add("hidden"), dur);
}

let blastCalloutTimer = null;
function showBlastCallout(lb, ms) {
  let el = document.getElementById("blast-callout");
  if (!el) {
    el = document.createElement("div");
    el.id = "blast-callout";
    $("scr-game").appendChild(el);
  }
  const vn = esc(lb.victimName || nameOf(lb.victimId));
  const on = esc(lb.ownerName || "對手");
  let msg;
  if (lb.blocked) msg = "🛡️ " + vn + " 的防護罩擋掉了 " + on + " 的地雷！（未扣分）";
  else if (lb.loss > 0) {
    msg = "💥 地雷引爆！" + vn + " 踩到 " + on + " 埋的地雷，扣 " + lb.loss + " 分！" +
      (typeof lb.beforeScore === "number" && typeof lb.afterScore === "number" ? "（" + lb.beforeScore + " → " + lb.afterScore + "）" : "");
  } else msg = "💥 地雷引爆！" + vn + " 踩到 " + on + " 埋的地雷！（原本 0 分，不扣成負分）";
  const skHtml = lb.skillNote ? '<div class="blast-skill-note">' + esc(lb.skillNote) + "</div>" : "";
  el.className = "blast-callout" + (lb.blocked ? " shield" : "");
  el.innerHTML = '<div class="blast-flash"></div><div class="blast-box"><div class="blast-icon">' + (lb.blocked ? "🛡️" : "💥") + '</div><div class="blast-msg">' + msg.replace(lb.blocked ? /^🛡️\s*/ : /^💥\s*/, "") + "</div>" + skHtml + "</div>";
  void el.offsetWidth;
  el.classList.add("run");
  // 落點提示先收起來，避免蓋住爆炸訊息
  const lc = document.getElementById("land-callout");
  if (lc) lc.classList.add("hidden");
  clearTimeout(blastCalloutTimer);
  blastCalloutTimer = setTimeout(() => el.classList.add("hidden"), ms || 2500);
}

function describeLanding(a) {
  const p = rosterP(a.playerId);
  const who = (p ? p.av + " " + esc(p.name) : "玩家");
  const tile = TILES[a.to];
  const lines = [];
  if (a.lap && a.remainingSteps > 0) {
    if (a.type === "roll") lines.push('<div class="lc-dice">🎲 ' + who + " 擲出 " + a.dice + " 點！</div>");
    lines.push('<div class="lc-main">🎄 ' + who + " 經過起點！先啟動聖誕拉霸機！</div>");
    lines.push('<div class="lc-sub">剩餘 ' + a.remainingSteps + " 步將於拉霸結束後繼續走</div>");
    return lines.join("");
  }
  if (a.type === "resume") {
    lines.push('<div class="lc-dice">🚶 ' + who + " 繼續走完剩餘 " + a.steps + " 步！</div>");
    lines.push('<div class="lc-main">' + who + " 踩到「" + esc(tileLabel(tile)) + "」— " + esc(tileNext(tile)) + "</div>");
    return lines.join("");
  }
  lines.push('<div class="lc-main">' + who + (a.type === "teleport" ? " 隨機傳送到「" : " 踩到「") + esc(tileLabel(tile)) + "」— " + esc(tileNext(tile)) + "</div>");
  if (a.type === "roll") lines.unshift('<div class="lc-dice">🎲 ' + who + " 擲出 " + a.dice + " 點，前進 " + a.steps + " 格</div>");
  if (a.overtake && a.overtake.count > 0) {
    lines.push('<div class="lc-overtake">🐘 長鼻超車！超過 ' + esc(a.overtake.names.join("、")) + "（+" + a.overtake.pts + " 分）</div>");
  }
  return lines.join("");
}

async function playNextAnim() {
  if (L.animBusy || !board3d) return;
  const a = L.pendingAnims.shift();
  if (!a) return;
  L.animBusy = true;
  try {
    if (a.type === "roll" || a.type === "move" || a.type === "resume") {
      board3d.holdPawn(a.playerId, a.from);
      if (a.type === "roll") {
        window.QM_SFX.dice();
        await board3d.animateDice(a.dice);
        await new Promise((r) => setTimeout(r, 550)); // 停一下讓大家看清楚點數
      }
      await board3d.animateMove(a.playerId, a.from, a.steps, (tileIdx) => {
        window.QM_SFX.hop();
        if (tileIdx === 0) window.QM_SFX.lap();
      });
    } else if (a.type === "teleport") {
      window.QM_SFX.item();
      await board3d.animateTeleport(a.playerId, a.to);
      if (a.lap) window.QM_SFX.lap();
    }
    board3d.releasePawn(a.playerId);
    board3d.pulseTile(a.to);
    showLandCallout(describeLanding(a), (a.overtake && a.overtake.count > 0) ? 2800 : 1700);
    L.holdModalUntil = Date.now() + 1600;
    clearTimeout(L.holdTimer);
    L.holdTimer = setTimeout(() => { L.holdModalUntil = 0; render(); }, 1650);
  } catch (e) {
    console.warn("anim error", e);
  }
  L.animBusy = false;
  if (L.pendingAnims.length) playNextAnim();
}

function modalHeld() {
  return Date.now() < L.holdModalUntil || L.animBusy || L.pendingAnims.length > 0;
}

/* ---------- 畫面渲染 ---------- */
function render() {
  if (!R || !S) return;
  if (S.status === "lobby") renderWaitingRoom();
  else if (S.status === "playing") renderGameHUD();
  else if (S.status === "result") renderResult();
}

function renderWaitingRoom() {
  const humans = presentList();
  const bots = S.bots || [];
  const total = humans.length + bots.length;
  $("room-count").textContent = total + "/" + MAX_PLAYERS;

  const canAddBot = isHost() && total < MAX_PLAYERS;
  $("btn-add-bot").classList.toggle("hidden", !canAddBot);

  // 頂部步驟導引條（依房主 / 加入玩家顯示專屬操作導引）
  $("room-guide").innerHTML = isHost()
    ? "<b>房主導引：</b>① 選好棋子造型與規則 → ② 分享連結邀朋友（或加電腦）→ ③ 等大家按下「準備」即可開始！"
    : "<b>加入導引：</b>① 先挑喜歡的 3D 棋子造型與顏色 → ② 按下「✅ 我準備好了！」→ ③ 等房主按「開始遊戲」";

  const picks = S.picks || {};
  const readyMap = S.readyMap || {};
  const chips = humans.map((h, i) => {
    const pk = picks[h.id] || { shape: PAWN_SHAPES[i % PAWN_SHAPES.length].id, color: PAWN_COLORS[i % PAWN_COLORS.length].id };
    const sh = shapeOf(pk.shape);
    const co = colorOf(pk.color);
    const isH = h.id === S.hostId;
    const isR = !!readyMap[h.id];
    const badge = isH
      ? '<span class="p-badge host">👑 房主</span>'
      : (isR ? '<span class="p-badge ready">✅ 已準備</span>' : '<span class="p-badge wait">⏳ 準備中</span>');
    const chipCls = isH ? "" : (isR ? " is-ready" : " is-wait");
    const meTag = h.id === myId ? "（你）" : "";
    return '<div class="p-chip' + chipCls + '" data-pid="' + esc(h.id) + '"><span class="p-av" style="border-color:' + co.hex + ';background:' + co.hex + '22">' + esc(sh.icon) + '</span>' +
      '<div class="p-meta"><div class="p-name">' + esc(h.name) + meTag + '</div><div class="p-role">' + badge + " · " + esc(sh.name) + "</div></div></div>";
  }).concat(bots.map((b, i) => {
    const sh = shapeOf(b.shape || PAWN_SHAPES[(humans.length + i) % PAWN_SHAPES.length].id);
    const co = colorOf(b.color || PAWN_COLORS[(humans.length + i) % PAWN_COLORS.length].id);
    const rm = isHost() ? '<button type="button" class="p-rm" data-bot="' + esc(b.id) + '" title="移除電腦">✕</button>' : "";
    return '<div class="p-chip is-ready"><span class="p-av" style="border-color:' + co.hex + ';background:' + co.hex + '22">' + esc(sh.icon) + '</span>' +
      '<div class="p-meta"><div class="p-name">' + esc(b.name) + '</div><div class="p-role"><span class="p-badge bot">🤖 電腦・就緒</span> · ' + esc(sh.name) + "</div></div>" + rm + "</div>";
  }));
  $("room-players").innerHTML = chips.join("");
  $("room-players").querySelectorAll(".p-rm").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (!isHost()) return;
      const bid = btn.getAttribute("data-bot");
      S.bots = S.bots.filter((b) => b.id !== bid);
      hostSyncPicks();
      pushState();
    });
  });

  // 渲染棋子造型與顏色選擇器（已被其他人/電腦選走的鎖定不可重複）
  const myPick = picks[myId] || { shape: PAWN_SHAPES[0].id, color: PAWN_COLORS[0].id };
  myPick.shape = resolvePawnShape(myPick.shape);
  const mySh = shapeOf(myPick.shape);
  const myCo = colorOf(myPick.color);
  const takenShapes = new Set();
  const takenColors = new Set();
  Object.entries(picks).forEach(([id, pk]) => {
    if (id === myId || !pk) return;
    if (pk.shape) takenShapes.add(resolvePawnShape(pk.shape));
    if (pk.color) takenColors.add(pk.color);
  });
  bots.forEach((b) => {
    if (b.shape) takenShapes.add(resolvePawnShape(b.shape));
    if (b.color) takenColors.add(b.color);
  });
  if (!appliedPrefShape) {
    appliedPrefShape = true;
    const pref = preferredShapeId();
    if (pref && pref !== myPick.shape && !takenShapes.has(pref)) {
      sendIntent({ type: "pick_pawn", shape: pref });
    }
  }

  $("picker-preview").innerHTML = '<span class="pp-dot" style="background:' + myCo.hex + '"></span>' + esc(mySh.icon + " " + mySh.name + " · " + myCo.name);

  $("shape-grid").innerHTML = PAWN_SHAPES.map((sh) => {
    const isSel = myPick.shape === sh.id;
    const isTaken = !isSel && takenShapes.has(sh.id);
    return '<button type="button" class="shape-btn' + (isSel ? " selected" : "") + (isTaken ? " taken" : "") +
      '" data-shape="' + sh.id + '"' + (isTaken ? " disabled" : "") +
      (isSel ? ' style="border-color:' + myCo.hex + '"' : "") + '>' +
      (isTaken ? '<span class="sh-lock">🔒</span>' : "") +
      '<span class="sh-ic">' + sh.icon + '</span>' +
      '<span class="sh-nm">' + esc(sh.name) + "</span></button>";
  }).join("");
  const skillBox = $("skill-preview");
  if (skillBox) {
    const on = skillsOn();
    skillBox.classList.toggle("hidden", !on);
    skillBox.innerHTML = on ? ('<span class="sk-tag">專屬技能</span><span class="sk-text">' + skillLineHtml(myPick.shape) + "</span>") : "";
  }

  $("shape-grid").querySelectorAll(".shape-btn:not(:disabled)").forEach((btn) => {
    btn.addEventListener("click", () => {
      const shape = btn.getAttribute("data-shape");
      if (shape && shape !== myPick.shape) {
        try { localStorage.setItem("qm3d-shape", resolvePawnShape(shape)); } catch (e) {}
        sendIntent({ type: "pick_pawn", shape });
      }
    });
  });

  $("color-grid").innerHTML = PAWN_COLORS.map((co) => {
    const isSel = myPick.color === co.id;
    const isTaken = !isSel && takenColors.has(co.id);
    return '<button type="button" class="color-swatch' + (isSel ? " selected" : "") + (isTaken ? " taken" : "") +
      '" data-color="' + co.id + '" title="' + esc(co.name) + (isTaken ? "（已被選擇）" : "") +
      '" style="background:' + co.hex + '"' + (isTaken ? " disabled" : "") + '>' +
      (isSel ? "✓" : (isTaken ? "✕" : "")) + "</button>";
  }).join("");
  $("color-grid").querySelectorAll(".color-swatch:not(:disabled)").forEach((btn) => {
    btn.addEventListener("click", () => {
      const color = btn.getAttribute("data-color");
      if (color && color !== myPick.color) {
        sendIntent({ type: "pick_pawn", color });
      }
    });
  });

  // 規則與難度按鈕同步
  const quizMode = quizModeOf();
  $("opt-quizmode").querySelectorAll(".seg-btn").forEach((b) => {
    b.classList.toggle("active", b.getAttribute("data-val") === quizMode);
    b.disabled = !isHost();
  });
  const diff = (S.settings && S.settings.difficulty) || "easy";
  const diffLocked = quizMode === "tw_fun";
  $("opt-difficulty").classList.toggle("is-inactive", diffLocked);
  $("opt-difficulty").querySelectorAll(".seg-btn").forEach((b) => {
    b.classList.toggle("active", b.getAttribute("data-val") === diff);
    b.disabled = !isHost() || diffLocked;
  });

  const setSeg = (containerId, activeVal) => {
    $(containerId).querySelectorAll(".seg-btn").forEach((b) => {
      b.classList.toggle("active", Number(b.getAttribute("data-val")) === activeVal);
      b.disabled = !isHost();
    });
  };
  setSeg("opt-rounds", S.settings.maxRounds);
  setSeg("opt-target", S.settings.targetScore);
  const skillsBtn = $("opt-skills");
  if (skillsBtn) {
    const on = skillsOn();
    skillsBtn.querySelectorAll(".seg-btn").forEach((b) => {
      b.classList.toggle("active", (b.getAttribute("data-val") === "on") === on);
      b.disabled = !isHost();
    });
  }

  const rTxt = S.settings.maxRounds > 0 ? "每人 " + S.settings.maxRounds + " 輪" : "輪數不限";
  const tTxt = S.settings.targetScore > 0 ? "先達 " + S.settings.targetScore.toLocaleString() + " 分" : "分數不限";
  const quizHint = $("quizmode-hint");
  if (quizHint) quizHint.textContent = quizModeHintText();
  $("settings-summary").textContent = "結算：" + rTxt + "，或 " + tTxt + "。角色技能：" + (skillsOn() ? "開啟" : "關閉") + "。";

  const joiners = humans.filter((h) => h.id !== S.hostId);
  const unready = joiners.filter((h) => !readyMap[h.id]);
  const startBtn = $("btn-start-game");
  const readyBtn = $("btn-ready");

  if (isHost()) {
    startBtn.classList.remove("hidden");
    readyBtn.classList.add("hidden");
    if (unready.length > 0) {
      startBtn.disabled = true;
      const readyCount = joiners.length - unready.length;
      startBtn.textContent = "⏳ 等待玩家準備 (" + readyCount + "/" + joiners.length + ")";
      $("wait-host-hint").textContent = "⏳ 等待 " + unready.length + " 位玩家按「準備」（" + unready.map((h) => h.name).join("、") + "）";
    } else {
      startBtn.disabled = false;
      startBtn.textContent = "🚀 開始遊戲！";
      $("wait-host-hint").textContent = joiners.length > 0
        ? "✅ 所有玩家都已準備完成，可以開局囉！"
        : "可直接開局（也可以加電腦對手或分享連結邀朋友）";
    }
  } else {
    startBtn.classList.add("hidden");
    readyBtn.classList.remove("hidden");
    const myReady = !!readyMap[myId];
    readyBtn.classList.toggle("is-ready", myReady);
    readyBtn.textContent = myReady ? "✅ 已準備（點此取消）" : "✅ 我準備好了！";
    $("wait-host-hint").textContent = myReady
      ? "你已準備完成！等待房主按下「開始遊戲」…"
      : "選好棋子後，請按下上方「✅ 我準備好了！」";
  }
}

function renderGameHUD() {
  const cur = currentTurnPlayer();
  const maxR = S.settings.maxRounds;
  const minTurns = S.roster.length ? Math.min(...S.roster.map((r) => r.turnsDone)) + 1 : 1;
  const rPart = maxR > 0 ? "第 " + Math.min(minTurns, maxR) + "/" + maxR + " 輪" : "第 " + minTurns + " 輪";
  const tPart = S.settings.targetScore > 0 ? "目標 " + S.settings.targetScore.toLocaleString() + " 分" : "比總分";
  $("hud-progress").textContent = rPart + " · " + tPart;
  const sprintBadge = $("hud-sprint");
  if (sprintBadge) sprintBadge.classList.toggle("hidden", !(S.status === "playing" && S.lastSprintActive));

  // 玩家分數條（含連勝狂熱與角色技能狀態標示）
  $("hud-players").classList.toggle("many-12", S.roster.length >= 9);
  $("hud-players").innerHTML = S.roster.map((p, i) => {
    const c = p.colorHex || COLORS[i % COLORS.length];
    const isAct = cur && cur.id === p.id;
    const isFever = (p.streak || 0) >= 3;
    const monkeyTag = hasSkill(p, "monkey") ? ("🐵" + (p.monkeyLeft || 0)) : "";
    const chickTag = (hasSkill(p, "chick") && p.chickRetry) ? "🐥💪" : "";
    const badges = (p.shield ? "🛡️" : "") + (p.doubleNext ? "✨" : "") + (p.goldenDouble ? "⚡" : "") + (p.fiftyFifty ? "✂️" : "") + (p.frozen ? "❄️" : "") + chickTag + monkeyTag;
    const feverTag = isFever ? '<span class="hp-fever">🔥×1.5</span>' : ((p.streak || 0) === 2 ? '<span class="hp-badges">🔥2</span>' : "");
    const forcedTag = (validCategoryPickForMode(p.forcedCat) != null) ? '<span class="hp-forced">🎯' + esc(categoryPickLabel(p.forcedCat)) + '</span>' : "";
    const skId = skillOf(p);
    const skTitle = skId ? (' title="' + esc(shapeOf(skId).icon + " " + CHAR_SKILLS[skId].name + "：" + CHAR_SKILLS[skId].desc) + '"') : "";
    return '<div class="hp-pill pchip' + (isAct ? " active" : "") + (isFever ? " fever" : "") + (rankUpPid === p.id && Date.now() < rankUpUntil ? " rank-up" : "") + '" data-pid="' + esc(p.id) + '"' + skTitle + '>' +
      '<span class="hp-dot" style="background:' + c + '">' + esc(p.av) + "</span>" +
      '<div class="hp-info"><span class="hp-name">' + esc(p.name) + '</span><span class="hp-score">' + p.score + "</span></div>" +
      feverTag +
      forcedTag +
      (badges ? '<span class="hp-badges">' + badges + "</span>" : "") +
      "</div>";
  }).join("");

  // 中上事件條
  const banner = $("event-banner");
  if (S.banner) {
    banner.textContent = S.banner;
    banner.classList.remove("hidden");
  } else {
    banner.classList.add("hidden");
  }

  // 底部道具列與擲骰鈕
  const me = rosterP(myId);
  const myTurnReady = !!(me && cur && cur.id === myId && S.phase === "turn_ready");
  const tray = $("item-tray");
  if (!me) {
    tray.innerHTML = '<div class="item-empty">👀 觀戰中（下一局自動加入）</div>';
  } else if (!me.items.length) {
    tray.innerHTML = '<div class="item-empty">🎒 目前沒有道具（踩道具格可獲得）</div>';
  } else {
    tray.innerHTML = me.items.map((iid, idx) => {
      const it = ITEMS[iid];
      const gold = it && it.blindBoxOnly ? " blindbox" : "";
      return '<button type="button" class="item-btn' + gold + (myTurnReady ? " usable" : "") + '" data-i="' + idx + '"' + (myTurnReady ? "" : " disabled") + '>' +
        (it && it.blindBoxOnly ? "👑 " : "") + it.icon + " " + esc(it.name) + "</button>";
    }).join("");
    tray.querySelectorAll(".item-btn").forEach((b) => {
      b.addEventListener("click", () => {
        const idx = Number(b.getAttribute("data-i"));
        const curMe = rosterP(myId);
        const iid = curMe && curMe.items[idx];
        if (iid && ITEMS[iid] && ITEMS[iid].mode === "random_teleport") {
          sendIntent({ type: "use_item", idx });
        } else {
          openItemModal(idx);
        }
      });
    });
  }

  $("btn-roll").classList.toggle("hidden", !myTurnReady);
  const statusEl = $("turn-status");
  statusEl.classList.toggle("hidden", myTurnReady);
  if (!myTurnReady) {
    if (!me) statusEl.textContent = "👀 觀戰中 · 輪到 " + (cur ? cur.name : "");
    else if (S.phase === "turn_ready") statusEl.textContent = "等待 " + (cur ? cur.name : "") + " 擲骰子…";
    else if (S.phase === "moving") statusEl.textContent = "🎲 棋子移動中…";
    else if (S.phase === "quiz") statusEl.textContent = "⚡ 搶答進行中…";
    else if (S.phase === "chance") statusEl.textContent = "🎴 命運事件…";
    else if (S.phase === "cat_pick") statusEl.textContent = "🎯 挑選獨享題目類別中…";
    else if (S.phase === "monkey_pick") statusEl.textContent = "🐵 猴子選擇是否多走／少走 1 格…";
    else if (S.phase === "shield_counter") statusEl.textContent = "🛡️ 等待對方是否發動防護罩…";
    else if (S.phase === "duel_setup" || S.phase === "duel_bet") statusEl.textContent = "⚔️ 1v1 單挑準備中…";
    else if (S.phase === "bomb_relay") statusEl.textContent = "💣 限時炸彈接力進行中！";
    else if (S.phase === "trust_pick") statusEl.textContent = "🤝 挑選信任大考驗隊友中…";
    else if (S.phase === "trust_quiz" || S.phase === "trust_quiz_reveal") statusEl.textContent = "🤝 信任大考驗合作答題中…";
    else if (S.phase === "trust_split") statusEl.textContent = "🤫 秘密選擇平分或獨吞…";
    else if (S.phase === "trust_reveal") statusEl.textContent = "🤝 揭曉平分／獨吞結果！";
    else if (S.phase === "minigame") statusEl.textContent = "🎪 派對小遊戲進行中！";
    else if (S.phase === "blindbox_intro") statusEl.textContent = "🎁 神秘盲盒登場！";
    else if (S.phase === "blindbox_bid") statusEl.textContent = "🎁 神秘盲盒競標喊價中！";
    else if (S.phase === "blindbox_pass") statusEl.textContent = "💨 盲盒流標了…";
    else if (S.phase === "blindbox_open") statusEl.textContent = "🎁 盲盒開箱揭曉中！";
    else if (S.phase === "minority_vote") statusEl.textContent = "⚖️ 少數派二選一秘密投票中！";
    else if (S.phase === "minority_reveal") statusEl.textContent = "⚖️ 少數派開票揭曉中！";
    else if (S.phase === "slot" && S.slot && S.slot.status === "showcase") statusEl.textContent = "🎰 起點彈出歡樂拉霸機！";
    else if (S.phase === "slot") statusEl.textContent = "🎰 經過起點・歡樂拉霸機！";
  }

  // Modals & Spectator Heckle
  renderQuizModal();
  renderChanceModal();
  renderDuelModal();
  renderBombModal();
  renderTrustModal();
  renderCatPickModal();
  renderMonkeyModal();
  renderCounterModal();
  renderMinigameModal();
  renderBlindBoxModal();
  renderMinorityModal();
  renderSlotModal();
  renderHeckleBar();
  v33AfterRender(myTurnReady);
  if (typeof v34AfterRender === "function") v34AfterRender();
}

function renderQuizModal() {
  const modal = $("modal-quiz");
  const q = S.q;
  if (S.phase !== "quiz" || !q || modalHeld()) {
    modal.classList.add("hidden");
    if (S.phase === "quiz" && q && modalHeld()) {
      clearTimeout(L.holdTimer);
      L.holdTimer = setTimeout(() => render(), Math.max(120, L.holdModalUntil - Date.now() + 30));
    }
    return;
  }
  modal.classList.remove("hidden");
  const qq = QUESTIONS[q.idx];
  const cat = (qq && CATS[qq[0]]) || { name: "分類", color: "#7c3aed" };
  const me = rosterP(myId);
  const quizStatusEl = $("quiz-status");
  quizStatusEl.classList.remove("quiz-status-watch");
  if (q.phase === "buzz") {
    const openKey = q.seq + ":" + q.round;
    if (L.openedKey !== openKey) {
      L.openedKey = openKey;
      L.openedAt = performance.now();
    }
  }

  const isDuel = q.mode === "DUEL" && q.duel;
  const categoryBadgeName = isFunSubPick(q.catIdx) ? categoryPickLabel(q.catIdx) : cat.name;
  const badgeText = isDuel
    ? ("⚔️ 1v1 單挑：" + nameOf(q.duel.challengerId) + " vs " + nameOf(q.duel.opponentId))
    : (q.mode === "SOLO" ? "🎯 個人獨享題" : (q.mode === "CATEGORY" ? "🎲 隨機分類・" + categoryBadgeName : (q.basePts >= 250 ? "⚡ 超級搶答" : "⚡ 全場搶答")));
  $("quiz-badge").textContent = badgeText;
  $("quiz-badge").style.background = isDuel ? "#e11d48" : (q.mode === "SOLO" ? "#0ea5e9" : (q.mode === "CATEGORY" ? cat.color : "#ef4444"));
  const myFever = me && (me.streak || 0) >= 3 && !isDuel;
  $("quiz-pts").textContent = (isDuel ? "押注 " + q.duel.stake + " 分" + (sprintTag() ? " (🔥最後衝刺×1.5)" : "") : ("+" + q.basePts + " 分" + (myFever ? " (🔥×1.5)" : "") + (me && me.doubleNext ? " (✨×2)" : "") + (me && me.goldenDouble ? " (⚡×2+100)" : "") + (sprintTag() ? " (🔥最後衝刺×1.5)" : "")));
  $("quiz-cat").innerHTML = quizCatHtml(qq, q.forcedNote);
  $("quiz-question").textContent = qq[3];

  // v11: 題中道具按鈕（刪選項卡／雙倍卡）
  const qItemsEl = $("quiz-items");
  const liveBtns = [];
  if (me && q.phase !== "reveal") {
    const can50 = q.phase === "answer" && q.answering === myId && me.items.includes("fifty_fifty") && (!q.eliminated || !q.eliminated.length);
    const canDblBuzz = q.phase === "buzz" && !q.locked.includes(myId) &&
      (q.mode !== "DUEL" || !q.duel || myId === q.duel.challengerId || myId === q.duel.opponentId);
    const canDblAns = q.phase === "answer" && q.answering === myId;
    const canDbl = (canDblBuzz || canDblAns) && me.items.includes("double") && !me.doubleNext;
    const canGold = (canDblBuzz || canDblAns) && me.items.includes("golden_double") && !me.goldenDouble;
    if (can50) liveBtns.push('<button type="button" class="quiz-item-btn" data-live-item="fifty_fifty">✂️ 刪選項卡</button>');
    if (canDbl) liveBtns.push('<button type="button" class="quiz-item-btn double" data-live-item="double">✨ 雙倍卡（×2）</button>');
    if (canGold) liveBtns.push('<button type="button" class="quiz-item-btn double" data-live-item="golden_double">⚡ 黃金倍增券（×2+100）</button>');
  }
  if (liveBtns.length) {
    qItemsEl.innerHTML = liveBtns.join("");
    qItemsEl.classList.remove("hidden");
    qItemsEl.querySelectorAll("[data-live-item]").forEach((b) => {
      b.addEventListener("click", () => {
        sendIntent({ type: "use_live_item", itemId: b.getAttribute("data-live-item") });
      });
    });
  } else {
    qItemsEl.innerHTML = "";
    qItemsEl.classList.add("hidden");
  }

  const buzzArea = $("buzz-area");
  const optsGrid = $("quiz-options");
  const revealEl = $("quiz-reveal");

  if (q.phase === "buzz") {
    buzzArea.classList.remove("hidden");
    optsGrid.classList.add("hidden");
    revealEl.classList.add("hidden");

    const isDuelSpectator = !!(isDuel && me && myId !== q.duel.challengerId && myId !== q.duel.opponentId);
    const locked = !me || isDuelSpectator || q.locked.includes(myId);
    const frozen = !!(me && q.frozenIds.includes(myId) && q.round === 1);
    const elapsedMs = performance.now() - L.openedAt;
    const freezeRemain = frozen ? Math.max(0, 3000 - elapsedMs) : 0;
    const buzzKey = q.seq + ":" + q.round;
    const alreadyBuzzed = L.buzzedKey === buzzKey;

    const btn = $("btn-buzz");
    btn.disabled = locked || alreadyBuzzed || freezeRemain > 0;
    if (!me) {
      btn.textContent = "👀 觀戰中";
      $("quiz-status").textContent = "大家正在搶答！";
    } else if (isDuelSpectator) {
      const myBet = q.duel.bets && q.duel.bets[myId];
      btn.textContent = myBet ? ("👀 觀戰中（已押：" + nameOf(myBet) + "）") : "👀 1v1 單挑觀戰中";
      $("quiz-status").textContent = nameOf(q.duel.challengerId) + " vs " + nameOf(q.duel.opponentId) + " 正在單挑搶答！";
    } else if (locked) {
      btn.textContent = "🔒 本題已答錯鎖定";
      $("quiz-status").textContent = "等待其他玩家搶答…";
    } else if (freezeRemain > 0) {
      btn.textContent = "❄️ 冰凍中 " + Math.ceil(freezeRemain / 1000) + " 秒…";
      $("quiz-status").textContent = "你被凍結卡影響，3 秒後解鎖搶答！";
    } else if (alreadyBuzzed) {
      btn.textContent = "⏳ 判定最速搶答中…";
      $("quiz-status").textContent = "已按下搶答！";
    } else {
      btn.textContent = "⚡ 搶答！";
      $("quiz-status").textContent = "搶答開放中！最快按的人先答！";
    }
  } else if (q.phase === "answer") {
    buzzArea.classList.add("hidden");
    optsGrid.classList.remove("hidden");
    revealEl.classList.add("hidden");

    const canAnswer = q.answering === myId;
    if (canAnswer) {
      $("quiz-status").textContent = "🔥 輪到你作答！快選一個答案！";
    } else {
      $("quiz-status").textContent = "👀 " + nameOf(q.answering) + " 搶先作答中（答錯會重開搶答）…";
      $("quiz-status").classList.add("quiz-status-watch");
    }

    const labels = ["A", "B", "C", "D"];
    optsGrid.innerHTML = [0, 1, 2, 3].map((i) => {
      const elim = q.eliminated.includes(i);
      const text = qq[4 + q.perm[i]];
      return '<button type="button" class="opt-btn' + (elim ? " eliminated" : "") + '" data-opt="' + i + '"' +
        ((!canAnswer || elim) ? " disabled" : "") + '>' +
        '<span class="opt-k">' + labels[i] + "</span><span>" + esc(text) + "</span></button>";
    }).join("");
    if (canAnswer) {
      optsGrid.querySelectorAll(".opt-btn").forEach((b) => {
        b.addEventListener("click", () => {
          const opt = Number(b.getAttribute("data-opt"));
          sendIntent({ type: "answer", opt, seq: S.q.seq, round: S.q.round });
        });
      });
    }
  } else {
    // reveal
    buzzArea.classList.add("hidden");
    optsGrid.classList.remove("hidden");
    revealEl.classList.remove("hidden");

    const labels = ["A", "B", "C", "D"];
    optsGrid.innerHTML = [0, 1, 2, 3].map((i) => {
      const isRight = q.perm[i] === 0;
      const isPickedWrong = i === q.chosenOpt && !isRight;
      const cls = isRight ? " correct" : (isPickedWrong ? " wrong" : "");
      return '<button type="button" class="opt-btn' + cls + '" disabled>' +
        '<span class="opt-k">' + labels[i] + "</span><span>" + esc(qq[4 + q.perm[i]]) + "</span></button>";
    }).join("");

    if (q.duelSummary) {
      $("quiz-status").textContent = q.duelSummary;
    } else if (q.winnerId) {
      const extras = [];
      if (q.fever) extras.push("🔥 狂熱 ×1.5");
      if (q.sprintBoosted) extras.push("🔥 最後衝刺 ×1.5");
      if (q.bounty > 0) extras.push("💰 賞金 +" + q.bounty);
      $("quiz-status").textContent = "🎉 " + nameOf(q.winnerId) + " 答對得分 +" + q.pointsAwarded + " 分" + (extras.length ? "（" + extras.join(" · ") + "）" : "！");
    } else {
      $("quiz-status").textContent = "公佈正解：";
    }
    revealEl.innerHTML = '<div class="rev-main">正解：' + esc(qq[4]) + "</div>" +
      (qq[8] ? '<div class="rev-en">' + esc(qq[8]) + " → " + esc(qq[9] || "") + "</div>" : "");
  }

  renderDuelLiveBets(q, isDuel, me);
}

function renderDuelLiveBets(q, isDuel, me) {
  const box = $("duel-live-bets");
  if (!box) return;
  const isDuelist = !!(isDuel && me && (myId === q.duel.challengerId || myId === q.duel.opponentId));
  if (!isDuel || !me || isDuelist) {
    box.classList.add("hidden");
    box.innerHTML = "";
    return;
  }
  const d = q.duel;
  const myBet = d.bets && d.bets[myId];
  const resolved = !!(q.resolved || q.phase === "reveal");
  box.classList.remove("hidden");
  if (resolved) {
    box.innerHTML = myBet
      ? '<div class="sub center">✅ 最終下注：' + esc(nameOf(myBet)) + "</div>"
      : '<div class="sub center">本局沒有下注</div>';
    return;
  }
  const cName = nameOf(d.challengerId);
  const oName = nameOf(d.opponentId);
  box.innerHTML =
    '<div class="duel-bet-grid">' +
    '<button type="button" class="duel-choice' + (myBet === d.challengerId ? " active" : "") + '" data-live-bet="' + esc(d.challengerId) + '">押 ' + esc(cName) + " 贏</button>" +
    '<button type="button" class="duel-choice' + (myBet === d.opponentId ? " active" : "") + '" data-live-bet="' + esc(d.opponentId) + '">押 ' + esc(oName) + " 贏</button>" +
    "</div>" +
    (myBet ? '<div class="sub center">✅ 已下注：' + esc(nameOf(myBet)) + "（勝負出來前可隨時改押）</div>" : '<div class="sub center">免費猜誰會贏！勝負出來前都可以押注</div>');
  box.querySelectorAll("[data-live-bet]").forEach((b) => {
    b.addEventListener("click", () => {
      sendIntent({ type: "duel_bet", pick: b.getAttribute("data-live-bet") });
    });
  });
}

function renderChanceModal() {
  const modal = $("modal-chance");
  if (S.phase !== "chance" || !S.chance || modalHeld()) {
    modal.classList.add("hidden");
    if (S.phase === "chance" && S.chance && modalHeld()) {
      clearTimeout(L.holdTimer);
      L.holdTimer = setTimeout(() => render(), Math.max(120, L.holdModalUntil - Date.now() + 30));
    }
    return;
  }
  modal.classList.remove("hidden");
  $("chance-icon").textContent = S.chance.icon;
  $("chance-title").textContent = S.chance.title;
  $("chance-desc").textContent = S.chance.playerName + "：" + S.chance.desc;
  $("chance-delta").textContent = S.chance.delta;
}

// v41：手機單挑選題的「↓ 往下滑看更多類別」提示（只有內容超出、還沒滑到底時才顯示）
let duelHintBound = false;
let duelSetupScrollKey = null;
function updateDuelScrollHint() {
  const body = $("duel-body");
  const hint = document.getElementById("duel-scroll-hint");
  if (!body || !hint) return;
  const modal = $("modal-duel");
  const open = modal && !modal.classList.contains("hidden");
  const isSetup = !!body.querySelector("[data-dcat]");
  const overflows = body.scrollHeight > body.clientHeight + 4;
  const nearBottom = body.scrollTop + body.clientHeight >= body.scrollHeight - 6;
  hint.classList.toggle("show", !!(open && isSetup && overflows && !nearBottom));
}
function setupDuelScrollHint() {
  const actions = $("duel-actions");
  if (!actions) return;
  if (!document.getElementById("duel-scroll-hint")) {
    const hint = document.createElement("div");
    hint.id = "duel-scroll-hint";
    hint.className = "duel-scroll-hint";
    hint.setAttribute("aria-hidden", "true");
    hint.innerHTML = "<span>↓ 往下滑看更多類別</span>";
    actions.parentNode.insertBefore(hint, actions);
  }
  if (!duelHintBound) {
    duelHintBound = true;
    $("duel-body").addEventListener("scroll", updateDuelScrollHint, { passive: true });
    window.addEventListener("resize", updateDuelScrollHint);
    window.addEventListener("orientationchange", () => setTimeout(updateDuelScrollHint, 150));
  }
  updateDuelScrollHint();
  requestAnimationFrame(updateDuelScrollHint);
}

// v41：手機「指定出題卡」也用同樣的底部固定按鈕＋「↓ 往下滑看更多類別」提示
let imHintBound = false;
function updateItemScrollHint() {
  const body = $("im-body");
  const hint = document.getElementById("im-scroll-hint");
  if (!body || !hint) return;
  const modal = $("modal-item");
  const mobile = window.matchMedia("(max-width: 640px)").matches;
  const open = modal && !modal.classList.contains("hidden");
  const isAssign = !!body.querySelector("[data-icat]");
  const overflows = body.scrollHeight > body.clientHeight + 4;
  const nearBottom = body.scrollTop + body.clientHeight >= body.scrollHeight - 6;
  hint.classList.toggle("show", !!(open && mobile && isAssign && overflows && !nearBottom));
}
function setupItemScrollHint(isAssign) {
  const card = document.querySelector("#modal-item .item-modal-card");
  const actions = card && card.querySelector(".im-actions");
  if (!card || !actions) return;
  card.classList.toggle("im-assign", !!isAssign);
  if (!document.getElementById("im-scroll-hint")) {
    const hint = document.createElement("div");
    hint.id = "im-scroll-hint";
    hint.className = "im-scroll-hint";
    hint.setAttribute("aria-hidden", "true");
    hint.innerHTML = "<span>↓ 往下滑看更多類別</span>";
    actions.parentNode.insertBefore(hint, actions);
  }
  if (!imHintBound) {
    imHintBound = true;
    $("im-body").addEventListener("scroll", updateItemScrollHint, { passive: true });
    window.addEventListener("resize", updateItemScrollHint);
    window.addEventListener("orientationchange", () => setTimeout(updateItemScrollHint, 150));
  }
  updateItemScrollHint();
  requestAnimationFrame(updateItemScrollHint);
}

function renderDuelModal() {
  const modal = $("modal-duel");
  const isDuelPhase = S.phase === "duel_setup" || S.phase === "duel_bet";
  if (!isDuelPhase || !S.duel || modalHeld()) {
    modal.classList.add("hidden");
    if (!(isDuelPhase && S.duel && modalHeld())) duelSetupScrollKey = null;
    if (isDuelPhase && S.duel && modalHeld()) {
      clearTimeout(L.holdTimer);
      L.holdTimer = setTimeout(() => render(), Math.max(120, L.holdModalUntil - Date.now() + 30));
    }
    return;
  }
  modal.classList.remove("hidden");
  const d = S.duel;
  const body = $("duel-body");
  const actions = $("duel-actions");

  if (S.phase === "duel_setup") {
    $("duel-badge").textContent = "⚔️ 1v1 單挑 PK";
    const isChallenger = d.challengerId === myId;
    if (!isChallenger) {
      $("duel-title").textContent = nameOf(d.challengerId) + " 正在挑選單挑對手…";
      $("duel-sub").textContent = "請稍候，馬上開打！";
      body.innerHTML = "";
      actions.innerHTML = "";
      setupDuelScrollHint();
      return;
    }
    const opps = S.roster.filter((r) => r.id !== myId);
    if (!opps.some((o) => o.id === L.duelPickOpp)) L.duelPickOpp = opps[0] ? opps[0].id : null;
    $("duel-title").textContent = "點名一位對手單挑！";
    $("duel-sub").textContent = "答對搶走押注分數，答錯反送對方（開局分數不足也照打系統贊助場）";

    const duelChoices = categoryPickChoices(quizModeOf());
    if (L.duelPickCat != null && !duelChoices.some((c) => c.code === L.duelPickCat)) L.duelPickCat = null;
    // 同一次單挑選題內重新渲染（點對手／押注／類別、倒數更新）時保留捲動位置，換新的一場才回到最上面
    const setupKey = String(d.challengerId) + "|" + String(d.startedAt != null ? d.startedAt : "") + "|" + String(d.id != null ? d.id : "");
    const keepScroll = duelSetupScrollKey === setupKey ? body.scrollTop : 0;
    duelSetupScrollKey = setupKey;
    body.innerHTML =
      '<div><div class="duel-sec-label">選擇對手</div><div class="duel-opp-grid">' +
      opps.map((o) => '<button type="button" class="duel-choice' + (L.duelPickOpp === o.id ? " active" : "") + '" data-opp="' + esc(o.id) + '"><span class="opp-name">' + esc(o.av) + " " + esc(o.name) + '</span><span class="opp-score">' + o.score + "分</span></button>").join("") +
      '</div></div>' +
      '<div><div class="duel-sec-label">押注分數</div><div class="duel-stake-grid">' +
      [100, 200, 300].map((st) => '<button type="button" class="duel-choice' + (L.duelPickStake === st ? " active" : "") + '" data-stake="' + st + '">' + st + " 分</button>").join("") +
      "</div></div>" +
      '<div><div class="duel-sec-label">題目類別</div><div class="duel-cat-grid">' +
      '<button type="button" class="duel-choice' + (L.duelPickCat == null ? " active" : "") + '" data-dcat="-1">🎲 隨機</button>' +
      duelChoices.map((c) => '<button type="button" class="duel-choice' + (L.duelPickCat === c.code ? " active" : "") + '" data-dcat="' + c.code + '">' + esc(c.label) + "</button>").join("") +
      "</div></div>";
    actions.innerHTML = '<button type="button" class="btn btn-primary btn-lg" id="btn-duel-go">⚔️ 發起單挑！</button>';

    body.querySelectorAll("[data-opp]").forEach((b) => {
      b.addEventListener("click", () => { L.duelPickOpp = b.getAttribute("data-opp"); renderDuelModal(); });
    });
    body.querySelectorAll("[data-stake]").forEach((b) => {
      b.addEventListener("click", () => { L.duelPickStake = Number(b.getAttribute("data-stake")); renderDuelModal(); });
    });
    body.querySelectorAll("[data-dcat]").forEach((b) => {
      b.addEventListener("click", () => {
        const v = Number(b.getAttribute("data-dcat"));
        L.duelPickCat = v < 0 ? null : v;
        renderDuelModal();
      });
    });
    $("btn-duel-go").addEventListener("click", () => {
      sendIntent({ type: "duel_pick", opponentId: L.duelPickOpp, stake: L.duelPickStake, catIdx: L.duelPickCat });
    });
    if (keepScroll > 0 && body.scrollTop !== keepScroll) body.scrollTop = keepScroll;
  } else {
    // duel_bet (5s spectator betting)
    $("duel-badge").textContent = "🎲 場外免費下注（猜中 +80 分）";
    const cName = nameOf(d.challengerId);
    const oName = nameOf(d.opponentId);
    const isDuelist = myId === d.challengerId || myId === d.opponentId;
    const me = rosterP(myId);
    $("duel-title").textContent = cName + " vs " + oName + "（押注 " + d.stake + " 分）";
    $("duel-sub").textContent = isDuelist ? "你是單挑主角！旁觀者正在下注，5 秒後馬上搶答！" : "免費猜誰會贏！猜中 +80 分、猜錯不扣分（搶答中直到勝負揭曉前都能押）";
    const myBet = d.bets && d.bets[myId];
    if (!me || isDuelist) {
      body.innerHTML = '<div class="duel-vs-banner">⚔️ ' + esc(cName) + "  VS  " + esc(oName) + " ⚔️</div>";
      actions.innerHTML = "";
    } else {
      body.innerHTML =
        '<div class="duel-bet-grid">' +
        '<button type="button" class="duel-choice' + (myBet === d.challengerId ? " active" : "") + '" data-bet="' + esc(d.challengerId) + '">押 ' + esc(cName) + " 贏</button>" +
        '<button type="button" class="duel-choice' + (myBet === d.opponentId ? " active" : "") + '" data-bet="' + esc(d.opponentId) + '">押 ' + esc(oName) + " 贏</button>" +
        "</div>";
      actions.innerHTML = myBet ? '<div class="sub center">✅ 已下注：' + esc(nameOf(myBet)) + "</div>" : "";
      body.querySelectorAll("[data-bet]").forEach((b) => {
        b.addEventListener("click", () => {
          sendIntent({ type: "duel_bet", pick: b.getAttribute("data-bet") });
        });
      });
    }
  }  setupDuelScrollHint();
}

function renderBombModal() {
  const modal = $("modal-bomb");
  const b = S.bomb;
  const bombResult = !!(b && (b.phase === "boom" || b.phase === "fizzle" || b.phase === "pass"));
  if (S.phase !== "bomb_relay" || !b || (modalHeld() && !bombResult)) {
    modal.classList.add("hidden");
    clearBombBoomFx();
    if (S.phase === "bomb_relay" && b && modalHeld()) {
      clearTimeout(L.holdTimer);
      L.holdTimer = setTimeout(() => render(), Math.max(120, L.holdModalUntil - Date.now() + 30));
    }
    return;
  }
  modal.classList.remove("hidden");
  if (b.phase === "boom") applyBombBoomFx(b);
  else clearBombBoomFx();
  const qq = QUESTIONS[b.idx];
  const isHolder = b.holderId === myId && b.phase === "tick";
  // v44：安全熄火時 b.pass 已是完成的棒數（12），不再 +1；進行中仍顯示目前這一棒
  $("bomb-pass").textContent = "第 " + (b.phase === "fizzle" ? Math.max(1, b.pass) : b.pass + 1) + " 棒";
  const holderEl = $("bomb-holder");
  holderEl.classList.toggle("mine", isHolder);
  holderEl.classList.toggle("pass", b.phase === "pass");
  if (b.phase === "tick") {
    holderEl.textContent = isHolder ? "💣 炸彈在你手上！快答題傳給下一位！" : ("💣 炸彈在 " + nameOf(b.holderId) + " 手上！");
  } else if (b.phase === "pass") {
    holderEl.textContent = "✅ " + nameOf(b.passerId) + " 答對 +" + (b.sprintBoosted ? 75 : 50) + " 分" + (b.sprintBoosted ? "（🔥×1.5）" : "") + "！💣 炸彈傳給 " + nameOf(b.nextHolderId) + "！";
  } else if (b.phase === "boom") {
    holderEl.textContent = b.blocked
      ? ("🛡️ " + nameOf(b.victimId) + " 用防護罩擋掉了炸彈！")
      : ("💥 BOOM！" + nameOf(b.victimId) + " 炸彈爆炸" + (b.loss > 0 ? " -" + b.loss + " 分！" : "！"));
  } else {
    holderEl.textContent = "🎉 連過 " + BOMB_MAX_PASSES + " 關！炸彈安全熄火，全員 +" + (b.fizzlePts || 50) + " 分！";
  }

  $("bomb-question").textContent = qq[3];
  const bombPackEl = $("bomb-pack");
  if (bombPackEl) {
    const bombPack = funPackOf(qq);
    if (bombPack) {
      bombPackEl.textContent = bombPack.emoji + " " + bombPack.label;
      bombPackEl.classList.remove("hidden");
    } else {
      bombPackEl.textContent = "";
      bombPackEl.classList.add("hidden");
    }
  }
  const bItemsEl = $("bomb-items");
  const me = rosterP(myId);
  const bElim = Array.isArray(b.eliminated) ? b.eliminated : [];
  if (isHolder && me && me.items.includes("fifty_fifty") && !bElim.length) {
    bItemsEl.innerHTML = '<button type="button" class="quiz-item-btn" data-live-item="fifty_fifty">✂️ 刪選項卡</button>';
    bItemsEl.classList.remove("hidden");
    bItemsEl.querySelector("[data-live-item]").addEventListener("click", () => {
      sendIntent({ type: "use_live_item", itemId: "fifty_fifty" });
    });
  } else {
    bItemsEl.innerHTML = "";
    bItemsEl.classList.add("hidden");
  }

  const optsEl = $("bomb-options");
  const revEl = $("bomb-reveal");
  const labels = ["A", "B", "C", "D"];

  if (b.phase === "tick") {
    revEl.className = "quiz-reveal hidden";
    optsEl.innerHTML = [0, 1, 2, 3].map((i) => {
      const elim = bElim.includes(i);
      const text = qq[4 + b.perm[i]];
      return '<button type="button" class="opt-btn' + (elim ? " eliminated" : "") + '" data-bopt="' + i + '"' + ((!isHolder || elim) ? " disabled" : "") + '>' +
        '<span class="opt-k">' + labels[i] + "</span><span>" + esc(text) + "</span></button>";
    }).join("");
    if (isHolder) {
      optsEl.querySelectorAll(".opt-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          sendIntent({ type: "bomb_answer", opt: Number(btn.getAttribute("data-bopt")) });
        });
      });
    }
  } else {
    revEl.classList.remove("hidden");
    optsEl.innerHTML = [0, 1, 2, 3].map((i) => {
      const isRight = b.perm[i] === 0;
      const isWrong = i === b.chosenOpt && !isRight;
      const cls = isRight ? " correct" : (isWrong ? " wrong" : "");
      return '<button type="button" class="opt-btn' + cls + '" disabled>' +
        '<span class="opt-k">' + labels[i] + "</span><span>" + esc(qq[4 + b.perm[i]]) + "</span></button>";
    }).join("");
    if (b.phase === "pass") {
      revEl.className = "quiz-reveal bomb-result bomb-result-pass";
      revEl.innerHTML = '<div class="bomb-result-main">✅ ' + esc(nameOf(b.passerId)) + " 答對 +" + (b.sprintBoosted ? 75 : 50) + " 分" + (b.sprintBoosted ? "（🔥×1.5）" : "") + "！💣 炸彈傳給 " + esc(nameOf(b.nextHolderId)) + "！</div>";
    } else if (b.phase === "boom") {
      const vn = esc(nameOf(b.victimId));
      const why = b.reason === "timeout" ? "超時" : "答錯";
      const before = typeof b.beforeScore === "number" ? b.beforeScore : null;
      const after = typeof b.afterScore === "number" ? b.afterScore : null;
      let msg;
      if (b.blocked) {
        msg = "🛡️ " + vn + " 的防護罩擋掉了炸彈！（未扣分）";
      } else if (b.loss > 0) {
        msg = "💥 BOOM！" + vn + " " + why + "炸彈爆炸，扣 " + b.loss + " 分！" +
          (before !== null && after !== null ? "（" + before + " → " + after + "）" : "");
      } else {
        msg = "💥 BOOM！" + vn + " " + why + "炸彈爆炸！（原本 0 分，不扣成負分）";
      }
      revEl.className = "quiz-reveal bomb-result " + (b.blocked ? "bomb-result-shield" : "bomb-result-boom");
      revEl.innerHTML = '<div class="bomb-result-main">' + msg + '</div><div class="rev-main bomb-result-ans">正解：' + esc(qq[4]) + "</div>";
    } else {
      revEl.className = "quiz-reveal";
      revEl.innerHTML = '<div class="rev-main">正解：' + esc(qq[4]) + "</div>";
    }
  }
}

/* ---------- v13: 信任大考驗 Modal ---------- */
function renderTrustModal() {
  const modal = $("modal-trust");
  const t = S.trust;
  const isTrustPhase = !!(t && String(S.phase).indexOf("trust_") === 0);
  if (!isTrustPhase || modalHeld()) {
    modal.classList.add("hidden");
    if (isTrustPhase && modalHeld()) {
      clearTimeout(L.holdTimer);
      L.holdTimer = setTimeout(() => render(), Math.max(120, L.holdModalUntil - Date.now() + 30));
    }
    return;
  }
  modal.classList.remove("hidden");
  const rem = Math.max(0, L.deadline - Date.now());
  $("trust-timer-num").textContent = String(Math.ceil(rem / 1000));
  $("trust-timer-fill").style.width = (L.dur > 0 ? Math.min(100, (rem / L.dur) * 100) : 0) + "%";
  const body = $("trust-body");
  const actions = $("trust-actions");
  const optsEl = $("trust-options");
  const revEl = $("trust-reveal");
  const qEl = $("trust-question");
  const catEl = $("trust-cat");
  const stEl = $("trust-status");
  const itemsEl = $("trust-items");
  const landerName = nameOf(t.landerId);
  const partnerName = nameOf(t.partnerId);
  const me = rosterP(myId);
  const iAmMember = isTrustMember(myId);

  qEl.classList.add("hidden");
  catEl.classList.add("hidden");
  stEl.classList.add("hidden");
  itemsEl.classList.add("hidden");
  optsEl.classList.add("hidden");
  revEl.classList.add("hidden");
  body.innerHTML = "";
  actions.innerHTML = "";

  if (S.phase === "trust_pick") {
    $("trust-badge").textContent = "🤝 信任大考驗";
    const isLander = t.landerId === myId;
    if (!isLander) {
      $("trust-title").textContent = landerName + " 正在挑選合作隊友…";
      $("trust-sub").textContent = "稍候開始合作答題！";
      body.innerHTML = '<div class="trust-wait">🤝 等待 ' + esc(landerName) + " 選擇隊友</div>";
      return;
    }
    const opps = S.roster.filter((r) => r.id !== myId);
    if (!opps.some((o) => o.id === L.trustPickPartner)) L.trustPickPartner = opps[0] ? opps[0].id : null;
    $("trust-title").textContent = "選擇一位合作隊友！";
    $("trust-sub").textContent = "兩人同時答同一題；至少一人答對就能進入平分／獨吞";
    body.innerHTML = '<div class="trust-partner-grid">' +
      opps.map((o) => '<button type="button" class="trust-partner-btn' + (L.trustPickPartner === o.id ? " active" : "") + '" data-partner="' + esc(o.id) + '">' +
        '<span class="opp-name">' + esc(o.av) + " " + esc(o.name) + '</span><span class="opp-score">' + o.score + "分</span></button>").join("") +
      "</div>";
    actions.innerHTML = '<button type="button" class="btn btn-primary btn-lg" id="btn-trust-go">🤝 組成合作！</button>';
    body.querySelectorAll("[data-partner]").forEach((b) => {
      b.addEventListener("click", () => { L.trustPickPartner = b.getAttribute("data-partner"); renderTrustModal(); });
    });
    $("btn-trust-go").addEventListener("click", () => {
      sendIntent({ type: "trust_pick", partnerId: L.trustPickPartner });
    });
    return;
  }

  const qq = QUESTIONS[t.idx];
  if (S.phase === "trust_quiz" || S.phase === "trust_quiz_reveal") {
    $("trust-badge").textContent = "🤝 合作答題";
    $("trust-title").textContent = landerName + " ＋ " + partnerName;
    $("trust-sub").textContent = S.phase === "trust_quiz"
      ? "兩人同時作答同一題，答案互相保密直到揭曉"
      : (t.skipSplit ? "兩人都答錯，直接跳過平分／獨吞！" : ("共享獎金池 " + t.prizePool + " 分"));
    if (qq) {
      const cat = CATS[qq[0]];
      catEl.innerHTML = quizCatHtml(qq, t.forcedNote);
      catEl.classList.remove("hidden");
      qEl.textContent = qq[3];
      qEl.classList.remove("hidden");
    }
    stEl.classList.remove("hidden");
    const labels = ["A", "B", "C", "D"];
    const myAns = t.answers ? t.answers[myId] : null;
    const myElim = (t.eliminated && t.eliminated[myId]) || [];

    if (S.phase === "trust_quiz") {
      if (!me) stEl.textContent = "👀 觀戰中：" + landerName + " 與 " + partnerName + " 正在同時作答…";
      else if (!iAmMember) stEl.textContent = "👀 " + landerName + " 與 " + partnerName + " 正在同時作答…";
      else if (myAns != null) stEl.textContent = "✅ 已送出答案，等待隊友作答…";
      else stEl.textContent = "🔥 輪到你作答！選好答案就送出！";

      if (iAmMember && me && me.items.includes("fifty_fifty") && myAns == null && !myElim.length) {
        itemsEl.innerHTML = '<button type="button" class="quiz-item-btn" data-live-item="fifty_fifty">✂️ 刪選項卡</button>';
        itemsEl.classList.remove("hidden");
        itemsEl.querySelector("[data-live-item]").addEventListener("click", () => {
          sendIntent({ type: "use_live_item", itemId: "fifty_fifty" });
        });
      }

      if (qq) {
        optsEl.classList.remove("hidden");
        const canAnswer = iAmMember && myAns == null;
        optsEl.innerHTML = [0, 1, 2, 3].map((i) => {
          const elim = myElim.includes(i);
          return '<button type="button" class="opt-btn' + (elim ? " eliminated" : "") + '" data-topt="' + i + '"' +
            ((!canAnswer || elim) ? " disabled" : "") + '>' +
            '<span class="opt-k">' + labels[i] + "</span><span>" + esc(qq[4 + t.perm[i]]) + "</span></button>";
        }).join("");
        if (canAnswer) {
          optsEl.querySelectorAll(".opt-btn").forEach((btn) => {
            btn.addEventListener("click", () => {
              sendIntent({ type: "trust_answer", opt: Number(btn.getAttribute("data-topt")) });
            });
          });
        }
      }
      const waiting = [t.landerId, t.partnerId].map((pid) =>
        esc(nameOf(pid)) + (t.answers && t.answers[pid] != null ? " ✅已作答" : " ⏳作答中")
      ).join("　");
      body.innerHTML = '<div class="trust-wait">' + waiting + "</div>";
      return;
    }

    // quiz reveal
    if (qq) {
      optsEl.classList.remove("hidden");
      optsEl.innerHTML = [0, 1, 2, 3].map((i) => {
        const isRight = t.perm[i] === 0;
        return '<button type="button" class="opt-btn' + (isRight ? " correct" : "") + '" disabled>' +
          '<span class="opt-k">' + labels[i] + "</span><span>" + esc(qq[4 + t.perm[i]]) + "</span></button>";
      }).join("");
    }
    const resultLine = [t.landerId, t.partnerId].map((pid) => {
      const r = t.results && t.results[pid];
      const tag = r === "right" ? "✅ 答對" : (r === "timeout" ? "⏰ 超時" : "❌ 答錯");
      return esc(nameOf(pid)) + " " + tag;
    }).join("　");
    stEl.textContent = resultLine;
    revEl.classList.remove("hidden");
    if (t.skipSplit) {
      revEl.innerHTML = '<div class="trust-outcome skip">兩人都答錯，直接跳過平分／獨吞！</div>' +
        (qq ? '<div class="rev-main">正解：' + esc(qq[4]) + "</div>" : "");
    } else {
      revEl.innerHTML = '<div class="trust-prize">共享獎金池 ' + t.prizePool + " 分</div>" +
        (qq ? '<div class="rev-main">正解：' + esc(qq[4]) + "</div>" : "");
    }
    return;
  }

  if (S.phase === "trust_split") {
    $("trust-badge").textContent = "🤫 平分／獨吞";
    $("trust-title").textContent = "秘密選擇：平分還是獨吞？";
    $("trust-sub").textContent = "獎金池 " + t.prizePool + " 分 · 超時預設平分";
    if (!iAmMember) {
      body.innerHTML = '<div class="trust-wait">' + esc(landerName) + " 與 " + esc(partnerName) + " 正在秘密選擇平分或獨吞…</div>";
      return;
    }
    const already = !!(t.picked && t.picked[myId]);
    if (already) {
      const mine = L.trustMyChoice === "steal" ? "😈 獨吞" : "🤝 平分";
      body.innerHTML = '<div class="trust-wait">你已選擇 ' + mine + "，等待對方決定…</div>";
      return;
    }
    body.innerHTML =
      '<div class="trust-prize">共享獎金池 ' + t.prizePool + " 分</div>" +
      '<div class="trust-choice-grid">' +
      '<button type="button" class="trust-choice-btn split" data-trust-choice="split">🤝 平分</button>' +
      '<button type="button" class="trust-choice-btn steal" data-trust-choice="steal">😈 獨吞</button>' +
      "</div>";
    body.querySelectorAll("[data-trust-choice]").forEach((b) => {
      b.addEventListener("click", () => {
        L.trustMyChoice = b.getAttribute("data-trust-choice");
        sendIntent({ type: "trust_choice", choice: L.trustMyChoice });
      });
    });
    return;
  }

  // trust_reveal
  $("trust-badge").textContent = "🤝 揭曉結果";
  $("trust-title").textContent = landerName + " 與 " + partnerName;
  $("trust-sub").textContent = "同時公開雙方選擇";
  const cards = [t.landerId, t.partnerId].map((pid) => {
    const ch = t.choices && t.choices[pid];
    const pick = ch === "steal" ? "😈 獨吞" : "🤝 平分";
    const pts = (t.payouts && t.payouts[pid]) || 0;
    return '<div class="trust-reveal-card"><div class="tr-name">' + esc(nameOf(pid)) + '</div><div class="tr-pick">' + pick +
      '</div><div class="tr-pts">+' + pts + " 分</div></div>";
  }).join("");
  let outcomeHtml = "";
  if (t.outcome === "both_split") outcomeHtml = '<div class="trust-outcome split">🎉 兩人都選平分！獎金池一人一半！</div>';
  else if (t.outcome === "both_steal") outcomeHtml = '<div class="trust-outcome bust">💥 兩人都想獨吞！貪婪翻車，雙方都拿 0 分！</div>';
  else {
    const stealer = t.choices && t.choices[t.landerId] === "steal" ? t.landerId : t.partnerId;
    const splitter = stealer === t.landerId ? t.partnerId : t.landerId;
    outcomeHtml = '<div class="trust-outcome betray">😈 ' + esc(nameOf(stealer)) + " 背叛了 " + esc(nameOf(splitter)) + "！獨吞全部 " + Math.max((t.payouts && t.payouts[t.landerId]) || 0, (t.payouts && t.payouts[t.partnerId]) || 0) + " 分" + (t.sprintBoosted ? "（🔥×1.5）" : "") + "！</div>";
  }
  body.innerHTML = '<div class="trust-reveal-grid">' + cards + "</div>" + outcomeHtml;
}

/* ---------- v11: 個人獨享自選類別 Modal ---------- */
function renderCatPickModal() {
  const modal = $("modal-catpick");
  const cp = S.catPick;
  if (S.phase !== "cat_pick" || !cp || modalHeld()) {
    modal.classList.add("hidden");
    if (S.phase === "cat_pick" && cp && modalHeld()) {
      clearTimeout(L.holdTimer);
      L.holdTimer = setTimeout(() => render(), Math.max(120, L.holdModalUntil - Date.now() + 30));
    }
    return;
  }
  modal.classList.remove("hidden");
  const isPicker = cp.playerId === myId;
  const body = $("catpick-body");
  if (!isPicker) {
    $("catpick-title").textContent = nameOf(cp.playerId) + " 正在挑選獨享題目類別…";
    $("catpick-sub").textContent = categoryBankSubtitle(quizModeOf()) + " · 稍候馬上開始作答！";
    body.innerHTML = "";
    return;
  }
  const mode = quizModeOf();
  $("catpick-title").textContent = "選擇你最拿手的題目類別！";
  $("catpick-sub").textContent = categoryBankSubtitle(mode) + " · 6 秒內未選將自動隨機出題";
  const choices = categoryPickChoices(mode);
  let html = "";
  if (mode === "mix") html += '<div class="catpick-section">經典 9 大類</div>';
  choices.forEach((c, i) => {
    if (mode === "mix" && c.group === "fun" && (i === 0 || choices[i - 1].group !== "fun")) {
      html += '<div class="catpick-section">台灣趣味分類</div>';
    }
    html += '<button type="button" class="catpick-btn" data-cat="' + c.code + '" data-group="' + c.group + '">' + esc(c.label) + "</button>";
  });
  html += '<button type="button" class="catpick-btn random" data-cat="-1">🎲 隨機出題</button>';
  body.innerHTML = html;
  body.querySelectorAll("[data-cat]").forEach((b) => {
    b.addEventListener("click", () => {
      const v = Number(b.getAttribute("data-cat"));
      sendIntent({ type: "cat_pick", catIdx: v < 0 ? null : v });
    });
  });
}


/* ---------- v45: 猴子【盪來盪去】選步 Modal ---------- */
function renderMonkeyModal() {
  const modal = $("modal-monkey");
  if (!modal) return;
  const mp = S.monkeyPick;
  if (S.phase !== "monkey_pick" || !mp || modalHeld()) {
    modal.classList.add("hidden");
    return;
  }
  modal.classList.remove("hidden");
  const isPicker = mp.playerId === myId;
  const body = $("monkey-body");
  if (!isPicker) {
    $("monkey-title").textContent = nameOf(mp.playerId) + " 擲出 " + mp.dice + " 點，正在發動【盪來盪去】…";
    $("monkey-sub").textContent = "剩餘 " + mp.usesLeft + "/" + MONKEY_MAX_USES + " 次 · 等待選擇步數";
    body.innerHTML = "";
    return;
  }
  $("monkey-title").textContent = "你擲出了 " + mp.dice + " 點！要調整步數嗎？";
  $("monkey-sub").textContent = "剩餘可用次數：" + mp.usesLeft + "/" + MONKEY_MAX_USES + " 次（照走不消耗次數，5 秒未選自動照走）";
  const N = TILES.length;
  const opts = [
    { delta: -1, label: "⬅️ 少走 1 格（走 " + Math.max(0, mp.dice - 1) + " 格）", disabled: mp.dice <= 1, cls: "" },
    { delta: 0,  label: "🎯 照走（走 " + mp.dice + " 格，不耗次數）", disabled: false, cls: " keep" },
    { delta: 1,  label: "➡️ 多走 1 格（走 " + (mp.dice + 1) + " 格）", disabled: false, cls: "" }
  ];
  body.innerHTML = opts.map((o) => {
    const dest = (mp.from + mp.dice + o.delta + N) % N;
    const tile = TILES[dest];
    const tLabel = o.disabled ? "不可用" : ("#" + dest + " " + (tile ? (tile.icon + tile.short) : ""));
    return '<button type="button" class="monkey-btn' + o.cls + '" data-mdelta="' + o.delta + '"' + (o.disabled ? " disabled" : "") + '>' +
      '<span>' + esc(o.label) + '</span><span class="mb-tile">' + esc(tLabel) + '</span></button>';
  }).join("");
  body.querySelectorAll("[data-mdelta]:not(:disabled)").forEach((btn) => {
    btn.addEventListener("click", () => {
      const delta = Number(btn.getAttribute("data-mdelta"));
      sendIntent({ type: "monkey_pick", delta });
    });
  });
}

/* ---------- v11: 即時防護罩反制 Modal ---------- */
function renderCounterModal() {
  const modal = $("modal-counter");
  const c = S.counter;
  if (S.phase !== "shield_counter" || !c || c.targetId !== myId) {
    modal.classList.add("hidden");
    return;
  }
  modal.classList.remove("hidden");
  $("counter-icon").textContent = c.itemIcon || "🛡️";
  $("counter-title").textContent = "🛡️ " + nameOf(c.attackerId) + " 對你使用了【" + c.itemName + "】！";
  const extra = c.itemId === "assign_cat" && validCategoryPickForMode(c.val) != null
    ? "（指定下一題必考【" + categoryPickLabel(c.val) + "】）"
    : "";
  $("counter-desc").textContent = "要立刻消耗手上的【🛡️ 防護罩】擋掉嗎？" + extra;
}

/* ---------- v11: 觀戰起鬨貼紙 ---------- */
function isSpectatingActiveQuiz() {
  if (!S || S.status !== "playing" || modalHeld()) return false;
  if (S.phase === "quiz" && S.q && S.q.phase !== "reveal") {
    if (S.q.mode === "SOLO") return S.q.answering !== myId;
    if (S.q.mode === "DUEL" && S.q.duel) return myId !== S.q.duel.challengerId && myId !== S.q.duel.opponentId;
    return false;
  }
  if (S.phase === "bomb_relay" && S.bomb && S.bomb.phase === "tick") {
    return S.bomb.holderId !== myId;
  }
  if (S.phase === "trust_quiz" && S.trust) {
    return myId !== S.trust.landerId && myId !== S.trust.partnerId;
  }
  return false;
}

function renderHeckleBar() {
  const bar = $("heckle-bar");
  if (!bar) return;
  bar.classList.toggle("hidden", !isSpectatingActiveQuiz());
}

function sendHeckle(heckleId) {
  if (!R || !R.ch || !S || S.status !== "playing") return false;
  if (!HECKLE_BY_ID[heckleId]) return false;
  const now = Date.now();
  if (now - L.lastHeckleAt < HECKLE_COOLDOWN_MS) {
    toast("起鬨冷卻中，稍等一下再丟！");
    return false;
  }
  L.lastHeckleAt = now;
  const bar = $("heckle-bar");
  if (bar) {
    bar.classList.add("cooling");
    setTimeout(() => bar.classList.remove("cooling"), HECKLE_COOLDOWN_MS);
  }
  spawnHeckleFx(myId, heckleId);
  window.QM_SFX.heckle(heckleId);
  R.ch.send({ type: "broadcast", event: "heckle", payload: { from: myId, heckleId } });
  return true;
}

function onRemoteHeckle(payload) {
  if (!payload || !payload.from || !HECKLE_BY_ID[payload.heckleId]) return;
  const now = Date.now();
  if (now - (L.heckleCooldowns[payload.from] || 0) < 2000) return;
  L.heckleCooldowns[payload.from] = now;
  spawnHeckleFx(payload.from, payload.heckleId);
  window.QM_SFX.heckle(payload.heckleId);
}

function spawnHeckleFx(playerId, heckleId) {
  const hk = HECKLE_BY_ID[heckleId];
  if (!hk) return;
  const stage = $("heckle-stage");
  const toastWrap = $("heckle-toast-wrap");
  if (stage) {
    const isNarrow = window.innerWidth <= 640;
    const lanes = isNarrow ? ["lane-top-lr", "lane-top-rl"] : ["lane-top-lr", "lane-top-rl", "lane-left", "lane-right"];
    const lane = lanes[Math.floor(Math.random() * lanes.length)];
    const el = document.createElement("div");
    el.className = "heckle-fly " + lane;
    el.dataset.heckle = heckleId;
    el.textContent = hk.icon;
    stage.appendChild(el);
    setTimeout(() => el.remove(), 1950);
  }
  if (toastWrap) {
    const t = document.createElement("div");
    t.className = "heckle-toast";
    t.textContent = hk.icon + " " + nameOf(playerId) + " " + hk.text;
    toastWrap.appendChild(t);
    while (toastWrap.children.length > 2) toastWrap.removeChild(toastWrap.firstElementChild);
    setTimeout(() => {
      t.classList.add("fade");
      setTimeout(() => t.remove(), 320);
    }, 2000);
  }
}

/* v10: 炸彈爆炸的畫面特效（閃光 + 震動 + 大字 BOOM），同一輪爆炸只播一次 */
let bombFxKey = "";
function applyBombBoomFx(b) {
  const modal = $("modal-bomb");
  const card = $("bomb-card");
  const key = b.seq + ":boom";
  let badge = $("bomb-boom-badge");
  if (!badge) {
    badge = document.createElement("div");
    badge.id = "bomb-boom-badge";
    badge.className = "bomb-boom-badge";
    card.appendChild(badge);
  }
  badge.textContent = b.blocked ? "🛡️ 擋住了！" : "💥 BOOM!";
  badge.classList.toggle("shield", !!b.blocked);
  badge.classList.remove("hidden");
  card.classList.add("bomb-boom-fx");
  card.classList.toggle("bomb-boom-shield", !!b.blocked);
  modal.classList.add("bomb-boom-flash");
  modal.classList.toggle("shield", !!b.blocked);
  if (bombFxKey !== key) {
    bombFxKey = key;
    // 重新觸發動畫
    [card, badge, modal].forEach((el) => {
      el.classList.remove("bomb-fx-run");
      void el.offsetWidth;
      el.classList.add("bomb-fx-run");
    });
  }
}
function clearBombBoomFx() {
  const modal = $("modal-bomb");
  const card = $("bomb-card");
  if (card) {
    card.classList.remove("bomb-boom-fx", "bomb-boom-shield", "bomb-fx-run");
    const badge = $("bomb-boom-badge");
    if (badge) badge.classList.add("hidden");
  }
  if (modal) modal.classList.remove("bomb-boom-flash", "shield", "bomb-fx-run");
}

/* ---------- Feature C1: 一鍵表情嗆聲 ---------- */
function initEmoteUI() {
  const pop = $("emote-popover");
  if (!pop || pop.dataset.init) return;
  pop.dataset.init = "1";
  pop.innerHTML = EMOTES.map((e) =>
    '<button type="button" class="emote-btn" data-em="' + e.id + '">' + e.icon + " " + esc(e.text) + "</button>"
  ).join("");
  // v36：自訂訊息
  const customBtn = document.createElement("button");
  customBtn.type = "button";
  customBtn.className = "emote-btn emote-custom-btn";
  customBtn.id = "btn-emote-custom";
  customBtn.textContent = "⌨️ 自訂訊息";
  pop.appendChild(customBtn);
  const row = document.createElement("div");
  row.className = "emote-custom-row hidden";
  row.id = "emote-custom-row";
  const input = document.createElement("input");
  input.type = "text";
  input.id = "emote-custom-input";
  input.className = "emote-custom-input";
  input.maxLength = CUSTOM_CHAT_MAX;
  input.placeholder = "輸入想說的話…";
  input.autocomplete = "off";
  input.setAttribute("enterkeyhint", "send");
  input.setAttribute("aria-label", "自訂訊息");
  const sendBtn = document.createElement("button");
  sendBtn.type = "button";
  sendBtn.id = "btn-emote-custom-send";
  sendBtn.className = "emote-custom-send";
  sendBtn.textContent = "送出";
  row.appendChild(input);
  row.appendChild(sendBtn);
  pop.appendChild(row);
  const submitCustom = () => {
    if (sendCustomChat(input.value)) {
      input.value = "";
      row.classList.add("hidden");
      pop.classList.add("hidden");
    }
  };
  customBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    row.classList.toggle("hidden");
    if (!row.classList.contains("hidden")) setTimeout(() => input.focus(), 30);
  });
  sendBtn.addEventListener("click", submitCustom);
  input.addEventListener("keydown", (e) => {
    e.stopPropagation();
    if (e.key === "Enter" && !e.isComposing) { e.preventDefault(); submitCustom(); }
  });
  pop.querySelectorAll(".emote-btn[data-em]").forEach((btn) => {
    btn.addEventListener("click", () => {
      sendEmote(btn.getAttribute("data-em"));
      pop.classList.add("hidden");
    });
  });
  $("btn-emote-toggle").addEventListener("click", () => {
    pop.classList.toggle("hidden");
    if (pop.classList.contains("hidden")) row.classList.add("hidden");
  });
}

const CUSTOM_CHAT_MAX = 48;
function cleanCustomChat(text) {
  return String(text == null ? "" : text).replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, CUSTOM_CHAT_MAX);
}

function sendCustomChat(text) {
  const msg = cleanCustomChat(text);
  if (!msg) { toast("先輸入想說的話再送出喔！"); return false; }
  if (!R || !R.ch || !S || S.status !== "playing") return false;
  const now = Date.now();
  if (now - L.lastEmoteAt < EMOTE_COOLDOWN_MS) {
    toast("訊息冷卻中，稍等一下再發！");
    return false;
  }
  L.lastEmoteAt = now;
  const fab = $("btn-emote-toggle");
  if (fab) {
    fab.classList.add("cooling");
    setTimeout(() => fab.classList.remove("cooling"), EMOTE_COOLDOWN_MS);
  }
  spawnEmoteBubble(myId, null, msg);
  pushEmoteFeed(myId, null, msg);
  if (window.QM_SFX.emote) window.QM_SFX.emote();
  R.ch.send({ type: "broadcast", event: "chat", payload: { from: myId, text: msg } });
  return true;
}

function onRemoteChat(payload) {
  if (!payload || !payload.from || typeof payload.text !== "string") return;
  const msg = cleanCustomChat(payload.text);
  if (!msg) return;
  if (!rosterP(payload.from)) return;
  const now = Date.now();
  if (now - (L.emoteCooldowns[payload.from] || 0) < 1800) return;
  L.emoteCooldowns[payload.from] = now;
  spawnEmoteBubble(payload.from, null, msg);
  pushEmoteFeed(payload.from, null, msg);
  if (window.QM_SFX.emote) window.QM_SFX.emote();
}

function sendEmote(emoteId) {
  if (!R || !R.ch || !S || S.status !== "playing") return false;
  if (!EMOTE_BY_ID[emoteId]) return false;
  const now = Date.now();
  if (now - L.lastEmoteAt < EMOTE_COOLDOWN_MS) {
    toast("表情冷卻中，稍等一下再發！");
    return false;
  }
  L.lastEmoteAt = now;
  const fab = $("btn-emote-toggle");
  if (fab) {
    fab.classList.add("cooling");
    setTimeout(() => fab.classList.remove("cooling"), EMOTE_COOLDOWN_MS);
  }
  spawnEmoteBubble(myId, emoteId);
  pushEmoteFeed(myId, emoteId);
  window.QM_SFX.emote(emoteId);
  R.ch.send({ type: "broadcast", event: "emote", payload: { from: myId, emoteId } });
  return true;
}

function onRemoteEmote(payload) {
  if (!payload || !payload.from || !EMOTE_BY_ID[payload.emoteId]) return;
  const now = Date.now();
  if (now - (L.emoteCooldowns[payload.from] || 0) < 1800) return;
  L.emoteCooldowns[payload.from] = now;
  spawnEmoteBubble(payload.from, payload.emoteId);
  pushEmoteFeed(payload.from, payload.emoteId);
  window.QM_SFX.emote(payload.emoteId);
}

/* v10: 左上角表情訊息列（約 3.2 秒後淡出；不限制同時顯示則數） */
function pushEmoteFeed(playerId, emoteId, customText) {
  const em = customText ? { icon: "💬", text: customText } : EMOTE_BY_ID[emoteId];
  if (!em) return;
  let feed = document.getElementById("emote-feed");
  if (!feed) {
    feed = document.createElement("div");
    feed.id = "emote-feed";
    feed.className = "emote-feed";
    feed.setAttribute("aria-live", "polite");
    ($("hud-players")?.parentElement || $("scr-game")).appendChild(feed);
  }
  const p = rosterP(playerId);
  const item = document.createElement("div");
  item.className = "emote-feed-item";
  item.dataset.pid = playerId;
  if (p && p.colorHex) item.style.setProperty("--pc", p.colorHex);
  if (customText) {
    const who = document.createElement("span");
    who.className = "ef-who";
    who.textContent = (p ? p.av : "") + " " + (p ? p.name : nameOf(playerId)) + "：";
    const ms = document.createElement("span");
    ms.className = "ef-msg";
    ms.textContent = em.icon + " " + customText;
    item.appendChild(who);
    item.appendChild(ms);
    item.classList.add("emote-feed-custom");
  } else {
    item.innerHTML = '<span class="ef-who">' + esc(p ? p.av : "") + " " + esc(p ? p.name : nameOf(playerId)) + '：</span><span class="ef-msg">' + em.icon + " " + esc(em.text) + "</span>";
  }
  feed.appendChild(item);
  setTimeout(() => {
    item.classList.add("fade");
    setTimeout(() => item.remove(), 380);
  }, 3200);
}

function spawnEmoteBubble(playerId, emoteId, customText) {
  const layer = $("emote-layer");
  const em = customText ? { icon: "💬", text: customText } : EMOTE_BY_ID[emoteId];
  if (!layer || !em) return;
  const prev = L.activeEmotes.get(playerId);
  if (prev) {
    clearTimeout(prev.timer);
    prev.el.remove();
  }
  const el = document.createElement("div");
  el.className = "emote-bubble";
  el.dataset.pid = playerId;
  el.dataset.emote = customText ? "custom" : emoteId;
  if (customText) el.classList.add("emote-bubble-custom");
  if (customText) {
    // v36：自訂訊息一律用 textContent，任何 HTML 都只會當純文字顯示
    const ms = document.createElement("span");
    ms.textContent = em.icon + " " + customText;
    const ws = document.createElement("span");
    ws.className = "eb-who";
    ws.textContent = nameOf(playerId);
    el.appendChild(ms);
    el.appendChild(ws);
  } else {
    el.innerHTML = '<span>' + em.icon + " " + esc(em.text) + '</span><span class="eb-who">' + esc(nameOf(playerId)) + "</span>";
  }
  layer.appendChild(el);
  const timer = setTimeout(() => {
    el.remove();
    L.activeEmotes.delete(playerId);
  }, 2400);
  L.activeEmotes.set(playerId, { el, timer });
  positionEmoteBubbles();
  if (!L.emoteRaf) {
    const step = () => {
      if (!L.activeEmotes.size) { L.emoteRaf = null; return; }
      positionEmoteBubbles();
      L.emoteRaf = requestAnimationFrame(step);
    };
    L.emoteRaf = requestAnimationFrame(step);
  }
}

function positionEmoteBubbles() {
  const layer = $("emote-layer");
  if (!layer) return;
  const w = layer.clientWidth || window.innerWidth;
  const h = layer.clientHeight || window.innerHeight;
  for (const [pid, item] of L.activeEmotes.entries()) {
    const pt = board3d ? board3d.projectPawnScreen(pid) : null;
    const x = pt && pt.visible ? Math.max(70, Math.min(w - 70, pt.x)) : w * 0.5;
    const y = pt && pt.visible ? Math.max(90, Math.min(h - 110, pt.y)) : h * 0.38;
    item.el.style.left = x + "px";
    item.el.style.top = y + "px";
  }
}

/* ---------- v26 結算頒獎典禮：搞笑稱號 ---------- */
const AWARD_DEFS = [
  { key: "buzz", icon: "⚡", title: "閃電手速王", dir: "min",
    val: (p) => (Number.isFinite(p.fastestBuzzMs) ? p.fastestBuzzMs : null),
    ok: (p) => Number.isFinite(p.fastestBuzzMs) && p.fastestBuzzMs > 0,
    text: (p) => "最快搶答 " + (p.fastestBuzzMs / 1000).toFixed(2) + " 秒" },
  { key: "streak", icon: "🔥", title: "連勝大魔王", dir: "max",
    val: (p) => p.bestStreak || 0, ok: (p) => (p.bestStreak || 0) >= 2,
    text: (p) => "最高連勝 " + (p.bestStreak || 0) + " 題" },
  { key: "wrong", icon: "💀", title: "手比腦快獎", dir: "max",
    val: (p) => p.wrong || 0, ok: (p) => (p.wrong || 0) >= 1,
    text: (p) => "搶答失誤 " + (p.wrong || 0) + " 次" },
  { key: "items", icon: "😈", title: "全場搞事王", dir: "max",
    val: (p) => p.itemsUsed || 0, ok: (p) => (p.itemsUsed || 0) >= 1,
    text: (p) => "狂用道具 " + (p.itemsUsed || 0) + " 次" },
  { key: "mines", icon: "💣", title: "人體掃雷機", dir: "max",
    val: (p) => p.minesHit || 0, ok: (p) => (p.minesHit || 0) >= 1,
    text: (p) => "踩中地雷 " + (p.minesHit || 0) + " 次" },
  { key: "slot", icon: "🎰", title: "起點賭神", dir: "max",
    val: (p) => p.slotNet || 0, ok: (p) => (p.slotNet || 0) >= 150 && (p.slotSpins || 0) >= 1,
    text: (p) => "拉霸淨賺 +" + (p.slotNet || 0).toLocaleString() + " 分" },
  { key: "laps", icon: "🏃", title: "繞圈馬拉松", dir: "max", fallback: true,
    val: (p) => p.laps || 0, ok: (p) => (p.laps || 0) >= 1,
    text: (p) => "繞場 " + (p.laps || 0) + " 圈" }
];

// 回傳最多 4 個本局真實發生的搞笑稱號；每個獎給成績最佳者，同分時優先給還沒拿過獎、名次較後面的人
function computeMatchAwards(sorted) {
  const rankOf = new Map(sorted.map((p, i) => [p.id, i]));
  const count = new Map();
  const result = [];
  const assign = (def) => {
    const cands = sorted.filter(def.ok);
    if (!cands.length) return;
    const vals = cands.map(def.val);
    const best = def.dir === "min" ? Math.min.apply(null, vals) : Math.max.apply(null, vals);
    // 只從「最佳成績（含同分）」的人裡挑：優先還沒拿過獎的人，再優先名次較後面的人
    const bestCands = cands.filter((p) => def.val(p) === best);
    const pool = bestCands.slice().sort((a, b) => {
      const fa = count.get(a.id) || 0, fb = count.get(b.id) || 0;
      return (fa - fb) || (rankOf.get(b.id) - rankOf.get(a.id));
    });
    const win = pool[0];
    count.set(win.id, (count.get(win.id) || 0) + 1);
    result.push({ key: def.key, icon: def.icon, title: def.title, player: win, stat: def.text(win) });
  };
  AWARD_DEFS.filter((d) => !d.fallback).forEach((d) => { if (result.length < 4) assign(d); });
  if (result.length < 3) assign(AWARD_DEFS.find((d) => d.fallback));
  return result;
}

function awardBadgesHtml(list) {
  if (!list || !list.length) return "";
  return '<span class="award-badges">' + list.map((a) =>
    '<span class="award-badge">' + a.icon + " " + esc(a.title) + "</span>").join("") + "</span>";
}

let resConfettiKey = "";
function spawnResultConfetti(key) {
  const box = $("res-confetti");
  if (!box || resConfettiKey === key) return;
  resConfettiKey = key;
  if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    box.innerHTML = "";
    return;
  }
  const colors = ["#ef4444", "#f59e0b", "#22c55e", "#0ea5e9", "#a855f7", "#f472b6", "#fde047"];
  let html = "";
  for (let i = 0; i < 28; i++) {
    const left = (Math.random() * 100).toFixed(1);
    const delay = (Math.random() * 1.2).toFixed(2);
    const dur = (3.2 + Math.random() * 1.8).toFixed(2);
    const drift = Math.round((Math.random() - 0.5) * 120);
    const w = 6 + Math.round(Math.random() * 5);
    const h = Math.round(w * (Math.random() < 0.4 ? 1 : 1.6));
    html += '<i style="left:' + left + "%;background:" + colors[i % colors.length] +
      ";width:" + w + "px;height:" + h + "px;animation-delay:" + delay + "s;animation-duration:" + dur +
      "s;--drift:" + drift + 'px"></i>';
  }
  box.innerHTML = html;
}

function renderResult() {
  const sorted = S.roster.slice().sort((a, b) => b.score - a.score || b.right - a.right);
  const champ = sorted[0];
  $("res-reason").textContent = S.endReason || "本局結束";
  $("res-winner").textContent = champ ? ("冠軍：" + champ.av + " " + champ.name) : "本局結束";
  $("res-sub").textContent = champ ? ("最終得分 " + champ.score.toLocaleString() + " 分 · 繞圈 " + champ.laps + " 次") : "";

  const awards = computeMatchAwards(sorted);
  const byPlayer = new Map();
  awards.forEach((a) => {
    if (!byPlayer.has(a.player.id)) byPlayer.set(a.player.id, []);
    byPlayer.get(a.player.id).push(a);
  });

  // 1. 前三名頒獎台（視覺順序：第 2 名左、第 1 名中、第 3 名右）
  const medals = ["🥇", "🥈", "🥉"];
  const podium = $("res-podium");
  const slots = [];
  if (sorted[1]) slots.push(1);
  if (sorted[0]) slots.push(0);
  if (sorted[2]) slots.push(2);
  podium.classList.toggle("two", sorted.length === 2);
  podium.innerHTML = slots.map((i) => {
    const p = sorted[i];
    return '<div class="podium-slot place-' + (i + 1) + '">' +
      '<div class="podium-medal">' + medals[i] + "</div>" +
      '<div class="podium-av">' + esc(p.av || "") + "</div>" +
      '<div class="podium-name">' + esc(p.name) + "</div>" +
      '<div class="podium-score">' + (p.score || 0).toLocaleString() + "<small> 分</small></div>" +
      '<div class="podium-stat">答對 ' + (p.right || 0) + " 題</div>" +
      awardBadgesHtml(byPlayer.get(p.id)) +
      '<div class="podium-stand"><span>' + (i + 1) + "</span></div>" +
      "</div>";
  }).join("");

  spawnResultConfetti(sorted.map((p) => p.id + ":" + p.score).join("|") + "|" + (S.endReason || ""));

  // 2. 搞笑稱號牆
  const awardsCard = $("res-awards-card");
  awardsCard.classList.toggle("hidden", awards.length === 0);
  $("res-awards").innerHTML = awards.map((a) =>
    '<div class="award-card award-' + a.key + '">' +
      '<div class="award-icon">' + a.icon + "</div>" +
      '<div class="award-body">' +
        '<div class="award-title">' + esc(a.title) + "</div>" +
        '<div class="award-who">' + esc((a.player.av || "") + " " + a.player.name) + "</div>" +
        '<div class="award-stat">' + esc(a.stat) + "</div>" +
      "</div></div>").join("");

  // 3. 第 4 名以後
  const rest = sorted.slice(3);
  $("res-rank-card").classList.toggle("hidden", sorted.length <= 3);
  $("res-rank").innerHTML = rest.map((p, k) => {
    return '<div class="rank-row">' +
      '<div class="rank-medal">#' + (k + 4) + "</div>" +
      '<div class="rank-info"><div class="rank-name">' + esc((p.av || "") + " " + p.name) + awardBadgesHtml(byPlayer.get(p.id)) + "</div>" +
      '<div class="rank-stats">答對 ' + (p.right || 0) + " 題 · 繞圈 " + (p.laps || 0) + " 次 · 道具 " + (p.itemsUsed || 0) + " 次</div></div>" +
      '<div class="rank-score">' + (p.score || 0).toLocaleString() + "</div></div>";
  }).join("");

  $("btn-again").classList.toggle("hidden", !isHost());
  $("again-hint").textContent = isHost() ? "" : "等待房主按「再來一局」…";
}

/* ---------- 道具使用 Modal ---------- */

// v30: 純 90° 倍數精準對齊每一面（1～6），外層 .die3d-tilt 統一負責水平立體視角，絕不歪斜！
const DIE_FACE_ANGLES = {
  1: { x: 0,   y: 0   },
  2: { x: -90, y: 0   },
  3: { x: 0,   y: -90 },
  4: { x: 0,   y: 90  },
  5: { x: 90,  y: 0   },
  6: { x: 0,   y: 180 }
};
const DIE_FACE_ROT = {
  1: "rotateX(0deg) rotateY(0deg) rotateZ(0deg)",
  2: "rotateX(-90deg) rotateY(0deg) rotateZ(0deg)",
  3: "rotateX(0deg) rotateY(-90deg) rotateZ(0deg)",
  4: "rotateX(0deg) rotateY(90deg) rotateZ(0deg)",
  5: "rotateX(90deg) rotateY(0deg) rotateZ(0deg)",
  6: "rotateX(0deg) rotateY(180deg) rotateZ(0deg)"
};
const DIE_PIP_MAP = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8]
};
let dice2AnimRaf = null;
let dice2AnimTimer = null;

function diePipsHtml(n, mini) {
  const on = new Set(DIE_PIP_MAP[n] || []);
  let html = mini ? '<span class="die-mini" data-face="' + n + '">' : '<div class="die-pips">';
  for (let i = 0; i < 9; i++) {
    html += '<span class="pip' + (on.has(i) ? " on" : "") + (n === 1 && i === 4 ? " red" : "") + '"></span>';
  }
  return html + (mini ? "</span>" : "</div>");
}

function die3dHtml(id, face) {
  const slot = id === "die3d-a" ? "a" : "b";
  return '<div class="die3d-slot die-slot-' + slot + '">' +
    '<div class="die-shadow" id="' + id + '-shadow"></div>' +
    '<div class="die-impact-ring" id="' + id + '-ring"></div>' +
    '<div class="die3d-scene" id="' + id + '-scene"><div class="die3d-tilt">' +
      '<div class="die3d" id="' + id + '" data-face="' + face + '" style="transform:' + (DIE_FACE_ROT[face] || DIE_FACE_ROT[1]) + '">' +
        [1, 2, 3, 4, 5, 6].map((n) => '<div class="die-face face-' + n + '">' + diePipsHtml(n, false) + "</div>").join("") +
      "</div>" +
    "</div></div></div>";
}

function setDie3dFace(el, face) {
  if (!el) return;
  el.dataset.face = String(face);
  el.style.transform = DIE_FACE_ROT[face] || DIE_FACE_ROT[1];
}

function latestDice2Roll(mg) {
  if (!mg || !mg.rolls) return null;
  const ids = Object.keys(mg.rolls);
  if (!ids.length) return null;
  if (mg.rolls[myId] && L.dice2ShownMineSeq === mg.seq) {
    return { playerId: myId, roll: mg.rolls[myId] };
  }
  if (mg.rolls[myId]) return { playerId: myId, roll: mg.rolls[myId] };
  const lastId = ids[ids.length - 1];
  return { playerId: lastId, roll: mg.rolls[lastId] };
}

function playDice2Anim(d1, d2) {
  const dieA = $("die3d-a");
  const dieB = $("die3d-b");
  const sceneA = $("die3d-a-scene");
  const sceneB = $("die3d-b-scene");
  const shadowA = $("die3d-a-shadow");
  const shadowB = $("die3d-b-shadow");
  const ringA = $("die3d-a-ring");
  const ringB = $("die3d-b-ring");
  const sumEl = $("dice-sum");
  const stage = $("dice-stage");
  if (!dieA || !dieB) return;
  if (dice2AnimRaf) { cancelAnimationFrame(dice2AnimRaf); dice2AnimRaf = null; }
  clearInterval(dice2AnimTimer);
  dice2AnimTimer = null;

  [sceneA, sceneB, shadowA, shadowB, ringA, ringB].forEach((el) => {
    if (!el) return;
    el.classList.remove("dropping", "landed");
    void el.offsetWidth;
    el.classList.add("dropping");
  });
  dieA.classList.remove("landed");
  dieB.classList.remove("landed");
  dieA.classList.add("rolling");
  dieB.classList.add("rolling");
  if (stage) stage.classList.remove("hot");
  if (sumEl) {
    sumEl.classList.remove("hot");
    sumEl.textContent = "🎲 骰子拋上牌桌彈跳中…";
  }
  window.QM_SFX.dice();
  if (board3d && board3d.animateDicePair) board3d.animateDicePair(d1, d2);

  const TOTAL_MS = 1280;
  const STAGGER_B = 90;
  L.dice2AnimUntil = Date.now() + TOTAL_MS + STAGGER_B + 50;
  const targetA = DIE_FACE_ANGLES[d1] || DIE_FACE_ANGLES[1];
  const targetB = DIE_FACE_ANGLES[d2] || DIE_FACE_ANGLES[1];
  const spinXA = 720, spinYA = 360, spinZA = 360;
  const spinXB = -720, spinYB = 720, spinZB = -360;
  const t0 = performance.now();

  function easeOutCubic(t) { return 1 - Math.pow(1 - t, 3); }
  function applySpin(el, target, sx, sy, sz, p) {
    const e = easeOutCubic(Math.max(0, Math.min(1, p)));
    const rem = 1 - e;
    const rx = target.x + sx * rem;
    const ry = target.y + sy * rem;
    const rz = sz * rem;
    el.style.transform = "rotateX(" + rx.toFixed(1) + "deg) rotateY(" + ry.toFixed(1) + "deg) rotateZ(" + rz.toFixed(1) + "deg)";
  }

  function step(now) {
    const elapsed = now - t0;
    const pA = Math.min(1, elapsed / TOTAL_MS);
    const pB = Math.min(1, Math.max(0, elapsed - STAGGER_B) / TOTAL_MS);
    applySpin(dieA, targetA, spinXA, spinYA, spinZA, pA);
    applySpin(dieB, targetB, spinXB, spinYB, spinZB, pB);
    if (elapsed < TOTAL_MS + STAGGER_B) {
      dice2AnimRaf = requestAnimationFrame(step);
      return;
    }
    dice2AnimRaf = null;
    dieA.classList.remove("rolling");
    dieB.classList.remove("rolling");
    [sceneA, sceneB, shadowA, shadowB, ringA, ringB].forEach((el) => {
      if (!el) return;
      el.classList.remove("dropping");
      el.classList.add("landed");
    });
    setDie3dFace(dieA, d1);
    setDie3dFace(dieB, d2);
    dieA.classList.add("landed");
    dieB.classList.add("landed");
    const sum = d1 + d2;
    const hot = d1 === d2 || sum >= 10;
    if (sumEl) {
      sumEl.textContent = d1 + " + " + d2 + " = " + sum + " 點" + (d1 === d2 ? " · 豹子！" : (sum >= 10 ? " · 高分！" : ""));
      sumEl.classList.toggle("hot", hot);
    }
    if (stage) stage.classList.toggle("hot", hot);
    window.QM_SFX.diceLand();
    L.dice2AnimUntil = 0;
  }
  dice2AnimRaf = requestAnimationFrame(step);
}

function renderMinigameModal() {
  const modal = $("modal-minigame");
  const mg = S && S.mg;
  if (!S || S.phase !== "minigame" || !mg || modalHeld()) {
    modal.classList.add("hidden");
    if (S && S.phase === "minigame" && mg && modalHeld()) {
      clearTimeout(L.holdTimer);
      L.holdTimer = setTimeout(() => render(), Math.max(120, L.holdModalUntil - Date.now() + 30));
    }
    return;
  }
  modal.classList.remove("hidden");
  const badgeEl = $("mg-badge");
  const titleEl = $("mg-title");
  const subEl = $("mg-sub");
  const noticeEl = $("mg-notice");
  const bodyEl = $("mg-body");
  noticeEl.classList.add("hidden");
  noticeEl.textContent = "";

  // v44：6 人以上的小遊戲結算改緊湊排版，8 人名單不會被卡片切掉
  const mgCardEl = $("mg-card");
  const mgIsResult = typeof mg.sub === "string" && mg.sub.endsWith("_result");
  if (mgCardEl) {
    mgCardEl.classList.toggle("mg-many-result", mgIsResult && S.roster.length >= 6);
    mgCardEl.classList.toggle("mg-dice2-result", mg.kind === "dice2" && mg.sub === "dice2_result");
    mgCardEl.classList.toggle("mg-xmas-result", mg.kind === "xmas_grid" && mg.sub === "xmas_result");
  }

  const me = rosterP(myId);

  if (mg.kind === "dice2") {
    badgeEl.textContent = "🎲 兩顆骰子比大小";
    if (mg.sub === "dice2_roll") {
      titleEl.textContent = "全場限時擲兩顆骰子！";
      subEl.textContent = "點數總和最大（2～12 點）獨得 +150 分（平手平分）";
      const myRoll = me ? mg.rolls[myId] : null;
      const stageKey = mg.seq + ":dice2_roll";
      if (bodyEl.dataset.diceKey !== stageKey) {
        bodyEl.dataset.diceKey = stageKey;
        L.lastDice2AnimSeq = 0;
        L.dice2ShownMineSeq = 0;
        bodyEl.innerHTML =
          '<div class="dice-stage" id="dice-stage">' +
            '<div class="dice-stage-label" id="dice-stage-label">骰盅準備中</div>' +
            '<div class="dice-pair">' + die3dHtml("die3d-a", 1) + die3dHtml("die3d-b", 1) + "</div>" +
            '<div class="dice-sum" id="dice-sum">按下按鈕，兩顆骰子一起開滾！</div>' +
          "</div>" +
          '<div id="dice2-actions"></div>' +
          '<div class="mg-chip-list" id="dice2-chips"></div>';
      }
      const actions = $("dice2-actions");
      const chips = $("dice2-chips");
      const label = $("dice-stage-label");
      if (me && !myRoll) {
        actions.innerHTML = '<button type="button" class="btn btn-primary mg-action-big" id="btn-mg-dice2">🎲 擲兩顆骰子！</button>';
        if (label) label.textContent = "輪到你擲骰！";
      } else if (myRoll) {
        actions.innerHTML = '<div class="mg-match-pop">你已擲完，等其他人開骰…</div>';
        if (label) label.textContent = "你的骰面";
      } else {
        actions.innerHTML = '<div class="mg-match-pop">👀 觀戰中，同步觀看擲骰動畫</div>';
        if (label) label.textContent = "全場同步觀戰";
      }
      chips.innerHTML = S.roster.map((r) => {
        const rl = mg.rolls[r.id];
        const faces = rl ? (diePipsHtml(rl.d1, true) + diePipsHtml(rl.d2, true) + " · " + rl.sum) : " · 等待中";
        return '<span class="mg-chip' + (rl ? " done" : "") + '">' + esc(r.av + " " + r.name) + (rl ? " " : "") + faces + "</span>";
      }).join("");
      const btn = $("btn-mg-dice2");
      if (btn) {
        btn.addEventListener("click", () => {
          btn.disabled = true;
          sendIntent({ type: "mg_dice2_roll" });
        });
      }
      const myRollNow = mg.rolls[myId];
      if (myRollNow && L.dice2ShownMineSeq !== mg.seq) {
        L.dice2ShownMineSeq = mg.seq;
        L.lastDice2AnimSeq = mg.rollSeq || 0;
        if (label) label.textContent = "你的骰面";
        playDice2Anim(myRollNow.d1, myRollNow.d2);
      } else if (!myRollNow && (mg.rollSeq || 0) > (L.lastDice2AnimSeq || 0)) {
        L.lastDice2AnimSeq = mg.rollSeq;
        const latest = latestDice2Roll(mg);
        if (latest && latest.roll) {
          if (label) label.textContent = nameOf(latest.playerId) + " 擲骰中";
          playDice2Anim(latest.roll.d1, latest.roll.d2);
        }
      } else if (myRollNow && Date.now() >= (L.dice2AnimUntil || 0)) {
        const dieA = $("die3d-a");
        const dieB = $("die3d-b");
        if (dieA && dieB && !dieA.classList.contains("rolling")) {
          setDie3dFace(dieA, myRollNow.d1);
          setDie3dFace(dieB, myRollNow.d2);
        }
      }
    } else {
      bodyEl.dataset.diceKey = "";
      titleEl.textContent = "🏆 骰子比大小開獎！";
      subEl.textContent = "最高總和 " + (mg.maxSum || 0) + " 點";
      const sorted = S.roster.slice().sort((a, b) => (mg.rolls[b.id]?.sum || 0) - (mg.rolls[a.id]?.sum || 0));
      const winNames = (mg.winners || []).map(nameOf).join("、");
      const featured = (mg.winners && mg.winners[0] && mg.rolls[mg.winners[0]]) || { d1: 1, d2: 1, sum: 2 };
      const hot = featured.d1 === featured.d2 || featured.sum >= 10;
      let html = '<div class="dice-stage' + (hot ? " hot" : "") + '" id="dice-stage">' +
        '<div class="dice-stage-label">最高骰面定格</div>' +
        '<div class="dice-pair">' + die3dHtml("die3d-a", featured.d1) + die3dHtml("die3d-b", featured.d2) + "</div>" +
        '<div class="dice-sum' + (hot ? " hot" : "") + '">' + featured.d1 + " + " + featured.d2 + " = " + featured.sum + " 點</div>" +
      "</div>";
      html += '<div class="mg-winner-banner">🎉 ' + esc(winNames) + " 獲勝！各得 +" + mg.awardEach + " 分</div>";
      html += '<div class="mg-result-list">' + sorted.map((r) => {
        const rl = mg.rolls[r.id] || { d1: 1, d2: 1, sum: 2 };
        const isWin = (mg.winners || []).includes(r.id);
        return '<div class="mg-res-row' + (isWin ? " winner" : "") + '">' +
          '<div class="mg-res-left"><span>' + esc(r.av) + '</span><span class="mg-res-name">' + esc(r.name) + '</span></div>' +
          '<div class="mg-res-right"><span class="mg-res-dice">' + diePipsHtml(rl.d1, true) + diePipsHtml(rl.d2, true) + " = <b>" + rl.sum + "</b></span>" +
          '<span class="mg-delta' + (isWin ? "" : " zero") + '">' + (isWin ? "+" + mg.awardEach : "0") + "</span></div></div>";
      }).join("") + "</div>";
      bodyEl.innerHTML = html;
    }
    return;
  }
  bodyEl.dataset.diceKey = "";

  if (mg.kind === "memory") {
    badgeEl.textContent = "🃏 記憶翻牌接力";
    const matchedPairs = mg.cards.filter((c) => !!c.matchedBy).length / 2;
    const isMyTurn = mg.sub === "mem_turn" && mg.activeId === myId && !mg.mismatchLock;

    if (mg.sub === "mem_peek") {
      titleEl.textContent = "👀 全場記憶時間！記住 10 組圖案位置";
      subEl.textContent = "10 秒後蓋牌並進入 5 秒搶答先手";
    } else if (mg.sub === "mem_buzz") {
      titleEl.textContent = "⚡ 5 秒搶答！搶先手翻牌權";
      subEl.textContent = "最先按下搶答的人立即獲得 15 秒翻牌機會";
    } else if (mg.sub === "mem_ready") {
      titleEl.textContent = "🔄 換人接力翻牌";
      subEl.textContent = "牌面暫時鎖定，準備好就開始！";
      noticeEl.textContent = mg.noticeText || ("🔔 下一位翻牌：" + nameOf(mg.activeId) + "！3 秒緩衝準備中…");
      noticeEl.classList.remove("hidden");
    } else if (mg.sub === "mem_turn") {
      titleEl.textContent = isMyTurn ? "🎯 輪到你翻牌！每配對 +50 分" : ("👀 " + nameOf(mg.activeId) + " 翻牌中…");
      subEl.textContent = "翻對繼續翻，翻錯或 15 秒到就換下一位";
    } else {
      titleEl.textContent = "🏆 記憶翻牌接力結算！";
      subEl.textContent = "全場共配對 " + matchedPairs + " / 10 組";
    }

    if (mg.sub === "mem_result") {
      const sorted = S.roster.slice().sort((a, b) => (mg.scores[b.id] || 0) - (mg.scores[a.id] || 0));
      let html = '<div class="mg-result-list">' + sorted.map((r) => {
        const pts = mg.scores[r.id] || 0;
        const prs = mg.pairs[r.id] || 0;
        return '<div class="mg-res-row' + (pts > 0 ? " winner" : "") + '">' +
          '<div class="mg-res-left"><span>' + esc(r.av) + '</span><span class="mg-res-name">' + esc(r.name) + '</span></div>' +
          '<div class="mg-res-right"><span>配對 ' + prs + ' 組</span><span class="mg-delta' + (pts > 0 ? "" : " zero") + '">' + (pts > 0 ? "+" + pts : "0") + "</span></div></div>";
      }).join("") + "</div>";
      bodyEl.innerHTML = html;
      return;
    }

    let html = '<div class="mg-mem-status"><span>已配對：' + matchedPairs + ' / 10 組</span><span>' +
      (mg.activeId ? ("目前：" + esc(nameOf(mg.activeId)) + "（+" + (mg.scores[mg.activeId] || 0) + " 分）") : "20 張牌") +
      "</span></div>";

    if (mg.sub === "mem_buzz" && me) {
      html += '<button type="button" class="mg-buzz-btn" id="btn-mg-mem-buzz">⚡ 搶先手翻牌！</button>';
    }
    if (mg.lastMatch && mg.sub === "mem_turn") {
      html += '<div class="mg-match-pop">✨ ' + esc(nameOf(mg.lastMatch.playerId)) + " 配對 " + mg.lastMatch.icon + " 成功！+" + (mg.lastMatchPts || 50) + " 分</div>";
    }

    const showAll = mg.sub === "mem_peek";
    html += '<div class="mg-mem-grid" id="mg-mem-grid">' + mg.cards.map((c, idx) => {
      const isOpen = showAll || !!c.matchedBy || (mg.open || []).includes(idx);
      const isMismatch = mg.mismatchLock && (mg.open || []).includes(idx);
      const cls = "mg-card-tile" + (c.matchedBy ? " matched" : (isMismatch ? " face-up mismatch" : (isOpen ? " face-up" : "")));
      const canClick = isMyTurn && !c.matchedBy && !(mg.open || []).includes(idx);
      return '<button type="button" class="' + cls + '" data-mcard="' + idx + '"' + (canClick ? "" : " disabled") + ">" +
        (isOpen ? c.icon : "❓") + "</button>";
    }).join("") + "</div>";

    bodyEl.innerHTML = html;
    const buzzBtn = $("btn-mg-mem-buzz");
    if (buzzBtn) {
      buzzBtn.addEventListener("click", () => {
        buzzBtn.disabled = true;
        sendIntent({ type: "mg_mem_buzz" });
      });
    }
    if (isMyTurn) {
      bodyEl.querySelectorAll("[data-mcard]").forEach((b) => {
        b.addEventListener("click", () => {
          const idx = Number(b.getAttribute("data-mcard"));
          sendIntent({ type: "mg_mem_flip", idx });
        });
      });
    }
    return;
  }

  if (mg.kind === "rps") {
    const rpsRound = mg.round || 1;
    badgeEl.textContent = rpsRound > 1 ? ("✌️ 猜拳加賽 · 第 " + rpsRound + " 輪") : "✌️ 猜拳大亂鬥";
    if (mg.sub === "rps_pick") {
      titleEl.textContent = rpsRound > 1 ? ("第 " + rpsRound + " 輪加賽！5 秒重新出拳！") : "5 秒秘密出拳！";
      subEl.textContent = "不分莊家！全一樣或三拳齊出就重猜，剩兩種拳就分勝負";
      const myPicked = me && (mg.pickedIds || []).includes(myId);
      const myHand = (L.myRpsSeq === mg.seq) ? L.myRpsHand : null;
      let html = '<div class="mg-rps-dealer">✌️ 全場同時出拳，不分莊家！全一樣或三拳齊出就重猜，剩兩種拳就分勝負（贏家 +' + sprintBoost(100) + " 分" + (sprintTag() ? "・" + sprintTag() : "") + "）</div>";
      if (me) {
        html += '<div class="mg-rps-btns">' + RPS_KEYS.map((k) => {
          const m = RPS_META[k];
          const sel = myPicked && myHand === k;
          return '<button type="button" class="mg-rps-btn' + (sel ? " picked" : "") + '" data-rps="' + k + '"' + (myPicked ? " disabled" : "") + ">" +
            '<span class="rps-ic">' + m.icon + '</span><span>' + m.label + "</span></button>";
        }).join("") + "</div>";
      }
      html += '<div class="mg-chip-list">' + S.roster.map((r) => {
        const done = (mg.pickedIds || []).includes(r.id);
        return '<span class="mg-chip' + (done ? " done" : "") + '">' + esc(r.av + " " + r.name) + (done ? " · 已出拳" : " · 思考中") + "</span>";
      }).join("") + "</div>";
      bodyEl.innerHTML = html;
      if (me && !myPicked) {
        bodyEl.querySelectorAll("[data-rps]").forEach((b) => {
          b.addEventListener("click", () => {
            const hand = b.getAttribute("data-rps");
            L.myRpsSeq = mg.seq;
            L.myRpsHand = hand;
            window.QM_SFX.item();
            sendIntent({ type: "mg_rps_pick", hand });
          });
        });
      }
    } else {
      const tieWhy = mg.tieReason === "three" ? "剪刀、石頭、布同時出現" : "全場出一樣";
      const tieMsg = "🤝 " + tieWhy + "，平手！進入第 " + (rpsRound + 1) + " 輪加賽，再猜一次！";
      titleEl.textContent = mg.rematch ? "🤝 平手！馬上再猜一次！" : "🎉 猜拳開牌！";
      subEl.textContent = mg.rematch
        ? tieMsg
        : (mg.winHand && RPS_META[mg.winHand]
          ? ("出" + RPS_META[mg.winHand].label + "的人獲勝，每人 +" + sprintBoost(100) + " 分" + (sprintTag() ? "（" + sprintTag() + "）" : "") + "；輸的人不扣分")
          : "看清楚每個人出什麼、誰贏、加幾分");
      const rematchBanner = mg.rematch
        ? '<div class="mg-winner-banner">' + tieMsg + "</div>"
        : "";
      const html = rematchBanner + '<div class="mg-result-list mg-rps-result-list">' + S.roster.map((r) => {
        const h = RPS_META[mg.hands[r.id]] || RPS_META.rock;
        const res = (mg.results && mg.results[r.id]) || { outcome: "tie", delta: 0 };
        const outcome = res.outcome === "win" ? "win" : (res.outcome === "lose" ? "lose" : "tie");
        const tagText = outcome === "win" ? "🏆 獲勝" : (outcome === "lose" ? "落敗" : "平手");
        const deltaText = (res.delta > 0 ? "+" : "") + (res.delta || 0);
        return '<div class="mg-res-row mg-rps-res' + (outcome === "win" ? " winner" : "") + '">' +
          '<div class="mg-res-left"><span>' + esc(r.av) + '</span><span class="mg-res-name">' + esc(r.name) + "</span></div>" +
          '<div class="mg-rps-hand"><span class="mg-rps-hand-ic">' + h.icon + '</span><span>' + h.label + "</span></div>" +
          '<div class="mg-res-right"><span class="mg-rps-tag ' + outcome + '">' + tagText + '</span><span class="mg-delta' + (res.delta > 0 ? "" : " zero") + '">' + deltaText + "</span></div></div>";
      }).join("") + "</div>";
      bodyEl.innerHTML = html;
    }
    return;
  }

  if (mg.kind === "unique_min") {
    badgeEl.textContent = "🔢 獨一無二最小數";
    const maxNum = mg.maxNum || 5;
    if (mg.sub === "unique_pick") {
      titleEl.textContent = "秘密選一個數字（1～" + maxNum + "）！";
      subEl.textContent = "全場「最小且沒人撞號」的數字獨得 +" + sprintBoost(UNIQUE_MIN_WIN_PTS) + " 分" + (sprintTag() ? "（🔥×1.5）" : "");
      const myPicked = me && (mg.pickedIds || []).includes(myId);
      const myNum = (L.myUniqueSeq === mg.seq) ? L.myUniquePick : null;
      const nums = [];
      for (let n = 1; n <= maxNum; n++) nums.push(n);
      let html = '<div class="mg-rule-pill">🎯 選太小容易撞號，選太大會輸給別人，考驗心理戰！</div>';
      if (me) {
        html += '<div class="mg-unique-grid' + (maxNum === 5 ? " cols-5" : "") + '">' + nums.map((n) => {
          const sel = myPicked && myNum === n;
          return '<button type="button" class="mg-num-btn' + (sel ? " picked" : "") + '" data-unum="' + n + '"' + (myPicked ? " disabled" : "") + ">" + n + "</button>";
        }).join("") + "</div>";
      }
      html += '<div class="mg-chip-list">' + S.roster.map((r) => {
        const done = (mg.pickedIds || []).includes(r.id);
        return '<span class="mg-chip' + (done ? " done" : "") + '">' + esc(r.av + " " + r.name) + (done ? " · 已選" : " · 思考中") + "</span>";
      }).join("") + "</div>";
      bodyEl.innerHTML = html;
      if (me && !myPicked) {
        bodyEl.querySelectorAll("[data-unum]").forEach((b) => {
          b.addEventListener("click", () => {
            const num = Number(b.getAttribute("data-unum"));
            L.myUniqueSeq = mg.seq;
            L.myUniquePick = num;
            window.QM_SFX.item();
            sendIntent({ type: "mg_unique_pick", num });
          });
        });
      }
    } else {
      titleEl.textContent = mg.winnerId ? "🏆 獨一無二最小數揭曉！" : "😂 全員撞號！";
      subEl.textContent = mg.winnerId
        ? nameOf(mg.winnerId) + " 選了【" + mg.winNum + "】獨一無二最小，獲得 +" + mg.award + " 分！"
        : "全員撞號！本回合沒人得分 😂";
      const sorted = S.roster.slice().sort((a, b) => ((mg.picks && mg.picks[a.id]) || 99) - ((mg.picks && mg.picks[b.id]) || 99));
      let html = '<div class="mg-winner-banner">' +
        (mg.winnerId
          ? "🏆 " + esc(nameOf(mg.winnerId)) + " 選【" + mg.winNum + "】獨得 +" + mg.award + " 分" + (mg.sprintBoosted ? " 🔥×1.5" : "")
          : "全員撞號！本回合沒人得分 😂") +
        "</div>";
      html += '<div class="mg-result-list">' + sorted.map((r) => {
        const n = mg.picks && mg.picks[r.id];
        const cnt = (mg.counts && mg.counts[n]) || 0;
        const isWin = r.id === mg.winnerId;
        const isDup = cnt > 1;
        const badgeCls = isWin ? "win" : (isDup ? "dup" : "");
        const tagHtml = isWin
          ? '<span class="mg-tag-pill win">🏆 唯一最小</span>'
          : (isDup ? '<span class="mg-tag-pill dup">💥 撞號淘汰</span>' : '<span class="mg-tag-pill safe">安全偏大</span>');
        const delta = isWin ? mg.award : 0;
        return '<div class="mg-res-row' + (isWin ? " winner" : "") + '">' +
          '<div class="mg-res-left"><span>' + esc(r.av) + '</span><span class="mg-res-name">' + esc(r.name) + "</span></div>" +
          '<div class="mg-res-right"><span class="mg-unique-num-badge ' + badgeCls + '">' + n + "</span>" + tagHtml +
          '<span class="mg-delta' + (delta > 0 ? "" : " zero") + '">' + (delta > 0 ? "+" + delta : "0") + "</span></div></div>";
      }).join("") + "</div>";
      bodyEl.innerHTML = html;
    }
    return;
  }

  if (mg.kind === "most_likely") {
    badgeEl.textContent = "🗳️ 誰最可能？";
    if (mg.sub === "ml_pick") {
      titleEl.textContent = "全場秘密投票！";
      subEl.textContent = "最高票獲焦點獎 +" + (mg.topAward || MOST_LIKELY_TOP_PTS) + "，投中最高票再拿最懂大家獎 +" + (mg.matchAward || MOST_LIKELY_MATCH_PTS) + "（可投自己）";
      const myVoted = me && (mg.votedIds || []).includes(myId);
      const myVote = (L.myMlSeq === mg.seq) ? L.myMlVote : null;
      let html = '<div class="mg-ml-prompt">「' + esc(mg.prompt || "") + '」</div>';
      if (me) {
        html += '<div class="mg-ml-grid">' + S.roster.map((r) => {
          const sel = myVoted && myVote === r.id;
          return '<button type="button" class="mg-ml-btn' + (sel ? " picked" : "") + '" data-mltarget="' + esc(r.id) + '"' + (myVoted ? " disabled" : "") + ">" +
            '<span class="mg-ml-av">' + esc(r.av) + '</span><span class="mg-ml-name">' + esc(r.name) + "</span>" +
            (r.id === myId ? '<span class="mg-ml-self">自己</span>' : "") + "</button>";
        }).join("") + "</div>";
      }
      html += '<div class="mg-chip-list">' + S.roster.map((r) => {
        const done = (mg.votedIds || []).includes(r.id);
        return '<span class="mg-chip' + (done ? " done" : "") + '">' + esc(r.av + " " + r.name) + (done ? " · 已投票" : " · 思考中") + "</span>";
      }).join("") + "</div>";
      bodyEl.innerHTML = html;
      if (me && !myVoted) {
        bodyEl.querySelectorAll("[data-mltarget]").forEach((b) => {
          b.addEventListener("click", () => {
            const targetId = b.getAttribute("data-mltarget");
            L.myMlSeq = mg.seq;
            L.myMlVote = targetId;
            window.QM_SFX.item();
            sendIntent({ type: "mg_ml_vote", targetId });
          });
        });
      }
    } else {
      const topIds = mg.topIds || [];
      const topNames = topIds.map((id) => nameOf(id)).join("、");
      titleEl.textContent = "👑 開票結果出爐！";
      subEl.textContent = "「" + (mg.prompt || "") + "」";
      const votersFor = {};
      S.roster.forEach((r) => { votersFor[r.id] = []; });
      S.roster.forEach((r) => {
        const t = mg.votes && mg.votes[r.id];
        if (votersFor[t]) votersFor[t].push(r.av + r.name);
      });
      const sorted = S.roster.slice().sort((a, b) => ((mg.tally && mg.tally[b.id]) || 0) - ((mg.tally && mg.tally[a.id]) || 0));
      let html = '<div class="mg-winner-banner">👑 全場公認：' + esc(topNames) +
        "（焦點 +" + (mg.topAward || 0) + " · 投中 +" + (mg.matchAward || 0) + (mg.sprintBoosted ? " 🔥×1.5" : "") + "）</div>";
      html += '<div class="mg-result-list">' + sorted.map((r) => {
        const cnt = (mg.tally && mg.tally[r.id]) || 0;
        const isTop = topIds.includes(r.id);
        const delta = (mg.deltas && mg.deltas[r.id]) || 0;
        const bd = (mg.breakdown && mg.breakdown[r.id]) || "";
        const votedTo = mg.votes && mg.votes[r.id] ? nameOf(mg.votes[r.id]) : "";
        const gotFrom = votersFor[r.id] && votersFor[r.id].length ? "得票自：" + votersFor[r.id].join("、") : "無人投票";
        return '<div class="mg-res-row mg-ml-res-row' + (isTop ? " winner" : "") + '">' +
          '<div class="mg-ml-res-top">' +
            '<div class="mg-res-left"><span>' + esc(r.av) + '</span><span class="mg-res-name">' + esc(r.name) + '</span>' +
            '<span class="mg-tag-pill ' + (isTop ? "win" : "safe") + '">' + cnt + ' 票</span></div>' +
            '<div class="mg-res-right">' + (bd ? '<span class="mg-tag-pill win">' + esc(bd) + "</span>" : "") +
            '<span class="mg-delta' + (delta > 0 ? "" : " zero") + '">' + (delta > 0 ? "+" + delta : "0") + "</span></div>" +
          "</div>" +
          '<div class="mg-ml-meta">投給：' + esc(votedTo) + " ｜ " + esc(gotFrom) + "</div>" +
        "</div>";
      }).join("") + "</div>";
      bodyEl.innerHTML = html;
    }
    return;
  }

  if (mg.kind === "xmas_grid") {
    badgeEl.textContent = "🎁 聖誕九宮格";
    if (mg.sub === "xmas_pick") {
      titleEl.textContent = "挑一盒聖誕禮物！";
      subEl.textContent = "7 份禮物 +" + (mg.giftPts || XMAS_GIFT_PTS) + (mg.sprintBoosted ? "（🔥×1.5）" : "") + "、2 顆炸彈 -" + (mg.bombLoss || XMAS_BOMB_LOSS) + "（多人可選同一格）";
      const myPicked = me && (mg.pickedIds || []).includes(myId);
      const myCell = (L.myXmasSeq === mg.seq) ? L.myXmasPick : null;
      let html = '<div class="mg-rule-pill">🛡️ 防護罩可擋炸彈 ｜ 🐱 小貓咪扣分減半</div>';
      html += '<div class="mg-xmas-grid">';
      for (let i = 0; i < 9; i++) {
        const sel = myPicked && myCell === i;
        html += '<button type="button" class="mg-xmas-cell' + (sel ? " picked" : "") + '" data-xcell="' + i + '"' + ((!me || myPicked) ? " disabled" : "") + ">" +
          '<span class="mg-xmas-ic">🎁</span><span class="mg-xmas-idx">#' + (i + 1) + "</span></button>";
      }
      html += "</div>";
      html += '<div class="mg-chip-list">' + S.roster.map((r) => {
        const done = (mg.pickedIds || []).includes(r.id);
        return '<span class="mg-chip' + (done ? " done" : "") + '">' + esc(r.av + " " + r.name) + (done ? " · 已選禮物" : " · 猶豫中") + "</span>";
      }).join("") + "</div>";
      bodyEl.innerHTML = html;
      if (me && !myPicked) {
        bodyEl.querySelectorAll("[data-xcell]").forEach((b) => {
          b.addEventListener("click", () => {
            const idx = Number(b.getAttribute("data-xcell"));
            L.myXmasSeq = mg.seq;
            L.myXmasPick = idx;
            window.QM_SFX.item();
            sendIntent({ type: "mg_xmas_pick", idx });
          });
        });
      }
    } else {
      titleEl.textContent = "🎉 聖誕九宮格全開箱！";
      subEl.textContent = "看看誰開到聖誕禮物、誰踩到炸彈！";
      const bombs = mg.bombs || [];
      const cellPickers = {};
      for (let i = 0; i < 9; i++) cellPickers[i] = [];
      S.roster.forEach((r) => {
        const c = mg.picks && mg.picks[r.id];
        if (cellPickers[c]) cellPickers[c].push(r);
      });
      let html = '<div class="mg-xmas-grid">';
      for (let i = 0; i < 9; i++) {
        const isBomb = bombs.includes(i);
        const pickers = cellPickers[i];
        const isMine = mg.picks && mg.picks[myId] === i;
        html += '<div class="mg-xmas-cell ' + (isBomb ? "revealed-bomb" : "revealed-gift") + (isMine ? " my-cell" : "") + '">' +
          '<span class="mg-xmas-ic">' + (isBomb ? "💣" : "🎁") + "</span>" +
          (pickers.length
            ? '<div class="mg-xmas-badges">' + pickers.map((r) => '<span class="mg-xmas-badge" title="' + esc(r.name) + '">' + esc(r.av) + "</span>").join("") + "</div>"
            : '<span class="mg-xmas-idx">#' + (i + 1) + "</span>") +
          "</div>";
      }
      html += "</div>";
      if (Array.isArray(mg.skillNotes) && mg.skillNotes.length) {
        html += '<div class="inline-skill-note">' + mg.skillNotes.map((n) => "<div>" + esc(n) + "</div>").join("") + "</div>";
      }
      html += '<div class="mg-result-list">' + S.roster.map((r) => {
        const res = (mg.results && mg.results[r.id]) || { cell: 0, outcome: "gift", delta: 0, note: "" };
        const isWin = res.outcome === "gift";
        const deltaCls = res.delta > 0 ? "" : (res.delta < 0 ? " neg" : " zero");
        const deltaTxt = res.delta > 0 ? "+" + res.delta : String(res.delta || 0);
        const tagCls = res.outcome === "shield" ? "shield" : (res.outcome === "bomb_cat" ? "cat" : (res.outcome === "bomb" ? "dup" : "win"));
        return '<div class="mg-res-row' + (isWin ? " winner" : "") + '">' +
          '<div class="mg-res-left"><span>' + esc(r.av) + '</span><span class="mg-res-name">' + esc(r.name) + "</span></div>" +
          '<div class="mg-res-right"><span class="mg-tag-pill ' + tagCls + '">' + esc(res.note) + '</span>' +
          '<span class="mg-delta' + deltaCls + '">' + deltaTxt + "</span></div></div>";
      }).join("") + "</div>";
      bodyEl.innerHTML = html;
    }
    return;
  }

  if (mg.kind === "balloon") {
    badgeEl.textContent = "🎈 氣球膽小鬼" + (mg.sprintBoosted ? " 🔥×1.5" : "");
    if (mg.sub === "balloon_inflate") {
      titleEl.textContent = "氣球越吹越大！什麼時候收手？";
      subEl.innerHTML = "按「見好就收」立刻把目前獎金入袋，爆掉本局 0 分<span class='nowrap'>（不倒扣）</span>！";
      const myCashed = me ? mg.cashed[myId] : null;
      const stageKey = mg.seq + ":balloon_inflate";
      if (bodyEl.dataset.balloonKey !== stageKey) {
        bodyEl.dataset.balloonKey = stageKey;
        bodyEl.innerHTML =
          '<div class="mg-balloon-stage" id="mg-balloon-stage">' +
            '<div class="mg-balloon-wrap">' +
              '<div class="mg-balloon-orb" id="mg-balloon-orb">🎈</div>' +
              '<div class="mg-balloon-string"></div>' +
            "</div>" +
            '<div class="mg-balloon-pts" id="mg-balloon-pts">+20 分</div>' +
            '<div class="mg-balloon-hint" id="mg-balloon-hint">充氣中… 隨時可能爆炸！</div>' +
          "</div>" +
          '<div id="mg-balloon-action"></div>' +
          '<div class="mg-chip-list" id="mg-balloon-chips"></div>';
      }
      const actEl = $("mg-balloon-action");
      if (actEl) {
        if (!me) {
          actEl.innerHTML = '<div class="mg-waiting">👀 觀戰中，看誰撐到最後！</div>';
        } else if (myCashed) {
          actEl.innerHTML = '<div class="mg-cashed-banner">✅ 你已安全下車！鎖定 +' + myCashed.pts + " 分</div>";
        } else if (!$("btn-mg-cashout")) {
          actEl.innerHTML = '<button type="button" class="mg-cashout-btn" id="btn-mg-cashout">💰 見好就收！（拿走 +20 分）</button>';
          $("btn-mg-cashout").addEventListener("click", () => {
            const btn = $("btn-mg-cashout");
            if (btn) btn.disabled = true;
            if (window.QM_SFX && window.QM_SFX.cashOut) window.QM_SFX.cashOut();
            sendIntent({ type: "mg_balloon_cashout" });
          });
        }
      }
      const chipsEl = $("mg-balloon-chips");
      if (chipsEl) {
        chipsEl.innerHTML = S.roster.map((r) => {
          const c = mg.cashed[r.id];
          return '<span class="mg-chip' + (c ? " done" : "") + '">' + esc(r.av + " " + r.name) +
            (c ? " · +" + c.pts + "分 安全下車" : " · 還在撐…") + "</span>";
        }).join("");
      }
      updateBalloonVisual();
    } else {
      bodyEl.dataset.balloonKey = "";
      if (L.lastBalloonResultSeq !== mg.seq) {
        L.lastBalloonResultSeq = mg.seq;
        if (mg.popped) {
          if (window.QM_SFX && window.QM_SFX.balloonPop) window.QM_SFX.balloonPop();
        } else if (window.QM_SFX && window.QM_SFX.good) {
          window.QM_SFX.good();
        }
      }
      titleEl.textContent = mg.popped ? "💥 碰！氣球爆了！" : "🎉 全員安全下車！";
      subEl.innerHTML = mg.popped
        ? "氣球在 +" + (mg.popPts || 0) + " 分時爆炸，沒收手的人本局 0 分<span class='nowrap'>（不倒扣）</span>"
        : "大家都在爆炸前成功落袋為安！";
      const sorted = S.roster.slice().sort((a, b) => ((mg.results[b.id]?.delta || 0) - (mg.results[a.id]?.delta || 0)));
      let html = '<div class="mg-balloon-stage' + (mg.popped ? " popped" : "") + '">' +
        '<div class="mg-balloon-boom">' + (mg.popped ? "💥" : "🎈") + "</div>" +
        '<div class="mg-balloon-pts">' + (mg.popped ? "💥 碰！氣球爆了！" : "🎉 完美收手！") + "</div>" +
        '<div class="mg-balloon-hint">' + (mg.popped ? "爆點獎金：+" + (mg.popPts || 0) + " 分" : "全員皆獲得安全獎金") + "</div>" +
      "</div>";
      html += '<div class="mg-result-list">' + sorted.map((r) => {
        const res = (mg.results && mg.results[r.id]) || { status: "popped", delta: 0, note: "💥 爆掉 0 分" };
        const isWin = res.delta > 0;
        const tagCls = isWin ? "win" : "dup";
        return '<div class="mg-res-row' + (isWin ? " winner" : "") + '">' +
          '<div class="mg-res-left"><span>' + esc(r.av) + '</span><span class="mg-res-name">' + esc(r.name) + "</span></div>" +
          '<div class="mg-res-right"><span class="mg-tag-pill ' + tagCls + '">' + esc(res.note) + '</span>' +
          '<span class="mg-delta' + (isWin ? "" : " zero") + '">' + (isWin ? "+" + res.delta : "0") + "</span></div></div>";
      }).join("") + "</div>";
      bodyEl.innerHTML = html;
    }
    return;
  }

  if (mg.kind === "mining") {
    badgeEl.textContent = "⛏️ 貪心挖礦" + (mg.sprintBoosted ? " 🔥×1.5" : "");
    if (mg.sub === "mining_dig") {
      titleEl.textContent = "決定你要挖多深！";
      subEl.textContent = "每層 +" + mg.stepPts + " 分，越深塌方機率越高；塌方本局 0 分（時間到會安全帶走）";
      const myPs = (me && mg.players && mg.players[myId]) ? mg.players[myId] : null;
      if (myPs) {
        const mKey = mg.seq + ":" + (myPs.actionSeq || 0);
        if (myPs.actionSeq > 0 && L.lastMiningActionKey !== mKey) {
          L.lastMiningActionKey = mKey;
          if (myPs.status === "collapsed") {
            if (window.QM_SFX && window.QM_SFX.mineCollapse) window.QM_SFX.mineCollapse();
          } else if (myPs.status === "escaped") {
            if (window.QM_SFX && window.QM_SFX.cashOut) window.QM_SFX.cashOut();
          } else if (window.QM_SFX && window.QM_SFX.mineDig) {
            window.QM_SFX.mineDig();
          }
        }
      }
      const risks = mg.risks || MINING_RISKS;
      const depth = myPs ? myPs.depth : 0;
      const haul = myPs ? myPs.haul : 0;
      const status = myPs ? myPs.status : "digging";
      const nextRiskPct = depth < risks.length ? Math.round(risks[depth] * 100) : 0;
      const cardCls = "mg-mining-card" + (status === "collapsed" ? " collapsed" : (status === "escaped" ? " escaped" : ""));
      let pipsHtml = "";
      for (let i = 0; i < risks.length; i++) {
        const cls = (status === "collapsed" && i === depth) ? " boom" : (i < depth ? " dug" : "");
        pipsHtml += '<span class="mg-mining-pip' + cls + '"></span>';
      }
      let html = '<div class="' + cardCls + '">' +
        '<div class="mg-mining-top">' +
          '<span class="mg-mining-depth">⛏️ 第 ' + depth + " / " + risks.length + " 層</span>" +
          (status === "digging" && depth < risks.length
            ? '<span class="mg-mining-risk' + (nextRiskPct >= 38 ? " high" : "") + '">下一層塌方機率 ' + nextRiskPct + "%</span>"
            : '<span class="mg-mining-risk' + (status === "collapsed" ? " high" : "") + '">' + (status === "collapsed" ? "🪨 已塌方" : "✅ 已逃出") + "</span>") +
        "</div>" +
        '<div class="mg-mining-haul">💎 +' + haul + " 分</div>" +
        '<div class="mg-mining-layers">' + pipsHtml + "</div>" +
        '<div class="mg-mining-feedback">' + esc(myPs ? myPs.lastMsg : "👀 觀戰中") + "</div>" +
      "</div>";
      if (me && status === "digging") {
        html += '<div class="mg-mining-actions">' +
          '<button type="button" class="mg-dig-btn" id="btn-mg-dig">⛏️ 再挖一層（+' + mg.stepPts + " 分）</button>" +
          '<button type="button" class="mg-escape-btn" id="btn-mg-escape"' + (depth === 0 ? " disabled" : "") + ">💰 抱著寶石逃出！（帶走 +" + haul + " 分）</button>" +
        "</div>";
      } else if (me && status === "escaped") {
        html += '<div class="mg-cashed-banner">✅ 成功逃出礦坑！已安全鎖定 +' + haul + " 分</div>";
      } else if (me && status === "collapsed") {
        html += '<div class="mg-waiting">🪨 礦坑塌方了，本局 0 分（不倒扣原本分數），等待其他人…</div>';
      } else {
        html += '<div class="mg-waiting">👀 觀戰中，看誰最敢往深處挖！</div>';
      }
      html += '<div class="mg-chip-list">' + S.roster.map((r) => {
        const ps = (mg.players && mg.players[r.id]) || { depth: 0, haul: 0, status: "digging" };
        if (ps.status === "escaped") {
          return '<span class="mg-chip done">' + esc(r.av + " " + r.name) + " · 安全帶走 +" + ps.haul + "分</span>";
        }
        if (ps.status === "collapsed") {
          return '<span class="mg-chip danger">' + esc(r.av + " " + r.name) + " · 塌方 0分</span>";
        }
        return '<span class="mg-chip">' + esc(r.av + " " + r.name) + (ps.depth > 0 ? " · 第" + ps.depth + "層 挖礦中" : " · 準備開挖") + "</span>";
      }).join("") + "</div>";
      bodyEl.innerHTML = html;
      const digBtn = $("btn-mg-dig");
      if (digBtn) {
        digBtn.addEventListener("click", () => {
          digBtn.disabled = true;
          sendIntent({ type: "mg_mining_dig" });
        });
      }
      const escBtn = $("btn-mg-escape");
      if (escBtn) {
        escBtn.addEventListener("click", () => {
          escBtn.disabled = true;
          sendIntent({ type: "mg_mining_escape" });
        });
      }
    } else {
      if (L.lastMiningResultSeq !== mg.seq) {
        L.lastMiningResultSeq = mg.seq;
        if (window.QM_SFX && window.QM_SFX.good) window.QM_SFX.good();
      }
      titleEl.textContent = "💎 貪心挖礦大結算！";
      subEl.textContent = "看看誰滿載而歸、誰貪心遇上礦坑塌方！";
      const sorted = S.roster.slice().sort((a, b) => ((mg.results[b.id]?.delta || 0) - (mg.results[a.id]?.delta || 0)));
      const top = sorted[0];
      const topDelta = top && mg.results[top.id] ? mg.results[top.id].delta : 0;
      let html = topDelta > 0
        ? '<div class="mg-winner-banner">💎 挖礦王：' + esc(top.av + " " + top.name) + " 帶走 +" + topDelta + " 分！</div>"
        : '<div class="mg-winner-banner">🪨 本局無人帶走寶石，下次見好就收！</div>';
      html += '<div class="mg-result-list">' + sorted.map((r) => {
        const res = (mg.results && mg.results[r.id]) || { status: "none", depth: 0, delta: 0, note: "0 分" };
        const isWin = res.delta > 0;
        const tagCls = isWin ? "win" : "dup";
        return '<div class="mg-res-row' + (isWin ? " winner" : "") + '">' +
          '<div class="mg-res-left"><span>' + esc(r.av) + '</span><span class="mg-res-name">' + esc(r.name) + "</span></div>" +
          '<div class="mg-res-right"><span class="mg-tag-pill ' + tagCls + '">' + esc(res.note) + '</span>' +
          '<span class="mg-delta' + (isWin ? "" : " zero") + '">' + (isWin ? "+" + res.delta : "0") + "</span></div></div>";
      }).join("") + "</div>";
      bodyEl.innerHTML = html;
    }
    return;
  }
}

function updateBalloonVisual() {
  if (!S || S.phase !== "minigame" || !S.mg || S.mg.kind !== "balloon" || S.mg.sub !== "balloon_inflate") return;
  const rem = Math.max(0, L.deadline - Date.now());
  const dur = L.dur || BALLOON_MAX_MS;
  const elapsedMs = Math.max(0, dur - rem);
  const pts = calcBalloonPts(elapsedMs, S.mg.sprintMult);
  const ratio = Math.min(1, elapsedMs / 10000);
  const orb = $("mg-balloon-orb");
  if (orb) {
    const scale = (0.78 + ratio * 0.62).toFixed(3);
    orb.style.transform = "scale(" + scale + ")";
    orb.textContent = "+" + pts;
    orb.classList.remove("lvl-2", "lvl-3", "lvl-4");
    if (ratio >= 0.72) orb.classList.add("lvl-4");
    else if (ratio >= 0.48) orb.classList.add("lvl-3");
    else if (ratio >= 0.24) orb.classList.add("lvl-2");
  }
  const ptsEl = $("mg-balloon-pts");
  if (ptsEl) ptsEl.textContent = "+" + pts + " 分";
  const hintEl = $("mg-balloon-hint");
  if (hintEl) {
    if (ratio >= 0.72) hintEl.textContent = "⚠️ 快撐不住了！！隨時要爆了！";
    else if (ratio >= 0.48) hintEl.textContent = "🔥 氣球越脹越紅… 敢再撐一秒嗎？";
    else if (ratio >= 0.24) hintEl.textContent = "💨 持續充氣中，獎金快速上升！";
    else hintEl.textContent = "🎈 充氣中… 隨時按見好就收！";
  }
  const btn = $("btn-mg-cashout");
  if (btn && !btn.disabled) {
    btn.textContent = "💰 見好就收！（拿走 +" + pts + " 分）";
  }
}

/* ---------- v14: 神秘盲盒競標 Modal ---------- */
function renderBlindBoxModal() {
  const modal = $("modal-blindbox");
  const bb = S && S.blindBox;
  const isBb = !!(bb && String(S.phase).indexOf("blindbox_") === 0);
  if (!isBb || modalHeld()) {
    modal.classList.add("hidden");
    if (isBb && modalHeld()) {
      clearTimeout(L.holdTimer);
      L.holdTimer = setTimeout(() => render(), Math.max(120, L.holdModalUntil - Date.now() + 30));
    }
    return;
  }
  modal.classList.remove("hidden");
  const rem = Math.max(0, L.deadline - Date.now());
  $("bb-timer-num").textContent = String(Math.ceil(rem / 1000));
  $("bb-timer-fill").style.width = (L.dur > 0 ? Math.min(100, (rem / L.dur) * 100) : 0) + "%";
  const hero = $("bb-hero");
  const body = $("bb-body");
  const me = rosterP(myId);
  const nextBid = (bb.bid || 0) + BLINDBOX_STEP;
  const bidderName = bb.bidderId ? nameOf(bb.bidderId) : "尚無出價";

  if (S.phase === "blindbox_intro") {
    $("bb-badge").textContent = "🎁 神秘盲盒競標";
    $("bb-title").textContent = "神秘盲盒登場！";
    $("bb-sub").textContent = "全場同步開標，準備 5 秒公開喊價！";
    hero.textContent = "🎁";
    hero.className = "bb-hero pop";
    body.innerHTML = '<div class="bb-result jackpot">起標價 0 分，每次 ＋50 分往上搶！</div>';
    return;
  }

  if (S.phase === "blindbox_bid") {
    $("bb-badge").textContent = "🎁 公開喊價";
    $("bb-title").textContent = "神秘盲盒競標！";
    $("bb-sub").textContent = "5 秒內價高者得，結標立刻扣分開箱！";
    hero.textContent = "🎁";
    hero.className = "bb-hero";
    let btnLabel = "＋50 分搶標";
    let disabled = false;
    let hint = "你目前有 " + (me ? me.score : 0) + " 分，下一口價 " + nextBid + " 分";
    if (!me) {
      disabled = true;
      btnLabel = "👀 觀戰中";
      hint = "觀戰中無法喊價";
    } else if (bb.bidderId === myId) {
      disabled = true;
      btnLabel = "你目前最高";
      hint = "你已經是最高出價者，等別人來搶！";
    } else if (me.score < nextBid) {
      disabled = true;
      btnLabel = "分數不足";
      hint = "分數不足，無法喊到 " + nextBid + " 分";
    }
    body.innerHTML =
      '<div class="bb-stats">' +
        '<div class="bb-stat"><span class="bb-k">目前標價</span><span class="bb-v" id="bb-cur-bid">' + (bb.bid || 0) + " 分</span></div>" +
        '<div class="bb-stat"><span class="bb-k">目前最高出價者</span><span class="bb-v" id="bb-cur-bidder">' + esc(bidderName) + "</span></div>" +
      "</div>" +
      '<button type="button" class="bb-bid-btn" id="btn-bb-bid"' + (disabled ? " disabled" : "") + ">" + btnLabel + "</button>" +
      '<div class="bb-hint" id="bb-hint">' + hint + "</div>";
    const btn = $("btn-bb-bid");
    if (btn && !disabled) {
      btn.addEventListener("click", () => sendIntent({ type: "blindbox_bid" }));
    }
    return;
  }

  if (S.phase === "blindbox_pass") {
    $("bb-badge").textContent = "💨 流標";
    $("bb-title").textContent = "神秘盲盒溜走了";
    $("bb-sub").textContent = "沒人敢標，回到正常回合！";
    hero.textContent = "💨";
    hero.className = "bb-hero";
    body.innerHTML = '<div class="bb-result pass">💨 流標！沒人敢標，神秘盲盒溜走了</div>';
    return;
  }

  // blindbox_open
  const winnerName = bb.winnerId ? nameOf(bb.winnerId) : "得標者";
  const prize = bb.prize || {};
  const revealing = rem <= 1500;
  $("bb-badge").textContent = revealing ? "🎉 開箱揭曉" : "🎁 開箱中";
  $("bb-title").textContent = winnerName + " 得標 " + (bb.paid || bb.bid || 0) + " 分！";
  $("bb-sub").textContent = revealing ? "全場一起看開出什麼！" : "盲盒正在打開…";
  if (!revealing) {
    hero.textContent = "🎁";
    hero.className = "bb-hero shake";
    body.innerHTML = '<div class="bb-result jackpot">開箱倒數，大獎還是整人雷盒？</div>';
    return;
  }
  hero.textContent = prize.icon || "🎁";
  hero.className = "bb-hero pop";
  const kindCls = prize.kind === "legend" ? "legend" : (prize.kind === "item" ? "item" : (prize.kind === "trap" ? "trap" : "jackpot"));
  body.innerHTML = '<div class="bb-result ' + kindCls + '">' + esc(prize.title || "開箱結果") + "<br>" + esc(prize.desc || "") + (prize.skillNote ? '<div class="inline-skill-note">' + esc(prize.skillNote) + "</div>" : "") + "</div>";
}

function renderMinorityModal() {
  const modal = $("modal-minority");
  const mn = S && S.minority;
  const isMn = !!(mn && String(S.phase).indexOf("minority_") === 0);
  if (!isMn || modalHeld()) {
    modal.classList.add("hidden");
    if (isMn && modalHeld()) {
      clearTimeout(L.holdTimer);
      L.holdTimer = setTimeout(() => render(), Math.max(120, L.holdModalUntil - Date.now() + 30));
    }
    return;
  }
  modal.classList.remove("hidden");
  const rem = Math.max(0, L.deadline - Date.now());
  $("mn-timer-num").textContent = String(Math.ceil(rem / 1000));
  $("mn-timer-fill").style.width = (L.dur > 0 ? Math.min(100, (rem / L.dur) * 100) : 0) + "%";
  $("mn-question").textContent = mn.q || "";
  const me = rosterP(myId);
  const votedCount = mn.votedCount || 0;
  const total = mn.total || (S.roster ? S.roster.length : 0);
  const choices = $("mn-choices");
  const result = $("mn-result");
  const lock = $("mn-lock");
  const progress = $("mn-progress");

  if (S.phase === "minority_vote") {
    $("mn-badge").textContent = "⚖️ 少數派二選一";
    $("mn-title").textContent = "全場秘密投票！";
    $("mn-sub").textContent = "5 秒內選一邊，選到人比較少的那邊就贏分！";
    progress.classList.remove("hidden");
    progress.textContent = "已有 " + votedCount + " / " + total + " 人完成投票";
    result.classList.add("hidden");
    result.innerHTML = "";
    const myVoted = !!(mn.voted && mn.voted[myId]);
    const myPick = L.minorityMyPick;
    if (!me) {
      lock.classList.remove("hidden");
      lock.textContent = "👀 觀戰中，等大家投完再一起揭曉";
    } else if (myVoted) {
      lock.classList.remove("hidden");
      lock.textContent = "已投 " + (myPick || "票") + "，等待揭曉…";
    } else {
      lock.classList.add("hidden");
      lock.textContent = "";
    }
    const locked = !me || myVoted;
    choices.innerHTML =
      '<button type="button" class="mn-choice-btn side-a' + (myPick === "A" ? " picked" : "") + '" data-pick="A"' + (locked ? " disabled" : "") + ">" +
        '<span class="mn-k">A</span><span>' + esc(mn.a || "選項 A") + "</span></button>" +
      '<button type="button" class="mn-choice-btn side-b' + (myPick === "B" ? " picked" : "") + '" data-pick="B"' + (locked ? " disabled" : "") + ">" +
        '<span class="mn-k">B</span><span>' + esc(mn.b || "選項 B") + "</span></button>";
    if (!locked) {
      choices.querySelectorAll("[data-pick]").forEach((b) => {
        b.addEventListener("click", () => {
          const pick = b.getAttribute("data-pick");
          L.minorityMyPick = pick;
          window.QM_SFX.voteLock();
          sendIntent({ type: "minority_vote", pick });
          renderMinorityModal();
        });
      });
    }
    return;
  }

  $("mn-badge").textContent = "⚖️ 開票揭曉";
  $("mn-title").textContent = "投票結果出爐！";
  $("mn-sub").textContent = mn.resultText || "";
  progress.classList.add("hidden");
  lock.classList.add("hidden");
  const votes = mn.votes || {};
  const winners = new Set(mn.winners || []);
  const aWin = mn.outcome === "minority" && mn.minoritySide === "A";
  const bWin = mn.outcome === "minority" && mn.minoritySide === "B";
  choices.innerHTML = "";
  result.classList.remove("hidden");
  const outcomeCls = mn.outcome === "minority" ? "win" : (mn.outcome === "duel_split" ? "split" : "draw");
  result.innerHTML =
    '<div class="mn-tally">' +
      '<div class="mn-tally-card' + (aWin || mn.outcome === "duel_split" ? " win" : "") + '"><div class="mn-side">A · ' + esc(mn.a || "") + '</div><div class="mn-count">' + (mn.aCount || 0) + " 票</div></div>" +
      '<div class="mn-tally-card' + (bWin || mn.outcome === "duel_split" ? " win" : "") + '"><div class="mn-side">B · ' + esc(mn.b || "") + '</div><div class="mn-count">' + (mn.bCount || 0) + " 票</div></div>" +
    "</div>" +
    '<div class="mn-vote-list">' +
      S.roster.map((p) => {
        const v = votes[p.id];
        const label = v === "A" ? ("A · " + (mn.a || "")) : (v === "B" ? ("B · " + (mn.b || "")) : "棄權");
        const win = winners.has(p.id);
        const pts = win && mn.award ? (" +" + mn.award) : "";
        return '<div class="mn-vote-row' + (win ? " win" : "") + '"><span>' + esc(p.av) + " " + esc(p.name) + "</span><span>" + esc(label) + pts + "</span></div>";
      }).join("") +
    "</div>" +
    '<div class="mn-outcome ' + outcomeCls + '">' + esc(mn.resultText || "") + "</div>";
}

function slotIconOf(id) {
  const key = SLOT_ICON[id] ? id : "star";
  const svg = {
    diamond: '<svg viewBox="0 0 64 64" aria-hidden="true"><polygon points="32,6 56,32 32,58 8,32" fill="#38bdf8" stroke="#0369a1" stroke-width="4"/><polygon points="32,16 42,30 32,36 22,30" fill="#e0f2fe"/></svg>',
    coin: '<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="24" fill="#f59e0b" stroke="#b45309" stroke-width="4"/><circle cx="32" cy="32" r="15" fill="#fde68a"/><text x="32" y="39" text-anchor="middle" font-size="20" font-weight="900" fill="#b45309">$</text></svg>',
    gift: '<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="12" y="26" width="40" height="26" rx="4" fill="#ef4444"/><rect x="28" y="26" width="8" height="26" fill="#facc15"/><rect x="12" y="36" width="40" height="7" fill="#facc15"/><rect x="10" y="18" width="44" height="10" rx="3" fill="#dc2626"/><ellipse cx="24" cy="16" rx="8" ry="5" fill="#facc15"/><ellipse cx="40" cy="16" rx="8" ry="5" fill="#facc15"/></svg>',
    bomb: '<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="30" cy="38" r="18" fill="#1e293b"/><rect x="26" y="14" width="8" height="10" rx="2" fill="#64748b"/><path d="M30 14 C40 8, 44 16, 40 10" fill="none" stroke="#f97316" stroke-width="3"/><circle cx="42" cy="9" r="4" fill="#facc15"/></svg>',
    star: '<svg viewBox="0 0 64 64" aria-hidden="true"><polygon points="32,6 39,24 58,24 43,36 49,54 32,43 15,54 21,36 6,24 25,24" fill="#facc15" stroke="#d97706" stroke-width="3"/></svg>'
  };
  return svg[key];
}

function fillSlotStrip(el, finalId, spinning) {
  if (!el) return;
  const icons = [];
  if (finalId) icons.push(slotIconOf(finalId));
  const loops = spinning ? 12 : 1;
  for (let i = 0; i < loops; i++) {
    SLOT_SYMBOLS.forEach((sid) => icons.push(slotIconOf(sid)));
  }
  el.innerHTML = icons.map((ic) => '<div class="slot-ico">' + ic + "</div>").join("");
}

function renderSlotModal() {
  const modal = $("modal-slot");
  if (!modal) return;
  const slot = S && S.slot;
  const isSlot = !!(slot && S.phase === "slot");
  const hideForBeat = !!(slot && (slot.status === "showcase" || slot.status === "exit"));
  if (!isSlot || modalHeld() || hideForBeat) {
    modal.classList.add("hidden");
    if (isSlot && (modalHeld() || hideForBeat)) {
      clearTimeout(L.holdTimer);
      L.holdTimer = setTimeout(() => render(), Math.max(120, L.holdModalUntil - Date.now() + 30));
    }
    return;
  }
  modal.classList.remove("hidden");
  const rem = Math.max(0, L.deadline - Date.now());
  $("slot-timer-num").textContent = String(Math.ceil(rem / 1000));
  $("slot-timer-fill").style.width = (L.dur > 0 ? Math.min(100, (rem / L.dur) * 100) : 0) + "%";
  const av = slot.playerAv || "🎲";
  const nm = slot.playerName || nameOf(slot.playerId) || "玩家";
  $("slot-player").textContent = av + " " + nm;
  const pullBtn = $("btn-slot-pull");
  const waitEl = $("slot-wait");
  const resultEl = $("slot-result");
  const reels = Array.isArray(slot.reels) ? slot.reels : ["star", "coin", "gift"];
  const status = slot.status || "ready";
  const isMine = slot.playerId === myId;

  if (status === "ready") {
    $("slot-badge").textContent = (slot.remainingSteps > 0) ? ("🎄 經過起點・先玩拉霸（剩餘 " + slot.remainingSteps + " 步）") : "🎄 抵達起點・聖誕拉霸機！";
    pullBtn.classList.toggle("hidden", !isMine);
    waitEl.classList.toggle("hidden", isMine);
    waitEl.textContent = "正在等 " + nm + " 拉霸…";
    resultEl.classList.add("hidden");
    resultEl.innerHTML = "";
    for (let i = 0; i < 3; i++) {
      const strip = $("slot-strip-" + i);
      fillSlotStrip(strip, reels[i] || "star", false);
      if (strip) strip.style.transform = "translateY(0)";
      const reel = document.querySelector('.slot-reel[data-reel="' + i + '"]');
      if (reel) reel.classList.remove("spinning", "stopped");
    }
    L.slotSpinSeq = 0;
    return;
  }

  pullBtn.classList.add("hidden");
  waitEl.classList.add("hidden");

  if (status === "spinning") {
    $("slot-badge").textContent = "🎰 轉輪飛轉中！";
    resultEl.classList.add("hidden");
    if (L.slotSpinSeq !== slot.seq) {
      L.slotSpinSeq = slot.seq;
      L.slotSpinAt = Date.now() - Math.max(0, (slot.dur || SLOT_SPIN_MS) - rem);
      if (board3d && board3d.triggerSlotMachine) board3d.triggerSlotMachine(reels);
      if (window.QM_SFX && window.QM_SFX.slotPull) window.QM_SFX.slotPull();
      for (let i = 0; i < 3; i++) {
        const strip = $("slot-strip-" + i);
        fillSlotStrip(strip, reels[i], true);
        const reel = document.querySelector('.slot-reel[data-reel="' + i + '"]');
        if (reel) {
          reel.classList.add("spinning");
          reel.classList.remove("stopped");
        }
      }
      clearTimeout(L.slotTickTimer);
      const tick = () => {
        if (!S || !S.slot || S.slot.seq !== slot.seq || S.slot.status !== "spinning") return;
        if (window.QM_SFX && window.QM_SFX.slotTick) window.QM_SFX.slotTick();
        L.slotTickTimer = setTimeout(tick, 90);
      };
      tick();
      [900, 1500, 2100].forEach((ms, idx) => {
        setTimeout(() => {
          if (!S || !S.slot || S.slot.seq !== slot.seq) return;
          const reel = document.querySelector('.slot-reel[data-reel="' + idx + '"]');
          const strip = $("slot-strip-" + idx);
          if (reel) {
            reel.classList.remove("spinning");
            reel.classList.add("stopped");
          }
          if (strip) {
            fillSlotStrip(strip, reels[idx], false);
            strip.style.transform = "translateY(0)";
          }
          if (window.QM_SFX && window.QM_SFX.slotStop) window.QM_SFX.slotStop(idx);
        }, Math.max(0, ms - (Date.now() - L.slotSpinAt)));
      });
    }
    return;
  }

  $("slot-badge").textContent = "🎰 拉霸結果揭曉！";
  for (let i = 0; i < 3; i++) {
    const strip = $("slot-strip-" + i);
    fillSlotStrip(strip, reels[i], false);
    if (strip) strip.style.transform = "translateY(0)";
    const reel = document.querySelector('.slot-reel[data-reel="' + i + '"]');
    if (reel) {
      reel.classList.remove("spinning");
      reel.classList.add("stopped");
    }
  }
  const oc = slot.outcome || {};
  const delta = typeof oc.delta === "number" ? oc.delta : 0;
  const deltaTxt = (delta > 0 ? "+" : "") + delta + " 分";
  resultEl.classList.remove("hidden");
  resultEl.className = "slot-result" + (oc.bomb ? " bomb" : (oc.jackpot ? " jackpot" : ""));
  const detail = oc.detail || "";
  resultEl.innerHTML =
    '<div class="slot-result-title">' + esc(oc.title || "拉霸完成") + "</div>" +
    (detail ? '<div class="slot-result-detail">' + esc(detail) + "</div>" : "") +
    '<div class="slot-delta">' + esc(deltaTxt) + "</div>" +
    (typeof oc.after === "number" ? '<div class="slot-after">目前 ' + oc.after.toLocaleString() + " 分</div>" : "");
}

function openItemModal(idx) {
  if (typeof closeTileInspect === "function") closeTileInspect();
  const me = rosterP(myId);
  if (!me || idx < 0 || idx >= me.items.length) return;
  const item = ITEMS[me.items[idx]];
  if (!item) return;

  L.modalItemIdx = idx;
  $("im-icon").textContent = item.icon;
  $("im-title").textContent = item.name;
  $("im-desc").textContent = item.desc;
  const body = $("im-body");
  const confirmBtn = $("im-confirm");
  body.innerHTML = "";
  confirmBtn.classList.add("hidden");

  if (item.mode === "instant") {
    confirmBtn.classList.remove("hidden");
    confirmBtn.onclick = () => {
      closeItemModal();
      sendIntent({ type: "use_item", idx });
    };
  } else if (item.mode === "target") {
    const opponents = S.roster.filter((r) => r.id !== myId);
    if (!opponents.length) {
      body.innerHTML = '<p class="sub">場上目前沒有其他對手。</p>';
    } else {
      body.innerHTML = '<div class="target-list">' + opponents.map((o) =>
        '<button type="button" class="target-btn" data-tid="' + esc(o.id) + '">' +
        '<span class="opp-name">' + esc(o.av + " " + o.name) + (o.shield ? " 🛡️" : "") + '</span><span class="opp-score">' + o.score + "分</span></button>"
      ).join("") + "</div>";
      body.querySelectorAll(".target-btn").forEach((b) => {
        b.addEventListener("click", () => {
          const tid = b.getAttribute("data-tid");
          closeItemModal();
          sendIntent({ type: "use_item", idx, targetId: tid });
        });
      });
    }
  } else if (item.mode === "target_cat") {
    const opponents = S.roster.filter((r) => r.id !== myId);
    if (!opponents.length) {
      body.innerHTML = '<p class="sub">場上目前沒有其他對手。</p>';
    } else {
      let pickedTid = opponents[0].id;
      const assignChoices = categoryPickChoices(quizModeOf());
      let pickedCat = assignChoices.length ? assignChoices[0].code : 0;
      const drawTargetCat = () => {
        const keepImScroll = body.scrollTop; // 點對手或類別重新渲染時保留捲動位置
        body.innerHTML =
          '<div class="im-sec-label">1. 選擇對手</div><div class="target-list">' +
          opponents.map((o) =>
            '<button type="button" class="target-btn' + (pickedTid === o.id ? " active" : "") + '" data-tid="' + esc(o.id) + '">' +
            '<span class="opp-name">' + esc(o.av + " " + o.name) + (o.shield ? " 🛡️" : "") + '</span><span class="opp-score">' + o.score + "分</span></button>"
          ).join("") +
          '</div><div class="im-sec-label">2. 指定下一題必考類別</div><div class="im-cat-grid">' +
          assignChoices.map((c) =>
            '<button type="button" class="im-cat-btn' + (pickedCat === c.code ? " active" : "") + '" data-icat="' + c.code + '">' + esc(c.label) + "</button>"
          ).join("") + "</div>";
        body.querySelectorAll("[data-tid]").forEach((b) => {
          b.addEventListener("click", () => { pickedTid = b.getAttribute("data-tid"); drawTargetCat(); });
        });
        body.querySelectorAll("[data-icat]").forEach((b) => {
          b.addEventListener("click", () => { pickedCat = Number(b.getAttribute("data-icat")); drawTargetCat(); });
        });
        if (keepImScroll > 0 && body.scrollTop !== keepImScroll) body.scrollTop = keepImScroll;
        updateItemScrollHint();
      };
      drawTargetCat();
      confirmBtn.classList.remove("hidden");
      confirmBtn.onclick = () => {
        closeItemModal();
        sendIntent({ type: "use_item", idx, targetId: pickedTid, val: pickedCat });
      };
    }
  } else if (item.mode === "dice") {
    body.innerHTML = '<div class="dice-pick-grid">' + [1, 2, 3, 4, 5, 6].map((n) =>
      '<button type="button" class="dice-pick-btn" data-d="' + n + '">🎲 ' + n + "</button>"
    ).join("") + "</div>";
    body.querySelectorAll(".dice-pick-btn").forEach((b) => {
      b.addEventListener("click", () => {
        const val = Number(b.getAttribute("data-d"));
        closeItemModal();
        sendIntent({ type: "use_item", idx, val });
      });
    });
  }

  $("modal-item").classList.remove("hidden");
  $("im-body").scrollTop = 0;
  setupItemScrollHint(item.mode === "target_cat");
}

function closeItemModal() {
  $("modal-item").classList.add("hidden");
  L.modalItemIdx = -1;
}
$("im-cancel").addEventListener("click", closeItemModal);

/* ---------- 倒數計時條動畫（搶答 / 單挑 / 炸彈接力） ---------- */
setInterval(() => {
  if (!S) return;
  const rem = Math.max(0, L.deadline - Date.now());
  const pct = L.dur > 0 ? Math.min(100, (rem / L.dur) * 100) : 0;
  const sec = Math.ceil(rem / 1000);

  if (S.phase === "quiz" && S.q) {
    $("quiz-timer-num").textContent = String(sec);
    $("quiz-timer-fill").style.width = pct + "%";
    if (S.q.phase === "buzz" && S.q.frozenIds.includes(myId) && S.q.round === 1) {
      renderQuizModal();
    }
    if (S.q.phase !== "reveal" && sec <= 3 && sec > 0 && sec !== L.lastTickSec) {
      L.lastTickSec = sec;
      window.QM_SFX.tick();
    }
  } else if ((S.phase === "duel_setup" || S.phase === "duel_bet") && S.duel) {
    $("duel-timer-num").textContent = String(sec);
    $("duel-timer-fill").style.width = pct + "%";
    if (sec <= 3 && sec > 0 && sec !== L.lastTickSec) {
      L.lastTickSec = sec;
      window.QM_SFX.tick();
    }
  } else if (S.phase === "bomb_relay" && S.bomb) {
    $("bomb-timer-num").textContent = String(sec);
    $("bomb-timer-fill").style.width = pct + "%";
    const card = $("bomb-card");
    if (card) card.classList.toggle("urgent", S.bomb.phase === "tick" && sec <= 2);
    if (S.bomb.phase === "tick" && sec > 0 && sec !== L.lastTickSec) {
      L.lastTickSec = sec;
      window.QM_SFX.bombTick(sec <= 2);
    }
  } else if (S.phase === "monkey_pick" && S.monkeyPick) {
    $("monkey-timer-num").textContent = String(sec);
    $("monkey-timer-fill").style.width = pct + "%";
    if (sec <= 3 && sec > 0 && sec !== L.lastTickSec) {
      L.lastTickSec = sec;
      window.QM_SFX.tick();
    }
  } else if (S.phase === "cat_pick" && S.catPick) {
    $("catpick-timer-num").textContent = String(sec);
    $("catpick-timer-fill").style.width = pct + "%";
    if (sec <= 3 && sec > 0 && sec !== L.lastTickSec) {
      L.lastTickSec = sec;
      window.QM_SFX.tick();
    }
  } else if (S.phase === "shield_counter" && S.counter) {
    $("counter-timer-num").textContent = String(sec);
    $("counter-timer-fill").style.width = pct + "%";
    if (sec <= 3 && sec > 0 && sec !== L.lastTickSec) {
      L.lastTickSec = sec;
      window.QM_SFX.tick();
    }
  } else if (S.trust && String(S.phase).indexOf("trust_") === 0) {
    $("trust-timer-num").textContent = String(sec);
    $("trust-timer-fill").style.width = pct + "%";
    if ((S.phase === "trust_pick" || S.phase === "trust_quiz" || S.phase === "trust_split") && sec <= 3 && sec > 0 && sec !== L.lastTickSec) {
      L.lastTickSec = sec;
      window.QM_SFX.tick();
    }
  } else if (S.phase === "minigame" && S.mg) {
    $("mg-timer-num").textContent = String(sec);
    $("mg-timer-fill").style.width = pct + "%";
    if (S.mg.kind === "balloon" && S.mg.sub === "balloon_inflate") {
      updateBalloonVisual();
    }
    const isResult = /_result$/.test(String(S.mg.sub || ""));
    if (!isResult && sec <= 3 && sec > 0 && sec !== L.lastTickSec) {
      L.lastTickSec = sec;
      window.QM_SFX.tick();
    }
  } else if (S.blindBox && String(S.phase).indexOf("blindbox_") === 0) {
    $("bb-timer-num").textContent = String(sec);
    $("bb-timer-fill").style.width = pct + "%";
    if (S.phase === "blindbox_bid" && sec > 0 && sec !== L.lastTickSec) {
      L.lastTickSec = sec;
      window.QM_SFX.bidTick();
    }
    if (S.phase === "blindbox_open") renderBlindBoxModal();
  } else if (S.minority && String(S.phase).indexOf("minority_") === 0) {
    $("mn-timer-num").textContent = String(sec);
    $("mn-timer-fill").style.width = pct + "%";
    if (S.phase === "minority_vote" && sec > 0 && sec !== L.lastTickSec) {
      L.lastTickSec = sec;
      window.QM_SFX.voteTick(sec <= 2);
    }
  } else if (S.phase === "slot" && S.slot) {
    $("slot-timer-num").textContent = String(sec);
    $("slot-timer-fill").style.width = pct + "%";
    if (S.slot.status === "ready" && sec <= 3 && sec > 0 && sec !== L.lastTickSec) {
      L.lastTickSec = sec;
      window.QM_SFX.tick();
    }
  }
}, 100);

/* ---------- 按鈕綁定 ---------- */
$("btn-create").addEventListener("click", () => {
  if (!needName()) return;
  const taken = {};
  lobbyRooms().forEach((m) => { taken[m.room] = 1; });
  let code;
  do { code = rid(4); } while (taken[code]);
  enterRoom(code, true);
});

$("btn-code-join").addEventListener("click", () => {
  if (!needName()) return;
  const c = ($("code-in").value || "").trim().toUpperCase();
  if (!/^[A-Z0-9]{4,5}$/.test(c)) {
    $("lobby-err").textContent = "房號是 4 個英數字，再檢查一下。";
    return;
  }
  enterRoom(c, false);
});
$("code-in").addEventListener("keydown", (e) => { if (e.key === "Enter") $("btn-code-join").click(); });

$("btn-leave-room").addEventListener("click", () => leaveRoom(false));
$("btn-leave-game").addEventListener("click", () => openV33Modal("modal-leave-confirm"));
$("btn-leave-result").addEventListener("click", () => leaveRoom(false));

$("btn-copy-link").addEventListener("click", async () => {
  if (!R) return;
  const url = roomLink(R.code);
  try {
    await navigator.clipboard.writeText(url);
    toast("已複製房間連結！");
  } catch (e) {
    toast("房號：" + R.code);
  }
});

$("btn-native-share").addEventListener("click", async () => {
  if (!R || !navigator.share) return;
  try {
    await navigator.share({ title: "動物大富翁問答派對", text: "快來加入房間 " + R.code + " 一起搶答！", url: roomLink(R.code) });
  } catch (e) {}
});

$("btn-add-bot").addEventListener("click", () => {
  if (!isHost() || !S || S.status !== "lobby") return;
  if (presentList().length + S.bots.length >= MAX_PLAYERS) return;
  const usedNames = new Set(S.bots.map((b) => b.name));
  const pick = BOT_POOL.find((b) => !usedNames.has(b.name)) || BOT_POOL[S.bots.length % BOT_POOL.length];
  S.bots.push({ id: "bot-" + rid(4), name: pick.name, av: pick.av, shape: null, color: null });
  hostSyncPicks();
  pushState();
});

$("opt-quizmode").querySelectorAll(".seg-btn").forEach((b) => {
  b.addEventListener("click", () => {
    if (!isHost() || !S) return;
    const v = b.getAttribute("data-val");
    if (!QUIZ_MODE_META[v]) return;
    S.settings.quizMode = v;
    pushState();
  });
});

$("opt-difficulty").querySelectorAll(".seg-btn").forEach((b) => {
  b.addEventListener("click", () => {
    if (!isHost() || !S) return;
    if (quizModeOf() === "tw_fun") return;
    const v = b.getAttribute("data-val");
    if (!DIFF_META[v]) return;
    S.settings.difficulty = v;
    pushState();
  });
});

$("btn-ready").addEventListener("click", () => {
  if (!S || S.status !== "lobby" || isHost()) return;
  const cur = !!(S.readyMap && S.readyMap[myId]);
  sendIntent({ type: "set_ready", ready: !cur });
});

if ($("opt-skills")) {
  $("opt-skills").querySelectorAll(".seg-btn").forEach((b) => {
    b.addEventListener("click", () => {
      if (!isHost() || !S || S.status !== "lobby") return;
      S.skillsEnabled = b.getAttribute("data-val") !== "off";
      pushState();
    });
  });
}

$("opt-rounds").querySelectorAll(".seg-btn").forEach((b) => {
  b.addEventListener("click", () => {
    if (!isHost() || !S) return;
    const v = Number(b.getAttribute("data-val"));
    if (v === 0 && S.settings.targetScore === 0) {
      toast("輪數與目標分數不能同時不限！");
      return;
    }
    S.settings.maxRounds = v;
    pushState();
  });
});

$("opt-target").querySelectorAll(".seg-btn").forEach((b) => {
  b.addEventListener("click", () => {
    if (!isHost() || !S) return;
    const v = Number(b.getAttribute("data-val"));
    if (v === 0 && S.settings.maxRounds === 0) {
      toast("輪數與目標分數不能同時不限！");
      return;
    }
    S.settings.targetScore = v;
    pushState();
  });
});

$("btn-start-game").addEventListener("click", hostStartGame);
$("btn-again").addEventListener("click", () => {
  if (!isHost() || !S) return;
  S.status = "lobby";
  S.phase = "turn_ready";
  S.roster = [];
  S.q = null;
  S.chance = null;
  S.duel = null;
  S.bomb = null;
  S.trust = null;
  trustSecrets = {};
  S.mg = null;
  S.lastMgKind = "";
  S.mostLikelyUsed = [];
  mostLikelyDeck = [];
  mgSecretUniquePicks = {};
  mgSecretMostLikelyVotes = {};
  mgSecretXmasPicks = {};
  mgSecretXmasBombs = [];
  S.blindBox = null;
  S.minority = null;
  S.slot = null;
  minoritySecrets = {};
  minorityDeck = [];
  S.minorityUsed = [];
  S.lastBlindBoxRound = 0;
  S.mines = {};
  S.lastBlast = null;
  S.readyMap = {};
  hostSyncPicks();
  pushState();
});

$("btn-roll").addEventListener("click", () => {
  sendIntent({ type: "roll" });
});

$("btn-buzz").addEventListener("click", () => {
  if (!S || !S.q || S.q.phase !== "buzz") return;
  const buzzKey = S.q.seq + ":" + S.q.round;
  if (L.buzzedKey === buzzKey) return;
  L.buzzedKey = buzzKey;
  const rt = Math.max(1, Math.round(performance.now() - L.openedAt));
  renderQuizModal();
  sendIntent({ type: "buzz", rt, seq: S.q.seq, round: S.q.round });
});

/* ---------- 分享連結自動帶入房號 ---------- */
const joinRoomParam = (params.get("room") || "").trim().toUpperCase();
if (/^[A-Z0-9]{4,5}$/.test(joinRoomParam)) {
  const jt = $("join-target");
  jt.classList.remove("hidden");
  jt.innerHTML = '<span>📨 受邀加入房間 <b>' + esc(joinRoomParam) + '</b></span>' +
    '<button type="button" class="btn btn-secondary btn-sm" id="btn-direct-join">立即加入</button>';
  $("code-in").value = joinRoomParam;
  $("btn-direct-join").addEventListener("click", () => {
    if (needName()) enterRoom(joinRoomParam, false);
  });
  // v34：重新整理時自動回到原本的房間與角色
  if (v34ResumeSession && String(v34ResumeSession.roomCode).toUpperCase() === joinRoomParam) {
    if (v34ResumeSession.name && !$("nick").value) $("nick").value = v34ResumeSession.name;
    if (v34ResumeSession.name && !myName()) $("nick").value = v34ResumeSession.name;
    setTimeout(() => {
      if (R) return;
      if (!myName() && v34ResumeSession.name) $("nick").value = v34ResumeSession.name;
      if (!needName()) return;
      const asHost = !!v34ResumeSession.isHost;
      enterRoom(joinRoomParam, asHost);
      if (!asHost && R) R.rejoining = true;
      toast("🔄 正在回到原本的房間與角色…");
    }, 400);
  }
}

/* ---------- Debug 測試介面 (?debug=1) ---------- */
if (DEBUG) {
  window.__qm3d = {
    myId,
    getState: () => (S ? JSON.parse(JSON.stringify(S)) : null),
    forceRoll: (dice) => {
      if (isHost() && S && S.phase === "turn_ready") {
        hostRoll(currentTurnPlayer().id, dice);
      }
    },
    giveItem: (playerId, itemId) => {
      if (!isHost() || !S) return;
      const p = rosterP(playerId || myId);
      if (p) {
        if (p.items.length >= MAX_ITEMS) p.items.pop();
        p.items.push(itemId);
        pushState();
      }
    },
    setScore: (playerId, score) => {
      if (!isHost() || !S) return;
      const p = rosterP(playerId || myId);
      if (p) { p.score = score; pushState(); }
    },
    setPos: (playerId, pos) => {
      if (!isHost() || !S) return;
      const p = rosterP(playerId || myId);
      if (p) { p.pos = pos; pushState(); }
    },
    getBoard: () => board3d,
    getDiceLayout: () => (board3d && board3d.getDiceLayout ? board3d.getDiceLayout() : null),
    getPawnFacing: (id) => (board3d && board3d.getPawnFacing ? board3d.getPawnFacing(id || myId) : null),
    getArtStatus: () => (board3d && board3d.getArtStatus ? board3d.getArtStatus() : null),
    waitArt: () => (board3d && board3d.artReady ? board3d.artReady : Promise.resolve(null)),
    animBusy: () => L.animBusy || L.pendingAnims.length > 0,
    pawnTile: (id) => (board3d ? board3d.pawnTile(id) : -1),
    getQuestionMeta: () => ({
      twFunLen: TW_FUN_LEN,
      twLen: TW_LEN,
      bankLen: BANK_QUESTIONS.length,
      total: QUESTIONS.length,
      quizMode: quizModeOf(),
      current: S && S.q ? {
        idx: S.q.idx,
        source: isFunQuestionIdx(S.q.idx) ? "tw_fun" : (isTwQuestionIdx(S.q.idx) ? "tw" : "opentdb"),
        pack: QUESTIONS[S.q.idx] && QUESTIONS[S.q.idx][8] || null,
        cat: QUESTIONS[S.q.idx][0],
        text: QUESTIONS[S.q.idx][3]
      } : null
    }),
    forceChance: (cardId) => { if (isHost()) forcedChanceId = cardId; },
    forceTeleportTo: (tile) => { if (isHost()) forcedTeleportTo = tile; },
    forceQuiz: (mode, catIdx) => {
      if (isHost() && S && S.status === "playing") {
        hostStartQuiz(mode || "BUZZ", currentTurnPlayer()?.id || myId, catIdx == null ? null : catIdx, 150);
      }
    },
    getTiles: () => TILES.slice(),
    getTileInfo: (idx) => {
      const t = TILES[idx];
      if (!t) return null;
      return { tile: Object.assign({}, t), label: tileLabel(t), next: tileNext(t) };
    },
    forceLand: (tileIdx) => {
      if (!DEBUG || !isHost() || !S || S.status !== "playing") return false;
      const p = currentTurnPlayer();
      if (!p) return false;
      const to = Number(tileIdx);
      if (!(to >= 0 && to < TILES.length)) return false;
      stopHostTimer();
      clearBotTimers();
      p.pos = to;
      hostResolveLanding(p.id, to, 0);
      return true;
    },
    // 僅 debug=1：直接帶入模擬結算資料，方便截圖檢查頒獎畫面
    previewResult: (roster, reason) => {
      if (!DEBUG || !isHost() || !S) return false;
      S.roster = JSON.parse(JSON.stringify(roster || []));
      S.status = "result";
      S.phase = "result";
      S.q = null;
      S.endReason = reason || "本局結束";
      pushState();
      v46ResendResult();
      return true;
    },
    setStreak: (playerId, n) => {
      if (!isHost() || !S) return;
      const p = rosterP(playerId || myId);
      if (p) { p.streak = Number(n) || 0; pushState(); }
    },
    plantMine: (tileIdx, ownerId) => {
      if (!isHost() || !S) return;
      if (!S.mines) S.mines = {};
      const o = rosterP(ownerId || myId);
      S.mines[tileIdx] = { ownerId: o ? o.id : myId, ownerName: o ? o.name : "玩家" };
      pushState();
    },
    sendEmote: (id) => sendEmote(id),
    sendHeckle: (id) => sendHeckle(id),
    setForcedCat: (playerId, catIdx) => {
      if (!isHost() || !S) return;
      const p = rosterP(playerId || myId);
      if (p) { p.forcedCat = catIdx == null ? null : Number(catIdx); pushState(); }
    },
    setItems: (playerId, items) => {
      if (!isHost() || !S) return;
      const p = rosterP(playerId || myId);
      if (p) { p.items = Array.isArray(items) ? items.slice(0, MAX_ITEMS) : []; pushState(); }
    },
    clearBuffs: (playerId) => {
      if (!isHost() || !S) return;
      const p = rosterP(playerId || myId);
      if (p) { p.shield = false; p.doubleNext = false; p.goldenDouble = false; p.fiftyFifty = false; p.frozen = false; p.forcedCat = null; pushState(); }
    },
    // 僅 debug=1：讓目前拿炸彈的人（含電腦）直接答錯，方便穩定測試爆炸回饋
    forceMinigame: (kind) => { forcedMinigameKind = kind || null; },
    forceBombWrong: () => {
      if (!DEBUG || !isHost() || !S || !S.bomb || S.bomb.phase !== "tick") return false;
      const wrong = [0, 1, 2, 3].find((i) => S.bomb.perm[i] !== 0);
      hostBombAnswer(S.bomb.holderId, wrong);
      return true;
    },
    holdTrustBots: (on) => { debugHoldTrustBots = !!on; },
    forceTrust: () => {
      if (!DEBUG || !isHost() || !S || S.status !== "playing") return false;
      hostStartTrustTrial(currentTurnPlayer()?.id || myId);
      return true;
    },
    forceTrustPartner: (partnerId) => {
      if (!DEBUG || !isHost() || !S || !S.trust) return false;
      hostConfirmTrustPartner(S.trust.landerId, partnerId || S.trust.partnerId);
      return true;
    },
    trustCorrectOpt: () => trustCorrectOpt(),
    trustWrongOpt: () => {
      if (!S || !S.trust) return 1;
      return [0, 1, 2, 3].find((i) => S.trust.perm[i] !== 0);
    },
    forceTrustAnswer: (playerId, correct) => {
      if (!DEBUG || !isHost() || !S || S.phase !== "trust_quiz" || !S.trust) return false;
      const opt = correct ? trustCorrectOpt() : [0, 1, 2, 3].find((i) => S.trust.perm[i] !== 0);
      hostTrustAnswer(playerId, opt);
      return true;
    },
    forceTrustChoice: (playerId, choice) => {
      if (!DEBUG || !isHost() || !S || S.phase !== "trust_split" || !S.trust) return false;
      hostTrustChoice(playerId, choice);
      return true;
    },
    holdBlindBoxBots: (on) => { debugHoldBlindBoxBots = !!on; },
    forceBlindBoxPrize: (prize) => { if (DEBUG && isHost()) forcedBlindBoxPrize = prize || null; },
    forceBlindBox: (advanceAfter) => {
      if (!DEBUG || !isHost() || !S || S.status !== "playing") return false;
      hostStartBlindBox(!!advanceAfter);
      return true;
    },
    forceBlindBoxBid: (playerId) => {
      if (!DEBUG || !isHost() || !S || S.phase !== "blindbox_bid") return false;
      hostBlindBoxBid(playerId || myId);
      return true;
    },
    forceBlindBoxSettle: () => {
      if (!DEBUG || !isHost() || !S || S.phase !== "blindbox_bid") return false;
      hostSettleBlindBox();
      return true;
    },
    shouldTriggerBlindBox: (round) => shouldTriggerBlindBox(round),
    setTurnsDone: (n) => {
      if (!DEBUG || !isHost() || !S) return;
      S.roster.forEach((r) => { r.turnsDone = Number(n) || 0; });
      pushState();
    },
    getChanceCards: () => CHANCE_CARDS.slice(),
    // 僅 debug=1：模擬某玩家抽道具 n 次（不改動遊戲狀態），統計翻盤型道具比例
    sampleItemDraws: (playerId, n) => {
      if (!DEBUG || !isHost() || !S) return null;
      const p = rosterP(playerId || myId);
      if (!p) return null;
      const savedSeq = S.underdogSupplySeq;
      const savedLast = S.lastUnderdogSupply;
      const underdog = isUnderdog(p);
      const counts = {};
      let comeback = 0;
      const total = Math.max(1, Number(n) || 1);
      for (let i = 0; i < total; i++) {
        const d = drawItemFor(p);
        counts[d.id] = (counts[d.id] || 0) + 1;
        if (COMEBACK_ITEM_IDS.includes(d.id)) comeback++;
      }
      S.underdogSupplySeq = savedSeq;
      S.lastUnderdogSupply = savedLast;
      return { underdog, total, comeback, rate: comeback / total, counts };
    },
    holdMinorityBots: (on) => { debugHoldMinorityBots = !!on; },
    forceMinority: () => {
      if (!DEBUG || !isHost() || !S || S.status !== "playing") return false;
      hostStartMinority(currentTurnPlayer()?.id || myId);
      return true;
    },
    forceMinorityVote: (playerId, pick) => {
      if (!DEBUG || !isHost() || !S || S.phase !== "minority_vote") return false;
      hostMinorityVote(playerId || myId, pick);
      return true;
    },
    forceMinoritySettle: () => {
      if (!DEBUG || !isHost() || !S || S.phase !== "minority_vote") return false;
      hostSettleMinority();
      return true;
    },
    getMinorityBank: () => MINORITY_QUESTIONS.slice(),
    forceQuizTimeout: () => {
      if (!DEBUG || !isHost() || !S || S.phase !== "quiz" || !S.q) return false;
      if (S.q.phase === "buzz") hostBuzzTimeout();
      else if (S.q.phase === "answer" && S.q.answering) hostAnswer(S.q.answering, -1);
      return true;
    },
    forceFinishMinigame: () => {
      if (!DEBUG || !isHost() || !S || S.phase !== "minigame") return false;
      hostFinishMinigame();
      return true;
    },
    forceDice2Roll: (playerId) => {
      if (!DEBUG || !isHost() || !S || S.phase !== "minigame" || !S.mg || S.mg.kind !== "dice2") return false;
      hostMgDice2Roll(playerId || myId);
      return true;
    },
    forceRpsPick: (playerId, hand) => {
      if (!DEBUG || !isHost() || !S || S.phase !== "minigame" || !S.mg || S.mg.kind !== "rps") return false;
      hostMgRpsPick(playerId || myId, hand || "rock");
      return true;
    },
    forceRpsFinish: () => {
      if (!DEBUG || !isHost() || !S || S.phase !== "minigame" || !S.mg || S.mg.kind !== "rps") return false;
      hostMgRpsFinish(S.mg.seq);
      return true;
    },
    forceSlotKind: (kind) => { if (DEBUG && isHost()) forcedSlotKind = kind || null; },
    duelBet: (pick, playerId) => {
      if (!DEBUG || !isHost() || !S) return false;
      hostDuelBet(playerId || myId, pick);
      return true;
    },
    setTurnTo: (playerId) => {
      if (!DEBUG || !isHost() || !S || S.status !== "playing") return false;
      const idx = S.roster.findIndex((r) => r.id === (playerId || myId));
      if (idx < 0) return false;
      stopHostTimer();
      clearBotTimers();
      S.turnIdx = idx;
      S.phase = "turn_ready";
      S.q = null;
      pushState();
      scheduleBotTurnIfNeeded();
      return true;
    },
    setShape: (playerId, shape) => {
      if (!DEBUG || !isHost() || !S) return false;
      const p = rosterP(playerId || myId);
      if (!p) return false;
      const sh = shapeOf(shape);
      p.shape = sh.id; p.av = sh.icon;
      if (sh.id === "monkey" && !p.monkeyLeft) p.monkeyLeft = skillsOn() ? MONKEY_MAX_USES : 0;
      if (sh.id === "polar") p.shield = skillsOn();
      pushState();
      return true;
    },
    setSkillsEnabled: (on) => {
      if (!DEBUG || !isHost() || !S) return false;
      S.skillsEnabled = !!on;
      pushState();
      return true;
    },
    forceDice2Pair: (d1, d2) => { if (DEBUG && isHost()) forcedDice2Pair = [Number(d1), Number(d2)]; },
    forceMinigameStart: (kind) => {
      if (!DEBUG || !isHost() || !S || S.status !== "playing") return false;
      forcedMinigameKind = kind || null;
      hostStartMinigame(currentTurnPlayer()?.id || myId);
      return true;
    },
    holdMinigameBots: (on) => { if (DEBUG && isHost()) debugHoldMgBots = !!on; },
    forceXmasBombs: (arr) => { if (DEBUG && isHost()) forcedXmasBombs = Array.isArray(arr) ? arr.slice(0, 2) : null; },
    mgUniquePick: (playerId, num) => { if (DEBUG && isHost()) hostMgUniquePick(playerId || myId, num); },
    mgUniqueFinish: () => { if (DEBUG && isHost() && S && S.mg) hostMgUniqueFinish(S.mg.seq); },
    mgMostLikelyVote: (playerId, targetId) => { if (DEBUG && isHost()) hostMgMostLikelyVote(playerId || myId, targetId); },
    mgMostLikelyFinish: () => { if (DEBUG && isHost() && S && S.mg) hostMgMostLikelyFinish(S.mg.seq); },
    mgXmasPick: (playerId, idx) => { if (DEBUG && isHost()) hostMgXmasPick(playerId || myId, idx); },
    mgXmasFinish: () => { if (DEBUG && isHost() && S && S.mg) hostMgXmasFinish(S.mg.seq); },
    forceBalloonPopMs: (ms) => { if (DEBUG && isHost()) forcedBalloonPopMs = ms == null ? null : Number(ms); },
    mgBalloonCashout: (playerId) => { if (DEBUG && isHost()) hostMgBalloonCashout(playerId || myId); },
    forceMiningRolls: (arr) => { if (DEBUG && isHost()) forcedMiningRolls = Array.isArray(arr) ? arr.slice() : null; },
    mgMiningDig: (playerId) => { if (DEBUG && isHost()) hostMgMiningDig(playerId || myId); },
    mgMiningEscape: (playerId) => { if (DEBUG && isHost()) hostMgMiningEscape(playerId || myId); },
    getLastMgKind: () => (S ? S.lastMgKind : ""),
    forceSlotStart: (playerId) => {
      if (!DEBUG || !isHost() || !S || S.status !== "playing") return false;
      const p = rosterP(playerId || currentTurnPlayer()?.id || myId);
      hostStartSlot(p.id, p.pos, 0);
      return true;
    },
    useItemOn: (playerId, itemId, targetId, val) => {
      if (!DEBUG || !isHost() || !S) return false;
      const p = rosterP(playerId);
      if (!p) return false;
      if (S.phase !== "turn_ready") S.phase = "turn_ready";
      p.items = [itemId];
      hostUseItem(p.id, 0, targetId, val);
      return true;
    },
    answerQuiz: (playerId, correct) => {
      if (!DEBUG || !isHost() || !S || S.phase !== "quiz" || !S.q) return false;
      const q = S.q;
      if (q.phase === "buzz") {
        if (q.answering) return false;
        hostBuzz(playerId, 500, q.seq, q.round);
      }
      if (q.phase !== "answer") return false;
      const who = q.answering;
      const opt = correct ? q.perm.indexOf(0) : [0, 1, 2, 3].find((i) => q.perm[i] !== 0);
      hostAnswer(who, opt, q.seq, q.round);
      return true;
    },
    skillsTable: () => JSON.parse(JSON.stringify(CHAR_SKILLS)),
    pickMonkey: (delta) => {
      if (!DEBUG || !isHost() || !S || S.phase !== "monkey_pick" || !S.monkeyPick) return false;
      hostConfirmMonkeyPick(S.monkeyPick.playerId, Number(delta) || 0);
      return true;
    },
    forceRollRemote: (dice) => {
      if (!DEBUG || !isHost() || !S || S.phase !== "turn_ready") return false;
      hostRoll(currentTurnPlayer().id, dice, { fromRemote: true });
      return true;
    },
    setTurnIdx: (idx) => {
      if (!DEBUG || !isHost() || !S) return false;
      stopHostTimer();
      clearBotTimers();
      S.q = null; S.chance = null; S.duel = null; S.bomb = null; S.trust = null; S.catPick = null; S.monkeyPick = null; S.counter = null; S.mg = null; S.slot = null;
      S.turnIdx = ((Number(idx) || 0) % S.roster.length + S.roster.length) % S.roster.length;
      S.phase = "turn_ready";
      pushState();
      return true;
    },
    forceDuelStart: (challengerId, oppId, stake) => {
      if (!DEBUG || !isHost() || !S || S.status !== "playing") return false;
      stopHostTimer(); clearBotTimers();
      hostStartDuelSetup(challengerId || currentTurnPlayer()?.id || myId);
      if (oppId) {
        hostConfirmDuel(challengerId || currentTurnPlayer()?.id || myId, oppId, stake || 100, null);
      }
      return true;
    },
    sendIntent: (m) => { if (DEBUG) sendIntent(m); },
    leaveRoom: () => { if (DEBUG) leaveRoom(); },
    pullSlot: () => {
      if (!DEBUG || !isHost() || !S || S.phase !== "slot") return false;
      hostPullSlot(S.slot && S.slot.playerId, false);
      return true;
    },
    lookAtStartSlot: () => { if (board3d && board3d.lookAtStartSlot) board3d.lookAtStartSlot(); },
    getSlotMachineLayout: () => (board3d && board3d.getSlotMachineLayout ? board3d.getSlotMachineLayout() : null),
    getTileScreenPos: (idx) => (board3d && board3d.getTileScreenPos ? board3d.getTileScreenPos(idx) : null),
    pickTile: (x, y) => (board3d && board3d.pickTile ? board3d.pickTile(x, y) : -1),
    getSession: () => v34LoadSession(),
    simulateDisconnect: () => v34DebugDisconnect(),
    reconnectInfo: () => ({ active: RC.active, attempt: RC.attempt, joined: v34ChannelJoined(), multi: v34IsMultiplayer(), myId, offline: Object.assign({}, v34Offline) }),
    itemClasses: () => ({ active: V34_ACTIVE_ITEMS.slice(), situational: V34_SITUATIONAL_ITEMS.slice() })
  };
}

$("btn-slot-pull")?.addEventListener("click", () => {
  sendIntent({ type: "slot_pull" });
});

$("btn-counter-block").addEventListener("click", () => {
  sendIntent({ type: "shield_counter", block: true });
});
$("btn-counter-skip").addEventListener("click", () => {
  sendIntent({ type: "shield_counter", block: false });
});
document.querySelectorAll("#heckle-bar [data-heckle]").forEach((b) => {
  b.addEventListener("click", () => {
    sendHeckle(b.getAttribute("data-heckle"));
  });
});

initEmoteUI();
joinLobby();

function scheduleBoardModelPreload() {
  const start = () => {
    try { preloadBoardModels(); } catch (e) {}
  };
  const kick = () => {
    if (typeof requestIdleCallback === "function") requestIdleCallback(start, { timeout: 1200 });
    else start();
  };
  setTimeout(kick, 400);
}
scheduleBoardModelPreload();

/* =========================================================
   v33：規則圖鑑、戰況紀錄、離開確認、聲音面板、輪到你提醒、跳分與超車提示
   ========================================================= */
let rankUpPid = null;
let rankUpUntil = 0;
const V33 = {
  log: [],
  lastBannerSeq: 0,
  lastBanner: "",
  scores: null,
  ranks: null,
  gameActive: false,
  myTurn: false,
  popStagger: 0,
  lastPopAt: 0,
  guideTab: "tiles"
};

function v33RoundLabel() {
  if (!S || !S.roster || !S.roster.length) return "";
  const maxR = S.settings && S.settings.maxRounds;
  const minTurns = Math.min(...S.roster.map((r) => r.turnsDone || 0)) + 1;
  return maxR > 0 ? "第 " + Math.min(minTurns, maxR) + " 輪" : "第 " + minTurns + " 輪";
}

function v33Log(msg, kind) {
  msg = String(msg || "").trim();
  if (!msg) return;
  const last = V33.log[0];
  if (last && last.msg === msg) return; // 避免同一句重複洗版
  V33.log.unshift({ round: v33RoundLabel(), msg, kind: kind || "" });
  if (V33.log.length > 25) V33.log.length = 25;
  const modal = $("modal-log");
  if (modal && !modal.classList.contains("hidden")) renderBattleLog();
}

function renderBattleLog() {
  const list = $("battle-log-list");
  if (!list) return;
  if (!V33.log.length) {
    list.innerHTML = '<li class="bl-empty">還沒有戰況，開始玩之後這裡會記下重要事件！</li>';
    return;
  }
  list.innerHTML = V33.log.map((e) =>
    '<li class="' + (e.kind === "rank" ? "bl-rank" : "") + '">' +
    (e.round ? '<span class="bl-round">' + esc(e.round) + "</span>" : "") +
    '<span class="bl-msg">' + esc(e.msg) + "</span></li>"
  ).join("");
}

/* ---------- 規則圖鑑內容（直接讀遊戲目前的格子、道具、技能資料） ---------- */
const TILE_GUIDE_DESC = {
  START: "經過或停在起點時，會玩一次歡樂拉霸機，有機會加分、拿道具，拉到炸彈三連會扣分。",
  MINIGAME: "隨機挑戰 9 種派對小遊戲之一（擲骰比大小、記憶翻牌、猜拳、少數派、獨一無二最小數、誰最可能、聖誕九宮格、氣球膽小鬼、貪心挖礦），表現好就得分。其中「✌️ 猜拳大亂鬥」不分莊家，全場同時秘密出拳，場上剛好只剩兩種拳時贏的那方每人 +100 分（最後衝刺 ×1.5 為 +150）；「🎈 氣球膽小鬼」全場共用氣球自動充氣、隨時按見好就收拿獎金，爆掉本局 0 分不倒扣；「⛏️ 貪心挖礦」各自挑戰往深層挖寶石，越深分數越高但塌方機率遞增，塌方本局 0 分不倒扣。",
  ITEM: "抽 1 張道具卡。道具袋最多放 3 張，滿了會自動換成 +80 分。",
  CATEGORY: "從目前題庫隨機抽一個分類，全場搶答，搶到並答對可得 180 分。",
  SOLO: "只有踩到的人能作答，可以自己挑題目分類，答對得 150 分。",
  CHANCE: "抽一張命運卡：可能拿到紅包、全員加分、前進、後退、偷第一名的分、被罰款或拿到道具。",
  DUEL: "點名一位對手 1 對 1 搶答並押注，其他玩家可以在場外下注。",
  BOMB: "限時炸彈接力快問快答，炸彈在大家之間傳遞，爆炸時拿著炸彈的人會扣分。",
  TRUST: "找一位隊友合作答題，答對後兩人秘密選「平分」或「獨吞」，看看彼此信不信任！",
  MINE_TILE: "停在這裡會埋下一顆地雷，之後踩到的人扣 150 分。",
  BONUS: "直接領取 +120 分紅利。"
};
const ITEM_GUIDE_WHEN = {
  double: "輪到你擲骰前，或答題進行中都能用。",
  steal: "輪到你擲骰前使用，並選一位對手。",
  rob_leader: "輪到你擲骰前使用。",
  remote_dice: "輪到你擲骰前使用，直接挑想要的點數。",
  shield: "輪到你擲骰前使用，先套好比較安心。",
  freeze: "輪到你擲骰前使用，並選一位對手。",
  fifty_fifty: "輪到你擲骰前，或輪到你作答時都能用。",
  teleport: "輪到你擲骰前使用。",
  swap_score: "輪到你擲骰前使用，並選一位對手。",
  landmine: "輪到你擲骰前使用，埋在你目前站的格子。",
  assign_cat: "輪到你擲骰前使用，選對手和題目類別。",
  heist_top: "輪到你擲骰前使用。",
  golden_double: "輪到你擲骰前，或答題進行中都能用。"
};

function renderGuide() {
  const body = $("guide-body");
  if (!body) return;
  document.querySelectorAll("#modal-guide [data-guide-tab]").forEach((b) => {
    const on = b.getAttribute("data-guide-tab") === V33.guideTab;
    b.classList.toggle("active", on);
    b.setAttribute("aria-selected", on ? "true" : "false");
  });
  let html = "";
  if (V33.guideTab === "tiles") {
    const seen = [];
    TILES.forEach((t) => { if (!seen.some((x) => x.type === t.type)) seen.push(t); });
    const order = ["START", "SOLO", "CATEGORY", "ITEM", "BONUS", "CHANCE", "DUEL", "MINIGAME", "BOMB", "TRUST", "MINE_TILE"];
    seen.sort((a, b) => {
      const ia = order.indexOf(a.type), ib = order.indexOf(b.type);
      return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
    });
    html = '<ul class="guide-list">' + seen.map((t) => {
      const count = TILES.filter((x) => x.type === t.type).length;
      const label = tileLabel(t).replace(/^\S+\s*/, "");
      return '<li class="guide-item" data-tile="' + esc(t.type) + '"><span class="guide-ico">' + t.icon + "</span>" +
        '<div class="guide-txt"><div class="guide-name">' + esc(label) + '<span class="guide-tag">棋盤上 ' + count + " 格</span></div>" +
        '<div class="guide-desc">' + esc(TILE_GUIDE_DESC[t.type] || tileNext(t)) + "</div></div></li>";
    }).join("") + "</ul>" +
      '<p class="guide-note" style="margin-top:8px">💥 另外，玩家可以用「地雷卡」或佈雷站在格子上埋地雷，踩到的人扣 150 分。🎁 神秘盲盒競標會在固定輪數出現，全場一起喊價。</p>';
  } else if (V33.guideTab === "items") {
    html = '<p class="guide-note">道具在「輪到你、還沒擲骰」時可以從下方道具列使用；標示答題中可用的，在題目出現時也能按。</p>' +
      '<ul class="guide-list">' + ITEM_IDS.map((id) => {
        const it = ITEMS[id];
        return '<li class="guide-item" data-item="' + esc(id) + '"><span class="guide-ico">' + it.icon + "</span>" +
          '<div class="guide-txt"><div class="guide-name">' + esc(it.name) + (it.blindBoxOnly ? '<span class="guide-tag gold">盲盒限定</span>' : "") + "</div>" +
          '<div class="guide-desc">' + esc(it.desc) + "</div>" +
          '<div class="guide-when">🕒 ' + esc(ITEM_GUIDE_WHEN[id] || "輪到你擲骰前使用。") + "</div></div></li>";
      }).join("") + "</ul>";
  } else {
    const on = skillsOn();
    html = '<p class="guide-note">' + (on ? "角色技能會自動發動，不用按任何按鈕。" : "這一局的角色技能已關閉，以下僅供參考。") + "</p>" +
      '<ul class="guide-list">' + PAWN_SHAPES.map((sh) => {
        const sk = CHAR_SKILLS[sh.id];
        if (!sk) return "";
        return '<li class="guide-item" data-skill="' + esc(sh.id) + '"><span class="guide-ico">' + sh.icon + "</span>" +
          '<div class="guide-txt"><div class="guide-name">' + esc(sh.name) + '<span class="guide-tag">' + esc(sk.name) + "</span></div>" +
          '<div class="guide-desc">' + esc(sk.desc) + "</div></div></li>";
      }).join("") + "</ul>";
  }
  body.innerHTML = html;
  body.scrollTop = 0;
}

/* ---------- 彈窗開關 ---------- */
function openV33Modal(id) {
  closeAudioPopover();
  if (typeof closeTileInspect === "function") closeTileInspect();
  ["modal-guide", "modal-log", "modal-leave-confirm"].forEach((m) => {
    const el = $(m);
    if (el) el.classList.toggle("hidden", m !== id);
  });
  if (id === "modal-guide") renderGuide();
  if (id === "modal-log") renderBattleLog();
  if (id === "modal-leave-confirm") {
    const c = $("leave-cancel");
    if (c) c.focus({ preventScroll: true });
  }
}
function closeV33Modals() {
  ["modal-guide", "modal-log", "modal-leave-confirm"].forEach((m) => {
    const el = $(m);
    if (el) el.classList.add("hidden");
  });
}
function v33AnyModalOpen() {
  return ["modal-guide", "modal-log", "modal-leave-confirm"].some((m) => {
    const el = $(m);
    return el && !el.classList.contains("hidden");
  });
}

$("btn-rules-guide").addEventListener("click", () => openV33Modal("modal-guide"));
$("btn-battle-log").addEventListener("click", () => openV33Modal("modal-log"));
$("guide-close").addEventListener("click", closeV33Modals);
$("log-close").addEventListener("click", closeV33Modals);
$("leave-cancel").addEventListener("click", closeV33Modals);
$("leave-ok").addEventListener("click", () => {
  closeV33Modals();
  leaveRoom(false);
});
["modal-guide", "modal-log", "modal-leave-confirm"].forEach((m) => {
  $(m).addEventListener("click", (e) => { if (e.target === $(m)) closeV33Modals(); });
});
document.querySelectorAll("#modal-guide [data-guide-tab]").forEach((b) => {
  b.addEventListener("click", () => {
    V33.guideTab = b.getAttribute("data-guide-tab");
    renderGuide();
  });
});

/* ---------- 聲音設定面板 ---------- */
function syncAudioPopover() {
  if (!window.QM_SFX.getAudioSettings) return;
  const a = window.QM_SFX.getAudioSettings();
  const setSw = (id, on) => {
    const el = $(id);
    el.setAttribute("aria-checked", on ? "true" : "false");
  };
  setSw("ap-bgm-toggle", a.bgmOn);
  setSw("ap-sfx-toggle", a.sfxOn);
  $("ap-bgm-vol").value = String(a.bgmVol);
  $("ap-sfx-vol").value = String(a.sfxVol);
  $("ap-bgm-val").textContent = a.bgmVol + "%";
  $("ap-sfx-val").textContent = a.sfxVol + "%";
  $("ap-bgm-vol").parentElement.classList.toggle("is-off", !a.bgmOn);
  $("ap-sfx-vol").parentElement.classList.toggle("is-off", !a.sfxOn);
  const allMuted = window.QM_SFX.isMuted();
  $("ap-mute-all").textContent = allMuted ? "🔊 恢復聲音" : "🔇 一鍵靜音";
  syncMuteBtn();
}
function positionAudioPopover() {
  const pop = $("audio-popover");
  const btn = $("btn-mute");
  if (!pop || !btn) return;
  const r = btn.getBoundingClientRect();
  const pw = pop.offsetWidth || 250;
  const ph = pop.offsetHeight || 220;
  let left = r.right - pw;
  left = Math.max(8, Math.min(left, window.innerWidth - pw - 8));
  let top = r.bottom + 8;
  if (top + ph > window.innerHeight - 8) top = Math.max(8, r.top - ph - 8);
  pop.style.left = Math.round(left) + "px";
  pop.style.top = Math.round(top) + "px";
}
function toggleAudioPopover() {
  const pop = $("audio-popover");
  if (pop.classList.contains("hidden")) {
    syncAudioPopover();
    pop.classList.remove("hidden");
    positionAudioPopover();
    $("btn-mute").setAttribute("aria-expanded", "true");
  } else {
    closeAudioPopover();
  }
}
function closeAudioPopover() {
  const pop = $("audio-popover");
  if (!pop || pop.classList.contains("hidden")) return;
  pop.classList.add("hidden");
  $("btn-mute").setAttribute("aria-expanded", "false");
}
$("audio-popover").addEventListener("click", (e) => e.stopPropagation());
$("audio-popover").addEventListener("pointerdown", (e) => e.stopPropagation());
document.addEventListener("pointerdown", (e) => {
  const pop = $("audio-popover");
  if (!pop || pop.classList.contains("hidden")) return;
  if (pop.contains(e.target) || $("btn-mute").contains(e.target)) return;
  closeAudioPopover();
});
window.addEventListener("resize", () => positionAudioPopover());
$("ap-bgm-toggle").addEventListener("click", () => {
  unlockGameAudio();
  const a = window.QM_SFX.getAudioSettings();
  window.QM_SFX.setAudioSettings({ bgmOn: !a.bgmOn });
  syncAudioPopover();
});
$("ap-sfx-toggle").addEventListener("click", () => {
  const a = window.QM_SFX.getAudioSettings();
  window.QM_SFX.setAudioSettings({ sfxOn: !a.sfxOn });
  syncAudioPopover();
  if (!a.sfxOn && window.QM_SFX.emote) window.QM_SFX.emote();
});
$("ap-bgm-vol").addEventListener("input", (e) => {
  unlockGameAudio();
  window.QM_SFX.setAudioSettings({ bgmVol: Number(e.target.value) });
  syncAudioPopover();
});
$("ap-sfx-vol").addEventListener("input", (e) => {
  window.QM_SFX.setAudioSettings({ sfxVol: Number(e.target.value) });
  syncAudioPopover();
});
$("ap-sfx-vol").addEventListener("change", () => {
  if (window.QM_SFX.emote) window.QM_SFX.emote();
});
$("ap-mute-all").addEventListener("click", () => {
  unlockGameAudio();
  window.QM_SFX.setAllMuted(!window.QM_SFX.isMuted());
  syncAudioPopover();
});
syncMuteBtn();

document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  if (v33AnyModalOpen()) {
    closeV33Modals();
    e.stopPropagation();
  }
  closeAudioPopover();
});

/* ---------- 輪到你提醒 ---------- */
function setMyTurnCue(on, announce) {
  const scr = $("scr-game");
  const roll = $("btn-roll");
  scr.classList.toggle("my-turn-pulse", !!on);
  roll.classList.toggle("turn-attention", !!on);
  if (on && announce && window.QM_SFX.yourTurn) window.QM_SFX.yourTurn();
}

/* ---------- 頭頂跳分 ---------- */
function spawnScorePop(pid, delta) {
  const layer = $("score-fx-layer");
  if (!layer || !delta) return;
  const w = layer.clientWidth || window.innerWidth;
  const h = layer.clientHeight || window.innerHeight;
  let x = w * 0.5, y = h * 0.4;
  let placed = false;
  const pt = board3d && board3d.getPawnScreenPos ? board3d.getPawnScreenPos(pid) : (board3d && board3d.projectPawnScreen ? board3d.projectPawnScreen(pid) : null);
  if (pt && pt.visible) {
    x = pt.x;
    y = pt.y;
    placed = true;
  }
  if (!placed) {
    const pill = $("hud-players").querySelector('[data-pid="' + (window.CSS && CSS.escape ? CSS.escape(pid) : pid) + '"]');
    if (pill) {
      const lr = layer.getBoundingClientRect();
      const pr = pill.getBoundingClientRect();
      x = pr.left - lr.left + pr.width / 2;
      y = pr.bottom - lr.top + 34;
    }
  }
  const hudBottom = $("hud-players").getBoundingClientRect().bottom - layer.getBoundingClientRect().top;
  x = Math.max(36, Math.min(w - 36, x));
  y = Math.max(hudBottom + 40, Math.min(h - 120, y));
  const now = Date.now();
  if (now - V33.lastPopAt < 500) V33.popStagger++;
  else V33.popStagger = 0;
  V33.lastPopAt = now;
  const el = document.createElement("div");
  el.className = "score-pop " + (delta > 0 ? "plus" : "minus") + (delta >= 200 ? " big" : "");
  el.dataset.pid = pid;
  el.dataset.delta = String(delta);
  el.textContent = (delta > 0 ? "+" : "-") + Math.abs(delta).toLocaleString();
  el.style.left = Math.round(x + (V33.popStagger % 2 ? 26 : 0) * (V33.popStagger ? 1 : 0)) + "px";
  el.style.top = Math.round(y) + "px";
  el.style.animationDelay = (V33.popStagger * 0.14) + "s";
  if (V33.popStagger) el.style.opacity = "0";
  layer.appendChild(el);
  setTimeout(() => el.remove(), 1500 + V33.popStagger * 140);
}

/* ---------- 名次計算 ---------- */
function v33Ranks(roster) {
  const sorted = roster.slice().sort((a, b) => b.score - a.score);
  const ranks = {};
  let rank = 0;
  sorted.forEach((p, i) => {
    if (i === 0 || p.score < sorted[i - 1].score) rank = i + 1;
    ranks[p.id] = rank;
  });
  return ranks;
}
function showRankToast(text) {
  const wrap = $("rank-toast-wrap");
  if (!wrap) return;
  const el = document.createElement("div");
  el.className = "rank-toast";
  el.textContent = text;
  wrap.appendChild(el);
  while (wrap.children.length > 2) wrap.firstElementChild.remove();
  setTimeout(() => el.remove(), 2700);
}
function highlightRankPill(pid) {
  rankUpPid = pid;
  rankUpUntil = Date.now() + 2500;
  const apply = () => {
    const pill = $("hud-players").querySelector('[data-pid="' + (window.CSS && CSS.escape ? CSS.escape(pid) : pid) + '"]');
    if (pill) pill.classList.add("rank-up");
  };
  apply();
  setTimeout(() => {
    if (Date.now() >= rankUpUntil) {
      rankUpPid = null;
      document.querySelectorAll("#hud-players .rank-up").forEach((el) => el.classList.remove("rank-up"));
    }
  }, 2600);
}

/* ---------- 每次畫面更新後檢查 ---------- */
function v33AfterRender(myTurnReady) {
  if (!S) return;
  if (S.status !== "playing") {
    if (S.status === "result" && V33.gameActive) v33TrackScores(false);
    if (S.status === "lobby") v33Reset();
    if (V33.myTurn) { V33.myTurn = false; setMyTurnCue(false, false); }
    return;
  }
  if (!V33.gameActive) {
    v33Reset();
    V33.gameActive = true;
    v33Log("🎲 遊戲開始！祝大家玩得開心～");
  }

  // 戰況紀錄：事件條每更新一次記一筆
  const bs = S.bannerSeq || 0;
  if (bs !== V33.lastBannerSeq) {
    V33.lastBannerSeq = bs;
    if (S.banner) v33Log(S.banner);
  }

  v33TrackScores(true);

  // 輪到你擲骰
  const on = !!myTurnReady;
  if (on !== V33.myTurn) {
    V33.myTurn = on;
    setMyTurnCue(on, on);
  } else if (!on) {
    $("scr-game").classList.remove("my-turn-pulse");
    $("btn-roll").classList.remove("turn-attention");
  }
}

function v33Reset() {
  V33.log = [];
  V33.lastBannerSeq = S ? (S.bannerSeq || 0) : 0;
  V33.scores = null;
  V33.ranks = null;
  V33.gameActive = false;
  rankUpPid = null;
  const layer = $("score-fx-layer");
  if (layer) layer.innerHTML = "";
  const wrap = $("rank-toast-wrap");
  if (wrap) wrap.innerHTML = "";
  closeV33Modals();
  closeAudioPopover();
}

function v33TrackScores(fx) {
  const roster = S.roster || [];
  const prev = V33.scores;
  const prevRanks = V33.ranks;
  const cur = {};
  roster.forEach((p) => { cur[p.id] = p.score || 0; });
  const ranks = v33Ranks(roster);
  V33.scores = cur;
  V33.ranks = ranks;
  if (!prev) return; // 第一次看到這局，只記錄基準

  const changes = [];
  roster.forEach((p) => {
    if (!(p.id in prev)) return;
    const d = cur[p.id] - prev[p.id];
    if (d !== 0) changes.push({ p, d });
  });
  if (!changes.length) return;
  if (fx) changes.forEach((c) => spawnScorePop(c.p.id, c.d));

  const anyPositive = roster.some((p) => (p.score || 0) > 0);
  if (!anyPositive || !prevRanks) return;

  // 升上第 1 名
  const newLeaders = roster.filter((p) => ranks[p.id] === 1 && prevRanks[p.id] > 1 && cur[p.id] > (prev[p.id] || 0) - 0 && (changes.some((c) => c.p.id === p.id) || roster.some((o) => prevRanks[o.id] === 1 && cur[o.id] < (prev[o.id] || 0))));
  if (newLeaders.length) {
    newLeaders.forEach((p) => {
      const icon = shapeOf(p.shape).icon;
      const text = "⬆️ " + icon + " " + p.name + " 升至第 1 名！";
      if (fx) {
        showRankToast(text);
        highlightRankPill(p.id);
      }
      v33Log(text, "rank");
    });
    return;
  }
  // 其他名次超車（分數變動夠明顯才記）
  roster.forEach((p) => {
    const before = prevRanks[p.id];
    const after = ranks[p.id];
    if (before == null || after >= before) return;
    const swing = Math.abs(cur[p.id] - (prev[p.id] || 0));
    if (swing < 50 && !changes.some((c) => c.p.id !== p.id && c.d < 0)) return;
    v33Log("⬆️ " + shapeOf(p.shape).icon + " " + p.name + " 超車升至第 " + after + " 名！", "rank");
  });
}

/* =========================================================
   v34：點格說明、斷線自動重連、道具時機提示＋效果說明
   ========================================================= */

/* ---------- #5 棋盤點格說明 ---------- */
const V34 = {
  inspectIdx: -1,
  inspectOpenedAt: 0,
  itemFxSeq: 0,
  promptDismissed: "",
  promptKey: ""
};

function v34TileDesc(t) {
  if (!t) return "";
  if (TILE_GUIDE_DESC[t.type]) return TILE_GUIDE_DESC[t.type];
  if (t.type === "BUZZ") return t.pts >= 250 ? "全場搶答，搶到並答對可得 " + t.pts + " 分！" : "全場搶答，搶到並答對就得分。";
  return "停在這裡會觸發這一格的事件。";
}

function v34TileName(t) {
  if (!t) return "";
  return tileLabel(t).replace(/^\S+\s*/, "") || t.short;
}

function openTileInspect(idx, clientX, clientY) {
  const card = $("tile-inspect-card");
  const t = TILES[idx];
  if (!card || !t || !S || S.status !== "playing") return;
  V34.inspectIdx = idx;
  V34.inspectOpenedAt = Date.now();
  $("tic-num").textContent = "#" + idx;
  $("tic-icon").textContent = t.icon || "";
  $("tic-name").textContent = v34TileName(t);
  $("tic-desc").textContent = v34TileDesc(t);
  const mined = !!(S.mines && S.mines[idx]);
  $("tic-mine").classList.toggle("hidden", !mined);
  card.classList.remove("hidden");
  card.dataset.tile = String(idx);
  // 放在點擊位置附近，並確保不超出畫面
  const box = $("board-container").getBoundingClientRect();
  const cw = card.offsetWidth || 260;
  const ch = card.offsetHeight || 120;
  let x = (clientX == null ? box.width / 2 : clientX - box.left) + 12;
  let y = (clientY == null ? box.height / 2 : clientY - box.top) + 12;
  if (x + cw > box.width - 8) x = (clientX == null ? box.width / 2 : clientX - box.left) - cw - 12;
  if (y + ch > box.height - 8) y = (clientY == null ? box.height / 2 : clientY - box.top) - ch - 12;
  x = Math.max(8, Math.min(box.width - cw - 8, x));
  y = Math.max(8, Math.min(box.height - ch - 8, y));
  card.style.left = Math.round(x) + "px";
  card.style.top = Math.round(y) + "px";
}

function closeTileInspect() {
  const card = $("tile-inspect-card");
  if (card) card.classList.add("hidden");
  V34.inspectIdx = -1;
}

function v34BindBoardTaps() {
  if (!board3d || board3d._v34TapBound) return;
  board3d._v34TapBound = true;
  board3d.onTileTap = (idx, x, y) => openTileInspect(idx, x, y);
  board3d.onEmptyTap = () => closeTileInspect();
}

$("tile-inspect-close").addEventListener("click", (e) => { e.stopPropagation(); closeTileInspect(); });
document.addEventListener("pointerdown", (e) => {
  const card = $("tile-inspect-card");
  if (!card || card.classList.contains("hidden")) return;
  if (card.contains(e.target)) return;
  if (e.target && e.target.id === "board-canvas") return; // 點棋盤由棋盤自己判斷要換一格或關閉
  closeTileInspect();
}, true);
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") closeTileInspect();
});

/* ---------- #9 道具分類 ---------- */
// 主動策略類：玩家自己決定何時從道具欄使用，不自動跳詢問
const V34_ACTIVE_ITEMS = ["steal", "rob_leader", "remote_dice", "freeze", "teleport", "swap_score", "landmine", "assign_cat", "heist_top", "shield"];
// 時機限定／反應類：只在特定當下用得到，當下自動跳一鍵提示
const V34_SITUATIONAL_ITEMS = ["fifty_fifty", "double", "golden_double"];

function v34SituationalAvailable() {
  if (!S || S.status !== "playing") return { key: "", host: null, items: [] };
  const me = rosterP(myId);
  if (!me || !me.items || !me.items.length) return { key: "", host: null, items: [] };
  const items = [];
  let host = null;
  let key = "";
  if (S.phase === "quiz" && S.q && !$("modal-quiz").classList.contains("hidden")) {
    const q = S.q;
    if (q.phase === "reveal") return { key: "", host: null, items: [] };
    const can50 = q.phase === "answer" && q.answering === myId && me.items.includes("fifty_fifty") && (!q.eliminated || !q.eliminated.length);
    const canDblBuzz = q.phase === "buzz" && !(q.locked || []).includes(myId) &&
      (q.mode !== "DUEL" || !q.duel || myId === q.duel.challengerId || myId === q.duel.opponentId);
    const canDblAns = q.phase === "answer" && q.answering === myId;
    if (can50) items.push("fifty_fifty");
    if ((canDblBuzz || canDblAns) && me.items.includes("double") && !me.doubleNext) items.push("double");
    if ((canDblBuzz || canDblAns) && me.items.includes("golden_double") && !me.goldenDouble) items.push("golden_double");
    host = $("quiz-items");
    key = "quiz:" + q.seq + ":" + (q.round || 1) + ":" + q.phase;
  } else if (S.phase === "bomb_relay" && S.bomb && S.bomb.phase === "tick" && !$("modal-bomb").classList.contains("hidden")) {
    const b = S.bomb;
    const bElim = Array.isArray(b.eliminated) ? b.eliminated : [];
    if (b.holderId === myId && me.items.includes("fifty_fifty") && !bElim.length) items.push("fifty_fifty");
    host = $("bomb-items");
    key = "bomb:" + (b.seq || 0) + ":" + (b.passSeq || b.holderId);
  } else if (S.phase === "trust_quiz" && S.trust && !$("modal-trust").classList.contains("hidden")) {
    const t = S.trust;
    const myAns = t.answers ? t.answers[myId] : null;
    const myElim = (t.eliminated && t.eliminated[myId]) || [];
    if (isTrustMember(myId) && me.items.includes("fifty_fifty") && myAns == null && !myElim.length) items.push("fifty_fifty");
    host = $("trust-items");
    key = "trust:" + (t.seq || 0);
  }
  return { key, host, items };
}

// v35：時機道具提示裡每張卡的一行白話功能說明
const V35_ITEM_SHORT = {
  fifty_fifty: "刪掉 2 個錯誤選項",
  double: "這題答對得分 ×2",
  golden_double: "答對得分 ×2，再 +100 分"
};

function v34UpdateItemPrompt() {
  const el = $("item-prompt");
  if (!el) return;
  const av = v34SituationalAvailable();
  if (!av.items.length || !av.host) {
    if (!el.classList.contains("hidden")) el.classList.add("hidden");
    V34.promptKey = "";
    return;
  }
  const key = av.key + "|" + av.items.join(",");
  if (V34.promptDismissed === key) {
    el.classList.add("hidden");
    return;
  }
  if (V34.promptKey === key && !el.classList.contains("hidden") && el.parentElement === av.host.parentElement) return;
  V34.promptKey = key;
  el.innerHTML = '<div class="ip-head"><span class="ip-text">現在可以使用道具，要使用嗎？</span>' +
    '<button type="button" class="ip-skip" data-prompt-skip="1" aria-label="先不用">✕</button></div>' +
    av.items.map((id) => '<div class="ip-row"><span class="ip-desc">' + esc(V35_ITEM_SHORT[id] || ITEMS[id].desc) + '</span>' +
      '<button type="button" class="ip-use" data-prompt-item="' + id + '">使用' + esc(ITEMS[id].name) + "</button></div>").join("");
  el.classList.add("in-modal");
  el.classList.remove("hidden");
  if (av.host.nextSibling !== el) av.host.parentElement.insertBefore(el, av.host.nextSibling);
  el.querySelectorAll("[data-prompt-item]").forEach((b) => {
    b.addEventListener("click", () => {
      sendIntent({ type: "use_live_item", itemId: b.getAttribute("data-prompt-item") });
      el.classList.add("hidden");
    });
  });
  const skip = el.querySelector("[data-prompt-skip]");
  if (skip) skip.addEventListener("click", () => { V34.promptDismissed = key; el.classList.add("hidden"); });
}

/* ---------- #9 使用後效果說明 ---------- */
let v34ToastTimer = null;
let v34ToastFadeTimer = null;
function showItemEffectToast(text) {
  const el = $("item-effect-toast");
  if (!el || !text) return;
  el.textContent = text;
  el.classList.remove("hidden", "fade");
  clearTimeout(v34ToastTimer);
  clearTimeout(v34ToastFadeTimer);
  v34ToastTimer = setTimeout(() => {
    el.classList.add("fade");
    v34ToastFadeTimer = setTimeout(() => el.classList.add("hidden"), 480);
  }, 3000);
}

function v34CheckItemFx() {
  if (!S) return;
  const seq = S.itemFxSeq || 0;
  if (S.status !== "playing") { V34.itemFxSeq = seq; return; }
  if (seq === V34.itemFxSeq) return;
  const first = V34.itemFxSeq === 0 && !V34.fxInit;
  V34.fxInit = true;
  V34.itemFxSeq = seq;
  if (first && !S.lastItemFx) return;
  const fx = S.lastItemFx;
  if (!fx || !fx.text) return;
  showItemEffectToast(fx.text);
  if (typeof v33Log === "function") v33Log(fx.text, "item");
}

/* ---------- 每次畫面更新後 ---------- */
setInterval(() => {
  if (!S || S.status !== "playing" || !board3d) return;
  try { v34BindBoardTaps(); v34UpdateItemPrompt(); } catch (e) {}
}, 250);

function v34AfterRender() {
  if (!S) return;
  v34BindBoardTaps();
  if (S.status !== "playing") {
    closeTileInspect();
  } else if (V34.inspectIdx >= 0) {
    // 地雷狀態可能改變，重新整理地雷標示
    const mined = !!(S.mines && S.mines[V34.inspectIdx]);
    $("tic-mine").classList.toggle("hidden", !mined);
  }
  if (S.phase !== "turn_ready" && V34.inspectIdx >= 0) closeTileInspect();
  v34UpdateItemPrompt();
  v34CheckItemFx();
  v34SaveSession();
}

/* ---------- #6 斷線自動重連 ---------- */
const V34_OFFLINE_GRACE_MS = 90 * 1000;
const V34_HOST_GRACE_MS = 45 * 1000;
const V34_SNAP_KEY = "qm3d-host-snap-v1";
const V34_BACKOFF = [1000, 2000, 4000, 6000, 6000, 6000];
const v34Offline = {};
const v34LeftOnPurpose = new Set();
let v34HostGoneTimer = null;
let v34SweepTimer = null;
const RC = { active: false, attempt: 0, timer: null, gaveUp: false, sawOtherHuman: false, intentional: false };

function v34ShapeNow() {
  try {
    const me = S && S.roster ? S.roster.find((r) => r.id === myId) : null;
    if (me && me.shape) return me.shape;
    if (S && S.picks && S.picks[myId] && S.picks[myId].shape) return S.picks[myId].shape;
    return localStorage.getItem("qm3d-shape") || "";
  } catch (e) { return ""; }
}

function v34SaveSession() {
  if (!R || !R.code || RC.intentional) return;
  try {
    const prev = v34LoadSession();
    const hostFlag = S ? S.hostId === myId : !!(R.asHost || (prev && prev.isHost));
    localStorage.setItem(V34_SESSION_KEY, JSON.stringify({
      roomCode: R.code,
      playerId: myId,
      name: myName() || (prev && prev.name) || "",
      shape: v34ShapeNow(),
      isHost: hostFlag,
      savedAt: Date.now()
    }));
    if (S && S.hostId === myId) {
      localStorage.setItem(V34_SNAP_KEY, JSON.stringify({ roomCode: R.code, hostId: myId, savedAt: Date.now(), state: S }));
    }
  } catch (e) {}
}

function v34ClearSession() {
  try { localStorage.removeItem(V34_SESSION_KEY); localStorage.removeItem(V34_SNAP_KEY); } catch (e) {}
  v34ResumeSession = null;
}

function v34SendBye() {
  if (!R || !R.ch) return;
  RC.intentional = true;
  const payload = { from: myId };
  if (S && S.hostId === myId) {
    try { payload.secrets = JSON.parse(JSON.stringify(v46HostSecrets())); } catch (e) {}
  }
  const ch = R.ch;
  const sendBye = () => { try { ch.send({ type: "broadcast", event: "bye", payload }); } catch (e) {} };
  sendBye();
  // v46：離開通知多送兩次，避免單一封包遺失時其他人收不到
  setTimeout(sendBye, 300);
  setTimeout(sendBye, 900);
}

function v34OnBye(payload) {
  if (!payload || !payload.from) return;
  v34LeftOnPurpose.add(payload.from);
  if (v34Offline[payload.from]) v34Offline[payload.from].since = 0;
  if (S && payload.from === S.hostId) return;
  // 立刻依原本規則處理主動離開的人
  setTimeout(() => { if (R && isHost()) { onPresence(); } }, 50);
}

function v34IsMultiplayer() {
  if (!R) return false;
  if (RC.sawOtherHuman) return true;
  const present = R.present ? Object.keys(R.present).filter((id) => id !== myId) : [];
  if (present.length) { RC.sawOtherHuman = true; return true; }
  if (S && Array.isArray(S.roster) && S.roster.some((r) => !r.isBot && r.id !== myId)) { RC.sawOtherHuman = true; return true; }
  if (S && S.status === "lobby" && S.hostId && S.hostId !== myId) { RC.sawOtherHuman = true; return true; }
  if (!S && !R.asHost) return true; // 加入別人的房間
  return false;
}

function v34ShowBanner(text, ok) {
  const b = $("reconnect-banner");
  if (!b) return;
  $("reconnect-text").textContent = text;
  b.classList.toggle("ok", !!ok);
  $("reconnect-retry").classList.toggle("hidden", !!ok);
  b.classList.remove("hidden");
}
function v34HideBanner() {
  const b = $("reconnect-banner");
  if (b) b.classList.add("hidden");
}

function v34ChannelJoined() {
  if (!R || !R.ch) return false;
  try { return R.ch.state === "joined"; } catch (e) { return R.chanState === "SUBSCRIBED"; }
}

function v34OnSubscribed() {
  if (!RC.active) return;
  RC.active = false;
  RC.attempt = 0;
  RC.gaveUp = false;
  clearTimeout(RC.timer);
  RC.timer = null;
  if (R) R.rejoining = false;
  if (v34IsMultiplayer() || !$("reconnect-banner").classList.contains("hidden")) {
    v34ShowBanner("✅ 已重新連線，回到原本的角色！", true);
    setTimeout(() => { if (!RC.active) v34HideBanner(); }, 2200);
  }
}

function v34OnChannelDown(st) {
  if (!R || RC.intentional) return;
  if (!v34IsMultiplayer()) return; // 單人＋電腦對手不受影響
  v34StartReconnect("down:" + st);
}

function v34StartReconnect(reason) {
  if (!R || RC.intentional) return;
  if (!v34IsMultiplayer()) return;
  if (RC.active && RC.timer) return;
  RC.active = true;
  RC.gaveUp = false;
  if (R) R.rejoining = true;
  v34ShowBanner("🔄 連線中斷，正在自動重連回原本角色…", false);
  v34ScheduleAttempt(0);
}

function v34ScheduleAttempt(delay) {
  clearTimeout(RC.timer);
  RC.timer = setTimeout(() => { RC.timer = null; v34AttemptReconnect(); }, delay);
}

function v34AttemptReconnect() {
  if (!R || !RC.active) return;
  if (v34ChannelJoined() && (isHost() || R.gotState)) { v34OnSubscribed(); return; }
  if (RC.attempt >= V34_BACKOFF.length) {
    RC.gaveUp = true;
    v34ShowBanner("⚠️ 還沒連回房間，請按「立即重試」", false);
    return;
  }
  const wait = V34_BACKOFF[RC.attempt];
  RC.attempt++;
  v34RebuildChannel();
  v34ScheduleAttempt(wait + 4000); // 等這次連線結果，失敗才排下一次
}

function v34RebuildChannel() {
  if (!R) return;
  const code = R.code;
  const old = R.ch;
  if (old) {
    try { sb.removeChannel(old); } catch (e) {}
  }
  const ch = sb.channel("qm3d-room-" + code, {
    config: { presence: { key: myId }, broadcast: { self: false } }
  });
  R.ch = ch;
  R.gen = (R.gen || 0) + 1;
  const myGen = R.gen;
  R.chanState = "joining";
  ch.on("presence", { event: "sync" }, onPresence);
  ch.on("broadcast", { event: "state" }, (m) => onState(m.payload));
  ch.on("broadcast", { event: "intent" }, (m) => { if (isHost()) onIntent(m.payload); });
  ch.on("broadcast", { event: "hello" }, (m) => { if (isHost()) v34OnHello(m && m.payload); });
  ch.on("broadcast", { event: "emote" }, (m) => onRemoteEmote(m.payload));
  ch.on("broadcast", { event: "chat" }, (m) => onRemoteChat(m.payload));
  ch.on("broadcast", { event: "heckle" }, (m) => onRemoteHeckle(m.payload));
  ch.on("broadcast", { event: "bye" }, (m) => { if (isHost()) v34OnBye(m.payload); else v46OnByeAsGuest(m && m.payload); });
  const name = myName() || (v34LoadSession() || {}).name || "玩家";
  ch.subscribe((st) => {
    if (!R || R.ch !== ch || R.gen !== myGen) return;
    R.chanState = st;
    if (st === "SUBSCRIBED") {
      ch.track({ id: myId, name, av: myAvatar, joinedAt: R.joinedAt });
      if (isHost()) {
        pushState();
        publishLobby();
      } else {
        ch.send({ type: "broadcast", event: "hello", payload: { from: myId, rejoin: true } });
      }
      v34OnSubscribed();
    } else if (st === "CHANNEL_ERROR" || st === "TIMED_OUT" || st === "CLOSED") {
      // 交給排程的下一次嘗試，不重複跳提示
    }
  });
}

function v34StopReconnect(hide) {
  RC.active = false;
  RC.attempt = 0;
  RC.gaveUp = false;
  clearTimeout(RC.timer);
  RC.timer = null;
  if (hide) v34HideBanner();
}

$("reconnect-retry").addEventListener("click", () => {
  if (!R) return;
  RC.active = true;
  RC.attempt = 0;
  RC.gaveUp = false;
  v34ShowBanner("🔄 連線中斷，正在自動重連回原本角色…", false);
  clearTimeout(RC.timer);
  RC.timer = null;
  v34AttemptReconnect();
});

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState !== "visible" || !R || RC.intentional) return;
  if (!v34IsMultiplayer()) return;
  if (!v34ChannelJoined()) {
    v34StartReconnect("visible");
  } else if (!isHost() && R.ch) {
    try { R.ch.send({ type: "broadcast", event: "hello", payload: { from: myId, rejoin: true } }); } catch (e) {}
  } else if (isHost()) {
    pushState();
  }
});
window.addEventListener("online", () => {
  if (R && !RC.intentional && v34IsMultiplayer() && !v34ChannelJoined()) v34StartReconnect("online");
});

let v46HelloTimer = null;
function v46StartGuestHeartbeat() {
  if (v46HelloTimer) return;
  v46HelloTimer = setInterval(() => {
    if (!R || !R.ch || isHost() || RC.intentional) return;
    if (!v34ChannelJoined()) return;
    // 只有一陣子沒收到房主狀態時才要求補送，平常不增加流量
    if (R.lastStateAt && Date.now() - R.lastStateAt < 1800) return;
    try { R.ch.send({ type: "broadcast", event: "hello", payload: { from: myId, rejoin: true, sync: true } }); } catch (e) {}
  }, 700);
}
v46StartGuestHeartbeat();

// v46：客人太久沒收到任何房主狀態（例如連線悄悄斷掉、補送要求沒回應），就重建連線再要一次狀態
let v46LastRebuildAt = 0;
setInterval(() => {
  if (!R || !R.ch || isHost() || RC.intentional || RC.active) return;
  if (!R.gotState || !R.lastStateAt) return;
  if (!v34ChannelJoined()) return;
  const silent = Date.now() - R.lastStateAt;
  if (silent < 7000) return;
  if (Date.now() - v46LastRebuildAt < 10000) return;
  v46LastRebuildAt = Date.now();
  try { v34RebuildChannel(); } catch (e) {}
}, 1000);

let v46LastHelloPush = 0;
let v47HelloTrailing = null;
function v34OnHello(payload) {
  if (!isHost() || !S) return;
  if (payload && payload.sync && Date.now() - v46LastHelloPush < 1500) {
    const from = payload.from;
    if (from && S.status === "playing") {
      const p = rosterP(from);
      if (p && !p.isBot) { delete v34Offline[from]; v34LeftOnPurpose.delete(from); }
    }
    // v47：限流期間收到的補送要求，合併成稍後一次補送，不再直接丟掉
    if (!v47HelloTrailing) {
      const room = R;
      const wait = Math.max(50, 1500 - (Date.now() - v46LastHelloPush));
      v47HelloTrailing = setTimeout(() => {
        v47HelloTrailing = null;
        if (!R || R !== room || RC.intentional || !isHost() || !S) return;
        v46LastHelloPush = Date.now();
        pushState();
      }, wait);
    }
    return;
  }
  if (payload && payload.sync) v46LastHelloPush = Date.now();
  const from = payload && payload.from;
  if (from && S.status === "playing") {
    const p = rosterP(from);
    if (p && !p.isBot) {
      delete v34Offline[from];
      v34LeftOnPurpose.delete(from);
    }
  }
  pushState();
}

function v34ScheduleOfflineSweep() {
  if (v34SweepTimer || !isHost() || !S || S.status !== "playing") return;
  const ids = Object.keys(v34Offline);
  if (!ids.length) return;
  v34SweepTimer = setTimeout(() => {
    v34SweepTimer = null;
    if (!R || !isHost() || !S || S.status !== "playing") return;
    // 觸發一次在線檢查，超過寬限時間的人才會被移出
    const prev = R.present;
    onPresence();
    R.present = R.present || prev;
    if (Object.keys(v34Offline).length) v34ScheduleOfflineSweep();
  }, 5000);
}

function v34ScheduleHostMigration() {
  if (v34HostGoneTimer) return;
  const hostId = S && S.hostId;
  v34HostGoneTimer = setTimeout(() => {
    v34HostGoneTimer = null;
    if (!S || !R || isHost()) return;
    if (R.present[S.hostId]) return;
    if (S.hostId !== hostId) return;
    migrateHost();
  }, V34_HOST_GRACE_MS);
}

// 房主重新整理：如果保存的是房主身分，恢復上一份遊戲狀態
function v34RestoreHostSnapshot(code) {
  if (!v34ResumeSession || !v34ResumeSession.isHost || !S) return false;
  try {
    const raw = localStorage.getItem(V34_SNAP_KEY);
    if (!raw) return false;
    const snap = JSON.parse(raw);
    if (!snap || snap.roomCode !== code || !snap.state) return false;
    if (Date.now() - Number(snap.savedAt || 0) > V34_SESSION_TTL) return false;
    if (snap.state.hostId !== myId) return false;
    S = snap.state;
    S.hostId = myId;
    return true;
  } catch (e) { return false; }
}

function v34DebugDisconnect() {
  if (!DEBUG || !R || !R.ch) return false;
  const ch = R.ch;
  try { ch.unsubscribe(); } catch (e) {}
  R.chanState = "CLOSED";
  v34OnChannelDown("DEBUG");
  return true;
}
