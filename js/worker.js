// 67之谜 - Web Worker 搜索算法
// 策略：BFS小count快速搜 → 小数优先有理数分解 → 迭代加深DFS → 多种子起点 + 操作剪枝

importScripts('config.js?v=5');
const SEARCH_LIMIT = CONFIG.SEARCH_LIMIT;
const DFS_TIME_LIMIT = CONFIG.DFS_TIME_LIMIT;
const BFS_MAX_COUNT = CONFIG.BFS_MAX_COUNT;

function factorial(n) {
  if (n < 0 || !Number.isInteger(n)) return null;
  if (n > 12) return null;
  let r = 1;
  for (let i = 2; i <= n; i++) r *= i;
  return r;
}

function isInteger(v) { return Number.isInteger(v) && Math.abs(v) < 1e15; }

function getOperations(mode) {
  const ops = [];
  const common = [
    { name: '+', apply: (a, b) => a + b, needsB: true },
    { name: '-', apply: (a, b) => a - b, needsB: true },
    { name: '×', apply: (a, b) => a * b, needsB: true },
    { name: '÷', apply: (a, b) => b !== 0 ? a / b : null, needsB: true, check: (a, b) => b !== 0 },
    { name: 'neg', apply: (a) => -a, needsB: false }
  ];

  if (mode === 'basic') {
    ops.push(...common);
  } else if (mode === 'advanced') {
    ops.push(...common);
    ops.push(
      { name: 'sqrt', apply: (a) => { const s = Math.sqrt(a); return s === Math.floor(s) ? s : null; }, needsB: false, check: (a) => a >= 0 },
      { name: 'fact', apply: (a) => factorial(a), needsB: false, check: (a) => a >= 0 && a <= 12 },
      { name: 'flsqrt', apply: (a) => Math.floor(Math.sqrt(Math.abs(a))), needsB: false },
      { name: 'abs', apply: (a) => Math.abs(a), needsB: false },
      { name: 'mod', apply: (a, b) => ((a % b) + b) % b, needsB: true, check: (a, b) => isInteger(a) && b !== 0 }
    );
  } else {
    ops.push(...common);
    ops.push(
      { name: 'sqrt', apply: (a) => { const s = Math.sqrt(a); return s === Math.floor(s) ? s : null; }, needsB: false, check: (a) => a >= 0 },
      { name: 'fact', apply: (a) => factorial(a), needsB: false, check: (a) => a >= 0 && a <= 12 },
      { name: 'flsqrt', apply: (a) => Math.floor(Math.sqrt(Math.abs(a))), needsB: false },
      { name: 'abs', apply: (a) => Math.abs(a), needsB: false },
      { name: 'concat', apply: (a, b) => { const sa = String(Math.abs(a)); const sb = String(Math.abs(b)); return parseInt(sa + sb) * (a < 0 || b < 0 ? -1 : 1); }, needsB: true, check: (a, b) => a !== 0 && b !== 0 },
      { name: 'reverse', apply: (a) => { const s = String(Math.abs(a)); return parseInt(s.split('').reverse().join('')) * (a < 0 ? -1 : 1); }, needsB: false, check: (a) => isInteger(a) && a !== 0 },
      { name: 'swap', apply: (a) => { const s = String(Math.abs(a)); if (s.length < 2) return null; return parseInt(s[1] + s[0] + s.slice(2)) * (a < 0 ? -1 : 1); }, needsB: false, check: (a) => isInteger(a) && Math.abs(a) >= 10 },
      { name: 'div10', apply: (a) => isInteger(a) && a % 10 === 0 ? a / 10 : null, needsB: false, check: (a) => isInteger(a) && a % 10 === 0 },
      { name: 'mul10', apply: (a) => a * 10, needsB: false },
      { name: 'decimal', apply: (a) => { if (!isInteger(a) || Math.abs(a) < 10) return null; const s = String(Math.abs(a)); return parseFloat((a / Math.pow(10, s.length - 1)).toFixed(10)); }, needsB: false, check: (a) => isInteger(a) && Math.abs(a) >= 10 }
    );
  }
  return ops;
}

