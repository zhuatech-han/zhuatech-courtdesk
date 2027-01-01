// 知华科技（上海如静知华信息科技有限公司） · https://www.zhuatech.cn/ · 商业授权微信 zhuatech / zhuatech2
// A full court in a divided session occupies both physical zones. Clients never set prices.
export function zones(session, index) {
  return session.split ? [index * 2 + 1, index * 2 + 2] : [index + 1];
}
export function selection(session, ids) {
  const selected = new Set(ids);
  const names = [];
  let price = 0,
    places = 0;
  session.courts.forEach((court, i) => {
    const keys = zones(session, i);
    const used = keys.filter((id) => selected.has(id));
    if (!used.length) return;
    const full = used.length === keys.length;
    names.push(
      court.name +
        (session.split
          ? full
            ? " 全场"
            : used[0] === keys[0]
              ? " A 半场"
              : " B 半场"
          : ""),
    );
    price += full ? session.price : session.halfPrice;
    places += full ? court.places : Math.floor(court.places / 2);
  });
  return { price, places, names };
}
export function availabilityText(e) {
  if (!e.split) return "余 " + e.left + " 片";
  const busy = new Set([...e.occupied, ...e.reserved]);
  const full = e.courts.filter((_, i) =>
    zones(e, i).every((n) => !busy.has(n)),
  ).length;
  return "全场可订 " + full + " 片 · 半场可订 " + e.left + " 块";
}
