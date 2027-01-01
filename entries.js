/* 知华科技（上海如静知华信息科技有限公司） · https://www.zhuatech.cn/ · 商业授权微信 zhuatech / zhuatech2 */
import { selection } from './frontend/src/court.js'
import { randomUUID, randomBytes } from 'node:crypto'
const date = (n) => new Date(n + 28800000).toISOString().slice(0, 10)
const valid = (v, m = '请检查填写内容') => {
  if (!v) throw Error(m)
}
const clean = (v, max, min = 1) => {
  valid(
    typeof v === 'string' &&
      v.trim().length >= min &&
      v.trim().length <= max &&
      !/[\x00-\x1f]/.test(v),
  )
  return v.trim()
}
function mobile(v) {
  valid(typeof v === 'string' && /^1[3-9]\d{9}$/.test(v), '请填写正确的手机号')
  return v
}

const live = (t) => ['held', 'pending', 'approved'].includes(t.status)
const occupies = (t) =>
  ['held', 'pending', 'approved', 'inside', 'departed'].includes(t.status)
const canGate = (r) => r === 'admin' || r === 'gate' || r.endsWith('+gate')
const team = (role, t) => role === 'admin' || role.split('+')[0] === t.service
const review = (role, t) =>
  role === 'admin' || (t.mode === 'team' && team(role, t))
const badge = () => randomBytes(6).toString('hex').toUpperCase()

export const initial = () => ({ seq: 0, events: [], entries: [], blocks: [] })
export function advance(q, now) {
  let changed = false
  for (const t of q.entries)
    if (live(t) && now >= (t.status === 'held' ? t.until : t.end)) {
      t.status = 'expired'
      if (t.until && !t.net) t.reason = '锁场超时，场地已释放'
      delete t.pass
      t.version++
      changed = true
    }
  return changed
}
const num = (n, max, min = 1) => Number.isSafeInteger(n) && n >= min && n <= max
const forEvent = (q, e) => q.entries.filter((t) => t.eventId === e.id)
const guests = (rows) => rows.reduce((n, t) => n + t.size, 0)

