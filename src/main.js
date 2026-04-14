import { loadLevel } from "./replayData.js";
import { GameEngine } from "./gameEngine.js";
import {
  bindDom,
  drawCandles,
  hideHoverTip,
  renderHeader,
  renderStatus,
  setActionState,
  showHoverTip,
  showResult,
  renderHistoryNav,
  renderSectors,
  renderLeaderboard,
  renderHistoryList
} from "./ui.js";

// --- Constants & Config ---
const STORAGE_KEYS = {
  USERS: "ladder_users_v1",
  CURRENT_USER: "ladder_current_session_v1",
  INTENSITY: "ladder_intensity_v1"
};

const SECTORS = [
  { id: "tech", name: "科技之芯", icon: "🚀", desc: "半导体、人工智能、国产软件" },
  { id: "aero", name: "航天长空", icon: "🛰️", desc: "大飞机、卫星互联网、军工电子" },
  { id: "energy", name: "绿色能源", icon: "🔋", desc: "固态电池、光伏发电、风能装备" },
  { id: "other", name: "综合精选", icon: "💎", desc: "消费龙头、金融蓝筹、精细化工" }
];

const INTENSITY_CONFIG = {
  low: { multiplier: 1.0, label: "初级" },
  normal: { multiplier: 1.6, label: "进阶" },
  high: { multiplier: 2.8, label: "魔鬼" }
};

// --- State ---
const dom = bindDom();
let currentUser = null;
let currentLevel = null;
let engine = null;
let displayedCandles = [];
let hoverIndex = -1;
let reviewRoundIdx = -1;
let timerInterval = null;
let roundTimerInterval = null;
let secondsLeft = 0;
let sessionLadderPoints = 0;

// --- Constants & Config ---
const TRADING_NAMES = {
  prefix: ["涨停", "复利", "趋势", "量化", "猎手", "游资", "龙头", "北向", "机构", "超短", "波段", "价值", "乾坤", "战神", "博弈"],
  suffix: ["大玩家", "教头", "先锋", "狙击手", "收割机", "舵手", "司令", "狂人", "至尊", "老妖", "少帅", "奇兵"]
};

const SENSITIVE_WORDS = ["黄", "赌", "毒", "杀", "死", "操", "嫖", "赌", "共", "党", "政治"];

function getRandomTradingName() {
  const p = TRADING_NAMES.prefix[Math.floor(Math.random() * TRADING_NAMES.prefix.length)];
  const s = TRADING_NAMES.suffix[Math.floor(Math.random() * TRADING_NAMES.suffix.length)];
  return (p + s).slice(0, 5);
}

function checkSensitive(str) {
  return SENSITIVE_WORDS.some(w => str.includes(w));
}

function getReportComment(accuracy) {
  if (accuracy >= 90) return "【顶级操盘手】你的盘感已入化境！对量价关系的理解达到了专业资管级别，继续保持这股气势。";
  if (accuracy >= 75) return "【进阶操盘手】非常出色的判断力！你已经能够敏锐捕捉趋势拐点，假以时日必成大器。";
  if (accuracy >= 60) return "【实战操盘手】表现不错，基本功扎实。在关键点位的抉择上再果断一点，胜率还会更高。";
  if (accuracy >= 40) return "【潜力操盘手】初露锋芒！虽然还有些偏差，但你已经初步建立了交易逻辑，多复盘必有精进。";
  return "【见习操盘手】胜败乃兵家常事。现在的失误是未来的学费，静下心来仔细观察 K 线背后的博弈，加油！";
}

// --- Auth & User Management ---
function initAuth() {
  const session = localStorage.getItem(STORAGE_KEYS.CURRENT_USER);
  if (session) {
    currentUser = JSON.parse(session);
    showHomePage();
  } else {
    showLoginPage();
  }
}

function login() {
  const username = dom.usernameInput.value.trim();
  const password = dom.passwordInput.value.trim();
  if (!username || !password) return alert("请输入代号和密码");
  if (username.length < 2 || username.length > 5) return alert("代号长度需在 2-5 字之间");
  if (checkSensitive(username)) return alert("代号包含不当词汇，请更换");

  let users = JSON.parse(localStorage.getItem(STORAGE_KEYS.USERS) || "[]");
  let user = users.find(u => u.username === username);

  if (user) {
    if (user.password !== password) return alert("代号已被占用或密码错误");
  } else {
    user = { username, password, points: 0, history: [] };
    users.push(user);
    localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users));
  }

  currentUser = user;
  localStorage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(user));
  showHomePage();
}

function logout() {
  localStorage.removeItem(STORAGE_KEYS.CURRENT_USER);
  currentUser = null;
  showLoginPage();
}