function buildLatex(latex, opName, needsB) {
  if (needsB) {
    switch (opName) {
      case '+': return '\\left(' + latex + ' + 67\\right)';
      case '-': return '\\left(' + latex + ' - 67\\right)';
      case '×': return '\\left(' + latex + ' \\times 67\\right)';
      case '÷': return '\\dfrac{' + latex + '}{67}';
      case 'concat': return '\\text{concat}(' + latex + ', 67)';
      case 'mod': return latex + ' \\bmod 67';
    }
  } else {
    switch (opName) {
      case 'sq': return '{' + latex + '}^{2}';
      case 'cu': return '{' + latex + '}^{3}';
      case 'sqrt': return '\\sqrt{' + latex + '}';
      case 'fact': return '{' + latex + '}!';
      case 'flsqrt': return '\\lfloor \\sqrt{' + latex + '} \\rfloor';
      case 'abs': return '\\left| ' + latex + ' \\right|';
      case 'neg': return '-\\left(' + latex + '\\right)';
      case 'sin': return '\\sin(' + latex + ')';
      case 'cos': return '\\cos(' + latex + ')';
      case 'reverse': return '\\text{reverse}(' + latex + ')';
      case 'swap': return '\\text{swap}(' + latex + ')';
      case 'div10': return '\\dfrac{' + latex + '}{10}';
      case 'mul10': return latex + ' \\times 10';
      case 'decimal': return '\\text{decimal}(' + latex + ')';
    }
  }
  return latex;
}

function gcd(a, b) { a = Math.abs(a); b = Math.abs(b); while (b) { [a, b] = [b, a % b]; } return a || 1; }

function toRational(target, maxDenom) {
  maxDenom = maxDenom || 5000;
  if (Number.isInteger(target)) return { n: target, d: 1 };
  const sign = target < 0 ? -1 : 1;
  let x = Math.abs(target);
  const h = [0, 1], k = [1, 0];
  for (let i = 2; i <= 20; i++) {
    const a = Math.floor(x);
    h[i] = a * h[i-1] + h[i-2];
    k[i] = a * k[i-1] + k[i-2];
    if (k[i] > maxDenom) break;
    if (Math.abs(target - sign * h[i] / k[i]) < 1e-12) {
      const g = gcd(h[i], k[i]);
      return { n: sign * h[i] / g, d: k[i] / g };
    }
    x = 1 / (x - a);
    if (!isFinite(x)) break;
  }
  const bestI = h.length - 1;
  if (bestI >= 2) {
    const g = gcd(h[bestI], k[bestI]);
    return { n: sign * h[bestI] / g, d: k[bestI] / g };
  }
  return { n: Math.round(target * 1000) / gcd(Math.round(target * 1000), 1000), d: 1000 / gcd(Math.round(target * 1000), 1000) };
}

function getSeeds(target, mode) {
  const seeds = [{ val: 67, latex: '67', count: 1, depth: 0 }];
  return seeds;
}

function shouldSkipOp(op, val, target) {
  const absVal = Math.abs(val);
  const absTarget = Math.abs(target);
  if (absVal > absTarget * 2 + 670) {
    if (['×', 'mul10', 'concat', 'fact', 'mod'].includes(op.name)) return true;
  }
  if (absVal > 0 && absVal * 2 + 670 < absTarget) {
    if (['÷', 'div10', 'decimal'].includes(op.name)) return true;
  }
  return false;
}

function estimate(val, target) {
  const diff = Math.abs(val - target);
  if (diff < 1e-9) return 0;
  if (diff <= 67) return 1;
  if (diff <= 4489) return 2;
  if (diff <= 300763) return 3;
  return Math.ceil(Math.log(diff + 1) / Math.log(67));
}

