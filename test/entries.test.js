/* 知华科技（上海如静知华信息科技有限公司） · https://www.zhuatech.cn/ · 商业授权微信 zhuatech / zhuatech2 */
import assert from 'node:assert/strict'
import test from 'node:test'
import { randomBytes } from 'node:crypto'
import { initial, change, snapshot, advance } from '../entries.js'
import { loadSite, validateSite } from '../config.js'
const at = Date.parse('2026-10-02T23:30:00+08:00')
const event = {
  title: '双打练习',
  service: 'A',
  venue: '一楼',
  hold: 15,
  intro: '球馆夜场',
  start: at,
  end: at + 7200000,
  open: at - 60000,
  close: at + 3600000,
  prices: [12000, 15000, 18000],
  courts: Array.from({ length: 16 }, (_, i) => ({
    name: '球场' + (i + 1),
    places: 6,
  })),
  limit: 2,
  deposit: 0,
  mode: 'auto',
}
function setup(opts = {}) {
  const q = initial(),
    site = loadSite()
  const write = (op, data = {}, role = 'admin', now = at, owner = 'mine') =>
    change(q, { ...data, op }, owner, site, role, now, 'tester')
  const read = (owner = 'mine', role = 'guest') =>
    snapshot(q, owner, role, site, at)
  const apply = (n = 1, extra = {}) => {
    write(
      'apply',
      {
        name: '陈',
        phone: '1380000000' + n,
        agree: true,
        size: 4,
        zoneIds: [1],
        eventId: 'E0001',
        eventVersion: 1,
        siteVersion: 1,
        request: randomBytes(16).toString('hex'),
        ...extra,
      },
      'guest',
    )
    return q.entries[0]
  }
  write('publish', { ...event, ...opts })
  return { q, write, read, apply, e: q.events[0] }
}
const ref = (t) => ({ id: t.id, version: t.version })
for (const [name, patch] of Object.entries({
  空主题: { title: ' ' },
  错误日期: { close: at },
  负金额: { deposit: -1 },
  小数分: { deposit: 0.01 },
  未知分组: { service: 'Z' },
  超限: { limit: 7 },
  空场地: { venue: '' },
  非法审核: { mode: 'bad' },
  无场地: { courts: [] },
  重复场地: {
    courts: [
      { name: '西厅', places: 2 },
      { name: '西 厅', places: 6 },
    ],
  },
  非法容量: { courts: [{ name: '西厅', places: 2.5 }], limit: 1 },
  错误价格: { prices: [1, -1, 1] },
  保留超时: { hold: 181 },
  非法加订: { extras: [{ name: '球拍', price: -1 }] },
  非法模式: { internal: 1 },
  开始晚于结束: { start: at + 7200001 },
}))
  test(name, () => assert.throws(() => setup(patch)))
for (const [name, patch] of Object.entries({
  未授权: { agree: false },
  无效手机: { phone: '123' },
  无效姓名: { name: '' },
  人数超限: { size: 7 },
  无人数: { size: 0 },
  小数人数: { size: 3.5 },
  人数不足: { size: 1, zoneIds: [1, 2] },
  错误加订: { quantities: [1] },
  备注过长: { remark: '字'.repeat(101) },
  未选场地: { zoneIds: [] },
  重复场地: { zoneIds: [1, 1] },
  无效场地: { zoneIds: [0] },
  越界: { zoneIds: [17] },
  小数场地: { zoneIds: [2.5] },
  非数字: { zoneIds: ['2'] },
  超限预订: { zoneIds: [1, 2, 3] },
  场次版本过期: { eventVersion: 0 },
  设置过期: { siteVersion: 0 },
  场次不存在: { eventId: 'E9999' },
}))
  test(name, () => assert.throws(() => setup().apply(1, patch)))
test('去重与隔离', () => {
  const { apply, read, write } = setup(),
    t = apply()
  assert.throws(() => apply())
  assert.equal(read('else').entries.length, 0)
  assert.equal(read(null, 'gate').entries[0].pass, undefined)
  assert.equal(read().entries[0].owner, undefined)
  assert.throws(() => write('cancel', ref(t), 'guest', at, 'else'))
})

