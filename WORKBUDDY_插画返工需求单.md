# WorkBuddy 插画定向返工需求单（ReadSeed 全库 600 幕质检修复）

> **项目根目录**：`D:\work\AI_PRO\Reading_Book`
> **详细逐项缺陷与修复清单**：`D:\work\AI_PRO\Reading_Book\docs\插画质检不合格清单.csv`（共 140 项：P0 必重画 26 张 + P1 必重画 84 张 + P2 建议优化 30 张）
> **全库原始分镜剧情对照**：`D:\work\AI_PRO\Reading_Book\docs\全库50本书_600幕完整提示词总表.csv`
> **最高画风参考原图**：`D:\work\AI_PRO\Reading_Book\docs\art-style-reference.jpg`

---

## 一、全局生图硬性红线（每张图必须全部满足）

1. **统一画风**：严格对齐 `docs\art-style-reference.jpg` —— 现代扁平质感水粉＋干笔粉蜡颗粒肌理、细腻深棕色手绘勾线、圆眼红脸颊可爱角色、姜黄/珊瑚红/鼠尾草绿/橄榄绿/奶油白留白配色、**满幅 4:3 横版构图**（严禁四周留白边框）。
2. **严禁任何文字**：画面内禁止出现任何英文字母、中文汉字、数字、问号、Logo 或水印（屏幕、书页、旗帜、横幅均用纯图形图标表现）。
3. **严禁多手多脚/穿模/科学穿帮**：严格检查手脚翅膀触手数量、前后遮挡关系、奔跑与视线方向、物理与科普常识（例如火星天空不能有第二颗火星、章鱼严格 8 条触手和 3 颗心脏、骆驼双趾肉垫脚掌）。
4. **防旧画风污染铁律（最关键！）**：
   - 严禁把旧版写实水彩 `scene1.jpg` 作为参考图！
   - 若某本书后续幕已是合格新画风，**必须改用该书的新画风合格幕作为角色参考图**（详见下文《参考图对照表》）。
   - 若某本书属于整本旧水彩重绘，**必须先只垫 `docs\art-style-reference.jpg` 全新生成新画风 `scene1.jpg`**，再以全新 `scene1.jpg` 作为第 2–12 幕的角色参考！

---

## 二、分阶段执行顺序（按优先级逐批覆盖原文件）

### 🔴 第一阶段：P0 单幕硬伤必重画（共 26 张，最高优先级）
读取 `docs\插画质检不合格清单.csv` 中 `优先级=P0` 的全部 26 行，严格按每行的 `具体问题描述` 与 `修复注意事项` 逐张重画并直接覆盖原路径 `public\illustrations\<bookId>\scene<N>.jpg`：

