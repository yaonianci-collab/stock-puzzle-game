const DEFAULT_WINDOW_SIZE = 12;

export class GameEngine {
  constructor(levelData) {
    this.level = levelData;
    this.windowSize = levelData.windowSize || DEFAULT_WINDOW_SIZE;
    this.maxRounds = levelData.maxRounds || 10;
    this.history = []; 
    this.reset();
  }

  reset() {
    // 确保有足够的 K 线支持 maxRounds 步进
    // 初始游标位置
    this.cursor = this.windowSize;
    this.round = 0;
    this.score = 0;
    this.streak = 0;
    this.correctCount = 0;
    this.pnlPercent = 0;
    this.winPnL = 0;
    this.lossPnL = 0;
    this.finished = false;
    this.awaitingPrediction = true;
    this.history = [];
    this.startTime = Date.now();
  }

  getVisibleCandles(customCursor = null) {
    const targetCursor = customCursor !== null ? customCursor : this.cursor;
    // 保护边界
    const end = Math.min(targetCursor, this.level.candles.length);
    const start = Math.max(0, end - this.windowSize);
    return this.level.candles.slice(start, end);
  }

  getHistoryAt(roundIdx) {
    return this.history[roundIdx];
  }

  getProgress() {
    return {
      round: this.round,
      maxRounds: this.maxRounds,
      score: this.score,
      streak: this.streak,
      correctCount: this.correctCount,
      accuracy: this.round ? Math.round((this.correctCount / this.round) * 100) : 0,
      pnlPercent: this.pnlPercent
    };
  }

  submitPrediction(direction) {
    if (this.finished || !this.awaitingPrediction) {
      return { done: true };
    }

    // 检查是否有下一根 K 线可供对比
    if (this.cursor >= this.level.candles.length) {
      this.finished = true;
      return { done: true };
    }

    const current = this.level.candles[this.cursor - 1];
    const next = this.level.candles[this.cursor];

    const actual = next.close >= current.close ? "up" : "down";
    const isCorrect = (direction === "up" && actual === "up") || (direction === "down" && actual === "down");
    
    const movePercent = ((next.close - current.close) / current.close) * 100;
    const tradePnl = direction === "up" ? movePercent : (direction === "down" ? -movePercent : 0);
    
    const result = {
      done: false,
      actual,
      direction,
      isCorrect,
      current,
      next,
      tradePnl,
      cursorAtResult: this.cursor + 1 // 提交后用户应该看到包含结果的那一根
    };

    this.history.push(result);
    this.pnlPercent += tradePnl;
    this.round += 1;
    this.awaitingPrediction = false;

    if (isCorrect) {
      this.correctCount += 1;
      this.winPnL += Math.max(0, tradePnl);
    } else {
      this.lossPnL += Math.abs(Math.min(0, tradePnl));
    }

    return result;
  }

  advance() {
    if (this.finished) return;
    this.cursor += 1;
    this.awaitingPrediction = true;
    
    // 如果达到最大轮次或 K 线耗尽，结束游戏
    if (this.round >= this.maxRounds || this.cursor >= this.level.candles.length) {
      this.finished = true;
    }
  }

  getResult() {
    const accuracy = this.round ? Math.round((this.correctCount / this.round) * 100) : 0;
    const durationMs = Date.now() - this.startTime;
    const minutes = Math.floor(durationMs / 60000);
    const seconds = Math.floor((durationMs % 60000) / 1000);
    const duration = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
    
    return {
      score: this.score,
      rounds: this.round,
      correctCount: this.correctCount,
      accuracy,
      pnlPercent: this.pnlPercent,
      duration,
      durationRaw: durationMs
    };
  }
}
