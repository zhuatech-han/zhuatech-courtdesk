[中文](README.md) | [English](README.en.md)

# CourtDesk · 知华体育场馆预订与约球系统

[知华科技（上海如静知华信息科技有限公司）](https://www.zhuatech.cn/) · v1.1.0 · Spring Boot 4、Vue 3、MySQL 8.4

球友按日期和运动项目找场次，选全场或半场，也可以发起约球。前台接电话时看到相同的可订区域，能代订、登记线下定金并扫码核销。

**源码公开，仅限非商业学习交流。商业授权或深度定制开发请联系知华科技**，微信 zhuatech / zhuatech2，邮箱 [han@zhuatech.cn](mailto:han@zhuatech.cn)。[使用手册](docs/operations.md) · [授权与联系](#授权与联系)

![全场与半场选择](docs/images/courts.png)

## 选场与预订

按日期和项目筛选。预订全场会同时锁定两侧，单订半场后另一侧仍可订。同一片的两侧一起选，按一次全场计费。单笔最多合订 6 片，有一处冲突就整单退回重选。

![场次与余量](docs/images/apply.png)

<img src="docs/images/mobile.png" width="224" alt="手机选场次"> <img src="docs/images/phone-courts.png" width="224" alt="手机选半场"> <img src="docs/images/form.png" width="224" alt="多片合订">

## 在线约球

线上订单确认后，预订人可以在开场前从已订人数中拿出空位招募球友。大厅展示场次、水平和剩余名额。集合码仅发起人和已加入的球友可见，入场码只给预订人。原订单取消后约球同步取消。

![约球大厅](docs/images/games.png)

<img src="docs/images/host.png" width="224" alt="发起约球"> <img src="docs/images/phone-games.png" width="224" alt="加入约球"> <img src="docs/images/invite.png" width="224" alt="复制约球邀请">

## 定金与入场

待审核订单占用场地。免定金订单通过后即发码，有定金的订单在管理员登记线下实收后发码，超时释放。开场前 30 分钟起可核销，离场后可评价一次。截图使用模拟数据。

<img src="docs/images/pending.png" width="224" alt="待审核"> <img src="docs/images/pass.png" width="224" alt="预订码"> <img src="docs/images/inside.png" width="224" alt="已到场"> <img src="docs/images/departed.png" width="224" alt="已离场">

![场务工作台](docs/images/desk.png)

![核对人数与场地](docs/images/verify.png)

## 场馆运营

按场次设置全场价、半场价、容量、器材加订、定金与约球局数上限。工作日、周末和手动指定的节假日可使用不同价格。可复制场次、分享预订二维码、暂停预订、封闭单侧场地或只允许前台代订。按日期汇总到场人数和净收定金，支持导出 CSV。

![场次管理](docs/images/manage.png)

![配置场次与价格](docs/images/editor.png)

![按区域封场](docs/images/reserve.png)

![登记线下定金](docs/images/payment.png)

![到场与定金统计](docs/images/stats.png)

![场馆设置](docs/images/site.png)

<details>
<summary>前台代订、限制名单、员工权限及审计截图</summary>

![场地评价](docs/images/rating.png)

#### 前台代订

![前台代订](docs/images/counter.png)

#### 限制名单

![限制名单](docs/images/blocks.png)

#### 员工登录

![员工登录](docs/images/login.png)

#### 员工账号

![员工账号](docs/images/accounts.png)

按姓名、账号或状态查找员工。查看详情、修改资料后，列表保留原筛选和页码。

![员工详情](docs/images/staff-detail.png)

![编辑员工](docs/images/staff-edit.png)

<img src="docs/images/staff-phone.png" width="224" alt="手机员工列表"> <img src="docs/images/staff-view.png" width="224" alt="手机详情"> <img src="docs/images/staff-form.png" width="224" alt="手机编辑">

#### 角色权限

![角色权限](docs/images/roles.png)

#### 新增角色

![新增角色](docs/images/permission.png)

#### 部门管理

![部门管理](docs/images/orgs.png)

#### 菜单管理

![菜单管理](docs/images/menus.png)

#### 审计日志

![审计日志](docs/images/audit.png)

</details>

## 安装与启动

需要 Node.js 24.19、Docker Compose v2、BuildKit，以及访问镜像仓库、Maven Central 和 npm 的网络。在项目根目录执行一次初始化。

```sh
node scripts/init-env.js
docker compose config --quiet
docker compose up -d --build --wait --wait-timeout 180
curl -fsS http://127.0.0.1:4343/api/health
```

健康检查返回 UP 后访问 [在线预订](http://127.0.0.1:4343/#apply)、[约球大厅](http://127.0.0.1:4343/#games)、[我的预订](http://127.0.0.1:4343/#mine)、[场务工作台](http://127.0.0.1:4343/#desk)、[限制名单](http://127.0.0.1:4343/#blocks) 或 [运营管理](http://127.0.0.1:4343/admin.html)。用 admin 和本机 `.env` 的 ADMIN_PASSWORD 登录工作台，首次登录后修改密码。已有库不会重置口令。

[配置模板](.env.example)列出 WEB_PORT、COOKIE_SECURE、管理员初始密码、数据库密码和 ENGINE_SECRET。首次启动自动初始化 zhuatech_courtdesk，含四个场务组、四个角色和七项菜单，初始场次和预订为空。请先进入[场次管理](http://127.0.0.1:4343/#manage)发布首个场次。

## 架构与目录

| 目录或文件 | 职责 |
| --- | --- |
| [frontend/src](frontend/src) · [public](public) | Vue 3、Vite、Wind 本地样式，预订人、员工和运营管理页面 |
| [backend](backend) | Java 21、Spring Boot 4、Spring Security、BCrypt、JPA 和 JDBC。锁定站点记录，场地、订单、报表及审计在同一事务提交 |
| [entries.js](entries.js) · [engine.js](engine.js) | Node.js 24 内部规则服务，校验全场与半场占用、约球名额、场地费与定金、审核权限、一次性预订码和预订人身份范围。页面每 6 秒更新 |
| [数据库迁移](backend/src/main/resources/db/migration) | Flyway V1–V4 建立组织账号、场馆、预订记录、审计、出入约束、场次和场区联合主键和索引 |
| [compose.yaml](compose.yaml) · [scripts](scripts) | Nginx 反向代理、后端、内部规则服务、MySQL。随机配置、备份及新库恢复 |

## 验证与部署

在独立空库运行 [测试](test)，会创建模拟订单和员工。前端格式、ESLint、构建和后端测试由 Docker 构建执行。验收输出在本机 review/enterprise 下。

```sh
npm ci --ignore-scripts
npm run verify
npx playwright install chromium
WEB_PORT=15642 node scripts/init-env.js .env.qa
docker compose -p courtdeskqa --env-file .env.qa up -d --build --wait --wait-timeout 180
CHANNEL=chromium QUEUE_TEST_ENV=.env.qa npm run test:enterprise
CHANNEL=chromium QUEUE_TEST_ENV=.env.qa node test/console.js
docker compose -p courtdeskqa --env-file .env.qa stop
```

- 对外部署前配置同源 HTTPS 并启用 COOKIE_SECURE，隔离数据库和内部服务。升级前执行 `npm run backup`，在新库按[运维手册](docs/operations.md)恢复校验。启动失败查看 `docker compose ps` 和 `docker compose logs --tail=80 backend`。
- 预订人身份依赖原浏览器 30 天 Cookie，整单到场和离场。预订码及自报手机号无法证明本人身份，到场须另行核对。历史记录随场馆快照增长，需评估容量、保留期限和访问控制。禁止提交私有配置、客户资料或备份。
- 单站点学习版，按场务组授权审核。未接入在线支付、微信或短信通知、实名或人脸核验、收银系统和跨站点同步。照片识码在浏览器本地完成。

## 授权与联系

[问题反馈](https://github.com/zhuatech-han/zhuatech-courtdesk/issues)请附版本、复现步骤和脱敏截图。贡献代码请附回归测试。安全问题请私下联系 [han@zhuatech.cn](mailto:han@zhuatech.cn)。

源码公开、非商业使用。软件按现状提供，使用条件及免责声明见 [LICENSE](LICENSE)，第三方版权与许可见 [Wind 资源说明](vendor/README.md)。界面设计流程参考 [unslop](https://github.com/heydamir/unslop)，Damir Sokolovsky（@heydamir），[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。

本项目由知华科技（上海如静知华信息科技有限公司）提供公开源码学习版本，主要用于个人学习、技术研究与非商业交流。未经书面授权不得商用。企业信息化建设、中小企业数字化转型、中小企业 AI 转型、私有化部署、软件外包、软件项目外包、软件实施、FDE 外包、OPC 技术支持及深度定制开发，请访问知华科技官网 <https://www.zhuatech.cn/>，或添加微信 zhuatech、zhuatech2 咨询。

**商业授权或深度定制开发请联系知华科技**

| 微信 zhuatech | 微信 zhuatech2 |
| --- | --- |
| <img src="public/brand/wechat-zhuatech.png" width="180" alt="微信 zhuatech"> | <img src="public/brand/wechat-zhuatech2.png" width="180" alt="微信 zhuatech2"> |
