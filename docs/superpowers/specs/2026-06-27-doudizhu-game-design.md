# 斗地主单人游戏设计方案

日期：2026-06-27  
工作目录：`/Users/wealthre/Downloads/project/game-dou-dizhu`  
目标部署地址：`http://43.133.55.55/doudizhu/`

## 1. 背景与目标

做一个内部使用的单人斗地主网页游戏，用户自己打一家，另外两家由电脑 AI 控制。游戏需要账号登录、欢乐豆余额、牌局记录，以及一个管理员账号用于查看用户和调整某个用户的欢乐豆。游戏不需要联网多人房间、不需要高并发能力，也不接入真实支付。最终部署到 `43.133.55.55` 服务器，供 2-3 个内部用户偶尔访问。

核心目标是“手机浏览器横屏登录后就能玩、输赢有刺激、规则稳定、部署简单、后续好改”。主要使用场景是移动端横屏浏览器，首版 UI 只需要保证 667x375、740x390、932x430 等常见手机横屏尺寸下可读、可点、可连续玩；不做竖屏方向检测或旋转提示，页面始终直接渲染横屏牌桌，用户自行旋转手机；桌面端不作为验收目标。视觉和听觉体验采用通用经典棋牌风格：三人桌面、绿色或深色牌桌、清晰牌面、基础发牌/出牌音效、轻量背景音乐、地主标识、炸弹/王炸提示动效。留存机制采用简单可解释的欢乐豆体系：抢地主翻倍、加倍/超级加倍、炸弹/王炸翻倍、春天翻倍、每日补豆、管理员调豆和完整流水记录。

## 2. 已确认环境

### 2.1 本地环境

- 当前目录为空目录：`/Users/wealthre/Downloads/project/game-dou-dizhu`
- 当前目录不是 git 仓库。
- 本机可用运行时：
  - Node.js `v20.20.1`
  - npm `10.8.2`
  - pnpm `11.7.0`
  - bun `1.3.10`
  - git `2.53.0`

### 2.2 服务器环境

- SSH 免密账号：`root@43.133.55.55`
- 系统：OpenCloudOS 9.4
- 已安装：
  - nginx `1.26.3`
  - git `2.43.7`
  - Python `3.11.6`
  - pip `23.3.1`
  - sqlite3 `3.42.0`
  - rsync `3.2.7`
  - systemd
- 未发现可直接使用的 Node.js / npm / pnpm。
- nginx 已运行，80/443 已被现有服务占用。
- 当前 nginx 配置中，IP 直连 80 默认代理到本机 `127.0.0.1:9201`。
- 磁盘约 50G，总体剩余约 29G，足够部署静态站点和 SQLite 数据库。
- 服务器内存约 2G，不适合增加重型服务，但可以运行一个只监听本机回环地址的轻量 Python API。

## 3. 推荐技术方案

采用 `Vite + React + TypeScript + FastAPI + Uvicorn + SQLite + Vitest + Playwright`。前端构建为静态网页，由 nginx 托管；账号、欢乐豆、牌局记录和管理员功能由服务器上的轻量 Python API 提供；SQLite 作为单文件数据库。

### 3.1 选择理由

- 服务器不需要安装 Node.js，前端仍然本机构建后上传。
- 服务器已有 Python、pip 和 sqlite3，账号和欢乐豆用 FastAPI + Uvicorn + SQLite 的成本最低。
- 2-3 人内部访问没有并发压力，SQLite 足够稳定。
- 前端静态资源和后端 API 分离，页面回滚和数据备份互不影响。
- TypeScript 适合写牌型、比较器、回合状态机，能减少规则错误。
- FastAPI 只负责认证、用户、欢乐豆、牌局记录和管理员操作，不参与出牌 AI。
- Vitest 可以快速覆盖牌型识别、牌型比较、AI 行为和模拟对局。
- Playwright 可以做真实浏览器验收，确认登录、开始游戏、结算写入记录、管理员调豆可用。

### 3.2 备选方案对比

#### 方案 A：Vite + React + TypeScript + FastAPI + SQLite

推荐采用。开发效率高，规则测试方便，账号和欢乐豆可持久化，服务器现有环境可直接支撑。API 只监听 `127.0.0.1`，由 nginx 代理到 `/doudizhu/api/`。

#### 方案 B：Phaser 3 / Canvas 小游戏

动画表现更像传统小游戏，但交互控件、移动端响应式、选牌提示、规则测试会更复杂。斗地主主要复杂度在规则和 AI，不在物理或实时动画，因此暂不采用。

#### 方案 C：Node.js 后端服务 + SQLite

可以复用前端语言，但服务器没有 Node 运行时，需要额外安装和守护 Node 服务。当前服务器已有 Python，因此暂不采用。

## 4. 部署方案

部署路径采用 nginx 子路径，静态资源和 API 都放在 `/doudizhu/` 下：

- 页面访问：`http://43.133.55.55/doudizhu/`
- 服务器静态目录：`/var/www/doudizhu/current`
- 版本目录：`/var/www/doudizhu/releases/<timestamp>`
- API 目录：`/opt/doudizhu-api`
- SQLite 数据库：`/var/lib/doudizhu/doudizhu.sqlite3`
- API 服务：`doudizhu-api.service`，监听 `127.0.0.1:18793`
- nginx 配置：在现有配置中增加 `/doudizhu/` 静态 location 和 `/doudizhu/api/` 代理 location，避免影响现有根路径和域名服务。

推荐 nginx 片段：

```nginx
location /doudizhu/ {
    alias /var/www/doudizhu/current/;
    try_files $uri $uri/ /doudizhu/index.html;
    expires 1h;
}

location /doudizhu/api/ {
    proxy_pass http://127.0.0.1:18793/api/;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_read_timeout 30s;
    proxy_send_timeout 30s;
}
```

前端构建配置使用：

```ts
base: "/doudizhu/"
```

部署流程：

1. 本地执行依赖安装和构建。
2. 将 `dist/` 通过 `rsync` 上传到 `/var/www/doudizhu/releases/<timestamp>/`。
3. 将 `/var/www/doudizhu/current` 切换到最新 release。
4. 将 FastAPI 服务上传到 `/opt/doudizhu-api`。
5. 在 `/opt/doudizhu-api/.venv` 创建 Python 虚拟环境并安装 `requirements.txt`。
6. 初始化或迁移 SQLite 数据库。
7. 创建或更新 `doudizhu-api.service`。
8. 执行 `systemctl restart doudizhu-api`。
9. 执行 `nginx -t`。
10. 执行 `systemctl reload nginx`。
11. 访问 `http://43.133.55.55/doudizhu/` 验收。

不直接覆盖服务器现有 `/usr/share/nginx/html` 根目录，不改现有 9201 服务，不把 API 暴露为公网独立端口。

## 5. 素材方案

素材下载后放入仓库，不依赖运行时外链。

### 5.1 扑克牌素材

优先使用通用 SVG/PNG 扑克牌资源，例如：

- Kenney Playing Cards Pack：`https://kenney.nl/assets/playing-cards-pack`
- OpenGameArt 扑克牌资源：`https://opengameart.org/`

处理方式：

- 统一放到 `public/assets/cards/`。
- 命名规范：`3S.svg`、`3H.svg`、`3C.svg`、`3D.svg`、`BJ.svg`、`RJ.svg`、`back.svg`。
- 牌面值映射：
  - `S`：黑桃
  - `H`：红桃
  - `C`：梅花
  - `D`：方块
  - `BJ`：小王
  - `RJ`：大王
- 游戏规则不按花色比较大小，花色只用于显示。

### 5.2 音效素材

从 Pixabay、Freesound 或类似素材站下载通用音效：

- 发牌
- 选牌
- 出牌
- 不要
- 炸弹
- 王炸
- 胜利
- 失败

处理方式：

- 放到 `public/assets/audio/sfx/`。
- 使用短音频，优先 mp3/ogg。
- 音效默认开启，界面提供关闭开关。

### 5.3 背景音乐

选择一个轻量循环背景音乐，风格偏中式棋牌或轻松休闲。

处理方式：

- 放到 `public/assets/audio/bgm/`。
- 默认不自动播放，首次用户点击后再播放，避免浏览器自动播放限制。
- 界面提供音乐开关。

### 5.4 美术风格

采用经典棋牌室风格，但不复刻任何具体商业游戏：

- 深绿色或深蓝绿色桌面。
- 木质或暗金边框。
- 三人座位布局：玩家在下，两个电脑在左上和右上。
- 地主身份用醒目标识显示。
- 底牌区域居中展示。
- 炸弹、王炸、胜负结算使用轻量动效。

## 6. 游戏范围

### 6.1 做什么

