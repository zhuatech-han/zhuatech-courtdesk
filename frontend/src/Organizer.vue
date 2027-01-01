<!-- 知华科技（上海如静知华信息科技有限公司） · https://www.zhuatech.cn/ · 商业授权微信 zhuatech / zhuatech2 -->
<script setup>
import CourtMap from "./CourtMap.vue";
import QrcodeVue from "qrcode.vue";
const invite = ref(null),
  target = ref("");
function share(e) {
  target.value = location.origin + location.pathname + "#apply/" + e.id;
  invite.value.showModal();
}
import { ref, watch } from "vue";
const props = defineProps({
  s: { type: Object, required: true },
  busy: Boolean,
  message: { type: String, default: "" },
});
const emit = defineEmits(["change"]);
const draft = ref(null),
  plan = ref(null),
  reserved = ref([]);
function editCourts(e) {
  plan.value = { id: e.id, version: e.version };
  reserved.value = e.reserved.slice();
}
const fmt = (n) => new Date(n + 28800000).toISOString().slice(0, 16);
const stamp = (v) => Date.parse(v + "+08:00");
function create(e) {
  const now = props.s.now;
  draft.value = {
    title: e?.title || "",
    intro: e?.intro || "",
    venue: e?.venue || "东馆",
    courts: e
      ? e.courts.map((r) => ({ ...r }))
      : Array.from({ length: 6 }, (_, i) => ({
          name: String(i + 1).padStart(2, "0") + " 号场",
          places: 12,
        })),
    split: e?.split ?? true,
    prices: e ? e.prices.map((n) => n / 100) : [160, 200, 240],
    halfPrices: e?.split ? e.halfPrices.map((n) => n / 100) : [90, 110, 140],
    gameLimit: e?.gameLimit ?? 3,
    holiday: false,
    internal: e?.internal || false,
    extras: e
      ? e.extras.map((x) => ({ ...x, price: x.price / 100 }))
      : [
          { name: "篮球租用", price: 10 },
          { name: "分队背心", price: 5 },
        ],
    deposit: e ? e.deposit / 100 : 50,
    hold: e?.hold || 30,
    service: e?.service || "B",
    mode: e?.mode || "auto",
    open: fmt(now),
    close: fmt(now + 86400000),
    start: fmt(now + 86400000),
    end: fmt(now + 93600000),

    limit: e?.limit || 2,
  };
}
function publish() {
  const data = {
    ...draft.value,
    op: "publish",
    halfPrices: draft.value.halfPrices.map((n) => Math.round(n * 100)),
    prices: draft.value.prices.map((n) => Math.round(n * 100)),
    deposit: Math.round(draft.value.deposit * 100),
    extras: draft.value.extras.map((x) => ({
      ...x,
      price: Math.round(x.price * 100),
    })),
  };
  for (const k of ["open", "close", "start", "end"]) data[k] = stamp(data[k]);
  emit("change", data);
}
watch(
  () => props.message,
  (v) => {
    if (v === "封场已更新") plan.value = null;
    if (v === "场次已发布") draft.value = null;
  },
);
</script>
<template>
  <form v-if="draft" class="panel stack editor" @submit.prevent="publish">
    <div class="row between">
      <h1>发布场次</h1>
      <button type="button" class="link" @click="draft = null">返回管理</button>
    </div>
    <div class="pair">
      <label
        >场次名称<input required v-model.trim="draft.title" maxlength="48"
      /></label>
      <label
        >场馆区域<input required v-model.trim="draft.venue" maxlength="60"
      /></label>
      <label
        >场务组<select v-model="draft.service">
          <option v-for="(v, k) in s.site.services" :key="k" :value="k">
            {{ v }}
          </option>
        </select></label
      >
      <label
        >审核方式<select v-model="draft.mode">
          <option value="team">场务组审核</option>
          <option value="auto">自动确认</option>
          <option value="admin">管理员审核</option>
        </select></label
      >
    </div>
    <label
      >场次说明<input required maxlength="240" v-model.trim="draft.intro"
    /></label>
    <h2>场次与预订时间（北京时间）</h2>
    <div class="pair">
      <label
        v-for="(v, k) in {
          open: '开放预订',
          close: '截止预订',
          start: '场次开始',
          end: '场次结束',
        }"
        :key="k"
        >{{ v }}<input required type="datetime-local" v-model="draft[k]"
      /></label>
    </div>
    <div class="row">
      <label
        ><input type="checkbox" v-model="draft.internal" />仅限前台代订</label
      ><label
        ><input type="checkbox" v-model="draft.holiday" />按节假日计价</label
      >
    </div>
    <h2>场地费与定金</h2>
    <label><input type="checkbox" v-model="draft.split" />开放半场预订</label>
    <div class="pair">
      <label v-for="(label, i) in ['工作日', '周末', '节假日']" :key="i"
        >{{ label }}全场（元）<input
          type="number"
          min="0"
          max="9999.99"
          step=".01"
          v-model.number="draft.prices[i]"
          required
      /></label>
      <template v-if="draft.split">
        <label v-for="(label, i) in ['工作日', '周末', '节假日']" :key="i"
          >{{ label }}半场（元）<input
            type="number"
            min="0"
            :max="draft.prices[i]"
            step="0.01"
            v-model.number="draft.halfPrices[i]"
            required /></label
      ></template>
      <label v-if="!draft.internal"
        >约球上限（局，0 关闭）<input
          type="number"
          min="0"
          max="24"
          v-model.number="draft.gameLimit"
          required
      /></label>
      <label
        >每单定金（元）<input
          type="number"
          min="0"
          max="999999.99"
          step=".01"
          v-model.number="draft.deposit"
          required
      /></label>
      <label
        >待付保留（分钟）<input
          type="number"
          min="1"
          max="180"
          v-model.number="draft.hold"
          required
      /></label>
      <label
        >每单最多预订（片）<input
          type="number"
          min="1"
          :max="Math.min(6, draft.courts.length)"
          v-model.number="draft.limit"
          required
      /></label>
    </div>
    <div class="row between">
      <h2>场地与全场容量 · {{ draft.courts.length }} 片</h2>
      <button
        type="button"
        @click="draft.courts.push({ name: '', places: 8 })"
        :disabled="draft.courts.length >= 48"
      >
        添加场地
      </button>
    </div>
    <small v-if="draft.split">每个半场人数上限为全场的一半，向下取整</small>
    <div class="pair">
      <div v-for="(r, i) in draft.courts" :key="i" class="config-row">
        <input
          required
          maxlength="18"
          :aria-label="'场地名称' + (i + 1)"
          placeholder="场地名称"
          v-model.trim="r.name"
        />
        <input
          type="number"
          :aria-label="'容量' + (i + 1)"
          :min="draft.split ? 2 : 1"
          max="500"
          v-model.number="r.places"
          required
        /><span>位</span>
        <button
          type="button"
          class="link"
          :disabled="draft.courts.length <= 1"
          @click="
            draft.courts.splice(i, 1);
            draft.limit = Math.min(draft.limit, draft.courts.length);
          "
        >
          移除
        </button>
      </div>
    </div>
    <div class="row between">
      <h2>加订器材与服务</h2>
      <button
        type="button"
        @click="draft.extras.push({ name: '', price: 0 })"
        :disabled="draft.extras.length >= 12"
      >
        添加项目
      </button>
    </div>
    <div class="pair">
      <div v-for="(x, i) in draft.extras" :key="i" class="config-row">
        <input
          required
          maxlength="24"
          :aria-label="'项目名称' + (i + 1)"
          placeholder="项目名称"
          v-model.trim="x.name"
        />
        <input
          type="number"
          :aria-label="'单价' + (i + 1)"
          min="0"
          max="99999.99"
          step=".01"
          v-model.number="x.price"
          required
        /><span>元</span>
        <button type="button" class="link" @click="draft.extras.splice(i, 1)">
          移除
        </button>
      </div>
    </div>
    <div class="row between">
      <span class="muted"
        >共
        {{ draft.courts.reduce((a, x) => a + Number(x.places), 0) }} 位</span
      ><button class="primary" :disabled="busy">确认发布</button>
    </div>
  </form>
  <section v-else class="stack">
    <div class="row between">
      <h1>场次管理</h1>
      <button class="primary" @click="create()">新建场次</button>
    </div>
    <article class="panel stack" v-for="e in s.events" :key="e.id">
      <div class="row between">
        <h2>{{ e.id }}　{{ e.title }}</h2>
        <a :href="(e.internal ? '#counter/' : '#apply/') + e.id"
          >{{ e.internal ? "仅前台代订" : "预订页" }} ›</a
        >
      </div>
      <p>
        {{ fmt(e.start).replace("T", " ") }} 至
        {{ fmt(e.end).replace("T", " ") }}　{{ e.venue }}　{{
          ["工作日", "周末", "节假日"][e.rate]
        }}
        ¥{{ (e.price / 100).toFixed(2) }} / 全场
        <span v-if="e.split"
          >　¥{{ (e.halfPrice / 100).toFixed(2) }} / 半场</span
        >　定金 ¥{{ (e.deposit / 100).toFixed(2) }}
        / 单
      </p>
      <div class="row">
        <b
          >{{ e.split ? "余半场" : "余全场" }} {{ e.left }} /
          {{ e.capacity }}</b
        ><span
          >封场 {{ e.reserved.length }} {{ e.split ? "个半场" : "片" }}</span
        ><span v-if="e.gameLimit">约球上限 {{ e.gameLimit }} 局</span
        ><span>到场 {{ e.checked }} 人</span
        ><span>{{
          e.close <= s.now
            ? "已截止"
            : e.paused
              ? "已暂停"
              : e.active
                ? "预订中"
                : "未开放"
        }}</span>
      </div>
      <div class="row">
        <button v-if="!e.internal" @click="share(e)">预订二维码</button
        ><button @click="create(e)">复制新建</button>
        <template v-if="e.close > s.now">
          <button
            :disabled="busy"
            @click="
              emit('change', { op: 'toggle', id: e.id, version: e.version })
            "
          >
            {{ e.paused ? "恢复预订" : "暂停预订" }}
          </button>
          <button @click="editCourts(e)">设置封场</button></template
        >
      </div>
      <div v-if="plan?.id === e.id" class="stack">
        <CourtMap :show="e" v-model="reserved" manage />
        <div class="row">
          <button
            :disabled="
              busy ||
              plan.version !== e.version ||
              reserved.some((n) => e.occupied.includes(n))
            "
            class="primary"
            @click="emit('change', { ...plan, op: 'reserve', reserved })"
          >
            保存封场</button
          ><button @click="plan = null">取消</button>
          <span v-if="plan.version !== e.version"
            >场次设置已变化，请重新打开</span
          >
        </div>
      </div>
    </article>
    <p v-if="!s.events.length" class="empty">尚未发布场次</p>
    <dialog ref="invite" aria-label="预订二维码">
      <div class="stack">
        <div class="row between">
          <h2>预订二维码</h2>
          <button class="link" @click="invite.close()">关闭</button>
        </div>
        <div class="qr">
          <QrcodeVue :value="target" :size="216" level="M" :margin="4" /><a
            :href="target"
            >{{ target }}</a
          >
        </div>
      </div>
    </dialog>
  </section>
</template>

<style scoped>
.config-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(60px, 30%) auto auto;
  gap: 8px;
  align-items: center;
}
.config-row input {
  min-width: 0;
  width: 100%;
  padding-inline: 8px;
}
@media (max-width: 760px) {
  .editor .pair {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
