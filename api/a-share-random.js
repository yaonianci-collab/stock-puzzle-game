import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const SECTORS = {
  tech: [
    { code: "sh688981", name: "中芯国际" },
    { code: "sz002415", name: "海康威视" },
    { code: "sz002371", name: "北方华创" },
    { code: "sh603986", name: "兆易创新" },
    { code: "sz002230", name: "科大讯飞" }
  ],
  aero: [
    { code: "sh600893", name: "航发动力" },
    { code: "sz000768", name: "中航西飞" },
    { code: "sh601698", name: "中国卫通" },
    { code: "sh600760", name: "中航沈飞" },
    { code: "sz002013", name: "中航机载" }
  ],
  energy: [
    { code: "sz300750", name: "宁德时代" },
    { code: "sh601012", name: "隆基绿能" },
    { code: "sh600438", name: "通威股份" },
    { code: "sz300274", name: "阳光电源" },
    { code: "sz002460", name: "赣锋锂业" }
  ],
  other: [
    { code: "sh600519", name: "贵州茅台" },
    { code: "sh600036", name: "招商银行" },
    { code: "sh601318", name: "中国平安" },
    { code: "sh600030", name: "中信证券" },
    { code: "sh600309", name: "万华化学" },
    { code: "sz000333", name: "美的集团" }
  ]
};

function parseKlineRows(rows) {
  if (!Array.isArray(rows) || rows.length < 40) return [];
  return rows.map((line) => {
    const [date, open, close, high, low, volume] = line;
    return {
      time: date,
      open: Number(open),
      high: Number(high),
      low: Number(low),
      close: Number(close),
      volume: Number(volume)
    };
  }).filter((c) => Number.isFinite(c.open) && Number.isFinite(c.close) && c.volume > 0);
}

function addTag(candles) {
  return candles.map((candle, idx) => {
    if (idx === 0) return { ...candle, tag: "初始样本" };
    const prev = candles[idx - 1];
    const move = ((candle.close - prev.close) / prev.close) * 100;
    const volRatio = candle.volume / Math.max(1, prev.volume);
    let tag = "震荡整理";
    if (move > 1.8 && volRatio > 1.15) tag = "放量上涨";
    else if (move > 0.8) tag = "趋势延续";
    else if (move < -1.8 && volRatio > 1.15) tag = "放量下跌";
    else if (move < -0.8) tag = "回调走弱";
    return { ...candle, tag };
  });
}