- 单人斗地主，两个电脑 AI。
- 用户账号登录。
- 管理员账号管理用户欢乐豆。
- 经典 54 张牌。
- 抢地主阶段。
- 加倍/超级加倍阶段。
- 底牌归地主。
- 玩家选牌、取消选择、提示、出牌、不要、重开。
- 电脑自动叫地主、抢地主、加倍、出牌、过牌。
- 欢乐豆计分、结算、余额更新和对局记录。
- 每日补豆，避免输光后无法继续玩。
- 音效和背景音乐。
- 手机横屏浏览器可用；不做竖屏方向检测或旋转提示，页面始终直接渲染横屏牌桌；桌面端不作为验收目标。
- 静态前端 + 轻量 API 部署到服务器。

### 6.2 不做什么

- 不做联网多人。
- 不做复杂注册流程，第一版由管理员创建用户或使用内置初始化命令创建用户。
- 不做排行榜。
- 不做真实充值、道具购买、广告。
- 不做真实货币兑换，欢乐豆只作为内部积分。
- 不做复杂用户资料页。
- 不做微信小游戏或 App 打包。
- 不做四人斗地主。
- 不做癞子玩法。
- 不做复杂地方变体。
- 不做明牌玩法。
- 不做职业级 AI 或机器学习 AI。
- 不做素材授权审计；该项目按内部自用处理。

## 7. 斗地主规则

规则基于经典三人斗地主，参考：

- `https://www.pagat.com/climbing/doudizhu.html`
- `https://en.wikipedia.org/wiki/Dou_dizhu`
- `https://qqgame.qq.com/`

### 7.1 牌组

- 使用 54 张牌。
- 普通牌：3、4、5、6、7、8、9、10、J、Q、K、A、2。
- 王：小王、大王。
- 每个普通点数 4 张，大小王各 1 张。

### 7.2 点数大小

从小到大：

```text
3 < 4 < 5 < 6 < 7 < 8 < 9 < 10 < J < Q < K < A < 2 < 小王 < 大王
```

花色不参与大小比较。

### 7.3 发牌

- 洗牌后每人 17 张。
- 留 3 张底牌。
- 抢地主结束后，底牌加入地主手牌。

### 7.4 抢地主

采用简单抢地主模式，兼顾常见玩法和实现稳定性：

- 随机选择一个玩家开始叫地主。
- 第一轮玩家可选：叫地主、不叫。
- 如果三人都不叫，则重新发牌。
- 第一位叫地主的人暂定为地主，抢地主阶段开始。
- 后续玩家可选：抢地主、不抢。
- 每次“抢地主”都会把抢地主倍率乘以 2。
- 每位玩家最多获得一次抢地主机会。
- 最后一次叫地主或抢地主的玩家成为地主。
- 地主获得 3 张底牌。
- 地主先出牌。
- 抢地主倍率初始为 `1`，无人抢时保持 `1`，每抢一次乘以 `2`。
- 第一版不做“叫 1/2/3 分”模式，避免和抢地主倍率重复。

### 7.5 加倍与超级加倍

地主确定并拿到底牌后，进入加倍阶段：

- 每位玩家依次选择：不加倍、加倍、超级加倍。
- 不加倍：个人加倍系数 `1`。
- 加倍：个人加倍系数 `2`。
- 超级加倍：个人加倍系数 `4`。
- 三名玩家的个人加倍系数都会进入总倍率。
- 如果用户欢乐豆低于 `1000`，前端禁用“加倍”。
- 如果用户欢乐豆低于 `5000`，前端禁用“超级加倍”。
- 电脑 AI 根据手牌强度自动选择不加倍、加倍或超级加倍。
- 第一版不做“明牌加倍”，避免增加 UI 和 AI 信息复杂度。

### 7.6 支持牌型

支持以下牌型：

- 单张：任意 1 张。
- 对子：两张同点数。
- 三张：三张同点数。
- 三带一：三张同点数 + 任意 1 张。
- 三带二：三张同点数 + 任意 1 对。
- 顺子：至少 5 张连续单牌，不包含 2 和王。
- 连对：至少 3 对连续对子，不包含 2 和王。
- 飞机不带：至少 2 个连续三张，不包含 2 和王。
- 飞机带单：连续三张组 + 等数量单牌。
- 飞机带对：连续三张组 + 等数量对子。
- 炸弹：四张同点数。
- 王炸：小王 + 大王。
- 四带二：四张同点数 + 任意两张单牌。
- 四带两对：四张同点数 + 任意两对。

### 7.7 出牌比较

- 首家可出任意合法牌型。
- 跟牌时必须出同牌型、同长度且主点数更大的牌。
- 炸弹可以压非炸弹牌型。
- 更大的炸弹可以压较小炸弹。
- 王炸最大，可以压任何牌。
- 除炸弹和王炸外，不同牌型不能互压。
- 顺子、连对、飞机必须长度一致才能比较。

### 7.8 回合流程

- 地主先出牌。
- 按逆时针或顺时针固定顺序轮转，视觉上保持一致。
- 当某位玩家出牌后，其他两位都选择“不要”，则该玩家获得下一轮首出权。
- 当前轮首出时不能选择“不要”。
- 玩家出完手牌立即结束游戏。

### 7.9 胜负

- 地主先出完：地主胜。
- 任一农民先出完：农民胜。
- 结算弹窗展示：
  - 胜负方
  - 地主
  - 抢地主次数
  - 加倍/超级加倍选择
  - 炸弹/王炸次数
  - 春天/反春天情况
  - 本局倍数
  - 本局欢乐豆变化
  - 结算后欢乐豆余额

### 7.10 倍率与欢乐豆计分

采用简单可解释的欢乐豆计分公式：

```text
基础豆 = 100
抢地主倍率 = 2 ^ 抢地主次数
加倍倍率 = 三名玩家个人加倍系数相乘
牌局倍率 = 抢地主倍率 x 加倍倍率
每个炸弹或王炸：倍数 x 2
春天或反春天：倍数 x 2
总倍率 = min(牌局倍率 x 炸弹倍率 x 春天倍率, 1024)
地主身份系数 = 2
农民身份系数 = 1
欢乐豆变动 = 基础豆 x 身份系数 x 总倍率
```

用户是地主时：

- 用户胜利：增加 `基础豆 x 2 x 总倍率`。
- 用户失败：扣除 `基础豆 x 2 x 总倍率`。

用户是农民时：

- 用户胜利：增加 `基础豆 x 1 x 总倍率`。
- 用户失败：扣除 `基础豆 x 1 x 总倍率`。

扣豆规则：

- 用户欢乐豆不能小于 `0`。
- 如果应扣欢乐豆大于当前余额，扣到 `0`，本局记录中保存“理论扣除”和“实际扣除”。
- 电脑玩家不持久化欢乐豆，只参与牌局计算。

留存和刺激点：

- 倍率在页面顶部实时展示。
- 抢地主、超级加倍、炸弹、王炸、春天都会在结算中拆开展示。
- 用户输光后不强制退出，可以领取每日补豆后继续玩。
- 管理员可以手动给用户增加或扣减欢乐豆。

### 7.11 春天与反春天

- 春天：地主出完牌时，两个农民都没有出过任何牌，倍数乘以 `2`。
- 反春天：任一农民出完牌时，地主只出过第一手牌，倍数乘以 `2`。
- 春天和反春天不会同时出现。

## 8. 账号、欢乐豆与记录机制

### 8.1 用户账号

第一版采用内部账号模式：

- 管理员账号在部署初始化时创建。
- 普通用户由管理员创建。
- 用户字段：
  - 用户名
  - 密码哈希
  - 角色：`admin` 或 `player`
  - 欢乐豆余额
  - 是否禁用
  - 创建时间
  - 最后登录时间
- 默认新用户初始欢乐豆：`10000`。
- 密码不明文保存，使用 PBKDF2-HMAC-SHA256 加盐哈希。
- 登录后返回带过期时间的签名会话令牌，前端保存后调用 API。
- 会话默认有效期：`7` 天。

### 8.2 欢乐豆账户

欢乐豆是内部积分，不对应真实货币：

- 每个普通用户有一个欢乐豆余额。
- 每局结束后，API 根据前端提交的牌局摘要写入欢乐豆变化，并校验登录状态、牌局 ID 幂等、倍率上限、余额下限和字段范围。
- 管理员可手动调整用户欢乐豆。
- 所有欢乐豆变化必须写入流水。
- 第一版不做强防作弊，不做服务端逐手复盘；这是内部自用低成本取舍。

### 8.3 每日补豆

为了避免用户输光后不能继续玩，提供每日补豆：

- 每个普通用户每天最多领取一次。
- 领取条件：当前欢乐豆低于 `2000`。
- 领取数量：补到 `3000`，不是固定额外增加。
- 补豆写入欢乐豆流水，类型为 `daily_grant`。
- 管理员账号不能领取每日补豆。

