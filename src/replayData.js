let lastStockCode = "";

/**
 * 核心加载函数：增加极强的容错性
 */
export async function loadLevel(sector = "tech", intensity = "normal") {
  const exclude = lastStockCode ? `&exclude=${encodeURIComponent(lastStockCode)}` : "";
  
  // 1. 尝试网络请求
  try {
    const res = await fetch(`/api/a-share-random?sector=${sector}&intensity=${intensity}${exclude}`, { 
      cache: "no-store",
      // 增加信号量防止请求无限挂起，延长至 10s 给后端足够时间处理保底
      signal: AbortSignal.timeout(10000)
    });
    
    if (res.ok) {
      const payload = await res.json();
      if (payload && payload.candles && payload.candles.length > 10) {
        lastStockCode = `${payload.stockCode}`.toLowerCase();
        return payload;
      }
    }
  } catch (err) {
    if (err.name === 'TimeoutError') {
      console.warn("网络请求超时（10s），正在切换至本地保底数据...");
    } else {
      console.warn("网络请求失败，进入本地保底模式:", err.message);
    }
  }

  // 2. 网络失败或数据异常，立即进入本地保底 (无缝切换)
  return getClientMockData(sector, intensity);
}

export async function loadLevelWithTimeout(sector, intensity, timeoutMs = 10000) {
  // 简化的逻辑：直接调用 loadLevel，它内部已经处理了超时和异常保底
  return loadLevel(sector, intensity);
}

/**
 * 生成 100% 合规的本地模拟数据
 */
function getClientMockData(sector, intensity) {
  const config = intensity === "high" ? 
    { rounds: 20, win: 16, name: "魔鬼级" } : 
    (intensity === "normal" ? { rounds: 15, win: 14, name: "进阶级" } : { rounds: 10, win: 12, name: "初级" });
  
  const totalNeeded = config.rounds + config.win + 10;
  const sectorNames = { tech: "科技核心", aero: "航天长空", energy: "绿色能源", other: "综合精选" };
  const sectorName = sectorNames[sector] || "实战训练";

  const candles = [];
  let price = 20 + Math.random() * 30;
  const now = new Date();

  for (let i = 0; i < totalNeeded; i++) {
    const date = new Date(now.getTime() - (totalNeeded - i) * 24 * 60 * 60 * 1000);
    const volatility = 0.02;
    const change = price * (Math.random() - 0.48) * volatility;
    const open = price;
    const close = price + change;
    const high = Math.max(open, close) + (Math.random() * price * 0.01);
    const low = Math.min(open, close) - (Math.random() * price * 0.01);
    
    candles.push({
      time: date.toISOString().split('T')[0],
      open: Number(open.toFixed(2)),
      high: Number(high.toFixed(2)),
      low: Number(low.toFixed(2)),
      close: Number(close.toFixed(2)),
      volume: 100000 + Math.floor(Math.random() * 500000),
      tag: i < config.win ? "历史样本" : "预测目标"
    });
    price = close;
  }

  return {
    name: `${sectorName} - ${config.name} (离线模式)`,
    stockName: `${sectorName}模拟`,
    stockCode: "OFFLINE.001",
    dateRange: `${candles[0].time} 至 ${candles[candles.length-1].time}`,
    source: "系统离线保底数据库",
    windowSize: config.win,
    maxRounds: config.rounds,
    candles: candles,
    sector: sector
  };
}