- `l1_classic_01`: `scene10.jpg`, `scene11.jpg`（参考同书 `scene1/12` — 修正兔子领先乌龟、终点线画反、刺猬长松鼠尾）
- `l1_classic_02`: `scene4.jpg`（参考同书 `scene3/6` — 解除与 scene5 重复，改为老鼠害怕求饶、狮子威严审视）
- `l1_classic_03`: `scene9.jpg`（参考同书 `scene6/10` — 两只猪朝左侧红砖屋门跑入，全图严格 3 只猪无第 4 只猪脸）
- `l1_cn_01`: `scene6.jpg`（参考同书 `scene3/5/7` — 完整装满水大石缸，红衣男孩落水呼救，黄袍司马光在缸外冷静思考）
- `l1_tech_01`: `scene2.jpg`（参考同书 `scene1` — 爸爸与黄衣女孩完整全身站门外台阶，女孩探头看对称双开玻璃滑门，绝不缺腿穿模）
- `l1_tech_02`: `scene1.jpg`（参考同书 `scene2/4` — 火星地表＋星空＋微小淡蓝地球，绝不在天空画第二颗红火星）
- `l1_classic_05`: `scene5.jpg`（参考同书 `scene1/4/6` — 保持短发牧童男孩，村民背对/侧身往陡峭山坡上方奔跑救援）
- `l2_classic_01`: `scene8.jpg`（参考同书 `scene6/7` — 严格两只对称灰色翅膀，绝不长第三只翅膀）
- `l2_classic_02`: `scene11.jpg`（参考同书 `scene7/10` — 保持单个庞大红胡子巨人比例，从豆藤上方追下，绝不变成两个小矮人）
- `l2_classic_03`: `scene7.jpg`（参考同书 `scene1/2/3` — 恢复高瘦带胡须的两位成年骗子，双手悬空假装穿衣无实体白布，大镜子映出皇帝倒影）
- `l2_cn_03`: `scene8.jpg`（参考同书 `scene7` — 智叟严格只画两只手：一手摇扇、一手指向高山）
- `l2_pixel_02`: `scene7.jpg`（参考同书 `scene6/8` — 保持幽暗地下岩洞穹顶、小狼困岩浆中央石岛、标准单头铁镐）
- `l3_classic_01`: `scene7.jpg`, `scene8.jpg`, `scene9.jpg`, `scene11.jpg`（参考同书 `scene4/6/10` — 稻草人严格保持麻布脸绿衣尖帽绝不变人类男孩；铁皮人无外套；`scene7` 五人全在左岸；`scene8` 胆小狮站桥头怒吼断后保护过桥伙伴）
- `l3_classic_02`: `scene5.jpg`（参考同书 `scene6/7/8` — 统一为橘红卷发少年感疯帽匠与茶会兔子造型）
- `l3_classic_03`: `scene8.jpg`（参考同书 `scene3/5/6/7` — 二弟约翰保持深棕短发、圆框眼镜、深蓝睡衣）
- `l3_classic_04`: `scene3.jpg`（参考同书 `scene2/4` — 巨人完整站在石墙铁门内侧，绝不与门柱穿模）
- `l3_pixel_03`: `scene6.jpg`, `scene8.jpg`, `scene9.jpg`, `scene10.jpg`, `scene11.jpg`, `scene12.jpg`（参考同书 `scene1/2/4/5/7` — 全部统一为圆头绘本男孩亚历克斯＋青衣棕短裤钻石背包＋方块小白狼；`scene9` 铁链必须彻底斩断掉落；`scene12` 换金色晨光城堡高台告别新构图）

---

### 🟠 第二阶段：P1 旧水彩污染与科普畸变必重画（共 84 张，14 本书）

**⚠️ 角色与风格参考图严格指定如下（严禁垫旧版水彩 `scene1.jpg`！）**：

