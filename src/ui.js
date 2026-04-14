// --- UI DOM Bindings ---
export function bindDom() {
  return {
    loginPage: document.getElementById("loginPage"),
    mapPage: document.getElementById("mapPage"),
    gamePage: document.getElementById("gamePage"),
    reportPage: document.getElementById("reportPage"),
    leaderboardPage: document.getElementById("leaderboardPage"),
    historyPage: document.getElementById("historyPage"),
    
    usernameInput: document.getElementById("username"),
    passwordInput: document.getElementById("password"),
    btnLogin: document.getElementById("btnLogin"),
    btnLogout: document.getElementById("btnLogout"),
    displayUsername: document.getElementById("displayUsername"),
    totalLadderPoints: document.getElementById("totalLadderPoints"),
    
    sectorGrid: document.getElementById("sectorGrid"),
    intensitySelect: document.getElementById("intensitySelect"),
    
    leaderboardList: document.getElementById("leaderboardList"),
    btnLeaderboardOpen: document.getElementById("btnLeaderboardOpen"),
    btnLeaderboardClose: document.getElementById("btnLeaderboardClose"),
    
    historyList: document.getElementById("historyList"),
    btnHistoryOpen: document.getElementById("btnHistoryOpen"),
    btnHistoryClose: document.getElementById("btnHistoryClose"),
    
    levelName: document.getElementById("levelName"),
    roundInfo: document.getElementById("roundInfo"),
    accuracyInfo: document.getElementById("accuracyInfo"),
    ladderPoints: document.getElementById("ladderPoints"),
    timerInfo: document.getElementById("timerInfo"),
    roundCountdown: document.getElementById("roundCountdown"),
    statusText: document.getElementById("statusText"),
    
    btnUp: document.getElementById("btnUp"),
    btnDown: document.getElementById("btnDown"),
    btnReset: document.getElementById("btnReset"),
    
    chartCanvas: document.getElementById("chartCanvas"),
    hoverTip: document.getElementById("hoverTip"),
    historyNav: document.getElementById("historyNav"),
    
    reportCard: document.getElementById("reportCard"),
    rankBadge: document.getElementById("rankBadge"),
    rankName: document.getElementById("rankName"),
    resAccuracy: document.getElementById("resAccuracy"),
    resLadderPoints: document.getElementById("resLadderPoints"),
    resTime: document.getElementById("resTime"),
    resSectorName: document.getElementById("resSectorName"),
    resultSummary: document.getElementById("resultSummary"),
    stockInfoMini: document.getElementById("stockInfoMini"),
    qrCodeContainer: document.getElementById("qrCodeContainer"),
    
    btnSaveReport: document.getElementById("btnSaveReport"),
    btnReviewAnalysis: document.getElementById("btnReviewAnalysis"),
    btnBackToMap: document.getElementById("btnBackToMap")
  };
}

// --- Renderers ---
export function renderSectors(dom, sectors, onSelect) {
  dom.sectorGrid.innerHTML = "";
  sectors.forEach(s => {
    const card = document.createElement("div");
    card.className = "sector-card";
    card.innerHTML = `
      <div class="sector-icon">${s.icon}</div>
      <div class="sector-name">${s.name}</div>
      <div class="sector-desc">${s.desc}</div>
    `;
    card.onclick = () => onSelect(s.id);
    dom.sectorGrid.appendChild(card);
  });
}

export function renderLeaderboard(dom, users) {
  dom.leaderboardList.innerHTML = "";
  users.sort((a, b) => b.points - a.points).forEach((u, i) => {
    const item = document.createElement("div");
    item.className = "rank-item";
    const rankClass = i === 0 ? "top1" : i === 1 ? "top2" : i === 2 ? "top3" : "";
    item.innerHTML = `
      <div class="rank-num ${rankClass}">${i + 1}</div>
      <div class="rank-user">${u.username}</div>
      <div class="rank-points">${Math.floor(u.points)}</div>
    `;
    dom.leaderboardList.appendChild(item);
  });
}