test('同馆时间重叠', () => {
  const { write } = setup()
  assert.throws(() => write('publish', event))
  assert.throws(() => write('publish', { ...event, venue: ' 一楼 ' }))
  write('publish', { ...event, start: event.end, end: event.end + 3600000 })
})
test('不同场馆区域同场号', () => {
  const { write, apply } = setup()
  write('publish', { ...event, venue: '二楼' })
  apply()
  assert(apply(1, { eventId: 'E0002' }).pass)
})
test('同手机号单场一笔有效订单', () => {
  const { apply } = setup()
  apply()
  assert.throws(() => apply(1, { zoneIds: [2] }))
})
test('封场禁售与撤销', () => {
  const { write, e, apply, read } = setup()
  write('reserve', { ...ref(e), reserved: [1] })
  assert.equal(read().events[0].left, 15)
  assert.throws(() => apply(2, { eventVersion: 2 }))
  write('reserve', { ...ref(e), reserved: [] })
  assert(apply(2, { eventVersion: 3 }).pass)
})
test('不能覆盖已售场地', () => {
  const { write, e, apply } = setup()
  apply()
  assert.throws(() => write('reserve', { ...ref(e), reserved: [1] }))
})
test('封场权限及版本', () => {
  const { e, write } = setup()
  const b = { ...ref(e), reserved: [5] }
  assert.throws(() => write('reserve', b, 'gate'))
  write('reserve', b)
  assert.throws(() => write('reserve', b))
})
test('原子校验避免部分占场地', () => {
  const { apply, read } = setup()
  apply()
  assert.throws(() => apply(2, { zoneIds: [2, 1] }))
  assert.equal(read().events[0].left, 15)
  assert(apply(2, { zoneIds: [2] }).pass)
})
test('多场地收定金，忽略客户端金额', () => {
  const { apply, write } = setup({ deposit: 20000 }),
    t = apply(1, { zoneIds: [16, 2], due: 1, net: 1 })
  assert.deepEqual(t.zoneIds, [2, 16])
  assert.equal(t.due, 20000)
  assert.equal(t.net, 0)
  assert(!t.pass)
  assert.throws(() => write('settle', ref(t), 'gate'))
  write('settle', ref(t))
  assert(t.pass)
  assert.equal(t.net, t.due)
  assert.throws(() => write('settle', ref(t)))
})
test('超时释放后可重订', () => {
  const { apply, write, q } = setup({ deposit: 100 })
  const t = apply()
  assert.equal(t.until, at + 900000)
  assert(!advance(q, t.until - 1))
  assert.throws(() => write('settle', ref(t), 'admin', t.until))
  assert(advance(q, t.until))
  assert.equal(t.status, 'expired')
  assert.equal(apply(2).status, 'held')
})
test('临近闭馆不延长付款', () => {
  const { apply } = setup({ deposit: 100, close: at + 60000, end: at + 90000 })
  assert.equal(apply().until, at + 90000)
})
test('取消后退定金防重', () => {
  const { apply, write } = setup({ deposit: 8800 }),
    t = apply()
  write('settle', ref(t))
  const pass = t.pass
  write('cancel', ref(t), 'guest')
  assert.throws(() => write('verify', { pass }))
  write('refund', ref(t))
  assert.equal(t.net, 0)
  assert.throws(() => write('refund', ref(t)))
  assert.equal(apply(2).status, 'held')
})
test('审核隔离与超时起算', () => {
  const { apply, write } = setup({ mode: 'team', deposit: 3000 }),
    t = apply()
  assert(!t.pass)
  assert.throws(() => write('approve', ref(t), 'B'))
  write('approve', ref(t), 'A', at + 1000)
  assert.equal(t.until, at + 901000)
  assert(!t.pass)
})
test('管理员审核驳回释放', () => {
  const { apply, write } = setup({ mode: 'admin' }),
    t = apply()
  assert.throws(() => write('approve', ref(t), 'A'))
  write('reject', { ...ref(t), reason: '资料不全' })
  assert.equal(apply(2).status, 'pending')
})
test('提前半小时到场，离场不重售', () => {
  const { apply, write } = setup({ start: at + 1800000 }),
    t = apply(),
    pass = t.pass
  assert.throws(() => write('verify', { pass }, 'gate', at - 1))
  assert.equal(write('verify', { pass }, 'gate'), t.code)
  write('enter', { ...ref(t), pass }, 'gate')
  assert.throws(() => write('verify', { pass }))
  write('leave', ref(t), 'gate', event.end)
  assert.throws(() => apply(2))
})
test('暂停不影响已确认预订', () => {
  const { e, apply, write } = setup(),
    t = apply()
  write('toggle', ref(e))
  assert.throws(() => apply(2, { zoneIds: [2], eventVersion: 2 }))
  assert.equal(write('verify', { pass: t.pass }), t.code)
})
test('限制名单撤销并保密', () => {
  const { apply, write, read } = setup(),
    t = apply()
  write('block', { phone: t.phone, reason: '内部记录' })
  assert(!t.pass)
  assert(!JSON.stringify(read()).includes('内部记录'))
  assert.throws(() => apply())
})
test('失效订单不得到场', () => {
  const { apply, q, write } = setup(),
    t = apply(),
    pass = t.pass
  advance(q, event.end)
  assert.throws(() => write('enter', { ...ref(t), pass }))
  assert(!t.pass)
})
test('重复组名', () => {
  const s = loadSite()
  s.services.B = s.services.A
  assert.throws(() => validateSite(s))
})
test('禁止非管理人员排期', () =>
  assert.throws(() => setup().write('publish', event, 'A')))

