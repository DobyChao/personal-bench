# PersonalBench 1.0 数据契约

## 外挂内容仓

复制 [最小示例](../../examples/content) 到项目外，在桌面客户端选择该目录，或将 `CONTENT_DIR` 设为它的路径后运行 `pnpm validate`。客户端切换目录时会切换题库和工作区。切换前先结束正在运行的任务。内容仓只提供数据，客户端不会执行仓内的命令模板。

| 文件                            | 内容                                                                                                                                          |
| ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `data/topics.json`              | 必需的课题数组。外部课题按 `id` 整题覆盖同名内置题，包括全部分档和参考作品。                                                                  |
| `local-workspace/topics/*.json` | 兼容旧版的单题对象。题号须与其他题目互异。                                                                                                    |
| `data/works.json`               | 可选的作品数组。每条作品通过 `topicId` 和 `track` 指向一个外部课题分档。                                                                      |
| `publish.json`                  | 可选的发布白名单，例如 `{"topics":["DOC01"],"works":["DOC01/S/guide"]}`。指定外挂仓后，缺少清单或清单为空时，默认静态构建没有公开课题和作品。 |

每个输入 JSON 文件上限 32 MiB，使用 UTF-8 普通文件。题号、分档号和作品号均由 1–64 个英文字母、数字、下划线或短横线组成。课题与分档组成的键忽略大小写后仍须唯一。作品号在同一题、同一档内唯一。

## 课题与分档

- `id`、`title` 和 `summary` 为基本字段。旧题缺少 `summary` 时读取 `brief`。在 `prompt` 中写清全部输入与交付文件名。没有提示词的课题可用于展示或手动收录。
- `kind` 可选 `web`、`code`、`service`、`data`、`plan`，默认 `plan`。`file` 默认 `answer.md`，填写单个文件名。主文件名遵循上述编号字符规则，扩展名支持 `html`、`js`、`json`、`md`、`txt`、`py`、`ts`、`rs`、`go`、`css`、`csv`。网页题须交付独立 HTML。避开 `prompt.md` 和系统保留文件名。
- `art` 可选 `ridge`、`wax`、`route`、`slot`、`ledger`、`signal`，缺省使用通用插画。
- 省略 `tracks` 时默认单档 `S`。指定分档时至少保留一个可见分档，例如 `"tracks":[{"id":"A","label":"标准","budget":"30 分钟","prompt":"…"}]`。各档共享 `kind` 和 `file`。
- `required` 是需逐字命中的文本数组。客户端收录或运行外部题时会做文件、指定文本、JSON 语法或网页渲染等基础检查，通过后进入「待人工复核」。同名覆盖题不会套用内置专用验收器。题面列出的验收条目需要另行逐条核实。

### 题面与复现

直接在课题及 `tracks[]` 中填写以下字段。读取时会为每个分档生成 `task.guide`。材料与复现指南供读者和评委查阅，运行时请将模型必须看到的材料写入提示词。

| 字段位置   | 填写方式与优先顺序                                                                                                                                                                  |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 分档说明   | `tracks[].description`、`budget`、`promptNote` 均为可选字符串。分档 `prompt` 优先，缺省沿用课题 `prompt`。                                                                          |
| 目标与协议 | 课题的 `coreGoals`、`protocol`、`doNot` 分别为目标、评测协议和限制条件的字符串数组。                                                                                                |
| 材料与步骤 | `materials` 为 `{name, usage, note?}` 数组，`selfEvalSteps` 为 `{title, detail}` 数组。各字段为字符串，按原顺序展示。                                                               |
| 验收条件   | 依次取 `tracks[].p0`、课题 `gates`、`sharedP0` 中首个已提供的字符串数组。进阶要求依次取 `tracks[].p1`、`sharedP1`。显式空数组可取消继承。                                           |
| 人工评审   | 简单题可用课题 `rubric` 字符串数组。结构化量表优先取 `tracks[].dimensions`，缺省继承 `sharedDimensions`。二者均为量表项数组。建议简单维度与结构化量表择一维护，避免两处描述不一致。 |
| 补充规则   | 课题 `rankingRules` 和 `displayOnlyMetrics` 均为字符串数组。它们用于展示规则与辅助指标，不修改客户端排名算法。                                                                      |

每个量表项含 `label`，可提供 `rule`、非负数 `max` 和一层 `subItems`。各细项也使用 `label`、`rule`、`max`。只有所有展示维度均有有效上限且合计大于零时才绘制权重条。下例仅定义评审标准，没有作品得分。

```json
{
  "id": "DOC02",
  "title": "键盘操作复核",
  "summary": "核对键盘用户能否完成页面中的保存操作。",
  "kind": "plan",
  "file": "review.md",
  "prompt": "材料为一条键盘操作记录。Tab 聚焦保存按钮，Enter 打开确认框，Esc 关闭后焦点回到页面顶部。请在 review.md 中说明问题和复测方法。",
  "materials": [{ "name": "操作记录", "usage": "逐步核对提示词中的按键和焦点变化。" }],
  "protocol": ["按同一份操作记录独立复核。"],
  "selfEvalSteps": [{ "title": "核对证据", "detail": "将每个结论与原始记录中的一步对应。" }],
  "doNot": ["不要把未测试的行为写成事实。"],
  "sharedP0": ["准确描述关闭确认框后的焦点位置"],
  "sharedDimensions": [
    {
      "label": "证据",
      "max": 40,
      "rule": "区分观察和推测",
      "subItems": [{ "label": "引用记录", "max": 40, "rule": "对应到具体按键和焦点位置" }]
    },
    { "label": "复测", "max": 60, "rule": "可逐步执行，预期结果明确" }
  ]
}
```