export function renderHistoryList(dom, historyData, onSelect) {
  dom.historyList.innerHTML = "";
  if (!historyData || historyData.length === 0) {
    dom.historyList.innerHTML = '<p style="text-align:center;color:#64748b;margin-top:40px;">暂无测评记录</p>';
    return;
  }
  historyData.forEach((record, index) => {
    const item = document.createElement("div");
    item.className = "history-item";
    item.onclick = () => onSelect(index);
    item.innerHTML = `
      <div class="history-info">
        <h4>${record.stockName || "模拟股票"} (${record.stockCode || "---"})</h4>
        <p>${new Date(record.timestamp).toLocaleString()}</p>
      </div>
      <div class="history-result">
        <span class="acc">${record.accuracy}%</span>
      </div>
    `;
    dom.historyList.appendChild(item);
  });
}

export function renderHeader(dom, levelData, progress, currentLadderPoints) {
  if (dom.levelName) dom.levelName.textContent = levelData.name.split(" - ")[0];
  if (dom.roundInfo) dom.roundInfo.textContent = `${progress.round}/${progress.maxRounds}`;
  if (dom.accuracyInfo) dom.accuracyInfo.textContent = `${progress.accuracy}%`;
  if (dom.ladderPoints) dom.ladderPoints.textContent = Math.floor(currentLadderPoints);
}

export function renderStatus(dom, text) {
  if (dom.statusText) dom.statusText.textContent = text;
}

export function setActionState(dom, state) {
  const canPredict = state === "predict";
  if (dom.btnUp) dom.btnUp.disabled = !canPredict;
  if (dom.btnDown) dom.btnDown.disabled = !canPredict;
}

export function showResult(dom, result, levelData, sessionPoints, getCommentFn) {
  dom.reportPage.hidden = false;
  dom.gamePage.hidden = true;
  dom.mapPage.hidden = true;
  dom.loginPage.hidden = true;
  dom.historyPage.hidden = true;
  dom.leaderboardPage.hidden = true;

  let rank = "C";
  let name = "操盘练习生";
  if (result.accuracy >= 90) { rank = "SSS"; name = "神级操盘手"; }
  else if (result.accuracy >= 80) { rank = "SS"; name = "华尔街之狼"; }
  else if (result.accuracy >= 70) { rank = "S"; name = "精英操盘手"; }
  else if (result.accuracy >= 60) { rank = "A"; name = "资深交易员"; }
  else if (result.accuracy >= 40) { rank = "B"; name = "潜力新秀"; }

  if (dom.rankBadge) dom.rankBadge.textContent = rank;
  if (dom.rankName) dom.rankName.textContent = name;
  if (dom.resAccuracy) dom.resAccuracy.textContent = `${Math.round(result.accuracy)}%`;
  if (dom.resLadderPoints) dom.resLadderPoints.textContent = `+${Math.floor(sessionPoints)}`;
  if (dom.resTime) dom.resTime.textContent = result.duration;
  if (dom.resSectorName) dom.resSectorName.textContent = levelData.name.split(" - ")[0];

  if (dom.resultSummary && getCommentFn) {
    dom.resultSummary.textContent = getCommentFn(result.accuracy);
  }
  
  if (dom.stockInfoMini) {
    dom.stockInfoMini.innerHTML = `
      <div style="font-size:12px;color:#94a3b8;margin-bottom:4px;">测评个股详情</div>
      <div style="font-weight:700;">${levelData.stockName} (${levelData.stockCode})</div>
      <div style="font-size:11px;opacity:0.8;">历史时段：${levelData.dateRange}</div>
    `;
  }
}