// BFS搜索：适合小maxCount
function search(target, maxCount, mode, CFG) {
  CFG = CFG || CONFIG;
  const ops = getOperations(mode);
  const visited = new Map();
  const queue = [];
  let head = 0;
  let searchCount = 0;
  const valueLimit = Math.max(Math.abs(target) * 5, 670);
  const maxDepth = maxCount + 8;

  const seeds = getSeeds(target, mode);
  for (const seed of seeds) {
    if (seed.count > maxCount) continue;
    const key = parseFloat(seed.val.toFixed(6));
    const priority = seed.count * 100 + seed.depth;
    if (!visited.has(key) || visited.get(key) > priority) {
      visited.set(key, priority);
      if (Math.abs(seed.val - target) < 1e-9) {
        return { latex: seed.latex, count: seed.count, steps: seed.depth };
      }
      queue.push(seed);
    }
  }

  while (head < queue.length) {
    const cur = queue[head++];
    searchCount++;
    if (searchCount > CFG.SEARCH_LIMIT) return null;
    if (cur.depth > maxDepth) continue;
    if (Math.abs(cur.val) > valueLimit) continue;

    for (const op of ops) {
      if (shouldSkipOp(op, cur.val, target)) continue;

      if (op.needsB) {
        if (cur.count + 1 > maxCount) continue;
        if (op.check && !op.check(cur.val, 67)) continue;
        const result = op.apply(cur.val, 67);
        if (result === null || result === undefined || !isFinite(result)) continue;
        if (Math.abs(result) > valueLimit) continue;
        const rounded = Math.abs(result) < 1e-9 ? 0 : parseFloat(result.toFixed(6));
        const newCount = cur.count + 1;
        const newDepth = cur.depth + 1;
        const priority = newCount * 100 + newDepth;
        if (visited.has(rounded) && visited.get(rounded) <= priority) continue;
        visited.set(rounded, priority);
        const newLatex = buildLatex(cur.latex, op.name, true);
        if (Math.abs(rounded - target) < 1e-9) {
          return { latex: newLatex, count: newCount, steps: newDepth };
        }
        queue.push({ val: rounded, latex: newLatex, count: newCount, depth: newDepth });
      } else {
        if (op.check && !op.check(cur.val)) continue;
        const result = op.apply(cur.val);
        if (result === null || result === undefined || !isFinite(result)) continue;
        if (Math.abs(result) > valueLimit) continue;
        const rounded = Math.abs(result) < 1e-9 ? 0 : parseFloat(result.toFixed(6));
        const newCount = cur.count;
        const newDepth = cur.depth + 1;
        const priority = newCount * 100 + newDepth;
        if (visited.has(rounded) && visited.get(rounded) <= priority) continue;
        visited.set(rounded, priority);
        const newLatex = buildLatex(cur.latex, op.name, false);
        if (Math.abs(rounded - target) < 1e-9) {
          return { latex: newLatex, count: newCount, steps: newDepth };
        }
        queue.push({ val: rounded, latex: newLatex, count: newCount, depth: newDepth });
      }
    }
  }

  return null;
}

const inverseOps = {
  '+': '-', '-': '+', '×': '÷', '÷': '×',
  'mul10': 'div10', 'div10': 'mul10', 'neg': 'neg'
};