### 8.4 管理员功能

管理员登录后可进入 `/doudizhu/admin`：

- 查看用户列表。
- 创建普通用户。
- 禁用或启用普通用户。
- 重置普通用户密码。
- 调整某个用户的欢乐豆，支持增加和扣减。
- 查看某个用户最近牌局记录。
- 查看某个用户欢乐豆流水。

管理员调豆规则：

- 每次调整必须填写原因。
- 调整后用户欢乐豆不能小于 `0`。
- 调整记录写入 `bean_transactions`。
- 管理员操作写入 `admin_actions`。

### 8.5 账号记录与牌局记录

每局游戏结束后保存一条记录：

- 用户 ID。
- 开始时间和结束时间。
- 用户身份：地主或农民。
- 胜负结果。
- 基础豆。
- 抢地主次数。
- 三名玩家的加倍选择。
- 炸弹次数。
- 王炸次数。
- 是否春天或反春天。
- 总倍率。
- 理论欢乐豆变化。
- 实际欢乐豆变化。
- 结算前余额。
- 结算后余额。
- 牌局随机种子或牌局 ID。

记录用途：

- 用户可查看最近 `20` 局。
- 管理员可查看任意用户最近 `100` 局。
- 出现计分争议时，可以根据结算拆解定位问题。

### 8.6 API 接口

公开健康检查：

- `GET /api/health`：返回服务状态和版本。

认证接口：

- `POST /api/auth/login`：用户名密码登录，返回会话令牌和用户信息。
- `POST /api/auth/logout`：前端清除会话，服务端记录退出时间。
- `GET /api/me`：返回当前用户、角色和欢乐豆余额。

普通用户接口：

- `POST /api/games`：创建一局游戏记录，返回牌局 ID。
- `POST /api/games/{gameId}/settle`：提交结算摘要，更新欢乐豆并写入记录。
- `GET /api/games/recent?limit=20`：查看当前用户最近牌局。
- `POST /api/beans/daily-grant`：领取每日补豆。
- `GET /api/beans/transactions?limit=50`：查看当前用户欢乐豆流水。

管理员接口：

- `GET /api/admin/users`：查看用户列表。
- `POST /api/admin/users`：创建普通用户。
- `PATCH /api/admin/users/{userId}`：启用或禁用用户。
- `POST /api/admin/users/{userId}/reset-password`：重置密码。
- `POST /api/admin/users/{userId}/adjust-beans`：调整欢乐豆，必须带原因。
- `GET /api/admin/users/{userId}/games?limit=100`：查看用户牌局记录。
- `GET /api/admin/users/{userId}/bean-transactions?limit=100`：查看用户欢乐豆流水。

权限规则：

- 未登录用户只能访问 `GET /api/health` 和 `POST /api/auth/login`。
- 普通用户只能访问自己的数据。
- 管理员可以访问所有用户数据和管理员接口。
- 管理员不能通过普通牌局结算接口给自己刷欢乐豆。

## 9. 电脑 AI 设计

AI 目标是“能正常玩、不会非法出牌、节奏像普通休闲玩家”，不追求最强。

### 9.1 抢地主 AI

按手牌强度估算是否叫地主、抢地主：

- 王炸、炸弹数量。
- 2 和王的数量。
- 顺子、连对、飞机潜力。
- 单牌数量。
- 大牌控制力。
- 当前抢地主倍率。

策略：

- 强牌优先叫地主或抢地主。
- 中强牌可以叫地主，但抢地主更谨慎。
- 弱牌不叫、不抢。
- 当前抢地主倍率越高，AI 继续抢地主所需手牌强度越高。

### 9.2 加倍 AI

按手牌强度和身份选择加倍：

- 强地主牌：倾向超级加倍。
- 中强地主牌：倾向加倍。
- 弱地主牌：不加倍。
- 农民有王、2、炸弹或顺子/飞机结构好时，倾向加倍。
- 农民牌弱或散牌多时，不加倍。
- AI 不考虑欢乐豆余额，因为电脑玩家不持久化欢乐豆。

### 9.3 出牌 AI

首出策略：

- 优先出低价值组合，减少手牌数量。
- 保留 2、王、炸弹作为控制牌。
- 能一次出完时直接出完。
- 尽量优先出顺子、连对、飞机，减少散牌。

跟牌策略：

- 如果能用较小代价压过，则压。
- 如果队友是农民且当前最大出牌者也是农民，倾向于不要。
- 如果地主快出完，农民更积极压制。
- 如果自己快出完，更积极抢出牌权。
- 不轻易拆炸弹，除非能赢、阻止对手赢，或局势明显需要。

### 9.4 AI 安全约束

- AI 所有候选出牌必须经过规则引擎校验。
- AI 不能访问其他玩家手牌，只能访问公开信息：
  - 自己手牌
  - 当前桌面牌
  - 已出过的牌
  - 每家剩余牌数
  - 地主身份
  - 底牌
- AI 如果没有合法跟牌，必须选择不要。
- AI 决策设置最大耗时保护，避免界面卡死。

## 10. 前端界面设计

### 10.1 登录与首页

登录前：

- 显示用户名和密码输入。
- 登录成功后进入游戏首页。
- 登录失败显示明确错误：账号不存在、密码错误或账号已禁用。

登录后首页：

- 显示当前用户昵称。
- 显示当前欢乐豆余额。
- 显示“开始游戏”按钮。
- 显示“最近 20 局”入口。
- 欢乐豆低于 `2000` 时显示“领取今日补豆”按钮。
- 管理员账号显示“管理员后台”入口。

### 10.2 主界面

布局：

- 顶部：用户、欢乐豆余额、当前倍率、抢地主次数、音效/音乐按钮、重开按钮。
- 中央上方：底牌区域。
- 左上：电脑 A 区域，显示头像、身份、剩余牌数、最近出牌。
- 右上：电脑 B 区域，显示头像、身份、剩余牌数、最近出牌。
- 中央：当前轮最大出牌区和回合提示。
- 底部：玩家手牌和操作按钮。
- 结算区：展示倍率拆解和欢乐豆变化。

### 10.3 交互

玩家操作：

- 登录：输入账号密码。
- 开始游戏：创建新牌局。
- 抢地主阶段：叫地主、不叫、抢地主、不抢。
- 加倍阶段：不加倍、加倍、超级加倍。
- 点击牌：选中/取消。
- 点击提示：自动选出一组可出的牌。
- 点击出牌：校验当前选牌，合法则出牌。
- 点击不要：当前不是首出时可用。
- 点击重开：弹出确认后重开。
- 领取补豆：满足条件时调用 API 补到 `3000`。
- 音乐/音效：可独立开关。

按钮状态：

- 当前轮不是玩家行动时，出牌/不要/提示禁用。
- 首出时，“不要”禁用。
- 当前选牌不合法时，“出牌”禁用或点击后提示原因。
- 欢乐豆低于 `1000` 时，“加倍”禁用。
- 欢乐豆低于 `5000` 时，“超级加倍”禁用。
- 每日补豆不满足条件时隐藏或禁用。

### 10.4 管理员后台

管理员后台页面：

- 用户列表：用户名、角色、欢乐豆、状态、创建时间、最后登录时间。
- 创建用户弹窗：用户名、初始密码、初始欢乐豆。
- 调整欢乐豆弹窗：用户、调整数量、原因。
- 用户详情：最近 100 局牌局记录、欢乐豆流水。
- 重置密码：输入新密码并确认。
- 禁用/启用：二次确认。

### 10.5 动效

- 发牌：短暂分发动画。
- 选牌：牌上移。
- 出牌：牌移动到桌面区域。
- 抢地主：地主标识和倍率短闪。
- 加倍/超级加倍：倍率数字放大一次。
- 炸弹/王炸：短动画提示。
- 胜负：结算弹窗淡入。
- 欢乐豆变化：结算时从 `+/-` 数字滚动到最终余额。

动效不影响规则判定，动画期间状态机仍由游戏逻辑控制。

### 10.6 响应式要求

- 手机横屏 667x375、740x390、932x430 必须正常玩。
- 不显示“请横屏继续游戏”提示；竖屏打开也直接看到应用本身，用户自行旋转手机。
- 玩家手牌可横向压缩排列或横向滚动，不遮挡操作按钮。
- 主操作按钮固定在横屏右侧或底部安全区域内。
- 所有按钮文字不溢出。
- 667x375 必须可完成登录、开局、选牌、提示、出牌、不要、结算和再来一局。
- 管理员后台按手机横屏可用设计。

## 11. 代码结构

推荐目录：