export function renderHistoryNav(dom, history, currentReviewIdx, totalRounds, onSelect) {
  if (!dom.historyNav) return;
  dom.historyNav.innerHTML = "";
  for (let i = 0; i < totalRounds; i++) {
    const item = history[i];
    const dot = document.createElement("div");
    dot.className = `history-dot ${item ? (item.isCorrect ? "correct" : "wrong") : ""} ${i === currentReviewIdx ? "active" : ""}`;
    // 如果该回合已答，显示 √ 或 ×，否则显示题号
    dot.textContent = item ? (item.isCorrect ? "√" : "×") : (i + 1);
    if (item || i === history.length) {
      dot.style.cursor = "pointer";
      dot.onclick = () => onSelect(i);
    }
    dom.historyNav.appendChild(dot);
  }
}

export function showHoverTip(dom, text, x, y) {
  if (!dom.hoverTip) return;
  dom.hoverTip.hidden = false;
  
  // 优化后的换行排版
  const lines = text.split('\n');
  dom.hoverTip.innerHTML = lines.map(line => `<div>${line}</div>`).join('');
  
  const boxW = 160;
  const boxH = 90;
  const rect = dom.chartCanvas.getBoundingClientRect();
  const left = Math.max(6, Math.min(x + 15, rect.width - boxW - 6));
  const top = Math.max(6, Math.min(y - boxH - 15, rect.height - boxH - 6));
  dom.hoverTip.style.left = `${left}px`;
  dom.hoverTip.style.top = `${top}px`;
}

export function hideHoverTip(dom) {
  dom.hoverTip.hidden = true;
}

/**
 * 极简渲染函数，仅负责根据当前状态绘图
 */
export function drawCandles(ctx, candles, options) {
  if (!ctx || !candles || candles.length === 0) return;
  const { width, height, hoverIndex, isReview } = options;
  
  // 清理画布（注意：ctx 已经被 main.js 缩放过，所以清理范围按逻辑像素算）
  ctx.clearRect(0, 0, width, height);

  const padding = 20;
  const chartHeight = height * 0.7;
  const volHeight = height * 0.2;
  const volTop = height * 0.8;

  const lows = candles.map(c => c.low);
  const highs = candles.map(c => c.high);
  const minPrice = Math.min(...lows);
  const maxPrice = Math.max(...highs);
  const priceRange = Math.max(0.01, maxPrice - minPrice);
  
  const maxVol = Math.max(...candles.map(c => c.volume), 1);
  const candleGap = width / candles.length;
  const candleWidth = Math.max(1, candleGap * 0.8);

  const getPriceY = (p) => chartHeight - ((p - minPrice) / priceRange) * (chartHeight - padding * 2) - padding;

  // 复盘模式背景
  if (isReview) {
    ctx.fillStyle = "rgba(59, 130, 246, 0.05)";
    ctx.fillRect(0, 0, width, height);
  }

  // 网格线
  ctx.strokeStyle = "rgba(255, 255, 255, 0.05)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i <= 4; i++) {
    const y = (chartHeight / 4) * i;
    ctx.moveTo(0, y); ctx.lineTo(width, y);
  }
  ctx.stroke();

  // 绘制 K 线
  candles.forEach((c, i) => {
    const x = i * candleGap + candleGap / 2;
    const isUp = c.close >= c.open;
    const color = isUp ? "#ef4444" : "#10b981";
    
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 1;

    // 影线
    ctx.beginPath();
    ctx.moveTo(x, getPriceY(c.high));
    ctx.lineTo(x, getPriceY(c.low));
    ctx.stroke();

    // 实体
    const oY = getPriceY(c.open);
    const cY = getPriceY(c.close);
    const bodyH = Math.max(1, Math.abs(oY - cY));
    ctx.fillRect(x - candleWidth / 2, Math.min(oY, cY), candleWidth, bodyH);

    // 成交量
    const vH = (c.volume / maxVol) * volHeight;
    ctx.globalAlpha = 0.4;
    ctx.fillRect(x - candleWidth / 2, height - vH, candleWidth, vH);
    ctx.globalAlpha = 1.0;

    // 悬浮高亮
    if (i === hoverIndex) {
      ctx.fillStyle = "rgba(255, 255, 255, 0.1)";
      ctx.fillRect(i * candleGap, 0, candleGap, height);
    }
  });
}