function updateScore(points, result, level) {
  let users = JSON.parse(localStorage.getItem(STORAGE_KEYS.USERS) || "[]");
  const idx = users.findIndex(u => u.username === currentUser.username);
  if (idx !== -1) {
    users[idx].points += points;
    if (!users[idx].history) users[idx].history = [];
    users[idx].history.unshift({
      timestamp: Date.now(),
      stockName: level.stockName,
      stockCode: level.stockCode,
      accuracy: result.accuracy,
      points: points,
      duration: result.duration,
      levelData: level,
      roundHistory: engine.history
    });
    users[idx].history = users[idx].history.slice(0, 20);
    currentUser = users[idx];
    localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users));
    localStorage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(currentUser));
  }
}

// --- Navigation ---
function showLoginPage() {
  dom.loginPage.hidden = false;
  dom.mapPage.hidden = true;
  dom.gamePage.hidden = true;
  dom.reportPage.hidden = true;
  dom.leaderboardPage.hidden = true;
  dom.historyPage.hidden = true;
}

function showHomePage() {
  dom.loginPage.hidden = true;
  dom.mapPage.hidden = false;
  dom.gamePage.hidden = true;
  dom.reportPage.hidden = true;
  dom.leaderboardPage.hidden = true;
  dom.historyPage.hidden = true;
  dom.displayUsername.textContent = currentUser.username;
  dom.totalLadderPoints.textContent = Math.floor(currentUser.points);
  const savedIntensity = localStorage.getItem(STORAGE_KEYS.INTENSITY) || "normal";
  dom.intensitySelect.value = savedIntensity;
  renderSectors(dom, SECTORS, (sectorId) => startTraining(sectorId));
}

function showLeaderboard() {
  const users = JSON.parse(localStorage.getItem(STORAGE_KEYS.USERS) || "[]");
  renderLeaderboard(dom, users);
  dom.mapPage.hidden = true;
  dom.leaderboardPage.hidden = false;
}

function showHistory() {
  renderHistoryList(dom, currentUser.history, (idx) => loadFromHistory(idx));
  dom.mapPage.hidden = true;
  dom.historyPage.hidden = false;
}

function loadFromHistory(idx) {
  const record = currentUser.history[idx];
  if (!record) return;
  currentLevel = record.levelData;
  engine = new GameEngine(currentLevel);
  engine.history = record.roundHistory;
  engine.finished = true;
  engine.round = record.roundHistory.length;
  sessionLadderPoints = record.points;
  dom.historyPage.hidden = true;
  dom.gamePage.hidden = false;
  showReview(0);
}

// --- Game Logic ---
async function startTraining(sectorId) {
  const intensity = dom.intensitySelect.value || "normal";
  localStorage.setItem(STORAGE_KEYS.INTENSITY, intensity);
  
  try {
    renderStatus(dom, "数据匹配中...");
    
    // 强制等待数据，哪怕是保底数据
    const levelData = await loadLevel(sectorId, intensity);
    
    if (!levelData || !levelData.candles) {
      throw new Error("数据初始化失败");
    }

    currentLevel = levelData;
    engine = new GameEngine(currentLevel);
    reviewRoundIdx = -1;
    sessionLadderPoints = 0;
    hoverIndex = -1;
    
    // 立即切换 UI 状态
    dom.mapPage.hidden = true;
    dom.gamePage.hidden = false;
    dom.historyPage.hidden = true;
    dom.leaderboardPage.hidden = true;

    // 关键：等待 DOM 渲染完成，获取正确的 clientWidth/Height
    requestAnimationFrame(() => {
      const canvas = dom.chartCanvas;
      const rect = canvas.parentNode.getBoundingClientRect(); // 使用父级容器尺寸
      const dpr = window.devicePixelRatio || 1;

      canvas.width = Math.floor(rect.width * dpr);
      canvas.height = Math.floor(rect.height * dpr);

      const ctx = canvas.getContext("2d");
      ctx.resetTransform();
      ctx.scale(dpr, dpr);

      renderBoard();
    });
    renderStatus(dom, "观察走势并预测方向。");
    setActionState(dom, "predict");
    startTimer();
    startRoundTimer();
  } catch (err) {
    console.error("Critical Start Error:", err);
    alert("由于网络原因，数据加载中断，请重试或检查服务器状态");
    showHomePage();
  }
}