test('工作日每片场地计价并加订服务，忽略伪造金额', () => {
  const t = setup({ extras: [{ name: '球筒', price: 5600 }] }).apply(1, {
    size: 8,
    zoneIds: [1, 2],
    quantities: [2],
    quote: 1,
  })
  assert.equal(t.quote, 35200)
  assert.deepEqual(t.courts, ['球场1', '球场2'])
})
test('北京时间跨周末按开场日计价', () => {
  assert.equal(setup({ start: at + 1800000 }).apply().quote, 15000)
  assert.equal(
    setup({ start: at + 1800000, holiday: true }).apply().quote,
    18000,
  )
})
test('仅代订场次不对游客开放', () => {
  const { apply, read, write } = setup({ internal: true })
  assert.equal(read().events.length, 0)
  assert.throws(() => apply())
  assert.equal(read(null, 'gate').events.length, 1)
  write(
    'counter',
    {
      zoneIds: [1],
      size: 2,
      eventId: 'E0001',
      eventVersion: 1,
      siteVersion: 1,
      name: '周',
      phone: '13800000001',
      request: randomBytes(16).toString('hex'),
    },
    'gate',
  )
  assert.equal(read().entries.length, 0)
})
test('只能本人离场后评价一次', () => {
  const { apply, write } = setup(),
    t = apply(),
    rate = () => write('rate', { ...ref(t), stars: 5, note: '满意' }, 'guest')
  assert.throws(rate)
  write('enter', { ...ref(t), pass: t.pass }, 'gate')
  write('leave', ref(t), 'gate')
  assert.throws(() =>
    write('rate', { ...ref(t), stars: 2 }, 'guest', at, 'else'),
  )
  assert.throws(() => write('rate', { ...ref(t), stars: 6 }, 'guest'))
  rate()
  assert.equal(t.rating.stars, 5)
  assert.throws(rate)
})
test('按场次配置定金时限', () =>
  assert.equal(setup({ hold: 45, deposit: 200 }).apply().until, at + 2700000))
test('附加项目数量上限', () =>
  assert.throws(() =>
    setup({ extras: [{ name: '球筒', price: 1 }] }).apply(1, {
      quantities: [100],
    }),
  ))
const divided = { split: true, halfPrices: [6600, 8000, 9800] }
for (const [label, patch] of Object.entries({
  半场价超全场: { halfPrices: [12001, 8000, 8800] },
  分场未设价格: { halfPrices: [] },
  分场人数不足: { courts: [{ name: 'A', places: 1 }], limit: 1 },
  约球配额超限: { gameLimit: 25 },
  非布尔值: { split: 1 },
}))
  test(label, () => assert.throws(() => setup({ ...divided, ...patch })))