```text
src/
  app/
    App.tsx
    GameTable.tsx
    LoginPage.tsx
    HomePage.tsx
    AdminPage.tsx
  game/
    card.ts
    deck.ts
    handTypes.ts
    compareHands.ts
    gameState.ts
    reducer.ts
    scoring.ts
  ai/
    landlordAi.ts
    doublingAi.ts
    playAi.ts
    handPlanner.ts
  api/
    client.ts
    types.ts
  assets/
    audio.ts
  ui/
    CardView.tsx
    PlayerSeat.tsx
    ActionBar.tsx
    PlayedCards.tsx
    ScoreModal.tsx
    BeanBalance.tsx
    MultiplierBreakdown.tsx
  styles/
    theme.css
    layout.css
server/
  requirements.txt
  app.py
  auth.py
  db.py
  models.py
  routes_auth.py
  routes_games.py
  routes_beans.py
  routes_admin.py
  scoring.py
  migrations/
    001_initial.sql
deploy/
  doudizhu-api.service
  nginx-doudizhu.conf
  backup-sqlite.sh
tests/
  game/
    handTypes.test.ts
    compareHands.test.ts
    gameState.test.ts
    scoring.test.ts
  ai/
    landlordAi.test.ts
    doublingAi.test.ts
    playAi.test.ts
  e2e/
    smoke.spec.ts
server_tests/
  test_auth.py
  test_beans.py
  test_admin.py
public/
  assets/
    cards/
    audio/
```

### 11.1 核心边界

- `game/` 只负责规则和状态，不依赖 React。
- `ai/` 只通过公开游戏状态和自己手牌决策。
- `ui/` 只负责展示和用户操作，不直接改写规则。
- `api/` 只封装前端访问服务器 API 的请求和类型。
- `server/` 只负责认证、用户、欢乐豆、牌局记录、管理员操作和基础结算校验。
- `assets/` 只负责音频加载和播放。

这样可以用单测独立验证规则和 AI，不需要打开浏览器才能发现规则错误。

### 11.2 后端依赖

`server/requirements.txt` 固定使用少量依赖：

```text
fastapi
uvicorn[standard]
pytest
```

数据库访问使用 Python 标准库 `sqlite3`，密码哈希使用 Python 标准库 `hashlib.pbkdf2_hmac`，会话签名使用 `hmac` 和 `secrets`。

### 11.3 SQLite 表结构

核心表：

- `users`：用户、角色、密码哈希、欢乐豆余额、状态。
- `game_records`：每局结算记录。
- `bean_transactions`：每一次欢乐豆变化流水。
- `admin_actions`：管理员操作审计。
- `daily_grants`：每日补豆领取记录。

## 12. 测试策略

### 12.1 规则单测

覆盖：

- 洗牌后 54 张不重复。
- 发牌后每家 17 张、底牌 3 张。
- 所有支持牌型识别正确。
- 非法牌型识别为无效。
- 同牌型比较正确。
- 炸弹和王炸比较正确。
- 顺子、连对、飞机不能包含 2 和王。
- 抢地主倍率计算正确。
- 加倍/超级加倍倍率计算正确。
- 春天/反春天倍率计算正确。
- 欢乐豆理论变化计算正确。
- 玩家出完后正确结算。

### 12.2 AI 测试

覆盖：

- AI 不出非法牌。
- AI 没有合法牌时选择不要。
- AI 首出时不能不要。
- AI 抢地主行为只在合法范围内。
- AI 加倍行为只在合法范围内。
- AI 在可一手出完时优先出完。

### 12.3 API 测试

覆盖：

- 用户登录成功和失败。
- 禁用用户不能登录。
- 创建用户后默认欢乐豆为 `10000`。
- 普通用户不能访问管理员 API。
- 管理员可以调整用户欢乐豆。
- 管理员调豆必须填写原因。
- 欢乐豆不能扣成负数。
- 每日补豆每天最多一次。
- 欢乐豆高于或等于 `2000` 时不能领取每日补豆。
- 同一个牌局 ID 重复结算不会重复加扣欢乐豆。

### 12.4 模拟局测试

运行至少 1000 局自动 AI 对战，验收：

- 不死循环。
- 不出现重复牌。
- 不出现负手牌数。
- 不出现非法出牌。
- 每局都能结束。
- 每局结算倍率不超过 `1024`。

### 12.5 浏览器测试

用 Playwright 验收：

- 页面可打开并显示登录页。
- 普通用户能登录。
- 点击开始能进入抢地主阶段。
- 能完成至少一次玩家操作。
- 一局结束后欢乐豆余额变化。
- 最近牌局出现本局记录。
- 管理员能登录后台并调整普通用户欢乐豆。
- 重开按钮有效。
- 控制台无明显 JavaScript 错误。

## 13. 验收标准

### 13.1 功能验收

- `http://43.133.55.55/doudizhu/` 可直接访问。
- 普通用户可以登录。
- 管理员可以登录 `/doudizhu/admin`。
- 可以开始新局。
- 可以完成抢地主。
- 可以完成加倍/超级加倍。
- 地主获得底牌。
- 玩家可以选牌、提示、出牌、不要。
- 两个电脑玩家自动行动。
- 一局可以完整结束并展示结算。
- 结算展示抢地主、加倍、炸弹、王炸、春天和总倍率拆解。
- 用户欢乐豆余额会根据胜负更新。
- 最近牌局记录会新增本局。
- 欢乐豆低于 `2000` 时可以每日补到 `3000`。
- 管理员可以修改某个用户的欢乐豆，并看到流水。
- 可以重开新局。
- 音效和音乐可以关闭。

### 13.2 规则验收

- 非法牌不能出。
- 牌型识别符合本方案第 7 节。
- 牌型比较符合本方案第 7 节。
- 抢地主倍率符合本方案第 7.4 节。
- 加倍/超级加倍符合本方案第 7.5 节。
- 欢乐豆计算符合本方案第 7.10 节。
- 电脑不会出非法牌。
- 任意一方出完立即结算。
- 至少 1000 局自动模拟无死循环和状态错误。

### 13.3 账号与记录验收

- 密码不明文保存。
- 普通用户不能访问管理员接口。
- 管理员调豆必须有流水。
- 每局结算必须写入 `game_records`。
- 每次欢乐豆变化必须写入 `bean_transactions`。
- 重复提交同一个牌局 ID 不会重复结算。

### 13.4 界面验收

- 手机横屏 667x375、740x390、844x390、932x430 可玩。
- 不做竖屏方向检测，不显示旋转提示，竖屏打开也不拦截应用。
- 手牌、按钮、出牌区不发生明显遮挡。
- 当前行动方提示清楚。
- 地主身份清楚。
- 底牌展示清楚。
- 欢乐豆余额清楚。
- 当前倍率清楚。
- 控制台无明显错误。

### 13.5 部署验收

- `nginx -t` 通过。
- `systemctl restart doudizhu-api` 成功。
- `systemctl reload nginx` 成功。
- `/doudizhu/` 返回 200。
- `/doudizhu/api/health` 返回 200。
- JS、CSS、图片、音频资源返回 200。
- SQLite 数据库文件存在于 `/var/lib/doudizhu/doudizhu.sqlite3`。
- 服务器现有根路径和 9201 服务不受影响。

## 14. 风险与处理

### 14.1 规则细节歧义

斗地主存在地方变体。本项目固定采用本方案第 7 节规则。后续如果要加癞子、明牌或不同计分方式，作为独立变更处理。

### 14.2 AI 体验不够聪明

第一版优先保证合法、稳定、能玩。AI 强度不足时，可以后续只改 `ai/` 模块，不改规则和 UI。

### 14.3 素材体积过大

音频和图片压缩后放入仓库。若首屏加载慢，减少背景音乐码率，牌面使用 SVG 或 WebP。

### 14.4 nginx 现有配置复杂

只增加 `/doudizhu/` 静态 location 和 `/doudizhu/api/` 代理 location，并在 reload 前执行 `nginx -t`。不改现有 9201 代理，不替换根目录。

### 14.5 API 和账号安全

这是内部自用积分游戏，不做外网真钱级安全。仍需做到：

- 管理员密码部署后必须修改。
- 密码只保存哈希。
- API 只监听 `127.0.0.1`。
- 普通用户不能访问管理员接口。
- 所有管理员调豆操作必须留痕。
- 如果以后开放给更多人使用，需要补服务端完整牌局校验、HTTPS 和更严格的会话管理。

### 14.6 数据备份

SQLite 是单文件数据库，必须备份：

- 每次部署前备份 `/var/lib/doudizhu/doudizhu.sqlite3`。
- 每天保留一份最近 7 天的备份。
- 回滚前先停止 API 服务，避免数据库文件正在写入。

## 15. 实施顺序

