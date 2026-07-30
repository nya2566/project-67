// 67之谜 - 全局配置文件
const CONFIG = {
  // 运算模式：basic（基础四则+取负）| advanced（高级：含平方根、阶乘、取模等）| full（全功能：含拼接、反转等）
  MODE: 'advanced',

  // 主题：light（浅色）| dark（深色）| system（跟随系统）
  THEME: 'system',

  // 优化目标：count（最少 67 数量）| steps（最少运算步数）
  OPTIMIZE_TARGET: 'steps',

  // === 搜索限制 ===
  SEARCH_LIMIT: 2000000,       // BFS 搜索最大步数
  DFS_TIME_LIMIT: 8000,        // DFS 搜索超时（毫秒）
  BFS_MAX_COUNT: 8,            // BFS 单次搜索最大 67 数量
  BFS_LIMIT: 600000,           // 分裂合并 BFS 最大扩展步数
  VISITED_LIMIT: 300000,       // 分裂合并 BFS visited 最大状态数

  // === 分裂合并搜索 ===
  SPLIT_K_SEQ: [2, 3, 4, 5, 6, 7], // 递增 K 序列：从小 K 开始搜，找到 count≤2K 的解即停止
  SPLIT_MAX: 15,               // 分裂合并搜索的最大 67 数量上限

  // === 输入防抖 ===
  DEBOUNCE_MS: 400,            // 输入后触发计算的延迟（毫秒）

  // === 最大搜索 67 数量 ===
  MAX_COUNT_DEFAULT: 20,       // 普通整数的最大搜索数量
  MAX_COUNT_DECIMAL: 99,       // 小数的最大搜索数量
  MAX_COUNT_LARGE: 99,         // 大数（超过阈值）的最大搜索数量
  LARGE_NUMBER_THRESHOLD: 100000, // 大数阈值，超过此值启用大数策略

  // === 小数有理数分解 ===
  RATIONAL_MAX_DENOM: 5000,    // 有理数逼近的最大分母
  RATIONAL_SUB_MAX: 120,        // 分子/分母子搜索的最大 67 数量
};