旧版课题的 `briefBlocks` 可继续使用。每个块可含 `title` 和分档号数组 `tracks`，省略或空数组表示全部分档。支持三类内容。

- `callout` 读取 `body`。
- `timeline-beats` 读取可选的 `tolerance` 和 `beats: [{at, label, note?}]`。
- `media-pair` 仅保留 `items` 中有 `label` 且含 `caption` 或 `note` 的文字说明。原 `src`、本机路径、封面文件和自定义 SVG 不会随题面导出。需要展示实际媒体时按下面的作品格式迁移。

## 作品

`data/works.json` 的每条记录填写 `id`、`topicId`、`label`，以及文本 `body` 或媒体 `media`。`track` 默认 `S`。旧版 `combo` 可作为 `label` 的回退值。

- 文本作品的 `body` 为非空的文件全文，按 UTF-8 计算上限 512 KiB。多文件网页先打包为独立 HTML。
- `reference: true` 声明参考实现，仅用于复现与对照。`model`、`harness`、`approach`、`tradeoff` 按实际记录填写。缺失元数据保留为空。协作链路用 `stages: [{role, actor, handoff}]`，兼容旧名 `pipeline`。
- 外部验收结论由提供者声明。`status` 可为 `"PASS"`、`"FAIL"` 或 `null`，兼容旧名 `p0`。失败须在 `reason` 中提供可见原因，兼容 `statusReason`。无结论时留空。
- `publishedOn` 是可选的公开发布日期，采用 `YYYY-MM-DD`。未提供时不显示日期，也不会用运行时间补齐。日期与 `published` 发布许可独立。

### 媒体文件

外部 `media` 只保留 `type` 和 `items`。每个元素是规范的 Base64 数据 URL，禁止路径、外链、SVG 和 HTML。媒体作品的 `body` 由系统生成。详见[图片、图序与视频](../../docs/media.md)，含可直接解析的图片示例及桌面收录方法。

| `type`     | `items`                                                                          |
| ---------- | -------------------------------------------------------------------------------- |
| `image`    | 一张静态 PNG，使用 `data:image/png;base64,…`。                                   |
| `sequence` | 2–24 张静态 PNG，按数组顺序展示。                                                |
| `video`    | 一个 MP4 或 WebM，使用 `data:video/mp4;base64,…` 或 `data:video/webm;base64,…`。 |

每件媒体解码后的文件总量上限 8 MiB，每张图片最多 1600 万像素。桌面收录也可选择 JPEG 或 WebP，客户端转换为静态 PNG。外部文件需先转换。视频保留原始音轨及容器元数据，公开前须检查画面、声音和个人信息。私有标记出现在 `media` 对象上会中止校验，整件私有作品请在作品层控制可见性。

## 独立评审

作品的 `reviews` 是评审数组。下例展示一条仅含观察记录的格式示例，默认不公开。

```json
{
  "judge": "格式示例",
  "standard": "键盘操作复核",
  "score": null,
  "note": "仅演示记录结构，尚未评分。",
  "dimensions": [{ "label": "证据", "max": 40, "score": null, "note": "待复核" }],
  "public": false
}
```

- `judge` 必填。`standard` 是评分标准。总分 `score` 可为 0–100 的数值或 `null`。未评分时保持空值。整条评审至少提供一项有效分数或评语，允许仅有维度记录。
- `Review.dimensions` 是可选的实际分项评审数组。每项的 `label` 在同条评审内唯一，`max` 为正数，`score` 为 0 到该项上限之间的数值或 `null`，`note` 为分项评语。**总分为零必须提供总评原因，分项为零必须在该项中提供原因。** 隐藏的说明无法满足原因要求。系统不会用分项推算缺失总分。
- 评审按**评委与评分标准**组合分组。桌面端在同一作品上保存相同 `judge` 和 `standard` 会更新原记录。换评委或标准会另存记录，多个评委不自动求均值。外部导入的同组重复记录可以查看，该作品在该组不参与排名。
- 只有同题同档、同评委、同一已记录标准下，至少两件非参考作品通过验收且各有一条含总分的评审时，才按总分排名，同分并列。分项排序只比较名称与满分均相同的维度，不改变总分名次。
- `reason`、`handoff`、评审及分项的 `note` 接受普通字符串或 `{"text":"可展示内容","withheld":false}`。对象形式必须显式允许展示。

## 发布与迁移

1. 先在桌面核对每题、每档的提示词、材料、量表和交付文件。旧版整包发布记录、草稿、评分集和媒体目录不会自动导入。逐件提取文本或媒体，按以上字段重建作品与评审，保留来源、评委、标准和失败原因。
2. 用 `publish.json.topics` 选择外部题号。作品还需 `published: true` 且 `publish.json.works` 包含完整的 `题号/分档号/作品号`。每条公开评审还须单独设置 `public: true`。桌面本地新增作品每次导出时都需显式勾选。
3. `withheld: true` 的对象及其子树不会公开。`private: true`、`public: false`、`published: false`、`draft: true`、`status: "draft"` 也会阻止对应条目公开。普通字符串一旦选中就可能全文公开，请先人工清理提示词、作品正文、媒体、协作摘要及评语中的私密信息。部分本机路径和内嵌私有标记会使导出中止。
4. 运行 `pnpm validate` 检查清单，再构建站点或从桌面导出。公开格式由 [project](../../core/catalog.mjs) 与 [publicGuide](../../core/guide.mjs) 按白名单生成，结构为 `{schema: 1, tasks, works}`。检查 `data/content.json` 和已内嵌等价数据的 `index.html`。内容变动后重新构建两份文件。
