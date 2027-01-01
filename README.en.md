[中文](README.md) | [English](README.en.md)

# CourtDesk · Sports court bookings and pickup games

[ZhiHua Technology (Shanghai Rujing Zhihua Information Technology Co., Ltd.)](https://www.zhuatech.cn/) · v1.1.0 · Spring Boot 4, Vue 3 and MySQL 8.4

Players reserve courts and organize pickup games. The front desk shares the same availability, handles phone bookings, records offline deposits and checks groups in.

**Source available for non-commercial study.** For licensing and customization contact [han@zhuatech.cn](mailto:han@zhuatech.cn) or [jack@zhuatech.cn](mailto:jack@zhuatech.cn). WhatsApp [+86 17521234993](https://wa.me/8617521234993).

![Full and half courts](docs/images/courts.png)

## Reserve a court

Choose a date and a sport. A full court blocks both halves. Selecting both halves of one court charges the full rate once. You can book up to six courts per session. If any zone becomes unavailable, the entire request fails without tying up other courts.

![Sessions](docs/images/apply.png)

<img src="docs/images/mobile.png" width="224" alt="Browse sessions"> <img src="docs/images/phone-courts.png" width="224" alt="Choose a side"> <img src="docs/images/form.png" width="224" alt="Group booking">

## Find players

Before the start, a confirmed online booker can offer spare places within the booked group. Each participant gets a meeting code. Only the booker receives the entry pass. Public listings omit names, phone numbers and codes. The order owner may cancel the booking, which also closes the game.

![Pickup games](docs/images/games.png)

<img src="docs/images/host.png" width="224" alt="Host a game"> <img src="docs/images/phone-games.png" width="224" alt="Join a game"> <img src="docs/images/invite.png" width="224" alt="Share time and location">

## Deposits and admission

Pending orders hold the selected zones. Approval issues a pass immediately for orders without deposits. Otherwise staff record receipt before the deadline or the system releases the courts. Scan from 30 minutes before play. Web customers can rate the venue once after leaving. All screenshots show simulated bookings.

<img src="docs/images/pending.png" width="224" alt="Pending"> <img src="docs/images/pass.png" width="224" alt="Pass"> <img src="docs/images/inside.png" width="224" alt="Checked in"> <img src="docs/images/departed.png" width="224" alt="Checked out">

![Staff desk](docs/images/desk.png)

![Verify the booking](docs/images/verify.png)

## Operations

Set weekday, weekend and manual holiday rates per session. Configure full and half prices, court capacities, equipment rentals, offline deposits, game limits and staff-only sessions. Each zone can be closed separately. Staff can duplicate a session, pause sales, share a booking QR code and export aggregate CSV reports.

![Sessions and access](docs/images/manage.png)

![Configure the session](docs/images/editor.png)

![Close a court or side](docs/images/reserve.png)

![Record a deposit](docs/images/payment.png)

![Attendance and deposits](docs/images/stats.png)

![Venue settings](docs/images/site.png)

<details>
<summary>Front desk, restricted numbers, staff access and audit screenshots</summary>

![Guest feedback](docs/images/rating.png)

#### Front desk booking

![Front desk booking](docs/images/counter.png)

#### Restricted numbers

![Restricted numbers](docs/images/blocks.png)

#### Sign-in

![Sign-in](docs/images/login.png)

#### Staff accounts

![Staff accounts](docs/images/accounts.png)

Search by name or account and filter by status. View or edit an employee without losing your place in the list.

![Employee details](docs/images/staff-detail.png)

![Edit employee](docs/images/staff-edit.png)

<img src="docs/images/staff-phone.png" width="224" alt="Staff list"> <img src="docs/images/staff-view.png" width="224" alt="Details"> <img src="docs/images/staff-form.png" width="224" alt="Edit">

#### Roles

![Roles](docs/images/roles.png)

#### Create a role

![Create a role](docs/images/permission.png)

#### Departments

![Departments](docs/images/orgs.png)

#### Menu settings

![Menu settings](docs/images/menus.png)

#### Audit log

![Audit log](docs/images/audit.png)

</details>

## Installation

Use Node.js 24.19, Docker Compose v2 and BuildKit. Allow access to npm, Maven Central and container registries. Run from the repository root on a fresh installation.

```sh
node scripts/init-env.js
docker compose config --quiet
docker compose up -d --build --wait --wait-timeout 180
curl -fsS http://127.0.0.1:4343/api/health
```

After the health check returns UP, open the [court sessions](http://127.0.0.1:4343/#apply), [pickup games](http://127.0.0.1:4343/#games), [my reservations](http://127.0.0.1:4343/#mine), [staff desk](http://127.0.0.1:4343/#desk), [restricted numbers](http://127.0.0.1:4343/#blocks) or [console](http://127.0.0.1:4343/admin.html). Sign in as admin using ADMIN_PASSWORD in the local `.env` and change it. Existing accounts retain their passwords.

[Configuration](.env.example) covers WEB_PORT, COOKIE_SECURE, initial admin and MySQL passwords and ENGINE_SECRET. First startup provisions zhuatech_courtdesk with four sports teams, four roles, seven menus and no court sessions or orders. Publish your first session from [court sessions](http://127.0.0.1:4343/#manage) after signing in.

## Architecture and directory

| Module | Purpose |
| --- | --- |
| [frontend/src](frontend/src) and [public](public) | Vue 3, Vite and local Wind assets for participants, staff and administrators |
| [backend](backend) | Java 21, Spring Boot 4, Spring Security, BCrypt, JPA and JDBC. A site lock serializes writes to entries, reporting rows and audit records within a transaction |
| [entries.js](entries.js) and [engine.js](engine.js) | Internal Node.js 24 service for court allocation and pickup games, pricing, approvals, single-use passes and participant isolation. The UI polls every six seconds |
| [Database migrations](backend/src/main/resources/db/migration) | Flyway V1–V4 create the directory, site snapshot, entries, audit records, attendance constraints, zone keys and indexes |
| [compose.yaml](compose.yaml) and [scripts](scripts) | Nginx, API, rules service and MySQL. Secret generation, backup and restore |

## Verification and deployment

Use an isolated empty database for [tests](test). They create staff accounts and sample entries. Docker builds check Vue formatting, lint, compilation and backend tests. Screenshots are saved locally under review/enterprise.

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

- Use same-origin HTTPS with COOKIE_SECURE enabled and isolate internal services. Check `docker compose ps` and `docker compose logs --tail=80 backend` if startup fails. Run `npm run backup` before upgrades. Start MySQL alone in a fresh project and run `node scripts/database.js restore-new FILE.sql` with the matching checksum. Verify before switching over. See the [operations guide in Chinese](docs/operations.md).
- Access to personal bookings depends on a 30-day cookie in the original browser. Each group uses one pass for joint entry and exit. Verify identity at the desk. Possession of a pass or phone number does not establish identity.
- Single-site learning edition. Includes web-based reviews and local QR decoding. No online payments, SMS or WeChat notifications, ID or face verification, POS integration or multi-site synchronization. Review permissions are assigned by team. The snapshot grows with history. Restrict access, define retention rules and keep configuration and backups private.

## Support and terms

Include versions, steps and sanitized screenshots in [issues](https://github.com/zhuatech-han/zhuatech-courtdesk/issues). Include regression tests with contributions. Report security concerns privately to [han@zhuatech.cn](mailto:han@zhuatech.cn).

The source is available for personal study, technical research and non-commercial exchange. Commercial use, enterprise deployment and custom development require prior written authorization. Provided as is without warranty under the [ZhuaTech Non-Commercial Source License](LICENSE). [Third-party terms](vendor/README.md) remain in effect. Design process adapted from [unslop](https://github.com/heydamir/unslop) by Damir Sokolovsky (@heydamir), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