// 分裂合并搜索：正向BFS生成值集合，然后两两合并检查 v1 op v2 = target
// 能找到形如 (子表达式1) op (子表达式2) = target 的解，比单链搜索更强大
function splitMergeSearchOnce(target, maxCount, mode, K, optimizeTarget, CFG) {
  const optSteps = optimizeTarget === 'steps';
  const ops = getOperations(mode);
  const visited = new Map();
  const queue = [];
  let head = 0;
  let searchCount = 0;
  const BFS_LIMIT = CFG.BFS_LIMIT;
  const VISITED_LIMIT = CFG.VISITED_LIMIT;
  const valueLimit = Math.max(Math.abs(target) * 50, 6700);
  let directHit = null;
  let earlyExit = false;

  // 比较新解是否优于旧解（optSteps按步数优先，否则按67数量优先）
  function better(newCount, newDepth, oldObj) {
    if (!oldObj) return true;
    const oldDepth = oldObj.steps !== undefined ? oldObj.steps : oldObj.depth;
    if (optSteps) {
      return newDepth < oldDepth || (newDepth === oldDepth && newCount < oldObj.count);
    }
    return newCount < oldObj.count || (newCount === oldObj.count && newDepth < oldDepth);
  }

  const seeds = getSeeds(target, mode);
  for (const seed of seeds) {
    if (seed.count > K) continue;
    const key = parseFloat(seed.val.toFixed(6));
    if (better(seed.count, seed.depth, visited.get(key))) {
      visited.set(key, { latex: seed.latex, count: seed.count, depth: seed.depth, parentKey: null, opName: 'seed', opInput: null, opOutput: seed.val });
      if (Math.abs(seed.val - target) < 1e-9 && (!directHit || better(seed.count, seed.depth, directHit))) {
        directHit = { latex: seed.latex, count: seed.count, steps: seed.depth, hitKey: key };
        if (optSteps ? directHit.steps <= 1 : directHit.count <= 1) earlyExit = true;
      }
      queue.push({ val: seed.val, latex: seed.latex, count: seed.count, depth: seed.depth });
    }
  }

  while (head < queue.length && !earlyExit) {
    const cur = queue[head++];
    searchCount++;
    if (searchCount > BFS_LIMIT || visited.size > VISITED_LIMIT) break;
    if (cur.count > K) continue;
    if (Math.abs(cur.val) > valueLimit) continue;

    const curKey = parseFloat(cur.val.toFixed(6));

    for (const op of ops) {
      if (shouldSkipOp(op, cur.val, target)) continue;

      let result, newCount, newLatex, newDepth;
      if (op.needsB) {
        if (cur.count + 1 > K) continue;
        if (op.check && !op.check(cur.val, 67)) continue;
        result = op.apply(cur.val, 67);
        newCount = cur.count + 1;
        newDepth = cur.depth + 1;
        newLatex = buildLatex(cur.latex, op.name, true);
      } else {
        if (op.check && !op.check(cur.val)) continue;
        result = op.apply(cur.val);
        newCount = cur.count;
        newDepth = cur.depth + 1;
        newLatex = buildLatex(cur.latex, op.name, false);
      }

      if (result === null || result === undefined || !isFinite(result)) continue;
      if (Math.abs(result) > valueLimit) continue;
      const rounded = Math.abs(result) < 1e-9 ? 0 : parseFloat(result.toFixed(6));

      if (better(newCount, newDepth, visited.get(rounded))) {
        visited.set(rounded, { latex: newLatex, count: newCount, depth: newDepth, parentKey: curKey, opName: op.name, opInput: cur.val, opOutput: rounded });
        if (Math.abs(rounded - target) < 1e-9 && (!directHit || better(newCount, newDepth, directHit))) {
          directHit = { latex: newLatex, count: newCount, steps: newDepth, hitKey: rounded };
          if (optSteps ? directHit.steps <= 1 : directHit.count <= 1) { earlyExit = true; break; }
        }
        queue.push({ val: rounded, latex: newLatex, count: newCount, depth: newDepth });
      }
    }
  }

  // 回溯构建运算步骤路径
  function buildPath(info) {
    if (!info) return [];
    const path = [];
    let cur = info;
    while (cur && cur.parentKey !== null && cur.parentKey !== undefined) {
      path.unshift({ op: cur.opName, input: cur.opInput, output: cur.opOutput });
      cur = visited.get(cur.parentKey);
    }
    if (cur) {
      path.unshift({ op: 'seed', input: null, output: cur.opOutput !== undefined ? cur.opOutput : 67 });
    }
    return path;
  }

  // 为 directHit 构建 path
  if (directHit) {
    const info = visited.get(directHit.hitKey);
    if (info) directHit.path = buildPath(info);
  }

  // 提前退出（已找到最优解）
  if (earlyExit && directHit) return directHit;

  // 合并阶段：检查 v1 op v2 = target
  let mergeHit = null;
  let mergeHitDetail = null;
  const entries = Array.from(visited.entries());

  for (let i = 0; i < entries.length; i++) {
    const [v1Str, info1] = entries[i];
    const v1 = parseFloat(v1Str);

    const candidates = [
      { v2: target - v1, op: '+', prefix: '\\left(' + info1.latex + '\\right) + \\left(', suffix: '\\right)' },
      { v2: v1 - target, op: '-', prefix: '\\left(' + info1.latex + '\\right) - \\left(', suffix: '\\right)' },
    ];
    if (Math.abs(v1) > 1e-9) {
      candidates.push({ v2: target / v1, op: '×', prefix: '\\left(' + info1.latex + '\\right) \\times \\left(', suffix: '\\right)' });
    }
    if (Math.abs(target) > 1e-9) {
      candidates.push({ v2: v1 / target, op: '÷', prefix: '\\dfrac{' + info1.latex + '}{', suffix: '}', isDiv: true });
    }

    for (const c of candidates) {
      if (Math.abs(c.v2) > valueLimit) continue;
      const key2 = parseFloat(c.v2.toFixed(6));
      if (c.isDiv && Math.abs(key2) < 1e-9) continue;
      if (!visited.has(key2)) continue;
      const info2 = visited.get(key2);
      const isSelf = Math.abs(v1 - key2) < 1e-9;
      const total = isSelf ? info1.count * 2 : info1.count + info2.count;
      const totalSteps = (info1.depth || 0) + (info2.depth || 0) + 1;
      if (total > maxCount || total <= 0) continue;
      if (!mergeHit || better(total, totalSteps, mergeHit)) {
        mergeHit = { latex: c.prefix + info2.latex + c.suffix, count: total, steps: totalSteps };
        mergeHitDetail = { info1, info2, op: c.op, v1, v2: c.v2 };
      }
    }
  }

  // 为 mergeHit 构建 path（两个子表达式路径去重合并 + 合并步骤）
  if (mergeHit && mergeHitDetail) {
    const path1 = buildPath(mergeHitDetail.info1);
    const path2 = buildPath(mergeHitDetail.info2);
    const seen = new Set();
    const mergedPath = [];
    for (const step of [...path1, ...path2]) {
      const sKey = parseFloat(step.output.toFixed(6));
      if (!seen.has(sKey)) {
        seen.add(sKey);
        mergedPath.push(step);
      }
    }
    mergedPath.push({ op: mergeHitDetail.op, input: mergeHitDetail.v1, input2: mergeHitDetail.v2, output: target });
    mergeHit.path = mergedPath;
  }

  if (directHit && (!mergeHit || better(directHit.count, directHit.steps, mergeHit))) return directHit;
  return mergeHit;
}