function shuffled(list) {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export default async function handler(req, res) {
  const sectorKey = req.query.sector || "tech";
  const intensity = req.query.intensity || "normal";
  const exclude = String(req.query.exclude || "").toLowerCase();

  console.log(`[API] 请求板块: ${sectorKey}, 难度: ${intensity}, 排除: ${exclude}`);

  try {
    let config = { windowSize: 12, maxRounds: 10, minLen: 26 };
    if (intensity === "high") config = { windowSize: 16, maxRounds: 20, minLen: 46 };
    else if (intensity === "normal") config = { windowSize: 14, maxRounds: 15, minLen: 36 };

    const sectorPool = SECTORS[sectorKey] || SECTORS.tech;
    const pool = shuffled(sectorPool.filter((s) => s.code !== exclude)).slice(0, 3);

    const fetchWithRetry = async (stock) => {
      // 切换至新浪财经接口：极速、稳定、无需年份循环
      // symbol 格式: sh600519, sz000001
      const url = `https://money.finance.sina.com.cn/quotes_service/api/json_v2.php/CN_MarketData.getKLineData?symbol=${stock.code}&scale=240&ma=no&datalen=320`;
      
      const controller = new AbortController();
      const id = setTimeout(() => controller.abort(), 4000);

      try {
        console.log(`[API] 尝试从新浪财经抓取: ${stock.name} (${stock.code})`);
        const response = await fetch(url, { signal: controller.signal });
        clearTimeout(id);

        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        let text = await response.text();
        
        // 极致兼容：新浪返回的数据 Key 没引号，且可能包含尾随逗号
        // 修正正则，确保更稳健地补全引号
        const sanitizedText = text
          .replace(/([{,])\s*([a-zA-Z0-9_]+)\s*:/g, '$1"$2":') // 给 Key 加引号
          .replace(/,\s*([}\]])/g, '$1'); // 去掉尾随逗号
        
        let data;
        try {
          data = JSON.parse(sanitizedText);
        } catch (parseErr) {
          console.error("[API] JSON 解析失败，原始文本片段:", text.slice(0, 100));
          throw new Error("数据解析失败");
        }
        
        if (!Array.isArray(data) || data.length < config.minLen) {
          throw new Error("新浪数据格式异常或长度不足");
        }

        const full = data.map(r => ({
          time: r.day,
          open: Number(r.open),
          high: Number(r.high),
          low: Number(r.low),
          close: Number(r.close),
          volume: Number(r.volume)
        }));

        const sectorNames = { tech: "科技之芯", aero: "航天长空", energy: "绿色能源", other: "综合精选" };
        const maxStart = full.length - config.minLen;
        const start = Math.floor(Math.random() * (maxStart + 1));
        const sliced = full.slice(start, start + config.minLen);

        console.log(`[API] 成功！获取 ${stock.name} 实时数据 (新浪源)`);
        return {
          name: `${sectorNames[sectorKey] || "实战训练"} - ${intensity === "high" ? "魔鬼级" : intensity === "normal" ? "进阶级" : "初级"}`,
          stockName: stock.name,
          stockCode: stock.code.toUpperCase(),
          dateRange: `${sliced[0].time} 至 ${sliced[sliced.length - 1].time}`,
          source: "新浪财经实时行情",
          windowSize: config.windowSize,
          maxRounds: config.maxRounds,
          candles: addTag(sliced),
          sector: sectorKey
        };
      } catch (e) {
        clearTimeout(id);
        console.warn(`[API] 新浪源获取 ${stock.name} 失败: ${e.message}`);
        throw e;
      }
    };

    // 尝试获取真实数据
    try {
      const result = await Promise.any(pool.map(s => fetchWithRetry(s)));
      return res.status(200).json(result);
    } catch (err) {
      console.warn("[API] 所有实时接口请求失败，尝试读取本地数据文件...");
      
      // 尝试从 data 目录读取本地数据
      try {
        const dataPath = path.join(__dirname, '..', 'data', intensity === 'low' ? 'cn_replay_level1.json' : 'cn_replay_level2.json');
        if (fs.existsSync(dataPath)) {
          const localData = JSON.parse(fs.readFileSync(dataPath, 'utf-8'));
          console.log(`[API] 成功加载本地数据文件: ${dataPath}`);
          return res.status(200).json({
            ...localData,
            name: `${localData.name} (离线镜像)`,
            isFallback: true
          });
        }
      } catch (fileErr) {
        console.error("[API] 读取本地数据文件失败:", fileErr.message);
      }
      
      throw new Error("Network all failed and no local files");
    }
  } catch (error) {
    console.warn("[API] 最终保底：生成随机模拟数据. 原因:", error.message, error.stack);
    return res.status(200).json({
      name: "本地模拟盘 (网络异常)",
      stockName: "波动资产模拟",
      stockCode: "SIM.001",
      dateRange: "2024-01-01 至 2024-02-01",
      source: "内置保底数据",
      windowSize: 14,
      maxRounds: 15,
      candles: generateFallbackCandles(35),
      sector: sectorKey,
      isFallback: true
    });
  }
}

function generateFallbackCandles(count) {
  const candles = [];
  let price = 25.5;
  for (let i = 0; i < count; i++) {
    const change = price * (Math.random() - 0.48) * 0.03;
    const open = price;
    const close = price + change;
    candles.push({
      time: `2024-01-${(i + 1).toString().padStart(2, '0')}`,
      open: Number(open.toFixed(2)),
      high: Number((Math.max(open, close) + Math.random() * 0.5).toFixed(2)),
      low: Number((Math.min(open, close) - Math.random() * 0.5).toFixed(2)),
      close: Number(close.toFixed(2)),
      volume: 200000 + Math.floor(Math.random() * 1000000),
      tag: "历史走势"
    });
    price = close;
  }
  return candles;
}

