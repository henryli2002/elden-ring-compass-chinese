# 艾尔登法环指南针 · Elden Ring Compass

[在线访问：elden-ring-compass-chinese.vercel.app](https://elden-ring-compass-chinese.vercel.app) · [原项目](https://github.com/EthanShoeDev/elden-ring-compass) · [上游英文说明与鸣谢](README.en.md) · [测试报告](TEST-REPORT.md) · [未匹配术语](scripts/zh/unmatched.json)

这是基于 EthanShoeDev 项目 https://www.eldenringcompass.com 的简体中文开发版。默认显示简体中文，顶栏“中 / EN”可切换语言。名称搜索可以输入英文或已收录的中文。未收录的名称可能显示英文。当前缺少真实中英文 FMG 数据，未完成官方术语核验、网页实测和生产构建，详见测试报告。

网站沿用原有的浏览器端只读存档解析、交互地图、首领及赐福追踪、置物包、支线、概览、武器计算器与进度分享。可先不连接存档浏览，或在“连接存档”中选择电脑上的存档副本。项目自带测试文件 `packages/save-parser/test/fixtures/ER0000.sl2`。本次修改没有新增向外发送存档的代码，没有写入存档或注入游戏进程。分享链接仍按原项目的方式包含进度信息。

## 安装与启动

请使用 Bun 1.4.5，Node.js 版本范围见根目录 `package.json`，本地化脚本使用 Node.js 26 测试。在包含 `bun.lock` 的仓库根目录运行以下命令。

```sh
bun install --frozen-lockfile
bun run dev
```

打开 [本地网页](http://localhost:3005)。通常无需安装游戏或执行上游的全量数据提取命令。保留 `packages/data/images` 中的图标和地图切片。切换语言时会重建当前页面，尚未持久化的选项可能重置。语言偏好存放在浏览器的 `compass-language` 中。

## 中文资源

| 文件 | 用途 |
| --- | --- |
| `apps/web/src/i18n/ui.json` | 界面、筛选、统计与提示 |
| `apps/web/src/i18n/quests.json` | 支线、分支、条件、锁定原因与结局 |
| `apps/web/src/i18n/text.ts` | 显示文本、完整句式、同名消歧与双语检索 |
| `scripts/zh/manual.json` | 独立的人工校正与临时译名 |
| `apps/web/src/i18n/game.json`、`variants.json` | 生成的名称和按类型区分的同名条目 |
| `scripts/zh/coverage.json`、`paired.json`、`unmatched.json` | 统计、已配对文本编号、逐项待核清单 |

### 使用中英文 FMG 更新

优先使用 [elden-ring-data/msg](https://github.com/elden-ring-data/msg)。下载脚本只在开发者显式运行时联网，读取 `engus` 与 `zhocn` 下的 item、menu 及可用的 DLC JSON，处理结束后删除临时副本。建议传入完整提交 SHA 固定来源版本。该仓库的实际 JSON 和 DLC 完整性尚待验证。

```sh
node scripts/zh/download.mjs
```

已有同一版本的本地资源时，直接传入包含 `engus` 和 `zhocn` 的目录。支持按表命名的 JSON、含表名和编号的多表 JSON 以及解包后的 FMG。二进制 FMG 需要先安装工作区依赖。

```sh
node scripts/zh/generate.mjs /path/to/msg
node scripts/zh/generate.mjs /path/to/msg --check
node scripts/zh/check.mjs --strict
```

也可以在 Windows 本机使用自己的游戏安装目录。以下示例从游戏文件读取所需的文本表，使用上游解析模块，输出目录须在游戏安装目录外且尚不存在。此路径尚未在实际游戏安装上验证。不要把原始消息文件、游戏程序或 DLL 提交到仓库。

```powershell
bun packages/extractor/export-zh.mjs "D:\SteamLibrary\steamapps\common\ELDEN RING\Game" "D:\er-msg-local"
node scripts/zh/generate.mjs "D:\er-msg-local"
```

生成器先在相同档案、资源表、DLC 后缀和文本编号内配对中英文。物品还会校验英文原名，编号与名称不一致时留待检查。上游未保留文本编号的首领、赐福等按同表唯一译名匹配，计入 `pairedName`。物品编号、事件标志与地图坐标保持原值。魔法和骨灰的物品名称来自 GoodsName，召唤对象另查 GoodsInfo2。存在同名冲突时须检查 `coverage.json` 中的 `collisions` 和各显示位置。

人工校正可使用 `表名:编号` 或 `表名|英文名称` 作为键，优先于自动配对。普通英文键仅作为回退。修改后重新生成并检查差异。无对应表、无中文、版本冲突时，逐条查阅 `unmatched.json`。运行 `--manual` 会重建仅含人工词典的版本，已有 FMG 配对时请保留原输入并使用对应资源重建。

```sh
node scripts/zh/generate.mjs --manual --check
node scripts/zh/check.mjs
node --test scripts/zh/localization.test.mjs
bun apps/web/scripts/audit-quests.mjs
```

`--check` 只核对文件是否与指定输入一致。可用 `--output /path/to/preview` 将生成物写入单独目录。严格检查遇到缺项、同名冲突或没有真实配对记录时会返回非零退出码。检测通过仍需人工校对语境。

## 同步与验证

在使用 Git 管理的副本中先提交本地工作，再合入上游变更。若已配置 upstream，可跳过第一行。

```sh
git remote add upstream https://github.com/EthanShoeDev/elden-ring-compass.git
git fetch upstream
git merge upstream/main
bun install --frozen-lockfile
```

根据上游游戏数据版本重新生成中文资源，检查新增任务节点、筛选项和弹窗。保留英文数据作为查询键、链接和任务判定依据。随后执行检查。

```sh
bun run typecheck
(cd apps/web && bun run typecheck)
bun run test
bun run build
(cd apps/web && bunx playwright install chromium && bun run test:e2e)
```

## 部署

本地构建采用上游 Vite 与 Nitro 配置。使用默认 Node 服务预设时，在仓库根目录运行 `node apps/web/.output/server/index.mjs`，同时保留完整的 `apps/web/.output/public`。使用 Vercel 时将仓库根目录作为项目根目录，沿用 `vercel.json` 的安装与构建配置。部署后检查首页地图切片、物品图标、存档工作线程、刷新子路由和语言偏好。

## 原作者与原项目

- 原作者：**EthanShoeDev**
- 原项目仓库：https://github.com/EthanShoeDev/elden-ring-compass
- 原项目网址：https://www.eldenringcompass.com
- 本简体中文版网址：https://elden-ring-compass-chinese.vercel.app

本仓库是个人维护的非官方中文本地化版本，与原作者无关。全部核心功能、游戏数据提取工具和存档解析器均来自原项目，详见 [原 README](README.en.md)。

## 来源和使用范围

保留上游英文说明、作者、站点链接、前端鸣谢和第三方数据来源说明，参见 [原 README](README.en.md) 与 [vendored-data](packages/vendored-data/README.md)。本地上游快照和所检查的 msg 仓库根目录均未见明确根许可证。游戏素材和文本的使用、再分发授权仍需核实。此副本未打包新下载的官方中文原文库，现通过 Vercel 公开部署在上述中文网址。对外分发前请核对项目代码、游戏素材、翻译数据及各依赖的授权范围。