// 递增K分裂合并搜索：从小K开始，找到 count≤2K 的解即停止
function splitMergeSearch(target, maxCount, mode, optimizeTarget, CFG) {
  CFG = CFG || CONFIG;
  const optSteps = optimizeTarget === 'steps';
  // steps模式：K序列递增意义不大，直接用大K一次搜完（按步数排序BFS）
  if (optSteps) {
    const K = Math.max(2, Math.ceil(maxCount / 2));
    return splitMergeSearchOnce(target, maxCount, mode, K, optimizeTarget, CFG);
  }
  const kSeq = CFG.SPLIT_K_SEQ;
  let best = null;
  for (const K of kSeq) {
    if (K > Math.ceil(maxCount / 2)) break;
    const r = splitMergeSearchOnce(target, maxCount, mode, K, optimizeTarget, CFG);
    if (r) {
      if (!best || r.count < best.count) best = r;
      // 当前K合并覆盖count≤2K，若已找到count≤2K则不可能更优
      if (best.count <= 2 * K) break;
    }
  }
  return best;
}

// 递归分解搜索：将大数分解为 k * 67 + r，递归搜索 k 和 r
function recursiveSearch(target, maxCount, mode, optimizeTarget, depth, CFG) {
  CFG = CFG || CONFIG;
  if (depth > 6) return null;
  // 小目标直接用分裂合并搜索
  if (Math.abs(target) < CFG.LARGE_NUMBER_THRESHOLD) {
    return splitMergeSearch(target, maxCount, mode, optimizeTarget, CFG);
  }

  const r = ((target % 67) + 67) % 67;
  const k = (target - r) / 67;

  const kResult = recursiveSearch(k, maxCount - 1, mode, optimizeTarget, depth + 1, CFG);
  if (!kResult) return null;

  if (r === 0) {
    return {
      latex: '\\left(' + kResult.latex + '\\right) \\times 67',
      count: kResult.count + 1,
      steps: kResult.steps + 1,
      path: [...(kResult.path || []), { op: '×', input: k, output: target }]
    };
  }

  const rResult = splitMergeSearch(r, Math.min(maxCount, 10), mode, optimizeTarget, CFG);
  if (!rResult) return null;

  return {
    latex: '\\left(' + kResult.latex + '\\right) \\times 67 + \\left(' + rResult.latex + '\\right)',
    count: kResult.count + 1 + rResult.count,
    steps: kResult.steps + rResult.steps + 2,
    path: [
      ...(kResult.path || []),
      ...(rResult.path || []),
      { op: '×', input: k, output: k * 67 },
      { op: '+', input: k * 67, input2: r, output: target }
    ]
  };
}