1. 初始化 Vite React TypeScript 工程。
2. 加入测试框架 Vitest 和 Playwright。
3. 实现 Python API、SQLite 表结构、初始化管理员。
4. 实现登录、会话、用户管理和管理员调豆。
5. 实现牌、牌组、洗牌、发牌。
6. 实现牌型识别。
7. 实现牌型比较。
8. 实现抢地主、加倍、超级加倍、倍率计算。
9. 实现游戏状态机。
10. 实现欢乐豆计分、结算、记录写入。
11. 实现每日补豆。
12. 实现 AI 抢地主。
13. 实现 AI 加倍。
14. 实现 AI 出牌。
15. 实现登录页、首页、基础游戏 UI。
16. 实现管理员后台。
17. 接入牌面素材。
18. 接入音效和背景音乐。
19. 完成响应式布局。
20. 补齐规则单测、AI 测试、API 测试、模拟局测试。
21. 本地浏览器验收。
22. 构建静态文件。
23. 上传前端 release 目录和后端 API 目录。
24. 配置 systemd `doudizhu-api.service`。
25. 配置 nginx `/doudizhu/` 和 `/doudizhu/api/`。
26. 服务器验收。

## 16. 开发版详细设计补充

这一节把前面的产品方案细化到可以直接拆开发任务的程度。第一版仍然保持“小规模内部使用”的边界，不引入真实支付、不做联网多人、不做复杂反作弊。

### 16.1 完整牌局阶段

一局游戏按固定状态推进，任何 UI 操作和 AI 操作都必须通过状态机：

```text
LOGIN_REQUIRED
  -> HOME
  -> CREATING_GAME
  -> DEALING
  -> LANDLORD_BIDDING
  -> DOUBLING
  -> PLAYING
  -> SETTLING
  -> RESULT
  -> HOME 或 DEALING
```

状态含义：

- `LOGIN_REQUIRED`：未登录，只显示登录页。
- `HOME`：已登录，显示欢乐豆、开始游戏、最近牌局、补豆入口。
- `CREATING_GAME`：前端调用 `POST /api/games` 创建服务端牌局 ID。
- `DEALING`：本地洗牌发牌，三家各 17 张，底牌 3 张。
- `LANDLORD_BIDDING`：叫地主和抢地主。
- `DOUBLING`：三家依次选择不加倍、加倍、超级加倍。
- `PLAYING`：正式出牌。
- `SETTLING`：本地计算结算摘要，提交 API。
- `RESULT`：展示胜负、倍率拆解、欢乐豆变化和重开入口。

状态切换约束：

- 未创建服务端牌局 ID 前不能发牌。
- 未确定地主前不能进入加倍。
- 未完成三家加倍前不能出牌。
- 非当前行动玩家不能出牌。
- 牌局结算接口成功返回前，不更新最终余额。
- `RESULT` 状态下不能继续对当前牌局出牌，只能重开。

### 16.2 抢地主流程细节

抢地主阶段记录以下字段：

```ts
type LandlordBidState = {
  starterSeat: "human" | "leftAi" | "rightAi";
  currentSeat: "human" | "leftAi" | "rightAi";
  firstCaller: "human" | "leftAi" | "rightAi" | null;
  currentLandlord: "human" | "leftAi" | "rightAi" | null;
  robCount: number;
  actedSeats: Array<"human" | "leftAi" | "rightAi">;
  phase: "initial_call" | "robbing" | "finished";
};
```

流程规则：

1. `starterSeat` 随机产生。
2. 第一圈只允许“叫地主 / 不叫”。
3. 第一个叫地主的人写入 `firstCaller` 和 `currentLandlord`。
4. 进入抢地主阶段后，其余两家依次选择“抢地主 / 不抢”。
5. 每次抢地主：
   - `currentLandlord` 改为抢地主者。
   - `robCount += 1`。
   - 抢地主倍率变为 `2 ** robCount`。
6. 每个座位在抢地主阶段最多行动一次。
7. 三家都不叫时，直接重新发牌，不写结算记录。
8. 抢地主结束后，`currentLandlord` 获得底牌并先出。

第一版固定最多两次抢地主，因此抢地主倍率最大为 `4`。如果后续要做“反复抢地主”，需要重新设计上限和 UI。

### 16.3 加倍流程细节

加倍阶段记录以下字段：

```ts
type DoublingState = {
  currentSeat: "human" | "leftAi" | "rightAi";
  choices: {
    human?: "none" | "double" | "super_double";
    leftAi?: "none" | "double" | "super_double";
    rightAi?: "none" | "double" | "super_double";
  };
};
```

加倍系数：

```text
none = 1
double = 2
super_double = 4
```

展示规则：

- 玩家选择后立即显示在座位旁边，例如“不加倍”“加倍 x2”“超级加倍 x4”。
- 顶部倍率条实时更新：`抢地主 x 加倍 x 炸弹 x 春天`。
- 电脑选择加倍时延迟 `600ms - 1200ms`，让用户看清过程。
- 用户余额不足时，按钮置灰并显示原因：
  - 少于 `1000`：提示“欢乐豆不足，不能加倍”。
  - 少于 `5000`：提示“欢乐豆不足，不能超级加倍”。

### 16.4 出牌状态细节

出牌阶段状态：

```ts
type TrickState = {
  currentSeat: SeatId;
  leaderSeat: SeatId;
  lastPlayedBy: SeatId | null;
  lastPlayedCards: Card[];
  lastHandType: HandType | null;
  passCount: number;
  turnIndex: number;
  playedHistory: PlayedMove[];
};
```

出牌事件：

- `SELECT_CARD(cardId)`：只影响玩家本地选择。
- `CLEAR_SELECTION`：清空玩家选牌。
- `SUGGEST_PLAY`：根据当前桌面牌选择一组可出的牌。
- `PLAY_SELECTED`：校验选牌，合法则出牌。
- `PASS`：当前不是首出时可用。
- `AI_PLAY`：AI 选择出牌或不要。

出牌成功后的更新：

1. 从当前玩家手牌移除已出牌。
2. 写入 `playedHistory`。
3. 如果牌型是炸弹或王炸，更新炸弹计数和倍率。
4. 如果当前玩家手牌为 0，进入 `SETTLING`。
5. 否则切到下一家。

不要后的更新：

1. `passCount += 1`。
2. 如果 `passCount < 2`，切到下一家。
3. 如果 `passCount === 2`，上一位出牌者获得新一轮首出权：
   - `leaderSeat = lastPlayedBy`
   - `currentSeat = lastPlayedBy`
   - `lastPlayedCards = []`
   - `lastHandType = null`
   - `passCount = 0`

### 16.5 牌型数据结构

牌面：

```ts
type Rank =
  | "3" | "4" | "5" | "6" | "7" | "8" | "9" | "10"
  | "J" | "Q" | "K" | "A" | "2" | "BJ" | "RJ";

type Suit = "S" | "H" | "C" | "D" | "JOKER";

type Card = {
  id: string;
  rank: Rank;
  suit: Suit;
  order: number;
};
```

牌型识别结果：

```ts
type HandType =
  | { kind: "single"; mainRank: Rank; length: 1 }
  | { kind: "pair"; mainRank: Rank; length: 2 }
  | { kind: "triple"; mainRank: Rank; length: 3 }
  | { kind: "triple_with_single"; mainRank: Rank; length: 4 }
  | { kind: "triple_with_pair"; mainRank: Rank; length: 5 }
  | { kind: "straight"; mainRank: Rank; length: number }
  | { kind: "pair_sequence"; mainRank: Rank; length: number }
  | { kind: "airplane"; mainRank: Rank; length: number; wings: "none" | "single" | "pair" }
  | { kind: "bomb"; mainRank: Rank; length: 4 }
  | { kind: "rocket"; mainRank: "RJ"; length: 2 }
  | { kind: "four_with_two"; mainRank: Rank; length: 6 }
  | { kind: "four_with_two_pairs"; mainRank: Rank; length: 8 };
```

比较函数约定：

```ts
type CompareResult = "greater" | "not_greater" | "invalid";

function compareHands(candidate: Card[], previous: Card[]): CompareResult;
```

比较原则：

- `candidate` 不是合法牌型时返回 `invalid`。
- `previous` 为空时，合法牌型都可出。
- 王炸压任何牌。
- 炸弹压非炸弹，炸弹之间按点数比较。
- 非炸弹必须同 `kind`、同 `length`，且主点数更大。

### 16.6 倍率计算示例

示例一：用户是地主，叫地主后没人抢，用户加倍，电脑不加倍，出牌中有 1 个炸弹，用户获胜。

```text
基础豆 = 100
抢地主倍率 = 1
加倍倍率 = 2 x 1 x 1 = 2
炸弹倍率 = 2
春天倍率 = 1
总倍率 = 1 x 2 x 2 x 1 = 4
身份系数 = 2
用户增加 = 100 x 2 x 4 = 800
```