test('分场后可分别订两侧，全场冲突不占另一边', () => {
  const { apply, read } = setup(divided)
  const a = apply(1, { zoneIds: [1], size: 3 })
  assert.equal(a.price, 6600)
  assert.throws(() => apply(2, { zoneIds: [1, 2] }))
  assert.equal(read().events[0].left, 31)
  assert.equal(apply(2, { zoneIds: [2], size: 2 }).courts[0], '球场1 B 半场')
})
test('合并两侧按整场计费，整场阻止半场重订', () => {
  const { apply } = setup(divided)
  const t = apply(1, { zoneIds: [2, 1, 4], size: 9 })
  assert.equal(t.quote, 18600)
  assert.deepEqual(t.courts, ['球场1 全场', '球场2 B 半场'])
  assert.throws(() => apply(2, { zoneIds: [2], size: 1 }))
})
test('多半场也计入场地数限制', () =>
  assert.throws(() => setup(divided).apply(1, { zoneIds: [1, 3, 5] })))
test('半场容量单独校验', () =>
  assert.throws(() => setup(divided).apply(1, { size: 4 })))
test('封场仅封一侧', () => {
  const { write, apply, e } = setup(divided)
  write('reserve', { ...ref(e), reserved: [1] })
  assert.throws(() => apply(1, { zoneIds: [1, 2], eventVersion: 2 }))
  assert.equal(apply(1, { zoneIds: [2], eventVersion: 2, size: 1 }).quote, 6600)
})
function pickup(opts = {}) {
  const ctx = setup({ gameLimit: 1, start: at + 1200000, ...opts })
  const t = ctx.apply()
  const host = (patch = {}, who = 'mine') =>
    ctx.write(
      'host',
      { ...ref(t), seats: 1, level: '入门', ...patch },
      'guest',
      at,
      who,
    )
  const act = (op = 'join', who = 'other', now = at) =>
    ctx.write(op, { gameId: t.game.id }, 'guest', now, who)
  return { ...ctx, host, act, t }
}
test('约球人数必须给发起人留一个位置', () =>
  assert.throws(() => pickup().host({ seats: 4 })))
test('不可代发约球', () => assert.throws(() => pickup().host({}, 'other')))
test('待付定金不可发起', () =>
  assert.throws(() => pickup({ deposit: 200 }).host()))
test('可关闭约球', () => assert.throws(() => pickup({ gameLimit: 0 }).host()))
test('仅公开名额与场次，集合码只对球友可见', () => {
  const { read, t, host, act } = pickup()
  host()
  act()
  const publicState = JSON.stringify(read('new'))
  for (const v of [t.pass, t.phone, t.game.meet, t.id])
    assert(!publicState.includes(v))
  assert(!read().entries[0].game)
  assert.equal(read('other').games[0].meet, t.game.meet)
  assert(!read('other').entries.length)
})
test('加入、退出、撤下与过期', () => {
  const { act, host, read, t } = pickup()
  host()
  assert.throws(() => act('join', 'mine'))
  act()
  assert.throws(() => act('join', 'third'))
  assert.throws(() => act('withdraw', 'mine'))
  assert.throws(() => act('quit', 'other', t.start))
  act('quit')
  act('withdraw', 'mine')
  assert.equal(read().games.length, 0)
})
test('约球上限与订单取消联动', () => {
  const { act, host, read, t, apply, write } = pickup()
  host()
  act()
  const other = apply(2, { zoneIds: [2] })
  const start = () =>
    write('host', { ...ref(other), seats: 1, level: '不限' }, 'guest')
  assert.throws(start)
  write('cancel', ref(t), 'guest')
  assert(!read('other').games[0].active)
  assert(!read('other').games[0].meet)
  assert(!read('new').games.length)
  start()
})
test('同浏览器不能重复参加，暂停时仍可退出', () => {
  const { act, host, e, write } = pickup()
  host({ seats: 2 })
  act()
  assert.throws(() => act())
  write('toggle', ref(e))
  assert.throws(() => act('join', 'third'))
  act('quit')
})