// DFS搜索：适合大maxCount，空间效率高
function dfsSearch(target, maxCount, mode, startTime, CFG) {
  CFG = CFG || CONFIG;
  const ops = getOperations(mode);
  const valueLimit = Math.max(Math.abs(target) * 5, 670);
  const maxDepth = maxCount + 8;
  let found = null;
  let searchCount = 0;

  function dfs(val, latex, count, depth, lastOp, pathSet) {
    if (found) return;
    searchCount++;
    if (searchCount % 10000 === 0 && Date.now() - startTime > CFG.DFS_TIME_LIMIT) return;
    if (searchCount > CFG.SEARCH_LIMIT) return;

    if (Math.abs(val - target) < 1e-9) {
      found = { latex, count, steps: depth };
      return;
    }
    if (count > maxCount) return;
    if (depth > maxDepth) return;
    if (Math.abs(val) > valueLimit) return;

    const est = estimate(val, target);
    if (count + est > maxCount + 1) return;

    const key = parseFloat(val.toFixed(6));
    if (pathSet.has(key)) return;
    pathSet.add(key);

    for (const op of ops) {
      if (lastOp && inverseOps[lastOp] === op.name) continue;
      if (shouldSkipOp(op, val, target)) continue;

      if (op.needsB) {
        if (count + 1 > maxCount) continue;
        if (op.check && !op.check(val, 67)) continue;
        const result = op.apply(val, 67);
        if (result === null || result === undefined || !isFinite(result)) continue;
        if (Math.abs(result) > valueLimit) continue;
        const rounded = Math.abs(result) < 1e-9 ? 0 : parseFloat(result.toFixed(6));
        const newLatex = buildLatex(latex, op.name, true);
        dfs(rounded, newLatex, count + 1, depth + 1, op.name, pathSet);
      } else {
        if (op.check && !op.check(val)) continue;
        const result = op.apply(val);
        if (result === null || result === undefined || !isFinite(result)) continue;
        if (Math.abs(result) > valueLimit) continue;
        const rounded = Math.abs(result) < 1e-9 ? 0 : parseFloat(result.toFixed(6));
        const newLatex = buildLatex(latex, op.name, false);
        dfs(rounded, newLatex, count, depth + 1, op.name, pathSet);
      }
      if (found) break;
    }

    pathSet.delete(key);
  }

  const seeds = getSeeds(target, mode);
  for (const seed of seeds) {
    if (seed.count > maxCount) continue;
    dfs(seed.val, seed.latex, seed.count, seed.depth, null, new Set());
    if (found) return found;
  }

  return found;
}

