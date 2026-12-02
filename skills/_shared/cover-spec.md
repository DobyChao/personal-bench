# PersonalBench 蓝图封面 SVG 规范（`cover-spec`）

当新建课题时，在同目录下同步生成 `<topicId>.cover.svg`（并在课题 JSON 中声明 `"cover": "<topicId>.cover.svg"`），即可让题库卡片、课题海报和空态展厅拥有专属矢量封面，并自动适配全部界面主题与悬停逐笔描边动画。

## 1. 硬性约束

1. **画布**：必须使用 `<svg class="cover-illo" viewBox="0 0 360 240" aria-hidden="true" focusable="false">`。
2. **禁止项**：严禁使用 `<script>`、`<style>`、`<foreignObject>`、`<image>`、`<use>`、`on*` 事件属性及 `href` 外链。
3. **只用 CSS 令牌类名着色**（不要写死 `#ffffff` 或 `#1e40af`，让所有主题自动换色）：
   - `class="cover-s"`（主结构线框，描边使用 `--cover-ink`，必须带 `pathLength="1000"`）
   - `class="cover-d"`（次级辅助线/背景虚影/网格，半透明浅描边，必须带 `pathLength="1000"`）
   - `class="cover-a"`（强调色线稿，描边使用 `--cover-accent`，必须带 `pathLength="1000"`）
   - `class="cover-field"`（用 `--cover-bg` 填充的遮罩底座，用于角标卡片背景）
   - `class="cover-hl"`（强调色 16% 透明底纹高亮块）
   - `class="cover-fill-a"`（强调色实心小圆点/色条）
   - `class="cover-dot"`（主墨色实心小圆点）
   - `class="cover-ta"`（强调色等宽文字，如 `#L120`、`32px`、`5.00s`）
4. **安全留白**：
   - 左上角 `x: 0..145, y: 0..76` 会叠加显示大号题号（如 `E01`、`L04`）；
   - 左下角 `x: 0..190, y: 205..240` 会叠加显示「分档轴 · ...」；
   - **主构图放在右侧及中下部 `x: 70..340, y: 40..205`**，避免文字或高亮块被题号遮挡。

## 2. 构图公式（一图一题眼）

1. **1 个主隐喻容器**：窗口框、设备屏、胶片帧、表格/卡片栈或时间轴（用 `cover-s` + `cover-d` 叠层）。
2. **1 个题目专属符号/内部细节**：能让人 1 秒认出考什么的图形（如像素太阳网格、节点连线、代码行高亮、波形脉冲）。
3. **1 个点睛等宽标签（`cover-ta`）**：如 `#L120`、`5.00s`、`390px`、`128×128`，放在右下或右下角的 `cover-field` 圆角标签牌里。

## 3. 现成范例

参考同目录下三个首发课题封面源码：
- [`covers/E01.svg`](covers/E01.svg)（叠放代码浏览窗口 + 搜索条 + `#L120`）
- [`covers/E02.svg`](covers/E02.svg)（胶片帧 `5.00s` + 箭头迁移 + 三角色 + 五节拍时间轴）
- [`covers/E03.svg`](covers/E03.svg)（层叠评测面板 + 得分横条 + `{ }` 数据源牌）
