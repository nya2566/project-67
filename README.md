# 67 论证器 / 67 Prover
**此项目由AI辅助完成**
![67](./favicon.svg)

> 灵感来源：[homo-master](https://github.com/JamesHifi/homo)（114514 数字论证器）

只用数字 **67**，通过各种运算表达出任意数字。

## 特性

- **自适应搜索**：使用分裂合并搜索算法，自动寻找最少 67 数量或最少运算步数的解
- **双优化目标**：可切换"最少 67 数量"和"最少运算步数"
- **丰富运算符**：四则运算、取模、取负、平方根、阶乘、向下取整开方、绝对值
- **LaTeX 渲染**：使用 KaTeX 渲染数学表达式
- **运算步骤详解**：展开查看每一步运算过程
- **运算符解释**：公式中使用的运算符自动解释
- **复制功能**：一键复制 LaTeX 源码或纯文本
- **多语言**：中文 / English，自动检测浏览器语言，可手动切换
- **浅色主题**：精心调校的暖墨浅色配色，舒适护眼
- **移动端适配**：响应式布局
- **Web Worker**：后台计算，不阻塞 UI
- **输入防抖**：400ms 防抖，输入流畅

## 快速开始

启动本地服务器：

```bash
# Python 3
python -m http.server 8000

# 或 Node.js
npx serve .

# 或其他任意静态服务器
```

然后访问 http://localhost:8000

## 使用方法

1. 在输入框输入目标数字（支持整数、小数、负数）
2. 自动计算，无需点击按钮
3. 切换优化目标（最少 67 数量 / 最少运算步数）
4. 展开运算步骤查看详情
5. 点击复制按钮复制表达式

## 项目结构

```
project_67/
├── index.html              # 页面结构
├── css/
│   └── styles.css          # 样式
├── js/
│   ├── config.js           # 全局配置（默认值）
│   ├── i18n.js             # 多语言配置
│   ├── app.js              # Vue3 应用逻辑
│   └── worker.js           # Web Worker 搜索算法
├── docs/
│   └── config.md           # 配置参数详解
├── README.md               # 项目说明
└── LICENSE                 # 许可证
```

## 配置说明

详见 [docs/config.md](docs/config.md)。

关键配置项：
- `MODE`：运算模式（basic / advanced / full）(默认advanced，其他暂时弃用)
- `OPTIMIZE_TARGET`：默认优化目标（count / steps）
- `DEBOUNCE_MS`：输入防抖延迟
- `MAX_COUNT_*`：不同类型数字的最大搜索 67 数量

## 技术栈

- Vue 3（Composition API）
- KaTeX（数学公式渲染）
- Web Worker（后台计算）
- Font Awesome（图标）

## 算法

### 分裂合并搜索（Split-Merge Search）

通过正向 BFS 生成值集合，再两两合并检查 `v1 op v2 = target`，解决传统单链搜索无法表达独立子表达式合并的问题。

### 递归分解（大数）

当 `|target| > 100000` 且分裂合并搜索失败时，将大数分解为 `k×67+r`，递归搜索 k 和 r。

### 小数有理数逼近

小数目标通过连分数分解为分子/分母，再用分裂合并搜索分别求解。

## License

MIT
