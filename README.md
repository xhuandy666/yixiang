# 易象 · 六十四卦数字研习馆

[线上版本 · https://xhuandy666.github.io/yixiang/](https://xhuandy666.github.io/yixiang/)

易象是一个学习《周易》六十四卦的网站。可以按卦名、拼音或成语查卦，也可以从一幅卦画出发，读经文、动一爻、记下自己的理解。

- **查卦与读经**　按文王卦序顺读，或从上下卦表、先天圆图、京房八宫和十二消息卦查找，查阅 64 卦、384 爻的原文与白话。部分爻位可对读王弼、程颐、朱熹三家注疏。
- **动手推演**　点击爻线旁的按钮翻转阴阳，观察本卦如何变成之卦；到变易实验室体验三钱起卦，逐步核算大衍筮法。
- **记录与复习**　按爻批注、摘录原句，用卦象闪卡复习。笔记保存在本机浏览器，支持 JSON 备份和 Markdown 导出；离线书库就绪后也可断网阅读。

## 学易入门

点导航里的「入门」即可动手画第一爻。跟着水火既济这一个例子，学会从卦画找到一句爻辞。六课可以按顺序学，也可以从目录任选一课。手机上点右侧的课程名称即可切换。

| 课 | 动手试一试 | 路径 |
|---|---|---|
| [一 · 辨阴阳](docs/screenshots/learn-intro.jpg) | 让阳爻从中间断开，再合成一整条 | `#/learn/yin-yang` |
| [二 · 识八卦](docs/screenshots/learn-trigrams.jpg) | 先画离，再画坎，对照三根爻的阴阳与八卦的名称、拼音和取象 | `#/learn/trigrams` |
| [三 · 叠成一卦](docs/screenshots/learn-combine.jpg) | 把坎放在离上，得到既济。互换上下得到未济，还能试遍 8 × 8 种组合 | `#/learn/combine` |
| [四 · 读爻位](docs/screenshots/learn-positions.jpg) | 自下而上找初九、六二、九五和上六 | `#/learn/positions` |
| [五 · 分经传](docs/screenshots/learn-texts.jpg) | 先分辨卦辞、爻辞、小象与本站白话，再对照「曳其輪」和「无咎」 | `#/learn/texts` |
| [六 · 看爻变](docs/screenshots/learn-change.jpg) | 只变既济初九，观察下卦由离变艮，得到水山蹇。可把结果带进推演 | `#/learn/change` |

**自己读一卦**　从[风山渐](docs/screenshots/learn-practice.jpg)（`#/learn/practice/53`）开始，认下卦、上卦，再点出初六。答对后可以读爻辞和小象，展开本站白话，或直接进入对应的研读页。[实练目录](docs/screenshots/learn-library.jpg)（`#/learn/practice`）按上经、下经列出全部 64 卦。

**下次接着学**　从 `#/learn` 或「研习录 → 学易入门」恢复上次的步骤和卦画。只看页面不会计为完成，重做也不会重复计数。入门和实练进度跟随 JSON 档案备份，独立于研读续读、札记、自评和复习卡。离线书库就绪后也可以断网学习。

![第二课点中间一爻画出离卦，横向对照八卦的名称与取象](docs/screenshots/learn-trigrams.jpg)

## 同句对读四课

搜「见龙在田」，从乾九二点「对读」。先看两句原文中标红的相同字，再点「看不同」找出各自的关键词。也可以从研习录直接选课。

| 课 | 对读的两个爻位 | 可以动手做什么 | 路径 |
|---|---|---|---|
| [曳轮](docs/screenshots/compare-wheel.jpg) | 既济初九、未济九二 | 看两句的收尾，对照爻位和小象 | `#/compare` |
| [见龙](docs/screenshots/compare-dragon.jpg) | 乾九二、乾九五 | 点卦画在上下卦的中位切换，读「在田」与「在天」 | `#/compare/dragon` |
| [不出](docs/screenshots/compare-gates.jpg) | 节初九、节九二 | 先辨「戶庭」「門庭」，再点「再看小象」 | `#/compare/gates` |
| [拔茅](docs/screenshots/compare-roots.jpg) | 泰初九、否初六 | 交换上下卦，观察两条小象的「志」指向何处 | `#/compare/roots` |

每课两爻都能查阅王弼、程颐、朱熹三家选注。点「试着回忆」会隐藏原句，作答后再呈现依据。答错可重答，点击安排复习才会保存下次时间。各课独立计时，原有 `#/compare/quiz` 仍指向曳轮回忆题。各课回忆题均可在表中路径后加 `/quiz` 直达。

![见龙课的两幅龙象和乾九二、九五原文](docs/screenshots/compare-dragon.jpg)

## 全书逐爻研读

从首页点「开始研读」，先看既济初九。卦画从下往上读，点第二爻即可切到六二。以后回到首页，主按钮会显示上次读到的卦名和爻位。要从头顺读整部书，可从 `#/lesson/1/1` 乾初九开始。

- **查找一爻**　搜「见龙在田」或「乾九二」，点结果直接研读。搜「乾为天」进全卦。卦页上的六张爻卡都能转到对应的研读页。「查看全卦」会回到当前爻卡。
- **切换爻位**　`#/lesson/卦号/爻位` 覆盖 64 卦、384 爻。点卦画选爻，或按上一爻、下一爻顺读，跨卦时会注明卦名。原有 `#/gua/1/2` 等链接继续定位全卦中的爻卡。用九、用六单列为附辞。
- **阅读选注**　[乾九二](docs/screenshots/qian-reading.jpg)（`#/lesson/1/2`）可在王弼、程颐、朱熹之间切换。[渐初六](docs/screenshots/jian-reading.jpg)（`#/lesson/53/1`）直接显示朱熹选注。[坤六二](docs/screenshots/kun-reading.jpg)（`#/lesson/2/2`）等没有专属选注的爻位显示本站研读提示。整卦选注留在全卦页。
- **保存进度**　每爻记住读者选择的注家。批注和摘录与全卦页共用。阅读足迹、掌握程度自评和加入卦卡复习分别记录。研习录可以续读、查看到期卡和导入备份。
- **首页与图谱**　`#/` 在山水间展示太极和先天八卦。点击「浏览六十四卦」或「图谱」进入 `#/atlas`，点「先天圆图」查看错卦关系，也可直接访问 `#/atlas/wheel`。右上角的天色菜单可关闭动效。
- **错、综、互**　`#/transform/63/hu` 追溯互卦每一爻的来源。可切换全部 64 卦，或把当前卦带到实验室。`#/bian/1/12` 表示从乾卦开始，初、二两爻已动。
- **核对底本**　经传与选注的版本及行号保存在项目的语料和索引中。阅读区只保留简短书目信息。核验说明见[校读记录](docs/EDITORIAL-REVIEW.md)。太极、首页及入门山水与对读题图为 AI 生成的现代取象插图，卦画按编码实时绘制。

![易经研习馆首页](docs/screenshots/home.jpg)

![乾九二的卦画、爻辞和程颐选注](docs/screenshots/qian-reading.jpg)

![夜间先天圆图](docs/screenshots/atlas-night.jpg)

## 本地运行

在项目目录执行 `python3 serve.py 8790`，然后打开 [本机预览](http://127.0.0.1:8790/)。校读依据和发布步骤见[校读记录](docs/EDITORIAL-REVIEW.md)与[发布说明](docs/RELEASE.md)。