示例二：用户是农民，电脑地主，抢地主 2 次，地主超级加倍，用户加倍，另一农民不加倍，王炸 1 次，农民胜。

```text
基础豆 = 100
抢地主倍率 = 2 ^ 2 = 4
加倍倍率 = 4 x 2 x 1 = 8
炸弹倍率 = 2
春天倍率 = 1
总倍率 = 4 x 8 x 2 = 64
身份系数 = 1
用户增加 = 100 x 1 x 64 = 6400
```

示例三：用户是地主，抢地主 1 次，三家都超级加倍，炸弹 3 次，春天，用户失败。

```text
基础豆 = 100
抢地主倍率 = 2
加倍倍率 = 4 x 4 x 4 = 64
炸弹倍率 = 2 ^ 3 = 8
春天倍率 = 2
原始倍率 = 2 x 64 x 8 x 2 = 2048
总倍率 = min(2048, 1024) = 1024
身份系数 = 2
理论扣除 = 100 x 2 x 1024 = 204800
实际扣除 = min(当前余额, 204800)
```

结算弹窗必须展示“原始倍率”和“封顶倍率”，避免用户觉得数字不透明。

### 16.7 留存机制细节

第一版使用轻量留存机制，不做强迫性任务链：

- 明确目标：欢乐豆余额、最近战绩、单局大倍率。
- 低门槛重开：结算弹窗主按钮为“再来一局”。
- 可恢复失败：低于 `2000` 可每日补到 `3000`。
- 风险选择：加倍和超级加倍让用户主动承担更高波动。
- 峰值反馈：炸弹、王炸、春天给明显动画和倍率拆解。
- 记录回看：最近 20 局让用户看到输赢趋势。

不做以下机制：

- 不做充值入口。
- 不做真钱兑换。
- 不做限时倒计时诱导。
- 不做连续登录断签惩罚。
- 不做无法跳过的广告或弹窗。

### 16.8 数据库 DDL 草案

```sql
CREATE TABLE users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  password_salt TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin', 'player')),
  beans INTEGER NOT NULL DEFAULT 10000 CHECK (beans >= 0),
  disabled INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  last_login_at TEXT
);

CREATE TABLE sessions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id),
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL,
  revoked_at TEXT
);

CREATE TABLE game_records (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  game_id TEXT NOT NULL UNIQUE,
  user_id INTEGER NOT NULL REFERENCES users(id),
  started_at TEXT NOT NULL,
  ended_at TEXT NOT NULL,
  user_role TEXT NOT NULL CHECK (user_role IN ('landlord', 'farmer')),
  result TEXT NOT NULL CHECK (result IN ('win', 'lose')),
  base_beans INTEGER NOT NULL,
  rob_count INTEGER NOT NULL,
  human_double TEXT NOT NULL,
  left_ai_double TEXT NOT NULL,
  right_ai_double TEXT NOT NULL,
  bomb_count INTEGER NOT NULL,
  rocket_count INTEGER NOT NULL,
  spring_type TEXT NOT NULL CHECK (spring_type IN ('none', 'spring', 'anti_spring')),
  raw_multiplier INTEGER NOT NULL,
  capped_multiplier INTEGER NOT NULL,
  theoretical_delta INTEGER NOT NULL,
  actual_delta INTEGER NOT NULL,
  balance_before INTEGER NOT NULL,
  balance_after INTEGER NOT NULL,
  summary_json TEXT NOT NULL
);

CREATE TABLE bean_transactions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id),
  type TEXT NOT NULL CHECK (type IN ('game_settlement', 'admin_adjustment', 'daily_grant')),
  delta INTEGER NOT NULL,
  balance_before INTEGER NOT NULL,
  balance_after INTEGER NOT NULL,
  related_game_id TEXT,
  admin_user_id INTEGER REFERENCES users(id),
  reason TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE admin_actions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  admin_user_id INTEGER NOT NULL REFERENCES users(id),
  action TEXT NOT NULL,
  target_user_id INTEGER REFERENCES users(id),
  payload_json TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE daily_grants (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id),
  grant_date TEXT NOT NULL,
  delta INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE(user_id, grant_date)
);
```

### 16.9 API JSON 示例

登录请求：

```json
{
  "username": "player1",
  "password": "example-password"
}
```

登录响应：

```json
{
  "token": "session-token",
  "expiresAt": "2026-07-04T12:00:00+08:00",
  "user": {
    "id": 2,
    "username": "player1",
    "role": "player",
    "beans": 10000
  }
}
```

创建牌局响应：

```json
{
  "gameId": "g_20260627_001",
  "serverTime": "2026-06-27T20:30:00+08:00"
}
```

结算请求：

```json
{
  "gameId": "g_20260627_001",
  "startedAt": "2026-06-27T20:25:00+08:00",
  "endedAt": "2026-06-27T20:31:00+08:00",
  "userRole": "landlord",
  "result": "win",
  "baseBeans": 100,
  "robCount": 1,
  "doubling": {
    "human": "double",
    "leftAi": "none",
    "rightAi": "super_double"
  },
  "bombCount": 1,
  "rocketCount": 0,
  "springType": "none",
  "rawMultiplier": 16,
  "cappedMultiplier": 16,
  "theoreticalDelta": 3200,
  "summary": {
    "landlordSeat": "human",
    "winnerSide": "landlord",
    "turnCount": 28
  }
}
```

结算响应：

```json
{
  "gameId": "g_20260627_001",
  "actualDelta": 3200,
  "balanceBefore": 10000,
  "balanceAfter": 13200,
  "transactionId": 15
}
```

管理员调豆请求：

```json
{
  "delta": 5000,
  "reason": "内部测试补豆"
}
```

### 16.10 API 错误码

```text
401 UNAUTHENTICATED：未登录或会话过期
403 FORBIDDEN：权限不足
404 NOT_FOUND：用户或牌局不存在
409 DUPLICATE_SETTLEMENT：牌局已结算
422 VALIDATION_ERROR：请求字段非法
429 DAILY_GRANT_NOT_AVAILABLE：今日不能领取补豆
500 INTERNAL_ERROR：服务端错误
```

前端处理规则：

- `401`：清除本地 token，回到登录页。
- `403`：显示“没有权限”。
- `409`：拉取当前用户余额和最近牌局，避免重复提交。
- `429`：刷新余额并隐藏补豆按钮。
- `500`：显示“服务器错误，请稍后重试”，保留当前结算弹窗。

### 16.11 管理员后台详细流程

创建用户：

1. 管理员打开用户列表。
2. 点击“新建用户”。
3. 输入用户名、初始密码、初始欢乐豆。
4. API 校验用户名唯一。
5. 创建成功后用户列表刷新。
6. `admin_actions` 写入 `create_user`。

调整欢乐豆：

1. 管理员选择用户。
2. 点击“调整欢乐豆”。
3. 输入正数或负数调整值。
4. 输入原因。
5. API 校验调整后余额不能小于 0。
6. 写入 `bean_transactions` 和 `admin_actions`。
7. 返回调整前余额、调整后余额。

重置密码：

1. 管理员选择用户。
2. 输入新密码。
3. API 重新生成 salt 和 hash。
4. 旧会话全部失效。
5. 写入 `admin_actions`。

禁用用户：

1. 管理员点击禁用。
2. 二次确认。
3. 用户 `disabled = 1`。
4. 该用户现有会话失效。
5. 禁用用户不能登录，也不能调用结算接口。

### 16.12 AI 评分细节

AI 手牌强度粗分：

```text
大王 +8
小王 +6
每张 2 +3
每个炸弹 +10
三张 A/K/Q +4
顺子长度 >= 5 +3
连对长度 >= 3 +3
飞机主体 +5
单牌数量每多一张 -1
```

抢地主阈值：

```text
score >= 18：叫地主
score >= 24 且当前抢地主倍率 <= 2：抢地主
score >= 30 且当前抢地主倍率 <= 4：抢地主
score < 18：不叫或不抢
```

加倍阈值：

```text
score >= 28：超级加倍
score >= 20：加倍
score < 20：不加倍
```

出牌候选排序：

1. 能一手出完的牌。
2. 能让自己剩余手牌变成 1 手以内的牌。
3. 顺子、连对、飞机。
4. 三带二、三带一。
5. 低对子。
6. 低单张。
7. 2、王、炸弹作为保留牌，默认靠后。

跟牌候选排序：

1. 能直接获胜。
2. 阻止对手下轮明显出完。
3. 最小可压牌。
4. 不拆炸弹。
5. 不用王压小牌，除非对手剩余牌数 <= 2。

农民配合：

