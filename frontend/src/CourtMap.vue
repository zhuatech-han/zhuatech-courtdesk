<!-- 知华科技（上海如静知华信息科技有限公司） · https://www.zhuatech.cn/ · 商业授权微信 zhuatech / zhuatech2 -->
<script setup>
import { computed } from "vue";
import { selection, zones } from "./court.js";
const props = defineProps({
  show: { type: Object, required: true },
  modelValue: { type: Array, required: true },
  manage: Boolean,
  size: { type: Number, default: 0 },
});
const emit = defineEmits(["update:modelValue"]);
const locked = computed(
  () =>
    new Set([
      ...props.show.occupied,
      ...(props.manage ? [] : props.show.reserved),
    ]),
);
const chosen = computed(() => selection(props.show, props.modelValue));
const conflict = computed(() =>
  props.modelValue.some((id) => locked.value.has(id)),
);
const plans = computed(() =>
  props.show.courts.map((c, i) => {
    const ids = zones(props.show, i);
    const full =
      ids.length === 2 && ids.every((id) => props.modelValue.includes(id));
    const buttons = [{ ids, label: "全场", max: c.places }];
    if (props.show.split)
      ids.forEach((id, j) =>
        buttons.push({
          ids: [id],
          label: j ? "B 半场" : "A 半场",
          max: Math.floor(c.places / 2),
        }),
      );
    return {
      name: c.name,
      ids,
      buttons: buttons.map((b) => {
        const picked = b.ids.every((id) => props.modelValue.includes(id));
        const occupied = b.ids.some((id) => props.show.occupied.includes(id));
        const closed = b.ids.some((id) => locked.value.has(id));
        const disabled =
          !picked &&
          (closed ||
            (!props.manage &&
              (!props.show.active ||
                (!ids.some((id) => props.modelValue.includes(id)) &&
                  chosen.value.names.length >= props.show.limit))));
        return {
          ...b,
          partOfFull: full && b.ids.length === 1,
          picked,
          disabled,
          state: closed
            ? occupied
              ? "已订"
              : "封场"
            : picked
              ? props.manage
                ? "封场"
                : full && b.ids.length === 1
                  ? "含在全场"
                  : "已选"
              : b.max + " 人",
        };
      }),
    };
  }),
);
function choose(ids) {
  const set = new Set(props.modelValue);
  const remove = ids.every((id) => set.has(id));
  for (const id of ids)
    if (remove) set.delete(id);
    else set.add(id);
  emit(
    "update:modelValue",
    [...set].sort((a, b) => a - b),
  );
}
</script>
<template>
  <div class="inventory">
    <div v-if="!manage" class="legend">
      <span>全场 ¥{{ (show.price / 100).toFixed(2) }}</span
      ><span v-if="show.split"
        >半场 ¥{{ (show.halfPrice / 100).toFixed(2) }}</span
      ><span v-if="show.split">同片两侧合为全场</span>
    </div>
    <div class="courts" :class="{ divided: show.split }">
      <section v-for="court in plans" :key="court.name">
        <div class="head">
          <b>{{ court.name }}</b>
          <svg aria-hidden="true" viewBox="0 0 80 44" width="64" height="36">
            <rect
              v-for="i in [0, 1]"
              :key="i"
              :x="2 + i * 38"
              y="2"
              width="38"
              height="40"
              :fill="
                locked.has(court.ids[i] || court.ids[0])
                  ? '#cbd6df'
                  : modelValue.includes(court.ids[i] || court.ids[0])
                    ? '#0064c7'
                    : '#dfedfa'
              "
            />
            <g stroke="currentColor" stroke-width="1.6" fill="none">
              <rect x="2" y="2" width="76" height="40" rx="1" />
              <path d="M40 2V42" />
              <template v-if="show.split">
                <circle cx="40" cy="22" r="7" />
                <path
                  d="M2 14H14V30H2 M78 14H66V30H78 M2 5C32 7 32 37 2 39 M78 5C48 7 48 37 78 39"
                />
              </template>
              <path
                v-else
                d="M2 7H78 M2 37H78 M26 7V37 M54 7V37 M2 22H26 M54 22H78"
              />
            </g>
          </svg>
        </div>
        <div class="options">
          <button
            v-for="b in court.buttons"
            :key="b.label"
            type="button"
            :aria-label="court.name + ' ' + b.label"
            :aria-pressed="b.picked"
            :disabled="b.disabled"
            :class="{
              picked: b.picked,
              included: b.partOfFull,
              blocked: b.ids.some((id) => locked.has(id)),
            }"
            @click="choose(b.ids)"
          >
            <span>{{ b.label }}</span
            ><small>{{ b.state }}</small>
          </button>
        </div>
      </section>
    </div>
    <div class="row between" aria-live="polite">
      <b
        >{{ manage ? "封场" : "已选" }} {{ chosen.names.length }} 片 · 容量
        {{ chosen.places }} 人</b
      >
      <button
        type="button"
        class="link"
        v-if="modelValue.length"
        @click="emit('update:modelValue', [])"
      >
        清空
      </button>
    </div>
    <p class="warn" v-if="conflict">场地状态已变化，请取消冲突的选项</p>
    <p
      class="warn"
      v-else-if="!manage && modelValue.length && size > chosen.places"
    >
      还差 {{ size - chosen.places }} 个名额
    </p>
    <p class="warn" v-else-if="!manage && chosen.names.length > size">
      每片至少安排 1 人
    </p>
  </div>
