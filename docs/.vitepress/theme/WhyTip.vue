<script setup lang="ts">
// A small question mark that explains the sentence before it. Opens on hover, keyboard focus or tap.
import { ref, useId } from "vue";

defineProps<{ label: string }>();
const id = useId();
const hovered = ref(false);
const pinned = ref(false);

function close() {
  hovered.value = false;
  pinned.value = false;
}
</script>

<template>
  <span class="why" @mouseenter="hovered = true" @mouseleave="hovered = false" @keydown.esc="close">
    <button
      type="button"
      :aria-label="label"
      :aria-describedby="id"
      @click="pinned = !pinned"
      @blur="pinned = false"
    >?</button>
    <span :id="id" class="tip" :class="{ open: hovered || pinned }" role="tooltip"><slot /></span>
  </span>
</template>

<style scoped>
/* The tip is placed against the paragraph, so it can't run off a narrow screen. */
:global(.vp-doc p:has(> .why)) {
  position: relative;
}

button {
  width: 18px;
  height: 18px;
  border: 1px solid var(--vp-c-text-3);
  border-radius: 50%;
  color: var(--vp-c-text-2);
  font-size: 12px;
  font-weight: 600;
  line-height: 16px;
  text-align: center;
  cursor: help;
}

button:hover,
button:focus-visible {
  border-color: var(--vp-c-brand-1);
  color: var(--vp-c-brand-1);
}

.tip {
  display: none;
  position: absolute;
  top: calc(100% + 4px);
  left: 0;
  z-index: 10;
  width: min(100%, 340px);
  padding: 10px 12px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 6px;
  background: var(--vp-c-bg-elv);
  box-shadow: var(--vp-shadow-3);
  font-size: 14px;
  line-height: 1.5;
}

.tip.open,
button:focus-visible + .tip {
  display: block;
}
</style>
