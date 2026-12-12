# 易象数据协议

网站通过相对模块地址读取 `data/hexagrams.json`。文件为 64 条记录的 JSON 数组，读取完成后按文王序号排序，供搜索、详情、卦变与复习共用。`loadCorpus()` 必须先装配索引，之后 `getHex(num)` 与 `allHex()` 均为同步读取。网站可部署在域名根路径或子目录。

## 发布记录

| 字段 | 含义 |
| --- | --- |
| `num`、`name`、`full`、`bits` | 文王序 1–64、简体简称、全称和六位编码。编码自初到上，阳为 1。以引擎结构索引为准。 |
| `theme`、`tags[]`、`idioms[]` | 一句话主题、处境标签和相关用语。后两项为字符串数组。 |
| `text.gua`、`text.xiang` | 卦辞、大象传原文。 |
| `text.tuan`、`text.xu`、`text.za` | 彖传、序卦关联句、杂卦关联句。本站发布数据逐卦收录。 |
| `text.wenyan` | 可选字段，乾、坤收录文言传。 |
| `read.gua`、`read.tuan`、`read.daXiang` | 本站的卦辞白话、结构解读、大象取意。 |
| `lines[]` | 恰好 6 项。每项含 `index`（0–5）、`text`（爻辞）、`xiang`（小象）、`plain`（白话）、`apply`（现代研读提示）。 |
| `extra` | 乾、坤另含 `title`、`xiang`、`plain`、`apply`。附辞单列。 |
| `commentary[]` | 注疏选段，按数组顺序呈现。空数组或省略时隐藏该区块。 |

注疏记录示例取自乾九二：

```json
{
  "school": "王弼",
  "work": "周易注",
  "location": "卷一 · 九二",
  "text": "德施周普，居中不偏。雖非君位，君之德也。",
  "source": "https://github.com/kanripo/KR1a0006/blob/8356c5f570d989f8f204408be3693628b0cced7f/KR1a0006_001.txt#L13-L14"
}
```

`school`、`work`、`text` 必填，现行出版记录另外填写定位与 HTTPS 底本链接。各字段采用纯文本。加入新的电子本时，应记下固定版本，以及繁简转换、增补标点等编辑处理。

## 运行时视图

`js/corpus.js` 将发布记录与 `js/engine.js` 的结构索引装配为 `HexagramView`。视图另外提供拼音、上下卦、宫、世次、世应、拓扑，以及逐爻的爻题、数理标记、单爻动变所得卦号。六爻逆序可回到本卦；例如乾的综卦返回 1。圆图用下卦先天序分扇区，两半圆反向排次，使六位全反的一对相隔 32 格。

改为其他数据来源时，保留 `loadCorpus()` 内的装配、排序与索引提交过程，仅替换取得发布数组的部分。所有页面共享这些索引。

## 校验与个人档案

`python3 -I docs/verify.py` 检查实际发布数据。也可传入待发布 JSON 的路径。校验失败返回非零退出码。内容版本、底本链接与人工句读说明见 [交接文档](HANDOFF.md)。

个人档案独立使用 `localStorage` 键 `yixiang.v1`。JSON 备份外层含 `app`、`version`、`exportedAt`、`data`。导入接受本应用 v1 备份或旧版裸档案；先预览，默认合并，可另选整档替换。导入前的副本保存于 `yixiang.v1.before-import`，可在研习录撤回。可选字段 `excerpts` 以「卦号:爻索引」保存爻辞摘录，例如 `"1:0"`。旧档案缺少该字段时按空列表载入。Markdown 导出保留卦题、爻题、批注与所摘爻辞。

## 同爻注疏与链接

注疏可带 `lineIndex`，整数 0–5，自初至上。带索引的选段同时出现在卦页注疏总览与对应爻卡。既有无索引的选段仍在总览展示。直接打开 `#/gua/63/1` 或 `#/gua/64/2` 会定位到相应的爻卡。URL 末位使用读者熟悉的 1–6，档案及语料使用原有的 0–5。

## 研读试用版

`js/sources.js` 的 `sourceFor(num,path)` 将语料字段映射到经传底本。例如 `sourceFor(64, 'lines.1.xiang')` 对应未济九二小象。变动底本后，须同时更新索引与 `docs/verify_sources.py` 并跑四套固定版本的验证。

v1 新增的 `lesson.last` 为 `{num, pos, at}`（63 或 64，地址用 1–6 的爻位，毫秒时间戳）。`lesson.review` 为 `{at, next, correct}`，表示一次对读题的作答时间、下次复习时间和正确与否。两字段可为空，旧档案缺少课程记录时自动补空。`dailyOff` 控制每日轮读的展开和收起。