- 如果 `lastPlayedBy` 是另一个农民，且地主不是下一手马上可能出完，AI 倾向不要。
- 如果地主剩余 `1` 或 `2` 张，农民必须尽量压住。
- 如果自己是农民且队友剩余 `1` 张，首出优先出单张。

### 16.13 页面文案和视觉优先级

顶部信息优先级：

1. 欢乐豆余额。
2. 当前倍率。
3. 当前阶段提示。
4. 音效和音乐按钮。
5. 重开按钮。

阶段提示文案：

```text
请选择是否叫地主
等待电脑抢地主
请选择是否加倍
轮到你出牌
你是首出，请选择任意合法牌型
当前牌型无法压过上家
本局胜利
本局失败
```

结算弹窗必须包含：

- 胜负标题。
- 欢乐豆变化大数字。
- 余额变化：`10000 -> 13200`。
- 倍率拆解：
  - 抢地主 `x2`
  - 加倍 `x8`
  - 炸弹/王炸 `x2`
  - 春天 `x1`
  - 封顶 `x1024`，仅封顶时显示。
- 操作按钮：
  - 再来一局
  - 查看记录
  - 回首页

### 16.14 本地存储策略

浏览器本地只保存非敏感状态：

- 会话 token。
- 音效开关。
- 音乐开关。
- 最近一次登录用户名。

不保存：

- 密码。
- 管理员操作数据。
- 可作为结算依据的欢乐豆余额。

余额、记录、管理员数据以服务端 SQLite 为准。

### 16.15 首版验收用例

必须手工跑通以下用例：

1. 管理员创建普通用户 `player1`，初始欢乐豆 `10000`。
2. `player1` 登录后看到余额 `10000`。
3. `player1` 开始一局，完成抢地主、加倍、出牌、结算。
4. 结算后余额变化，最近牌局出现记录。
5. 连续提交同一牌局结算请求，余额不重复变化。
6. 管理员给 `player1` 增加 `5000` 欢乐豆，流水可见。
7. 管理员扣减 `player1` 欢乐豆到接近 `0`，不能扣成负数。
8. `player1` 余额低于 `2000` 时领取每日补豆，余额变为 `3000`。
9. `player1` 当天第二次领取补豆失败。
10. 禁用 `player1` 后无法登录。
11. 手机横屏 667x375、740x390、932x430 能完成选牌和出牌。
12. 刷新页面后仍保持登录状态，过期会话回到登录页。

## 17. 开发与测试工程规范

这一节定义第一版开发过程的硬规则。目标是专业、高效、可回归：核心规则靠自动化测试兜住，UI 靠关键路径测试兜住，部署靠脚本化检查兜住。

### 17.1 开发原则

- 规则引擎、计分、AI、API 必须测试先行。
- UI 可以先做结构，但涉及业务行为的交互必须有测试覆盖。
- 每个开发任务必须产出一个可运行、可验证的小增量。
- 不把规则判断写进 React 组件，React 只调用 `game/`、`ai/`、`api/`。
- 不在 UI 层直接改欢乐豆余额，最终余额以 API 返回为准。
- 不手工改 SQLite 数据，除非通过管理员接口或迁移脚本。
- 不为了通过测试修改测试期望；规则变更必须先改 spec，再改测试，再改实现。
- 任何线上发现的问题，都必须先补回归测试，再修复。

### 17.2 TDD 执行规则

规则、计分、AI 和 API 按 Red-Green-Refactor 执行：

1. 写一个最小失败测试。
2. 运行单个测试，确认失败原因正确。
3. 写最少实现让测试通过。
4. 运行相关测试集。
5. 只在测试通过后重构。

禁止行为：

- 没有失败测试就写规则实现。
- 一次写多个行为的测试。
- 测试名只写 `works`、`test1` 这类无意图名称。
- 大量 mock 核心规则函数。
- 只靠浏览器手测验证牌型、倍率、欢乐豆。

可接受例外：

- CSS 视觉微调。
- 素材导入。
- nginx、systemd 配置草稿。

例外也必须在部署前通过整体验收命令。

### 17.3 推荐命令

前端命令在 `package.json` 固定：

```bash
pnpm dev
pnpm lint
pnpm typecheck
pnpm test
pnpm test:watch
pnpm test:coverage
pnpm simulate:1000
pnpm e2e
pnpm build
pnpm verify
```

命令含义：

- `pnpm dev`：本地开发。
- `pnpm lint`：ESLint 检查。
- `pnpm typecheck`：TypeScript 类型检查。
- `pnpm test`：运行 Vitest 单测。
- `pnpm test:watch`：开发时只跑受影响测试。
- `pnpm test:coverage`：生成覆盖率。
- `pnpm simulate:1000`：跑 1000 局 AI 自动模拟。
- `pnpm e2e`：跑 Playwright 关键路径。
- `pnpm build`：构建静态资源。
- `pnpm verify`：顺序执行 `lint`、`typecheck`、`test`、`simulate:1000`、`build`。

后端命令在 `server/` 固定：

```bash
python3 -m venv .venv
. .venv/bin/activate
pip install -r requirements.txt
pytest -q
python app.py --init-db
uvicorn app:app --host 127.0.0.1 --port 18793
```

部署前本地必须跑：

```bash
pnpm verify
cd server && . .venv/bin/activate && pytest -q
```

### 17.4 测试金字塔

第一版按四层测试组织：

| 层级 | 目标 | 工具 | 运行频率 |
| --- | --- | --- | --- |
| 单元测试 | 牌型、比较、计分、AI 小函数 | Vitest / pytest | 每次改动 |
| 集成测试 | 状态机、API、SQLite 事务、幂等结算 | Vitest / pytest | 每个任务完成 |
| 模拟测试 | AI 自动对局、死循环、非法牌、倍率上限 | Vitest 脚本 | 合并前和部署前 |
| E2E 测试 | 登录、开局、结算、管理员调豆 | Playwright | 关键页面完成后和部署前 |

测试比例目标：

- 规则和计分：大量单测，少量集成。
- AI：单测 + 模拟局。
- API：pytest 集成测试为主，每个测试使用独立临时 SQLite。
- UI：少量高价值 E2E，不追求所有视觉细节自动化。

### 17.5 覆盖率目标

覆盖率不是唯一指标，但第一版设置最低门槛：

| 模块 | 行覆盖率 | 分支覆盖率 | 说明 |
| --- | ---: | ---: | --- |
| `src/game/` | 95% | 90% | 牌型、比较、状态机必须高覆盖 |
| `src/ai/` | 85% | 75% | 覆盖关键决策和边界 |
| `src/api/` | 80% | 70% | 覆盖请求封装和错误处理 |
| `server/` | 90% | 85% | 认证、调豆、结算、幂等必须覆盖 |
| UI 组件 | 60% | 50% | 主要依赖 E2E 验证用户路径 |

低于门槛不能部署，除非对应模块还未进入实现范围。

### 17.6 规则测试清单

牌型识别必须覆盖：

- 单张、对子、三张。
- 三带一、三带二。
- 顺子最短 5 张、较长顺子。
- 顺子包含 2 时非法。
- 顺子包含王时非法。
- 连对最短 3 对、较长连对。
- 连对包含 2 时非法。
- 飞机不带、飞机带单、飞机带对。
- 炸弹。
- 王炸。
- 四带二、四带两对。
- 张数不匹配的非法牌型。
- 重复牌 ID 的非法输入。

牌型比较必须覆盖：

- 同牌型更大可压。
- 同牌型更小不可压。
- 不同普通牌型不可压。
- 不同长度顺子不可压。
- 炸弹压普通牌。
- 小炸弹不能压大炸弹。
- 王炸压炸弹。
- 王炸不能被任何牌压。
- 首出时任意合法牌型可出。

状态机必须覆盖：

- 未创建牌局 ID 不能发牌。
- 三家不叫地主重新发牌。
- 抢地主次数正确累计。
- 地主拿到底牌后手牌为 20 张。
- 加倍阶段未完成不能出牌。
- 首出不能不要。
- 两家不要后出牌权回到上一位出牌者。
- 任一玩家手牌为 0 立即进入结算。

### 17.7 计分测试清单

计分必须使用表格化用例：

| 场景 | 身份 | 胜负 | 抢地主 | 加倍 | 炸弹/王炸 | 春天 | 期望 |
| --- | --- | --- | ---: | --- | ---: | --- | ---: |
| 普通地主胜 | 地主 | 胜 | 0 | 1,1,1 | 0 | 无 | +200 |
| 普通农民胜 | 农民 | 胜 | 0 | 1,1,1 | 0 | 无 | +100 |
| 地主加倍胜 | 地主 | 胜 | 0 | 2,1,1 | 0 | 无 | +400 |
| 农民超级加倍胜 | 农民 | 胜 | 1 | 1,4,1 | 0 | 无 | +800 |
| 炸弹翻倍 | 地主 | 胜 | 0 | 1,1,1 | 1 | 无 | +400 |
| 春天翻倍 | 地主 | 胜 | 0 | 1,1,1 | 0 | 春天 | +400 |
| 倍率封顶 | 地主 | 负 | 1 | 4,4,4 | 3 | 春天 | -204800 理论扣除 |
| 余额不足 | 地主 | 负 | 1 | 4,4,4 | 3 | 春天 | 实际扣到 0 |