function renderBoard() {
  if (!engine || !currentLevel) return;
  const canvas = dom.chartCanvas;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const dpr = window.devicePixelRatio || 1;
  const rect = canvas.getBoundingClientRect();
  
  // 核心修复：强制对齐物理像素，防止 context 丢失
  const targetWidth = Math.floor(rect.width * dpr);
  const targetHeight = Math.floor(rect.height * dpr);
  
  if (canvas.width !== targetWidth || canvas.height !== targetHeight) {
    canvas.width = targetWidth;
    canvas.height = targetHeight;
  }

  // 状态重置与缩放
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.scale(dpr, dpr);
  
  const isReview = reviewRoundIdx >= 0;
  const cursor = isReview ? engine.getHistoryAt(reviewRoundIdx).cursorAtResult : engine.cursor;
  displayedCandles = engine.getVisibleCandles(cursor);
  
  // 渲染 K 线
  drawCandles(ctx, displayedCandles, {
    width: rect.width,
    height: rect.height,
    hoverIndex,
    isReview
  });
  
  renderHeader(dom, currentLevel, engine.getProgress(), sessionLadderPoints);
  renderHistoryNav(dom, engine.history, reviewRoundIdx, engine.maxRounds, (idx) => showReview(idx));
}

function showReview(idx) {
  if (!engine || !engine.history[idx]) return;
  reviewRoundIdx = idx;
  stopRoundTimer();
  const h = engine.history[idx];
  const rightText = h.actual === "up" ? "上涨" : "下跌";
  const hitText = h.isCorrect ? "预测正确 √" : (h.direction === "timeout" ? "超时 ×" : "预测错误 ×");
  renderStatus(dom, `回顾第 ${idx + 1} 题：${hitText}，实际${rightText}，盈亏 ${h.tradePnl.toFixed(2)}%。`);
  renderBoard();
  setActionState(dom, "end");
}

function handlePrediction(direction) {
  if (!engine) return;
  stopRoundTimer();
  reviewRoundIdx = -1;
  const finalDirection = direction === "timeout" ? "none" : direction;
  const reveal = engine.submitPrediction(finalDirection);
  const progress = engine.getProgress();
  const intensityMultiplier = INTENSITY_CONFIG[dom.intensitySelect.value].multiplier;
  sessionLadderPoints = Math.pow(progress.accuracy, 1.5) * intensityMultiplier * 2;
  if (reveal.done) {
    finalizeGame();
    return;
  }
  renderBoard();
  const rightText = reveal.actual === "up" ? "上涨" : "下跌";
  const hitText = direction === "timeout" ? "超时 ×" : (reveal.isCorrect ? "正确 √" : "错误 ×");
  renderStatus(dom, `${hitText}！实际${rightText}，盈亏 ${reveal.tradePnl.toFixed(2)}%。`);
  setActionState(dom, "end");
  window.setTimeout(() => { if (engine) nextRound(); }, 400);
}

function nextRound() {
  if (!engine) return;
  engine.advance();
  renderBoard();
  if (engine.finished) {
    finalizeGame();
    return;
  }
  renderStatus(dom, "请预测下一步方向。");
  setActionState(dom, "predict");
  startRoundTimer();
}

function finalizeGame() {
  if (!engine) return;
  stopTimer();
  stopRoundTimer();
  const result = engine.getResult();
  const intensityMultiplier = INTENSITY_CONFIG[dom.intensitySelect.value].multiplier;
  const timeBonus = Math.max(0, (300 - (result.durationRaw / 1000)) / 600);
  const finalPoints = Math.pow(result.accuracy, 1.5) * intensityMultiplier * (1 + timeBonus);
  sessionLadderPoints = finalPoints;
  updateScore(finalPoints, result, currentLevel);
  // 传入点评函数
  showResult(dom, result, currentLevel, sessionLadderPoints, getReportComment);
  renderReportQr();
}

// --- Timers ---
function startTimer() {
  stopTimer();
  timerInterval = setInterval(() => {
    if (!engine || engine.finished) return;
    const durationMs = Date.now() - engine.startTime;
    const minutes = Math.floor(durationMs / 60000);
    const seconds = Math.floor((durationMs % 60000) / 1000);
    if (dom.timerInfo) dom.timerInfo.textContent = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
  }, 1000);
}

function stopTimer() {
  if (timerInterval) clearInterval(timerInterval);
  timerInterval = null;
}

function startRoundTimer() {
  stopRoundTimer();
  secondsLeft = 10;
  if (dom.roundCountdown) dom.roundCountdown.textContent = `${secondsLeft}s`;
  roundTimerInterval = setInterval(() => {
    secondsLeft--;
    if (dom.roundCountdown) dom.roundCountdown.textContent = `${secondsLeft}s`;
    if (secondsLeft <= 0) {
      stopRoundTimer();
      handlePrediction("timeout");
    }
  }, 1000);
}

