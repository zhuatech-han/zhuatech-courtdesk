/* 知华科技（上海如静知华信息科技有限公司） · https://www.zhuatech.cn/ · 商业授权微信 zhuatech / zhuatech2 */
import jsQR from 'jsqr'
import { PNG } from 'pngjs'
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { readFileSync, mkdirSync } from 'node:fs'
import { randomBytes } from 'node:crypto'
import { parseEnv } from 'node:util'
const dir = 'review/enterprise'
mkdirSync(dir, { recursive: true })
if (!process.env.QUEUE_TEST_ENV)
  throw Error('请指定专用测试卷对应的 QUEUE_TEST_ENV')
const conf = parseEnv(readFileSync(process.env.QUEUE_TEST_ENV, 'utf8'))
const base = 'http://127.0.0.1:' + Number(conf.WEB_PORT)
const b = await chromium.launch({ channel: process.env.CHANNEL || 'msedge' })
const errors = []
let checks = 0
try {
  const page = async (hash, width = 1366) => {
    const p = await b.newPage({
      viewport: { width, height: 850 },
      locale: 'zh-CN',
      timezoneId: 'Asia/Shanghai',
      reducedMotion: 'reduce',
    })
    p.on('pageerror', (e) => errors.push(e.message))
    p.setDefaultTimeout(8500)
    await p.goto(base + '/' + hash)
    return p
  }
  const shot = async (p, name) => {
    await p.evaluate(() => document.fonts.ready)
    await p.mouse.move(1, 1)
    await p.screenshot({
      path: dir + '/' + name + '.png',
      fullPage: !(await p.locator('dialog[open]').count()),
    })
  }
  const api = async (p, path, data, status = 200) => {
    const r = data
      ? await p.request.post(base + '/api/' + path, {
          data,
          headers: { 'X-Queue': '1' },
        })
      : await p.request.get(base + '/api/' + path)
    assert.equal(
      r.status(),
      status,
      path + ' ' + (data?.op || '') + ' ' + r.status(),
    )
    checks++
    if (path.startsWith('export')) return r.text()
    return r.json()
  }
  const admin = await page('#desk'),
    guest = await page('#apply', 390),
    other = await page('#apply', 375),
    staff = await page('#desk', 1024)
  const state = (p) => api(p, 'state')
  const c = (p, op, extra = {}, status = 200) =>
    api(p, 'change', { op, ...extra }, status)
  const btn = (p, name) => p.getByRole('button', { name, exact: true })
  const fit = async (p, name) => {
    for (const width of [320, 390, 768, 1366]) {
      await p.setViewportSize({ width, height: 850 })
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        name + ' ' + width,
      )
    }
  }
  await admin.waitForSelector('.sign')
  await shot(admin, 'login')
  await admin.getByLabel('账号').fill('admin')
  await admin.getByLabel('密码').fill(conf.ADMIN_PASSWORD)
  await btn(admin, '登录').click()
  await admin.waitForSelector('.tools')
  const start = await state(admin)
  assert(start.admin)
  assert.equal(start.entries.length, 0, '请使用专用新库')
  assert.equal((await api(admin, 'health')).status, 'UP')
  await api(other, 'directory', null, 403)
  await api(other, 'audit', null, 403)
  await c(other, 'enter', {}, 403)
  const bad = await other.request.post(base + '/api/change', {
    data: { op: 'apply' },
  })
  assert.equal(bad.status(), 403)
  const id = randomBytes(3).toString('hex'),
    pwd = randomBytes(16).toString('hex'),
    user = 'entry' + id
  const edit = (data) => api(admin, 'directory', data)
  await edit({ kind: 'orgs', title: '场次运营部' })
  await edit({ kind: 'roles', title: '场地审核员', grants: ['desk'] })
  let dirData = await api(admin, 'directory')
  const role = dirData.roles.find((x) => x.title === '场地审核员').id,
    org = dirData.orgs.find((x) => x.title === '场次运营部').id
  const employee = {
    kind: 'accounts',
    key: user,
    title: '小林',
    enabled: true,
    desk: 'A',
    role,
    org,
  }
  await edit({ ...employee, password: pwd })
  await api(staff, 'login', { login: user, password: pwd })
  await api(staff, 'directory', null, 403)

  const modal = (p) => p.locator('dialog[open]')
  const confirm = async (p, name) => {
    await modal(p).getByRole('button', { name, exact: true }).click()
    await modal(p).waitFor({ state: 'hidden' })
  }
  const reload = async (p, selector = '.tools') => {
    await p.reload()
    await p.waitForSelector(selector)
  }
  const field = (p, label) => p.getByLabel(label, { exact: true })
  const record = (p, code) => p.locator('[data-code="' + code + '"]')
  const gate = await page('#desk', 1024)
  const guard = 'gate' + id
  await edit({
    ...employee,
    key: guard,
    title: '现场小周',
    password: pwd,
    role: dirData.roles.find((v) => v.title === '场务员').id,
  })
  await api(gate, 'login', { login: guard, password: pwd })
  await c(staff, 'enter', {}, 403)
  await c(gate, 'approve', {}, 403)
  await c(gate, 'block', {}, 403)

  await c(other, 'publish', {}, 403)
  const hour = 3600000,
    now = start.now
  const publish = (title, venue, intro, service, offset, extra = {}) =>
    c(admin, 'publish', {
      title,
      venue,
      intro,
      service,
      start: now + offset * hour,
      end: now + (offset + 3) * hour,
      open: now - hour,
      close: now + (offset + 2) * hour,
      limit: 4,
      courts: [
        ['01 号场', 6],
        ['02 号场', 8],
        ['03 号场', 10],
        ['04 号场', 12],
        ['05 号场', 14],
        ['06 号场', 18],
      ].map(([name, places]) => ({ name, places })),
      prices: [8000, 9600, 12000],
      mode: 'team',
      deposit: 0,
      hold: 20,
      ...extra,
    })
  await publish(
    '羽毛球双打',
    '一层羽毛球馆',
    '木地板场地，请穿浅底运动鞋。',
    'A',
    -0.25,
  )
  await publish(
    '篮球全场训练',
    '主馆',
    '支持多片连订，可加订计分台。',
    'B',
    24,
    { deposit: 15600, extras: [{ name: '计分台', price: 20000 }] },
  )
  await publish(
    '网球自由练习',
    '室外网球场',
    '硬地球场，雨天请先联系场务。',
    'C',
    48,
    {
      prices: [9800, 12800, 13800],
    },
  )
  await publish(
    '乒乓球团体练习',
    '三层乒乓球馆',
    '自带球拍，可在前台领取练习球。',
    'D',
    72,
    {
      mode: 'auto',
    },
  )
  await admin.goto(base + '/#manage')
  await btn(admin, '新建场次').click()
  await field(admin, '场次名称').fill('篮球晚场 · 自由组队')
  await field(admin, '场馆区域').fill('东馆篮球区')
  await field(admin, '场次说明').fill(
    '全场可分为 A、B 两侧。可租篮球与分队背心。',
  )
  const startDay = new Date(now + 28800000 + 86400000)
    .toISOString()
    .slice(0, 10)
  await field(admin, '场次开始').fill(startDay + 'T18:00')
  await field(admin, '场次结束').fill(startDay + 'T20:00')
  await field(admin, '截止预订').fill(startDay + 'T17:00')
  await shot(admin, 'editor')
  await fit(admin, 'editor')
  await btn(admin, '确认发布').click()
  await btn(admin, '新建场次').waitFor()
  await shot(admin, 'manage')
  await btn(admin, '预订二维码').first().click()
  const qr = PNG.sync.read(await modal(admin).locator('canvas').screenshot())
  assert.equal(
    jsQR(new Uint8ClampedArray(qr.data), qr.width, qr.height).data,
    base + '/#apply/E0005',
  )
  await btn(admin, '关闭').click()
  assert.equal((await state(admin)).events.length, 5)
  await btn(admin, '设置封场').first().click()
  for (const n of ['01 号场 A 半场', '04 号场 全场', '06 号场 B 半场'])
    await btn(admin, n).click()
  await shot(admin, 'reserve')
  await btn(admin, '保存封场').click()
  await admin.getByText('封场已更新', { exact: true }).waitFor()
  assert.equal((await state(admin)).events[0].left, 8)
  await admin.goto(base + '/#desk')
  await reload(guest, '.session')

  await fit(guest, '预订')
  assert.equal(
    await guest
      .locator('.session h2')
      .first()
      .evaluate((el) => getComputedStyle(el).color),
    'rgb(51, 51, 51)',
  )
  await shot(guest, 'apply')
  await guest.setViewportSize({ width: 390, height: 850 })
  await shot(guest, 'mobile')
  await guest.locator('a[href="#apply/E0005"]').click()
  assert(await btn(guest, '01 号场 A 半场').isDisabled())
  assert(await btn(guest, '01 号场 全场').isDisabled())
  await btn(guest, '01 号场 B 半场').click()
  await btn(guest, '02 号场 全场').click()
  assert.equal(
    await btn(guest, '02 号场 A 半场').getAttribute('aria-pressed'),
    'true',
  )
  await guest.locator('.players input').fill('16')
  await field(guest, '篮球租用数量').fill('2')
  const splitSession = (await state(guest)).events.find((e) => e.id === 'E0005')
  assert.equal(
    await guest.locator('.application strong').innerText(),
    '¥' + ((splitSession.price + splitSession.halfPrice) / 100 + 20).toFixed(2),
  )
  await guest.locator('.subtotal').click()
  await fit(guest, '场地状态')
  await shot(guest, 'courts')
  await guest.setViewportSize({ width: 390, height: 850 })
  await shot(guest, 'phone-courts')
  await guest.goto(base + '/#apply/E0001')
  await btn(guest, '01 号场 全场').waitFor()
  await guest.locator('.players input').fill('12')
  await btn(guest, '01 号场 全场').click()
  await btn(guest, '02 号场 全场').click()
  await field(guest, '预订备注').fill('请安排相邻的两片场地')
  await field(guest, '姓名').fill('林晓')
  await field(guest, '手机号').fill('13800000000')
  await guest.getByRole('checkbox').check()
  await shot(guest, 'form')
  await btn(guest, '确认预订').click()
  await guest.waitForSelector('.ticket')
  await shot(guest, 'pending')
  const t = (await state(guest)).entries[0]
  assert(t && t.size === 12 && t.courts.length === 2 && !t.pass && !t.owner)
  const ref = (v) => ({ id: v.id, version: v.version })
  assert(!(await state(gate)).entries.length)
  assert(!JSON.stringify(await state(other)).includes(t.phone))
  await c(other, 'cancel', ref(t), 409)
  const data = (phone, extra = {}) => ({
    siteVersion: start.site.version,
    eventId: 'E0002',
    eventVersion: 1,
    request: randomBytes(16).toString('hex'),
    name: '方宁',
    zoneIds: [1],
    size: 5,
    phone,
    agree: true,
    ...extra,
  })
  const second = (await c(other, 'apply', data('13900000000'))).entries[0]
  await c(staff, 'approve', ref(second), 409)
  assert.equal((await state(staff)).entries.length, 1)
  await reload(staff)
  await btn(staff, '通过').click()
  await confirm(staff, '确认通过')
  await c(admin, 'approve', ref(t), 409)
  assert(!(await state(staff)).entries[0].pass)
  await reload(guest, '.qr canvas')
  await shot(guest, 'pass')
  await btn(guest, '约球邀请').click()
  const card = await modal(guest).innerText()
  assert(
    card.includes('01 号场、02 号场') &&
      !card.includes(t.phone) &&
      !card.includes(t.name) &&
      !card.includes((await state(guest)).entries[0].pass),
  )
  await shot(guest, 'invite')
  await btn(guest, '关闭').click()
  const pass = (await state(guest)).entries[0].pass
  assert.match(pass, /^[A-F0-9]{12}$/)
  const image = await guest.locator('.qr canvas').screenshot()
  const png = PNG.sync.read(image)
  assert.equal(
    jsQR(new Uint8ClampedArray(png.data), png.width, png.height).data,
    pass,
  )
  assert(!JSON.stringify(await state(gate)).includes(pass))
  await c(gate, 'verify', { pass: 'FFFFFFFFFFFF' }, 409)
  await reload(gate)
  await gate
    .locator('input[type=file]')
    .setInputFiles({ name: 'scan.png', mimeType: 'image/png', buffer: image })
  await modal(gate).waitFor()
  await shot(gate, 'verify')
  assert((await modal(gate).innerText()).includes('01 号场、02 号场'))
  await confirm(gate, '确认到场')
  await c(gate, 'verify', { pass }, 409)
  await c(gate, 'enter', { ...ref(t), version: 2, pass }, 409)
  await reload(guest, '.ticket')
  await shot(guest, 'inside')
  assert(!(await state(guest)).entries[0].pass)
  await c(admin, 'reject', { ...ref(second), reason: '请核对预订资料' })

  await c(
    admin,
    'counter',
    data('13700000000', {
      eventId: 'E0003',
      name: '许航',
      company: '江湾俱乐部',
    }),
  )
  const offline = (await state(admin)).entries[0]
  await c(admin, 'approve', ref(offline))
  const pending = (
    await c(
      other,
      'apply',
      data('13600000000', { eventId: 'E0004', name: '周伟' }),
    )
  ).entries[0]
  const paid = (
    await c(
      other,
      'apply',
      data('13300000000', {
        name: '徐敏',
        zoneIds: [4, 5],
        size: 20,
        quantities: [1],
        due: 1,
        quote: 1,
      }),
    )
  ).entries[0]
  await c(admin, 'approve', ref(paid))
  const held = (await state(other)).entries[0]
  assert.equal(held.status, 'held')
  assert.equal(held.due, 15600)
  assert.equal(held.quote, held.price + 20000)
  assert(!held.pass)
  await c(gate, 'settle', ref(held), 403)
  await c(admin, 'reserve', { id: 'E0002', version: 1, reserved: [4] }, 409)
  await reload(admin)
  await record(admin, paid.code)
    .getByRole('button', { name: '登记定金' })
    .click()
  await modal(admin).waitFor()
  await shot(admin, 'payment')
  await confirm(admin, '确认登记定金')
  const settled = (await state(other)).entries[0]
  assert.equal(settled.net, 15600)
  await c(admin, 'settle', ref(settled), 409)
  await reload(admin)
  const counterLink = admin.getByRole('link', { name: '前台代订' })
  assert.equal(
    await counterLink.evaluate((el) => getComputedStyle(el).color),
    'rgb(255, 255, 255)',
  )
  await shot(admin, 'desk')
  await fit(admin, 'desk')
  await record(admin, t.code).getByRole('button', { name: '登记离场' }).click()
  await confirm(admin, '确认登记离场')
  const left = (await state(guest)).entries[0]
  assert(left.departed >= left.arrived && left.status === 'departed')
  await c(gate, 'leave', ref(left), 409)
  await reload(guest, '.ticket')
  await shot(guest, 'departed')
  await btn(guest, '场地评价').click()
  await field(guest, '场地体验').fill('场地相邻，双打轮换方便')
  await shot(guest, 'rating')
  await confirm(guest, '确认评价')
  const rated = (await state(guest)).entries[0]
  assert.equal(rated.rating.stars, 5)
  await c(guest, 'rate', { ...ref(rated), stars: 4 }, 409)
  await fit(guest, '凭证')
  await admin.getByRole('link', { name: '前台代订' }).click()
  await admin.locator('a[href="#counter/E0003"]').click()
  await admin.waitForSelector('.application')
  await btn(admin, '04 号场 全场').click()
  await shot(admin, 'counter')
  await c(
    gate,
    'counter',
    data('13400000099', { eventId: 'E0003', zoneIds: [1] }),
    409,
  )
  await admin.getByRole('link', { name: '限制名单' }).click()
  await btn(admin, '添加限制').click()
  await field(admin, '限制手机号').fill('13600000000')
  await field(admin, '内部原因').fill('重复提交，待现场核实')
  await confirm(admin, '确认限制预订')
  await admin.waitForSelector('.record')
  await shot(admin, 'blocks')
  const blocked = await state(other)
  assert.equal(
    blocked.entries.find((v) => v.id === pending.id).status,
    'revoked',
  )
  assert(
    !blocked.blocks.length && !JSON.stringify(blocked).includes('重复提交'),
  )
  await c(other, 'apply', data('13600000000'), 409)
  await btn(admin, '解除限制').click()
  await confirm(admin, '确认解除限制')

  await c(other, 'cancel', ref(settled))
  await c(admin, 'refund', { ...ref(settled), version: settled.version + 1 })
  await c(
    admin,
    'refund',
    { ...ref(settled), version: settled.version + 2 },
    409,
  )
  await publish('青训对抗赛', '西馆', '网球训练', 'C', 96, {
    limit: 2,
    gameLimit: 2,
    mode: 'auto',
  })
  const requests = [guest, gate].map((p, i) =>
    p.request.post(base + '/api/change', {
      headers: { 'X-Queue': '1' },
      data: {
        op: i ? 'counter' : 'apply',
        ...data('1350000000' + i, { eventId: 'E0006' }),
      },
    }),
  )
  assert.deepEqual(
    (await Promise.all(requests)).map((x) => x.status()).sort(),
    [200, 409],
  )
  const auto = (await state(admin)).entries[0]
  assert.equal(auto.status, 'approved')
  await c(
    other,
    'apply',
    data('13400000000', { eventId: 'E0006', zoneIds: [1, 2] }),
    409,
  )
  assert.deepEqual((await state(admin)).events[0].occupied, [1])
  await c(admin, 'revoke', { ...ref(auto), reason: '行程变更' })
  const again = (
    await c(other, 'apply', data('13400000000', { eventId: 'E0006' }))
  ).entries[0]
  assert(again.pass)
  await c(other, 'cancel', ref(again))
  const event = (await state(admin)).events[0]
  await c(admin, 'toggle', ref(event))
  await c(admin, 'reserve', { ...ref(event), reserved: [2] }, 409)
  await c(admin, 'reserve', { ...ref(event), version: 2, reserved: [2] })
  // Use a split court and separate visitor cookies to exercise physical and pickup capacity.
  const splitOrder = (phone, zoneIds) =>
    data(phone, {
      eventId: 'E0005',
      eventVersion: splitSession.version,
      zoneIds,
      size: 4,
      quantities: [0, 0],
    })
  const booking = (await c(other, 'apply', splitOrder('13100000001', [3])))
    .entries[0]
  assert.equal(booking.quote, splitSession.halfPrice)
  await c(gate, 'counter', splitOrder('13100000002', [3, 4]), 409)
  const opposite = (await c(gate, 'counter', splitOrder('13100000002', [4])))
    .entries[0]
  assert.equal(opposite.courts[0], '02 号场 B 半场')
  await c(admin, 'settle', ref(booking))
  await other.goto(base + '/#mine')
  await reload(other, '.ticket')
  await btn(other, '发起约球').click()
  await field(other, '招募人数').fill('2')
  await shot(other, 'host')
  await confirm(other, '确认发起约球')
  await other.waitForSelector('.game')
  const hostGame = (await state(other)).games[0]
  assert(hostGame.meet && hostGame.mine)
  await guest.goto(base + '/#games')
  await reload(guest, '.game')
  assert(!(await state(guest)).games[0].meet)
  await btn(guest, '加入约球').click()
  await confirm(guest, '确认加入约球')
  await btn(guest, '退出约球').waitFor()
  assert.equal((await state(guest)).games[0].meet, hostGame.meet)
  const practice = await c(
    staff,
    'apply',
    data('13100000004', { eventId: 'E0006', zoneIds: [3], eventVersion: 3 }),
    409,
  )
  assert(practice.error)
  await c(admin, 'toggle', { id: 'E0006', version: 3 })
  const extraGame = (
    await c(
      staff,
      'apply',
      data('13100000004', { eventId: 'E0006', zoneIds: [3], eventVersion: 4 }),
    )
  ).entries.find((t) => t.mine)
  await c(staff, 'host', { ...ref(extraGame), seats: 3, level: '进阶' })
  await reload(guest, '.game')
  assert.equal(await guest.locator('.game').count(), 2)
  await fit(guest, '约球大厅')
  await shot(guest, 'games')
  await guest.setViewportSize({ width: 390, height: 850 })
  await shot(guest, 'phone-games')
  const gameId = hostGame.id
  await c(guest, 'join', { gameId }, 409)
  const race = await Promise.all(
    [staff, gate].map((p) =>
      p.request.post(base + '/api/change', {
        headers: { 'X-Queue': '1' },
        data: { op: 'join', gameId },
      }),
    ),
  )
  assert.deepEqual(race.map((r) => r.status()).sort(), [200, 409])
  assert.equal((await state(other)).games[0].count, 2)
  await c(other, 'withdraw', { gameId }, 409)
  await btn(guest, '退出约球').click()
  await confirm(guest, '确认退出约球')
  assert(!(await state(guest)).games[0].meet)
  assert.equal((await state(other)).games[0].count, 1)
  assert(!JSON.stringify((await state(admin)).games).includes(booking.phone))
  await api(admin, 'site', { ...start.site, name: '江湾体育中心' })
  await api(admin, 'site', start.site, 409)
  const dates = '?from=' + t.day + '&to=' + t.day
  const rows = await api(admin, 'stats' + dates)
  assert(
    rows.some(
      (r) =>
        r.phase === 'departed' &&
        Number(r.arrivals) === 12 &&
        Number(r.departures) === 12,
    ),
  )
  const csv = await api(admin, 'export' + dates)
  assert(csv.includes('departed,1,12,12,0,12'))
  assert(!csv.includes(t.phone))
  await api(staff, 'stats' + dates, null, 403)

  await edit({ ...employee, existing: true, enabled: false })
  assert.equal((await api(staff, 'me')).login, 'guest')
  await admin.goto(base + '/admin.html')
  await admin.waitForSelector('.metrics')
  await shot(admin, 'stats')
  await fit(admin, 'stats')
  for (const code of ['accounts', 'roles', 'orgs', 'menus', 'site', 'audit']) {
    await admin.locator('[data-menu=' + code + ']').click()
    await admin.waitForSelector(
      code === 'site' ? '.settings' : 'table tbody tr td',
    )
    await admin.waitForSelector('[data-menu=' + code + '].active')
    if (
      ['stats', 'roles', 'site', 'accounts', 'audit', 'menus', 'orgs'].includes(
        code,
      )
    )
      await shot(admin, code)
    if (code === 'roles') {
      await btn(admin, '新增角色').click()
      await admin.waitForSelector('dialog[open]')
      await shot(admin, 'permission')
      await admin.keyboard.press('Escape')
    }
    await fit(admin, code)
  }

  await api(admin, 'logout', {})
  await api(admin, 'directory', null, 403)
  assert.deepEqual(errors, [])
  console.log(
    '通过',
    checks,
    '次接口状态核验，完成场次发布、全场与半场互斥、约球并发、加订、评价、封场、收退定金、审核、扫码、到场防重、离场、限制名单、并发、权限、导出及四档宽度验收',
  )
} finally {
  await b.close()
}