</template>
<style scoped>
.inventory,
.courts,
.options {
  display: grid;
  gap: 12px;
  min-width: 0;
}
.courts {
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 168px), 1fr));
}
.courts.divided {
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 244px), 1fr));
}
.courts section {
  padding: 12px;
  border: 1px solid #d2dfeb;
  border-radius: 8px;
}
.head,
.legend {
  display: flex;
  align-items: center;
  gap: 8px;
  justify-content: space-between;
}
.head {
  margin-bottom: 8px;
  color: #163652;
  font-size: 16px;
}
.head b {
  overflow-wrap: anywhere;
}
.head svg {
  color: #688cb1;
  flex: none;
}
.legend {
  justify-content: flex-start;
  flex-wrap: wrap;
  gap: 4px 16px;
  color: #3c5871;
  font-size: 14px;
}
.options {
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}
.options button:first-child {
  grid-column: 1/-1;
}
.options button {
  color: #0054a5;
  background: white;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 4px;
  border: 1px solid #b5cde5;
  min-height: 44px;
  padding: 4px 8px;
  border-radius: 4px;
  line-height: 1.4;
  font-variant-numeric: tabular-nums;
}
.options small {
  color: inherit;
  font-size: 13px;
}
.options button.blocked {
  background: #edf1f5;
  color: #526579;
  opacity: 1;
  border-color: #e2e8ee;
}
.options button.picked {
  background: #0064c7;
  color: white;
  border-color: #0064c7;
}
.options button.picked.included {
  background: #e7f2ff;
  color: #0052a2;
  border-color: #8bb9e6;
}
.options button:disabled:not(.blocked) {
  opacity: 1;
  background: #f8fafc;
  color: #65758a;
  border-style: dashed;
}
.options button.picked.blocked {
  background: #944b17;
}
.options button:focus-visible {
  outline: 2px solid #124f85;
  outline-offset: 2px;
}
@media (hover: hover) {
  .options button:enabled:hover {
    outline: 2px solid #2675bc;
    outline-offset: 1px;
  }
}
@media (max-width: 520px) {
  .inventory,
  .courts {
    gap: 8px;
  }
  .courts:not(.divided) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .courts section {
    padding: 8px;
  }
  .head {
    font-size: 14px;
  }
  .head svg {
    width: 44px;
    height: 28px;
  }
  .options button {
    font-size: 14px;
  }
  .options small {
    font-size: 12px;
  }
}
</style>