function stopRoundTimer() {
  if (roundTimerInterval) clearInterval(roundTimerInterval);
  roundTimerInterval = null;
  if (dom.roundCountdown) dom.roundCountdown.textContent = "-";
}

// --- Utils ---
function renderReportQr() {
  const container = dom.qrCodeContainer;
  if (!window.QRCode || !container) return;
  container.innerHTML = "";
  new window.QRCode(container, {
    text: window.location.href, width: 64, height: 64,
    colorDark : "#0f172a", colorLight : "#ffffff", correctLevel : window.QRCode.CorrectLevel.M
  });
}

async function saveReportImage() {
  const card = dom.reportCard;
  // 临时禁用滚动和限制，确保 html2canvas 捕获全量内容
  const originalMaxHeight = card.style.maxHeight;
  const originalOverflow = card.style.overflow;
  card.style.maxHeight = "none";
  card.style.overflow = "visible";
  
  try {
    const canvas = await window.html2canvas(card, { 
      backgroundColor: "#0f172a", 
      scale: 2,
      useCORS: true,
      allowTaint: true
    });
    const link = document.createElement("a");
    link.href = canvas.toDataURL("image/png");
    link.download = `战绩海报-${Date.now()}.png`;
    link.click();
  } catch (err) {
    console.error("Poster creation failed:", err);
  } finally {
    // 恢复原始样式
    card.style.maxHeight = originalMaxHeight;
    card.style.overflow = originalOverflow;
  }
}

// --- Canvas Size Manager ---
let resizeTimeout = null;
function initCanvasResize() {
  const resizeObserver = new ResizeObserver(entries => {
    if (resizeTimeout) clearTimeout(resizeTimeout);
    resizeTimeout = setTimeout(() => {
      requestAnimationFrame(() => {
        for (let entry of entries) {
          const { width, height } = entry.contentRect;
          if (width === 0 || height === 0) continue;
          const dpr = window.devicePixelRatio || 1;
          const canvas = dom.chartCanvas;
          canvas.width = Math.floor(width * dpr);
          canvas.height = Math.floor(height * dpr);
          const ctx = canvas.getContext("2d");
          ctx.resetTransform();
          ctx.scale(dpr, dpr);
          renderBoard();
        }
      });
    }, 150);
  });
  resizeObserver.observe(dom.chartCanvas);
}

// --- Events ---
document.addEventListener("DOMContentLoaded", () => {
  const btnRandom = document.getElementById("btnRandomName");
  if (btnRandom) {
    btnRandom.onclick = () => {
      dom.usernameInput.value = getRandomTradingName();
    };
  }

  dom.btnLogin.onclick = login;
  dom.btnLogout.onclick = logout;
  
  if (dom.btnLeaderboardOpen) dom.btnLeaderboardOpen.onclick = showLeaderboard;
  if (dom.btnLeaderboardClose) dom.btnLeaderboardClose.onclick = showHomePage;
  if (dom.btnHistoryOpen) dom.btnHistoryOpen.onclick = showHistory;
  if (dom.btnHistoryClose) dom.btnHistoryClose.onclick = showHomePage;

  dom.btnUp.onclick = () => handlePrediction("up");
  dom.btnDown.onclick = () => handlePrediction("down");
  dom.btnReset.onclick = showHomePage;
  dom.btnBackToMap.onclick = showHomePage;
  dom.btnSaveReport.onclick = saveReportImage;
  dom.btnReviewAnalysis.onclick = () => {
    if (!engine) return;
    dom.reportPage.hidden = true;
    dom.gamePage.hidden = false;
    showReview(0);
  };
});

dom.chartCanvas.addEventListener("mousemove", (event) => {
  if (!displayedCandles.length) return;
  const rect = dom.chartCanvas.getBoundingClientRect();
  const x = event.clientX - rect.left;
  const gap = rect.width / displayedCandles.length;
  const idx = Math.min(displayedCandles.length - 1, Math.max(0, Math.floor(x / gap)));
  
  if (hoverIndex === idx) return; // 性能优化：索引未变时不重绘
  
  hoverIndex = idx;
  renderBoard();
  
  const candle = displayedCandles[idx];
  const prev = idx > 0 ? displayedCandles[idx - 1] : candle;
  const pct = ((candle.close - prev.close) / prev.close) * 100;
  showHoverTip(dom, `日期: ${candle.time}\n收盘: ${candle.close.toFixed(2)}\n幅度: ${pct.toFixed(2)}%\n成交: ${(candle.volume/10000).toFixed(2)}万`, x, event.clientY - rect.top);
});
dom.chartCanvas.addEventListener("mouseleave", () => { hoverIndex = -1; hideHoverTip(dom); renderBoard(); });

initAuth();
initCanvasResize();