// 迭代加深搜索：分裂合并 → BFS小count快速搜 → DFS逐层递增 → 小数有理数分解
self.onmessage = function(e) {
  const { target, maxCount, mode, optimizeTarget, config } = e.data;
  // 合并用户配置覆盖默认配置
  const CFG = { ...CONFIG, ...(config || {}) };
  const optSteps = optimizeTarget === 'steps';
  const startTime = Date.now();
  const isDecimal = !Number.isInteger(target);

  // 阶段0：分裂合并搜索（整数目标，能找到 v1 op v2 形式的解，极快）
  if (!isDecimal) {
    const splitMax = Math.min(maxCount, CFG.SPLIT_MAX);
    const splitResult = splitMergeSearch(target, splitMax, mode, optimizeTarget, CFG);
    if (splitResult) {
      self.postMessage({ success: true, ...splitResult, time: Date.now() - startTime });
      return;
    }

    // 大数递归分解：将 target 分解为 k×67+r，递归搜索
    if (Math.abs(target) > CFG.LARGE_NUMBER_THRESHOLD) {
      const recResult = recursiveSearch(target, maxCount, mode, optimizeTarget, 0, CFG);
      if (recResult) {
        self.postMessage({ success: true, ...recResult, time: Date.now() - startTime });
        return;
      }
    }
  }

  // steps模式：splitMergeSearch已按步数优先BFS，无需后续DFS
  if (optSteps) {
    if (isDecimal) {
      const rational = toRational(target, CFG.RATIONAL_MAX_DENOM);
      if (rational.d !== 1) {
        const subMax = Math.min(maxCount, CFG.RATIONAL_SUB_MAX);
        const searchN = splitMergeSearch(rational.n, subMax, mode, optimizeTarget, CFG);
        const searchD = searchN ? splitMergeSearch(rational.d, subMax, mode, optimizeTarget, CFG) : null;
        if (searchN && searchD) {
          const combinedPath = [
            ...(searchN.path || []),
            ...(searchD.path || []),
            { op: '÷', input: rational.n, input2: rational.d, output: target }
          ];
          self.postMessage({
            success: true,
            latex: '\\dfrac{' + searchN.latex + '}{' + searchD.latex + '}',
            count: searchN.count + searchD.count,
            steps: searchN.steps + searchD.steps + 1,
            path: combinedPath,
            time: Date.now() - startTime
          });
          return;
        }
      }
    }
    self.postMessage({ success: false, time: Date.now() - startTime });
    return;
  }

  // 阶段1：BFS搜索小count（仅整数目标，小数走有理数分解）
  const bfsMax = Math.min(maxCount, CFG.BFS_MAX_COUNT);
  let result = null;
  if (!isDecimal && Date.now() - startTime < 2000) {
    result = search(target, bfsMax, mode, CFG);
  }
  if (result) {
    self.postMessage({ success: true, ...result, time: Date.now() - startTime });
    return;
  }

  // 阶段2：小数优先有理数分解（小数直接DFS几乎无解，跳过省大量时间）
  if (isDecimal) {
    const rational = toRational(target, CFG.RATIONAL_MAX_DENOM);
    if (rational.d !== 1) {
      const subMax = Math.min(maxCount, CFG.RATIONAL_SUB_MAX);
      self.postMessage({ type: 'progress', count: subMax });
      // 搜索分子（优先用分裂合并，快速且能找到更多解）
      let searchN = splitMergeSearch(rational.n, subMax, mode, optimizeTarget, CFG);
      if (!searchN) {
        searchN = search(rational.n, Math.min(subMax, BFS_MAX_COUNT), mode, CFG);
        if (!searchN) {
          for (let c = BFS_MAX_COUNT + 1; c <= subMax; c++) {
            if (Date.now() - startTime > CFG.DFS_TIME_LIMIT) break;
            searchN = dfsSearch(rational.n, c, mode, startTime, CFG);
            if (searchN) break;
          }
        }
      }
      // 搜索分母
      let searchD = null;
      if (searchN) {
        searchD = splitMergeSearch(rational.d, subMax, mode, optimizeTarget, CFG);
        if (!searchD) {
          searchD = search(rational.d, Math.min(subMax, BFS_MAX_COUNT), mode, CFG);
          if (!searchD) {
            for (let c = BFS_MAX_COUNT + 1; c <= subMax; c++) {
              if (Date.now() - startTime > CFG.DFS_TIME_LIMIT) break;
              searchD = dfsSearch(rational.d, c, mode, startTime, CFG);
              if (searchD) break;
            }
          }
        }
      }
      if (searchN && searchD) {
        const combinedPath = [
          ...(searchN.path || []),
          ...(searchD.path || []),
          { op: '÷', input: rational.n, input2: rational.d, output: target }
        ];
        self.postMessage({
          success: true,
          latex: '\\dfrac{' + searchN.latex + '}{' + searchD.latex + '}',
          count: searchN.count + searchD.count,
          steps: searchN.steps + searchD.steps + 1,
          path: combinedPath,
          time: Date.now() - startTime
        });
        return;
      }
    }
  }

  // 阶段3：迭代加深DFS（整数目标，或小数有理数分解失败时回退）
  for (let count = bfsMax + 1; count <= maxCount; count++) {
    if (Date.now() - startTime > CFG.DFS_TIME_LIMIT) break;
    self.postMessage({ type: 'progress', count });
    result = dfsSearch(target, count, mode, startTime, CFG);
    if (result) {
      self.postMessage({ success: true, ...result, time: Date.now() - startTime });
      return;
    }
  }

  self.postMessage({ success: false, time: Date.now() - startTime });
};