每个用例必须断言：

- 原始倍率。
- 封顶倍率。
- 理论变化。
- 实际变化。
- 结算前余额。
- 结算后余额。

### 17.8 API 测试规则

后端 pytest 使用临时数据库：

- 每个测试创建独立 SQLite 文件。
- 每个测试初始化 schema 和必要用户。
- 测试结束删除临时数据库。
- 禁止测试共享全局数据库状态。

认证测试：

- 正确用户名密码登录成功。
- 错误密码登录失败。
- 禁用用户登录失败。
- 过期 token 访问失败。
- 普通用户访问管理员接口返回 403。

结算测试：

- 合法结算写入 `game_records`。
- 合法结算写入 `bean_transactions`。
- 同一 `game_id` 重复结算返回 409。
- `capped_multiplier > 1024` 返回 422。
- `actual_delta` 与服务端重算不一致返回 422。
- 余额不足时只扣到 0。
- 禁用用户不能结算。

管理员测试：

- 创建用户校验用户名唯一。
- 调豆必须有原因。
- 调豆后余额不能小于 0。
- 重置密码后旧密码不能登录。
- 禁用用户后现有会话失效。

### 17.9 E2E 测试规则

Playwright 只覆盖高价值路径，避免低效脆弱测试：

桌面路径：

1. 打开 `/doudizhu/`。
2. 使用普通用户登录。
3. 进入首页，看到余额。
4. 开始游戏。
5. 完成抢地主和加倍阶段。
6. 玩家至少出一次牌或不要一次。
7. 使用测试模式强制结束牌局。
8. 结算弹窗显示余额变化。
9. 最近牌局出现记录。

管理员路径：

1. 管理员登录。
2. 进入 `/doudizhu/admin`。
3. 创建测试用户。
4. 给测试用户增加欢乐豆。
5. 查看流水。
6. 禁用测试用户。

移动横屏路径是首版必跑路径：

1. 667x375 横屏尺寸打开游戏。
2. 登录。
3. 开局。
4. 选择多张手牌。
5. 点击提示和出牌按钮。
6. 确认按钮没有被手牌遮挡。
7. 932x430 横屏尺寸重复开局到出牌。
8. 740x390 横屏尺寸打开结算弹窗并点击“再来一局”。
9. 390x740 竖屏尺寸不显示旋转提示，仍直接展示应用本身。

E2E 稳定性规则：

- 测试数据通过 API 初始化，不靠手工准备。
- 不依赖真实随机牌局走到自然结束。
- 测试模式允许固定牌堆和快速结算。
- 不用截图像素比对作为主要断言。
- 控制台出现 `error` 时测试失败。

### 17.10 模拟局与随机测试

模拟局目标是发现死循环、非法牌和状态泄漏：

- 每次部署前运行 1000 局。
- 每次大改 AI 或状态机后运行 10000 局。
- 每局使用可复现随机种子。
- 失败时输出 seed、回合历史、三家手牌快照、最后 10 步动作。

模拟局断言：

- 54 张牌不重复、不丢失。
- 每次出牌都能通过牌型校验。
- 每次跟牌都能压过上一手，或合法不要。
- 任意玩家手牌数不能为负数。
- 同一张牌不能被打出两次。
- 回合数超过 500 判定为失败。
- 每局必须进入 `RESULT`。
- 倍率不能超过 `1024`。

推荐命令：

```bash
pnpm simulate:1000 -- --seed daily
pnpm simulate:10000 -- --seed regression
```

### 17.11 测试模式

为了让 E2E 高效稳定，前端支持测试模式：

- 仅在 `import.meta.env.MODE === "test"` 或 `VITE_ENABLE_TEST_MODE=1` 时启用。
- 支持固定牌堆。
- 支持跳过 AI 动画延迟。
- 支持快速结算。
- 支持暴露稳定的 `data-testid`。

生产构建要求：

- `VITE_ENABLE_TEST_MODE` 默认为 `0`。
- 生产页面不显示测试按钮。
- 测试模式代码不能影响真实规则路径。

### 17.12 数据与夹具规则

测试夹具统一放置：

```text
tests/fixtures/
  hands.ts
  decks.ts
  gameStates.ts
server_tests/fixtures/
  users.py
  settlements.py
```

夹具命名规则：

- `straight_3_to_7`
- `invalid_straight_contains_2`
- `rocket_black_red_joker`
- `landlord_win_with_one_bomb`
- `duplicate_settlement_game`

禁止在测试中散落手写长数组。复杂手牌必须通过工厂函数创建：

```ts
cards("3S 3H 3C 4S 4H");
deckFromRanks("3 3 3 4 4 5 BJ RJ");
```

### 17.13 质量门禁

开发中门禁：

- 改规则：运行相关规则单测。
- 改 AI：运行 AI 单测和 1000 局模拟。
- 改 API：运行后端 pytest。
- 改 UI：运行对应 E2E 或手动验收用例。

提交前门禁：

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm simulate:1000
cd server && . .venv/bin/activate && pytest -q
pnpm build
```

部署前门禁：

```bash
pnpm verify
pnpm e2e
cd server && . .venv/bin/activate && pytest -q
ssh root@43.133.55.55 'systemctl status doudizhu-api --no-pager'
ssh root@43.133.55.55 'nginx -t'
```

任一门禁失败，不部署。

### 17.14 缺陷分级

P0 必须立即修：

- 欢乐豆重复加扣。
- 管理员越权或普通用户访问管理员接口。
- 密码明文泄漏。
- 牌局无法结束。
- 服务器部署后 `/doudizhu/` 无法访问。

P1 本轮必须修：

- 非法牌可以打出。
- AI 出非法牌。
- 倍率计算错误。
- 移动端无法出牌。
- 每日补豆规则错误。

P2 可排入下一轮：

- 动画不顺畅。
- AI 不够聪明但合法。
- 某些提示牌不是最优。
- 管理员列表筛选不方便。

P3 可记录：

- 视觉细节优化。
- 音效替换。
- 文案微调。

### 17.15 日志与调试要求

前端开发日志：

- 只在开发模式输出。
- 生产环境不输出完整手牌和 token。
- 生产环境捕获错误后显示简短提示。

后端日志：

- 记录登录失败次数，但不记录密码。
- 记录管理员调豆操作。
- 记录结算失败原因和 `game_id`。
- 不在日志中输出完整 token。

结算失败时，前端保留结算弹窗并允许重试。重复提交由 API 幂等保护。

### 17.16 性能与稳定性指标

内部小规模使用，指标保持简单：

- 首页首屏加载目标：普通宽带下 2 秒内。
- 单次 AI 决策目标：200ms 内，最大不超过 1000ms。
- 单局模拟平均耗时：本机 1000 局不超过 10 秒。
- API 登录、查询余额、结算接口：服务器本机 200ms 内。
- 静态资源总大小目标：首版不超过 10MB，背景音乐可懒加载。

超过指标时先优化素材体积和 AI 候选生成，不引入复杂缓存。

### 17.17 部署后冒烟测试

每次部署后执行：

```bash
curl -I http://43.133.55.55/doudizhu/
curl http://43.133.55.55/doudizhu/api/health
```

浏览器手工检查：

1. 登录页出现。
2. 普通用户能登录。
3. 首页余额正确。
4. 能开始游戏。
5. 能进入抢地主阶段。
6. 管理员后台能打开。
7. 静态资源没有 404。
8. 控制台没有明显错误。

服务器检查：

```bash
systemctl status doudizhu-api --no-pager
journalctl -u doudizhu-api -n 100 --no-pager
nginx -t
```

### 17.18 文档同步规则

以下变更必须同步更新本设计文档：

- 牌型规则变化。
- 倍率和欢乐豆公式变化。
- 数据库表字段变化。
- API 入参出参变化。
- 管理员权限变化。
- 部署路径或端口变化。
- 测试门禁变化。

不允许实现和文档长期不一致。实现中发现设计不合理时，先更新设计，再更新测试和代码。

## 18. 后续变更建议

第一版完成后，如果还想增强，可以按独立小版本增加：

- AI 难度选择。
- 排行榜。
- 更细的牌局统计。
- 语音播报。
- 更多桌面皮肤。
- 明牌玩法。
- 任务和成就。
- 连胜奖励。
- 春天动画增强。
