// 67之谜 - Vue3 应用逻辑
const { createApp, ref, computed, nextTick, onMounted, onUnmounted } = Vue;

createApp({
  setup() {
    const targetValue = ref('');
    const status = ref('idle');
    const errorMsg = ref('');
    const resultCount = ref(0);
    const resultSteps = ref(0);
    const resultTime = ref(0);
    const resultLatex = ref('');
    const resultPath = ref([]);
    const currentCount = ref(2);
    const stepsExpanded = ref(false);
    const optimizeTarget = ref(CONFIG.OPTIMIZE_TARGET);
    const isLoading = ref(false);
    const latexBox = ref(null);

    // 多语言
    const lang = ref(I18N_UTILS.detect());
    const t = computed(() => I18N_UTILS.get(lang.value));
    const langList = I18N_UTILS.list();
    const langMenuOpen = ref(false);

    function setLang(l) {
      if (lang.value === l) { langMenuOpen.value = false; return; }
      lang.value = l;
      localStorage.setItem('p67_lang', l);
      langMenuOpen.value = false;
    }

    function toggleLangMenu() {
      langMenuOpen.value = !langMenuOpen.value;
      themeMenuOpen.value = false;
    }

    // 主题管理
    const theme = ref(localStorage.getItem('p67_theme') || CONFIG.THEME);
    const themeMenuOpen = ref(false);
    const mql = window.matchMedia('(prefers-color-scheme: dark)');

    // iOS Edge 浏览器检测：Edge 需要 color-scheme: dark 才能正确显示暗色主题
    // Safari/Chrome 反之（color-scheme: dark 会触发 KaTeX 暗色滤镜）
    (function() {
      var isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
                  (navigator.platform && /iPad|iPhone|iPod/.test(navigator.platform));
      var isEdge = /EdgiOS|Edg\//.test(navigator.userAgent);
      if (isIOS && isEdge) {
        document.documentElement.classList.add('edge-ios');
      }
    })();

    const themeIcon = computed(() => {
      const effective = getEffectiveTheme();
      if (theme.value === 'system') return mql.matches ? 'fa-circle-half-stroke' : 'fa-circle-half-stroke';
      return effective === 'dark' ? 'fa-moon' : 'fa-sun';
    });

    function getEffectiveTheme() {
      if (theme.value === 'system') return mql.matches ? 'dark' : 'light';
      return theme.value;
    }

    function applyTheme() {
      const effective = getEffectiveTheme();
      document.documentElement.setAttribute('data-theme', effective);
      nextTick(() => fixKaTeXColors());
    }

    function setTheme(value) {
      theme.value = value;
      localStorage.setItem('p67_theme', value);
      themeMenuOpen.value = false;
      applyTheme();
    }

    function cycleTheme() {
      const order = ['light', 'dark', 'system'];
      const idx = order.indexOf(theme.value);
      const next = order[(idx + 1) % order.length];
      setTheme(next);
    }

    function handleSystemThemeChange() {
      if (theme.value === 'system') applyTheme();
    }

    // 点击外部关闭菜单
    function closeLangMenu(e) {
      if (!e.target.closest('.lang-switcher')) {
        langMenuOpen.value = false;
        themeMenuOpen.value = false;
      }
    }
    document.addEventListener('click', closeLangMenu);

    // 固定使用进阶模式
    const mode = CONFIG.MODE;

    // 复制相关
    const copyStatus = ref('');

    // 高级配置
    const advOpen = ref(false);
    const advToast = ref('');
    const DEFAULT_ADV = {
      SEARCH_LIMIT: CONFIG.SEARCH_LIMIT,
      BFS_LIMIT: CONFIG.BFS_LIMIT,
      VISITED_LIMIT: CONFIG.VISITED_LIMIT,
      SPLIT_MAX: CONFIG.SPLIT_MAX,
      DEBOUNCE_MS: CONFIG.DEBOUNCE_MS,
      MAX_COUNT_DEFAULT: CONFIG.MAX_COUNT_DEFAULT,
      MAX_COUNT_DECIMAL: CONFIG.MAX_COUNT_DECIMAL,
      MAX_COUNT_LARGE: CONFIG.MAX_COUNT_LARGE,
      LARGE_NUMBER_THRESHOLD: CONFIG.LARGE_NUMBER_THRESHOLD,
      RATIONAL_MAX_DENOM: CONFIG.RATIONAL_MAX_DENOM,
      RATIONAL_SUB_MAX: CONFIG.RATIONAL_SUB_MAX,
    };
    const advConfig = ref({ ...DEFAULT_ADV });

    // 从 localStorage 加载用户保存的高级配置
    (function loadAdvConfig() {
      const saved = localStorage.getItem('p67_adv');
      if (saved) {
        try {
          const obj = JSON.parse(saved);
          advConfig.value = { ...DEFAULT_ADV, ...obj };
        } catch (e) {}
      }
    })();

    function saveAdvConfig() {
      // 简单校验：都是正数
      for (const [k, v] of Object.entries(advConfig.value)) {
        if (typeof v !== 'number' || isNaN(v) || v <= 0) {
          advToast.value = `${k} must be positive`;
          setTimeout(() => advToast.value = '', 2000);
          return;
        }
      }
      localStorage.setItem('p67_adv', JSON.stringify(advConfig.value));
      advToast.value = t.value.advSaved;
      setTimeout(() => advToast.value = '', 2000);
      // 有输入值的话立即重新计算
      if (targetValue.value && status.value !== 'loading') compute();
    }

    function resetAdvConfig() {
      advConfig.value = { ...DEFAULT_ADV };
      localStorage.removeItem('p67_adv');
      advToast.value = t.value.advResetDone;
      setTimeout(() => advToast.value = '', 2000);
      if (targetValue.value && status.value !== 'loading') compute();
    }

    let worker = null;
    let debounceTimer = null;

    function createWorker() {
      return new Worker('js/worker.js?v=20');
    }

    // 格式化数字显示
    function fmtNum(n) {
      if (n === null || n === undefined) return '?';
      if (Number.isInteger(n)) return String(n);
      return String(parseFloat(n.toFixed(6)));
    }

    // 将步骤转为可读文本
    function formatStep(step) {
      const out = fmtNum(step.output);
      if (step.input2 !== undefined) {
        return `${fmtNum(step.input)} ${step.op} ${fmtNum(step.input2)} = ${out}`;
      }
      const inStr = fmtNum(step.input);
      switch (step.op) {
        case '+': return `${inStr} + 67 = ${out}`;
        case '-': return `${inStr} - 67 = ${out}`;
        case '×': return `${inStr} × 67 = ${out}`;
        case '÷': return `${inStr} ÷ 67 = ${out}`;
        case 'mod': return `${inStr} mod 67 = ${out}`;
        case 'neg': return `-(${inStr}) = ${out}`;
        case 'sqrt': return `√${inStr} = ${out}`;
        case 'fact': return `${inStr}! = ${out}`;
        case 'flsqrt': return `⌊√${inStr}⌋ = ${out}`;
        case 'abs': return `|${inStr}| = ${out}`;
        default: return `${inStr} → ${out}`;
      }
    }

    // 从 path 提取使用到的运算符
    function getUsedOps(path) {
      if (!path || !path.length) return [];
      const seen = new Set();
      const result = [];
      for (const step of path) {
        if (step.op !== 'seed' && !seen.has(step.op)) {
          seen.add(step.op);
          result.push(step.op);
        }
      }
      return result;
    }

    // 翻译辅助：替换 {{key}} 占位符
    function tt(str, params) {
      if (!params) return str;
      let s = str;
      for (const [k, v] of Object.entries(params)) {
        s = s.replace(`{{${k}}}`, v);
      }
      return s;
    }

    function fixKaTeXColors() {
      if (!latexBox.value) return;

      var themeAttr = document.documentElement.getAttribute('data-theme') || 'light';
      // 亮色：浅底 + 深色文字 / 暗色：深底 + 浅色文字
      var textColor = themeAttr === 'dark' ? '#f1f5f9' : '#3d362e';
      var bgColor   = themeAttr === 'dark' ? '#1e293b' : '#ede6de';

      // 1. 设置 expression-box 的背景色
      latexBox.value.style.setProperty('background-color', bgColor, 'important');

      // 2. 遍历 KaTeX 所有元素，强制设置文字颜色（不覆盖 background-color，避免色块）
      var allEls = latexBox.value.querySelectorAll('.katex, .katex *');
      for (var i = 0; i < allEls.length; i++) {
        allEls[i].style.setProperty('color', textColor, 'important');
        allEls[i].style.setProperty('-webkit-text-fill-color', textColor, 'important');
        allEls[i].style.setProperty('-webkit-forced-color-adjust', 'none', 'important');
        allEls[i].style.setProperty('forced-color-adjust', 'none', 'important');
      }

      // 3. SVG 元素（分数线、根号、括号等）
      var svgEls = latexBox.value.querySelectorAll('.katex svg');
      for (var j = 0; j < svgEls.length; j++) {
        svgEls[j].style.setProperty('fill', textColor, 'important');
        svgEls[j].style.setProperty('stroke', textColor, 'important');
      }
      var svgInner = latexBox.value.querySelectorAll('.katex svg *');
      for (var k = 0; k < svgInner.length; k++) {
        svgInner[k].style.setProperty('fill', textColor, 'important');
        svgInner[k].style.setProperty('stroke', textColor, 'important');
      }

      // 4. 线条、分隔符、伸展符号（用 border 渲染的元素）
      // 注意：不设置 background-color，否则会导致根号/括号等出现色块或截断
      var lineSel = '.frac-line,.sqrt-line,.overline-line,.underline-line,.hline,.vline,.stretchy,.arraycolsep,.vertical-separator,.delimsizing,.sizing,.delimcenter';
      var lineEls = latexBox.value.querySelectorAll(lineSel);
      for (var m = 0; m < lineEls.length; m++) {
        var el = lineEls[m];
        el.style.setProperty('border-color', textColor, 'important');
        el.style.setProperty('border-bottom-color', textColor, 'important');
        el.style.setProperty('border-top-color', textColor, 'important');
        el.style.setProperty('border-left-color', textColor, 'important');
        el.style.setProperty('border-right-color', textColor, 'important');
      }
    }

    function renderLatex(latexStr) {
      nextTick(() => {
        if (latexBox.value && window.katex) {
          try {
            katex.render(latexStr, latexBox.value, {
              throwOnError: false,
              displayMode: true
            });
            fixKaTeXColors();
          } catch (e) {
            latexBox.value.innerHTML = '<span class="expression-text">' + latexStr + '</span>';
          }
          latexBox.value.scrollLeft = 0;
        }
      });
    }

    function stopSearch() {
      if (worker) { worker.terminate(); worker = null; }
    }

    // 复制 LaTeX 源码
    function copyLatex() {
      const text = resultLatex.value;
      if (!text) return;
      navigator.clipboard.writeText(text).then(() => {
        copyStatus.value = 'latex';
        setTimeout(() => { if (copyStatus.value === 'latex') copyStatus.value = ''; }, 1500);
      }).catch(() => {});
    }

    // 复制纯文本结果（从 KaTeX DOM 提取）
    function copyText() {
      if (!latexBox.value) return;
      const text = latexBox.value.textContent || latexBox.value.innerText || '';
      if (!text) return;
      navigator.clipboard.writeText(text).then(() => {
        copyStatus.value = 'text';
        setTimeout(() => { if (copyStatus.value === 'text') copyStatus.value = ''; }, 1500);
      }).catch(() => {});
    }

    function runSearch(target, maxCount) {
      if (worker) { worker.terminate(); }
      worker = createWorker();

      worker.onmessage = (e) => {
        const data = e.data;

        if (data.type === 'progress') {
          currentCount.value = data.count;
          return;
        }

        worker.terminate();
        worker = null;

        if (data.success) {
          status.value = 'success';
          isLoading.value = false;
          resultCount.value = data.count;
          resultPath.value = (data.path || []).filter(s => s.op !== 'seed');
          resultSteps.value = resultPath.value.length;
          resultTime.value = data.time;
          resultLatex.value = data.latex;
          stepsExpanded.value = false;
          renderLatex(data.latex);
        } else {
          status.value = 'error';
          isLoading.value = false;
          errorMsg.value = tt(t.value.errorNotFound, { from: 2, to: maxCount });
        }
      };

      worker.onerror = () => {
        status.value = 'error';
        isLoading.value = false;
        errorMsg.value = t.value.errorWorker;
        worker.terminate();
        worker = null;
      };

      worker.postMessage({ target, maxCount, mode, optimizeTarget: optimizeTarget.value, config: JSON.parse(JSON.stringify(advConfig.value)) });
    }

    function compute() {
      const rawValue = String(targetValue.value ?? '').trim();
      if (rawValue === '') {
        status.value = 'idle';
        return;
      }
      if (!/^[+-]?\d+\.?\d*$/.test(rawValue) && !/^[+-]?\.\d+$/.test(rawValue)) {
        status.value = 'error';
        errorMsg.value = t.value.errorInput;
        return;
      }
      const target = parseFloat(rawValue);
      if (isNaN(target)) {
        status.value = 'error';
        errorMsg.value = t.value.errorInput;
        return;
      }

      stopSearch();
      if (status.value === 'success') {
        isLoading.value = true;
      } else {
        status.value = 'loading';
      }
      currentCount.value = 2;

      const isDecimal = !Number.isInteger(target);
      const absTarget = Math.abs(target);
      const maxCount = isDecimal ? advConfig.value.MAX_COUNT_DECIMAL
        : (absTarget > advConfig.value.LARGE_NUMBER_THRESHOLD ? advConfig.value.MAX_COUNT_LARGE : advConfig.value.MAX_COUNT_DEFAULT);
      runSearch(target, maxCount);
    }

    function onInput() {
      // 过滤 IME 输入法绕过的非法字符（中文标点等）
      const raw = String(targetValue.value || '');
      const cleaned = raw.replace(/[^\d.\-+]/g, '');
      if (raw !== cleaned) {
        targetValue.value = cleaned;
      }
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(compute, advConfig.value.DEBOUNCE_MS);
    }

    function onKeypress(e) {
      const ch = e.key;
      const code = ch.charCodeAt(0);
      if (code > 127 || !/[0-9.\-+]/.test(ch)) { e.preventDefault(); return; }
      // 模拟输入后的完整值，用正则验证整体格式
      const el = e.target;
      const val = String(targetValue.value || '');
      const newVal = val.slice(0, el.selectionStart) + ch + val.slice(el.selectionEnd);
      // 允许：空、+-、数字、12.、12.3、.5、-.5 等合法中间态
      if (!/^[+-]?\d*\.?\d*$/.test(newVal)) { e.preventDefault(); }
    }

    function onPaste(e) {
      e.preventDefault();
      const text = (e.clipboardData || window.clipboardData).getData('text');
      const cleaned = text.replace(/[^\d.\-+]/g, '');
      if (cleaned) {
        const el = e.target;
        const start = el.selectionStart;
        const end = el.selectionEnd;
        const val = String(targetValue.value || '');
        targetValue.value = val.slice(0, start) + cleaned + val.slice(end);
        el.selectionStart = el.selectionEnd = start + cleaned.length;
        onInput();
      }
    }

    function setTarget(n) {
      targetValue.value = n;
      compute();
    }

    function setOptimize(opt) {
      if (optimizeTarget.value === opt) return;
      optimizeTarget.value = opt;
      compute();
    }

    onMounted(() => {
      applyTheme();
      mql.addEventListener('change', handleSystemThemeChange);
    });

    onUnmounted(() => {
      stopSearch();
      document.removeEventListener('click', closeLangMenu);
      mql.removeEventListener('change', handleSystemThemeChange);
    });

    return {
      targetValue, status, errorMsg,
      resultCount, resultSteps, resultTime, resultLatex, resultPath,
      currentCount, stepsExpanded, optimizeTarget, isLoading,
      copyStatus, latexBox,
      lang, t, langList, langMenuOpen, setLang, toggleLangMenu,
      theme, themeIcon, setTheme, cycleTheme,
      advOpen, advToast, advConfig, saveAdvConfig, resetAdvConfig,
      tt, onInput, onKeypress, onPaste, setTarget, setOptimize,
      copyLatex, copyText, formatStep, getUsedOps
    };
  }
}).mount('#app');