const open = (e, now) => !e.paused && e.open <= now && now < e.close
const taken = (rows) => rows.filter(occupies).flatMap((x) => x.zoneIds)
function issue(t, now, operator) {
  t.approver = operator
  t.reviewed = now
  if (t.due) {
    t.status = 'held'
    t.until = Math.min(t.end, now + t.hold * 60000)
  } else {
    t.status = 'approved'
    t.pass = badge()
  }
}
function publish(q, b, site, now) {
  const {
    service,
    start,
    end,
    open,
    close,
    courts,
    prices,
    split = false,
    halfPrices = [],
    gameLimit = 0,
    deposit,
    hold,
    extras = [],
    holiday = false,
    internal = false,
    limit,
    mode,
  } = b
  const venue = clean(b.venue, 60)
  valid(Object.hasOwn(site.services, service) && typeof service === 'string')
  valid(
    [open, close, start, end].every((n) => num(n, 253402214399999)) &&
      open < close &&
      close > now &&
      start < end &&
      close <= end &&
      start <= end - 60000,
    '请核对预订和场次起止时间',
  )
  valid(
    Array.isArray(courts) &&
      num(courts.length, 48) &&
      num(limit, Math.min(6, courts.length)),
    '请核对场地数量和单笔上限',
  )
  valid(
    typeof split === 'boolean' && num(gameLimit, 24, 0),
    '请核对分场与约球设置',
  )
  const inventory = courts.map((r) => {
    valid(
      num(r.places, 500, split ? 2 : 1),
      split
        ? '可分场的场地至少容纳 2 人，最多 500 人'
        : '场地容量须为 1–500 人',
    )
    return { name: clean(r.name, 18), places: r.places }
  })
  const unique = (arr) =>
    new Set(
      arr.map((x) => x.name.normalize('NFKC').toLowerCase().replace(/\s/g, '')),
    ).size === arr.length
  valid(unique(inventory), '场地名称重复')
  valid(
    typeof holiday === 'boolean' &&
      typeof internal === 'boolean' &&
      num(hold, 180) &&
      num(deposit, 99999999, 0) &&
      Array.isArray(prices) &&
      prices.length === 3 &&
      prices.every((x) => num(x, 999999, 0)),
    '请核对场地费、定金和保留时间',
  )
  valid(
    !split ||
      (Array.isArray(halfPrices) &&
        halfPrices.length === 3 &&
        halfPrices.every((v, i) => num(v, prices[i], 0))),
    '半场价格须在零与对应全场价格之间',
  )
  valid(Array.isArray(extras) && extras.length <= 12)
  const options = extras.map((x) => {
    valid(num(x.price, 9999999, 0))
    return { name: clean(x.name, 24), price: x.price }
  })
  valid(unique(options), '附加项目名称重复')
  const rate = holiday
    ? 2
    : [0, 6].includes(new Date(start + 28800000).getUTCDay())
      ? 1
      : 0
  valid(['auto', 'team', 'admin'].includes(mode))
  valid(
    !q.events.some(
      (x) =>
        x.venue.normalize('NFKC').toLowerCase().replace(/\s/g, '') ===
          venue.normalize('NFKC').toLowerCase().replace(/\s/g, '') &&
        x.start < end &&
        x.end > start,
    ),
    '该场馆区域已有重叠场次',
  )
  const id = 'E' + String(q.events.length + 1).padStart(4, '0')
  q.events.unshift({
    id,
    version: 1,
    title: clean(b.title, 48),
    venue,
    intro: clean(b.intro, 240),
    reserved: [],
    courts: inventory,
    split,
    halfPrices: split ? halfPrices.slice() : [],
    halfPrice: split ? halfPrices[rate] : 0,
    gameLimit: internal ? 0 : gameLimit,
    prices: prices.slice(),
    price: prices[rate],
    rate,
    holiday,
    internal,
    deposit,
    hold,
    extras: options,
    service,
    start,
    end,
    open,
    close,
    capacity: inventory.length * (split ? 2 : 1),
    limit,
    mode,
    paused: false,
  })
  return id
}
function identity(b, site, e) {
  const name = clean(b.name, 20),
    phone = mobile(b.phone)

  const list = b.zoneIds
  valid(
    Array.isArray(list) &&
      list.length &&
      list.length <= e.limit * (e.split ? 2 : 1) &&
      list.every((n) => num(n, e.capacity)) &&
      new Set(list).size === list.length,
    '请选择有效且不重复的场地',
  )
  const ids = list.slice().sort((a, b) => a - b)
  const size = b.size
  const { places, names, price } = selection(e, ids)
  valid(names.length <= e.limit, '超出单笔场地数')
  valid(
    num(size, Math.min(1000, places), names.length),
    '请按场地容量核对参与人数',
  )
  const quantities = b.quantities ?? e.extras.map(() => 0)
  valid(
    Array.isArray(quantities) &&
      quantities.length === e.extras.length &&
      quantities.every((n) => num(n, 99, 0)),
    '请核对加订数量',
  )
  const items = e.extras
    .map((x, i) => ({ ...x, qty: quantities[i] }))
    .filter((x) => x.qty)
  const quote = price + items.reduce((n, x) => n + x.price * x.qty, 0)
  return {
    name,
    phone,
    company: clean(b.company ?? '', 50, site.companyRequired ? 1 : 0),
    remark: clean(b.remark ?? '', 100, 0),
    zoneIds: ids,
    courts: names,
    size,
    items,
    quote,
    price,
    due: e.deposit,
    hold: e.hold,
  }
}
function lookup(q, b, now) {
  const pass = clean(b.pass, 12, 12).toUpperCase()
  const t = q.entries.find((v) => v.pass === pass && v.status === 'approved')
  valid(t && now < t.end, '预订码无效或已使用')
  valid(now >= t.start - 1800000, '开场前 30 分钟开始核销')
  valid(!q.blocks.some((x) => x.phone === t.phone), '已限制到场')
  return t
}
// A pickup game shares a confirmed booking. Only the booker holds the entry pass.
function visibleGame(t, now) {
  return t.game && ['approved', 'inside'].includes(t.status) && now < t.end
}
function participate(q, b, owner, now) {
  const t = q.entries.find((x) => x.game?.id === b.gameId && x.game)
  valid(
    owner &&
      t &&
      visibleGame(t, now) &&
      t.status === 'approved' &&
      now < t.start,
    '本场约球已结束',
  )
  const game = t.game
  const e = q.events.find((v) => v.id === t.eventId)
  const member = game.members.indexOf(owner)
  if (b.op === 'withdraw') {
    valid(owner === t.owner, '仅发起人可撤下约球')
    valid(!game.members.length, '已有球友加入，不能单独撤下')
    delete t.game
  } else if (b.op === 'quit') {
    valid(member !== -1, '未加入本场约球')
    game.members.splice(member, 1)
  } else {
    valid(
      !e.paused && !e.internal && t.owner !== owner && member === -1,
      '不可加入本场约球',
    )
    valid(game.members.length < game.seats, '名额已满')
    valid(
      !q.entries.some(
        (x) =>
          visibleGame(x, now) &&
          x.start < t.end &&
          x.end > t.start &&
          (x.owner === owner || x.game.members.includes(owner)),
      ),
      '已有同时段约球',
    )
    game.members.push(owner)
  }
  t.version++
  return t.code
}
function games(q, owner, now) {
  return q.entries
    .filter(
      (t) =>
        t.game &&
        now < t.end &&
        (visibleGame(t, now) ||
          t.game.members.includes(owner) ||
          t.owner === owner),
    )
    .map((t) => {
      const g = t.game
      const mine = !!owner && t.owner === owner
      const joined = g.members.includes(owner)
      const active = visibleGame(t, now)
      const waiting = active && now < t.start && t.status === 'approved'
      const paused = q.events.find((x) => x.id === t.eventId).paused
      return {
        id: g.id,
        venue: t.venue,
        courts: t.courts,
        title: t.title,
        day: t.day,
        start: t.start,
        end: t.end,
        level: g.level,
        seats: g.seats,
        count: g.members.length,
        mine,
        joined,
        active,
        waiting,
        paused,
        ...(active && (mine || joined) ? { meet: g.meet } : {}),
      }
    })
    .sort((a, b) => a.start - b.start)
}
// All writes run against an isolated snapshot under the Spring transaction's store lock.
export function change(q, b, owner, site, role, now, operator) {
  const { op } = b
  if (['join', 'quit', 'withdraw'].includes(op))
    return participate(q, b, owner, now)

  if (['publish', 'toggle', 'reserve', 'settle', 'refund'].includes(op))
    valid(role === 'admin', '需要管理员权限')
  if (op === 'publish') return publish(q, b, site, now)
  if (op === 'toggle' || op === 'reserve') {
    const e = q.events.find((x) => x.id === b.id)
    valid(e && e.version === b.version && now < e.close, '场次已更新或已截止')
    if (op === 'toggle') e.paused = !e.paused
    else {
      valid(
        Array.isArray(b.reserved) &&
          new Set(b.reserved).size === b.reserved.length &&
          b.reserved.every((n) => num(n, e.capacity)),
        '请核对封场',
      )
      const occupied = new Set(taken(forEvent(q, e)))
      valid(!b.reserved.some((n) => occupied.has(n)), '该场地已有预订')
      e.reserved = b.reserved.slice().sort((a, b) => a - b)
    }
    e.version++
    return e.id
  }
  if (op === 'block' || op === 'unblock') {
    valid(role === 'admin')
    if (op === 'unblock') {
      const index = q.blocks.findIndex((v) => v.id === b.id)
      valid(index >= 0, '记录已更新')
      return q.blocks.splice(index, 1)[0].id
    }
    const phone = mobile(b.phone)
    valid(!q.blocks.some((x) => x.phone === phone), '已在限制名单中')
    const block = {
      id: randomUUID(),
      phone,
      reason: clean(b.reason, 80),
      at: now,
      operator,
    }
    q.blocks.unshift(block)
    for (const t of q.entries)
      if (t.phone === phone && live(t)) {
        t.status = 'revoked'
        t.reason = '预订已撤销，请联系现场'
        t.version++
        t.reviewed = now
        t.approver = operator
        delete t.pass
      }

    return block.id
  }

  if (op === 'apply' || op === 'counter') {
    const offline = op === 'counter'
    valid(
      offline ? canGate(role) : owner && b.agree === true,
      '请先确认预订授权',
    )
    const e = q.events.find((x) => x.id === b.eventId)
    valid(e && (!e.internal || offline) && open(e, now), '预订未开放')
    valid(
      e.version === b.eventVersion && site.version === b.siteVersion,
      '设置已更新，请核对场次',
    )
    valid(
      typeof b.request === 'string' &&
        /^[a-f0-9]{32}$/.test(b.request) &&
        !q.entries.some((t) => t.request === b.request),
      '请勿重复提交',
    )
    const t = identity(b, site, e)
    valid(!q.blocks.some((x) => x.phone === t.phone), '请联系场馆')
    const rows = forEvent(q, e)
    valid(
      !rows.some((x) => x.phone === t.phone && (occupies(x) || live(x))),
      '该手机号已预订',
    )
    const busy = new Set([...taken(rows), ...e.reserved])
    valid(
      t.zoneIds.every((x) => !busy.has(x)),
      '所选场地已被占用，请重新选择',
    )
    Object.assign(t, {
      id: randomUUID(),
      code: 'T' + String(++q.seq).padStart(6, '0'),
      at: now,
      request: b.request,
      owner: offline ? null : owner,
      version: 1,
      source: offline ? '现场' : '线上',
      service: e.service,
      host: site.hosts[e.service],
      createdBy: operator,
      eventId: e.id,
      title: e.title,
      venue: e.venue,
      start: e.start,
      end: e.end,
      day: date(e.start),
      mode: e.mode,
      net: 0,
    })
    if (t.mode === 'auto') issue(t, now, '系统')
    else t.status = 'pending'
    q.entries.unshift(t)
    return t.code
  }
  if (op === 'verify') {
    valid(canGate(role))
    return lookup(q, b, now).code
  }
  const t = q.entries.find((v) => v.id === b.id)
  valid(t && t.version === b.version, '记录已变化，请刷新')

  if (op === 'host') {
    const e = q.events.find((v) => v.id === t.eventId)
    valid(
      owner &&
        t.owner === owner &&
        !t.game &&
        t.status === 'approved' &&
        now < t.start &&
        e.gameLimit &&
        !e.internal &&
        !e.paused,
      '当前不可发起约球',
    )
    valid(
      num(b.seats, t.size - 1) &&
        ['不限', '入门', '进阶', '竞技'].includes(b.level),
      '请核对空位和水平',
    )
    const active = q.entries.filter((x) => visibleGame(x, now))
    valid(
      active.filter((x) => x.eventId === e.id).length < e.gameLimit,
      '本场约球数量已达上限',
    )
    valid(
      !active.some(
        (x) =>
          x.start < t.end &&
          x.end > t.start &&
          (x.owner === owner || x.game.members.includes(owner)),
      ),
      '已有同时段约球',
    )
    t.game = {
      id: randomUUID(),
      meet: badge().slice(0, 6),
      level: b.level,
      seats: b.seats,
      members: [],
    }
  } else if (op === 'rate') {
    valid(
      owner &&
        t.owner === owner &&
        t.status === 'departed' &&
        !t.rating &&
        num(b.stars, 5),
      '仅可评价本人已离场且未评价的订单',
    )
    t.rating = { stars: b.stars, note: clean(b.note ?? '', 120, 0), at: now }
  } else if (op === 'settle') {
    valid(
      t.status === 'held' && t.due > 0 && !t.net && now < t.until,
      '当前不可登记定金',
    )
    t.net = t.due
    t.paidAt = now
    t.status = 'approved'
    t.pass = badge()
  } else if (op === 'refund') {
    valid(
      t.net > 0 && ['revoked', 'expired', 'cancelled'].includes(t.status),
      '当前不可退定金登记',
    )
    t.net = 0
    t.refunded = now
  } else if (op === 'cancel') {
    valid(owner && t.owner === owner && live(t), '不可取消')
    t.status = 'cancelled'
    delete t.pass
  } else if (['approve', 'reject', 'revoke'].includes(op)) {
    valid(review(role, t), '无审核权限')
    valid(
      op === 'revoke'
        ? ['held', 'approved'].includes(t.status)
        : t.status === 'pending',
      '当前状态不可审核',
    )
    if (op === 'approve') {
      issue(t, now, operator)
    } else {
      delete t.pass
      t.reason = clean(b.reason, 80)
      t.status = op === 'reject' ? 'rejected' : 'revoked'
    }
    t.approver = operator
    t.reviewed = now
  } else if (op === 'enter') {
    valid(canGate(role) && t.net === t.due, '请核对到场权限和收定金记录')
    valid(
      t.status === 'approved' && t.start - 1800000 <= now && now < t.end,
      '不在可到场时段',
    )
    valid(
      t.source === '现场' ? b.checked === true : lookup(q, b, now) === t,
      '请核对预订凭证',
    )
    t.status = 'inside'
    t.arrived = now
    t.entryBy = operator
    delete t.pass
  } else if (op === 'leave') {
    valid(canGate(role) && t.status === 'inside', '该预订人未到场')
    t.status = 'departed'
    t.departed = now
    t.exitBy = operator
  } else throw Error('无效操作')
  t.version++

  return t.code
}
export function snapshot(q, owner, role, site, now) {
  const entries = []
  const events = q.events
    .filter((e) => !e.internal || canGate(role) || team(role, e))
    .map((e) => {
      const rows = forEvent(q, e),
        occupied = taken(rows)
      return {
        ...e,
        occupied,
        left: e.capacity - e.reserved.length - occupied.length,
        active: open(e, now),
        checked:
          role === 'admin' ? guests(rows.filter((x) => x.arrived)) : undefined,
      }
    })
  for (const t of q.entries) {
    const mine = !!owner && t.owner === owner
    const managed =
      team(role, t) ||
      (canGate(role) &&
        (['approved', 'inside', 'departed'].includes(t.status) ||
          t.source === '现场'))
    if (!mine && !managed) continue
    const {
      game,
      owner: cookie,
      request,
      pass,
      createdBy,
      approver,
      entryBy,
      exitBy,
      ...v
    } = t
    entries.push({
      ...v,
      hasGame: !!game,

      mine,
      managed,
      reviewable: review(role, t),
      ...(mine && t.status === 'approved' ? { pass } : {}),
      ...(managed ? { createdBy, approver, entryBy, exitBy } : {}),
    })
  }
  return {
    site,
    now,
    entries,
    events,
    blocks: role === 'admin' ? q.blocks : [],
    games: games(q, owner, now),
    scope: role,
  }
}