| 书籍编号 | 书名 | 需重画幕 | 正确参考图（垫图规范） |
| :--- | :--- | :--- | :--- |
| `story_001` | 小熊猫莫莫 | `scene1, 2, 3`（3 张） | `docs\art-style-reference.jpg` + 本书 **`scene4.jpg`**（橘棕条纹尾小熊猫，绝不画黑白大熊猫） |
| `l1_02` | 胡须船长登月记 | `scene1`–`scene12`（整本 12 张） | **先只垫 `docs\art-style-reference.jpg` 生成全新 `scene1.jpg`**，再以新 `scene1` 画 `scene2`–`scene12`（满幅无白边、两只手、比例正常火箭） |
| `l1_05` | AI 机器人波波 | `scene1`–`scene12`（整本 12 张） | **先只垫 `docs\art-style-reference.jpg` 生成全新 `scene1.jpg`**，再以新 `scene1` 画 `scene2`–`scene12`（固定两臂＋轮式底盘、无天使翅膀、无穿模） |
| `l1_10` | 小蓝鲸的深海歌声 | `scene1`–`scene12`（整本 12 张） | **先只垫 `docs\art-style-reference.jpg` 生成全新 `scene1.jpg`**，再以新 `scene1` 画 `scene2`–`scene12`（母子身体完全独立分开、各有独立尾鳍） |
| `l2_02` | 秘密树屋侦探社 | `scene1, 2, 7, 11`（4 张） | `docs\art-style-reference.jpg` + 本书 **`scene5.jpg` / `scene6.jpg`**（严格 3 个孩子、卷发男孩本穿绿短裤绝不穿裙、望远镜朝下看花园） |
| `l2_08` | 玩滑板的小乌龟 | `scene1, 6, 8, 10`（4 张，若顺手可将 P2 其余 8 张一并整本焕新） | **只垫 `docs\art-style-reference.jpg` 全新绘制**，拒绝复用旧 `scene1` 模板 |
| `l2_17` | 薄雾山上的友善小龙 | `scene1, 2, 3, 10, 11`（5 张） | `docs\art-style-reference.jpg` + 本书 **`scene4.jpg` / `scene5.jpg` / `scene8.jpg`**（`scene10` 主角明保持短发小男孩） |
| `l2_03` | 蜜蜂如何酿甜蜜 | `scene1, 2, 9`（3 张） | `docs\art-style-reference.jpg`（`scene1` 广袤花田蜂群，`scene2` 单蜂特写，`scene9` 平整六边形白蜂蜡封盖绝不画玻璃罐） |
| `l2_12` | 神奇的骆驼 | `scene1, 3, 4`（3 张） | `docs\art-style-reference.jpg`（`scene1` 酷热金色沙漠绝无绿洲，`scene3` 仅骆驼部位放大框绝无人类眼睛/五趾脚，`scene4` 闭紧鼻孔侧面） |
| `l3_03` | 川剧变脸的秘密 | `scene1, 2, 3, 4`（4 张） | `docs\art-style-reference.jpg` + 本书 **`scene5.jpg` / `scene6.jpg`**（四幕构图完全不同，`scene4` 演员走入观众席过道） |
| `l3_11` | 302 教室失踪奖杯案 | `scene1, 3, 4`（3 张） | `docs\art-style-reference.jpg` + 本书 **`scene2.jpg` / `scene5.jpg`**（`scene1` 空奖杯柜，`scene3` 教室查脚印，`scene4` 阳光走廊追踪） |
| `l3_07` | 午夜魔法书店 | `scene1, 2`（2 张） | `docs\art-style-reference.jpg` + 本书 **`scene3.jpg` / `scene4.jpg`**（`scene1` 星光书店外景，`scene2` 米娅推门步入书海） |
| `l3_06` | 章鱼的隐身术 | `scene1, 2, 4, 6, 9, 11, 12`（7 张） | `docs\art-style-reference.jpg` + 本书 **`scene3.jpg` / `scene5.jpg` / `scene7.jpg`**（严格 8 条触手、3 颗心脏、不画眼球鸟喙、机械臂有稳固桌面底座） |
| `story_004` | 竹桥小发明家 | `scene1`–`scene10`（10 张） | `docs\art-style-reference.jpg` + 本书 **`scene11.jpg`**（前 7 幕河上绝不提前出现现成桥梁，`scene2` 画暴雨淹没汀步石，`scene9` 桥架在石笼桥墩上） |

---

### 🟡 第三阶段：P2 轻度润色（共 30 张，P0+P1 全部完成后执行）
按 `docs\插画质检不合格清单.csv` 中 `优先级=P2` 的 30 行逐张优化覆盖（若第二阶段已将 `l2_08` 整本重绘，则自动涵盖其中 8 张）。

---

## 三、收尾与交接验收标准（必须执行）

1. 每完成一个阶段（或每次因额度暂停前），务必在 `D:\work\AI_PRO\Reading_Book` 目录下运行同步命令（PowerShell 用 `npm.cmd`）：
   ```powershell
   npm.cmd run sync:art
   ```
2. 将本次已重画覆盖的文件路径按阶段记录到 **`D:\work\AI_PRO\Reading_Book\docs\workbuddy_rework_log.md`**（格式：`- [x] <bookId>/scene<N>.jpg — 已修复说明`），方便主审核 Agent 直接针对这些修改文件执行 100% 原图复审！
