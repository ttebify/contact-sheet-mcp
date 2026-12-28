<script setup lang="ts">
// Draws one of the ways agents find photos on their own, as four small numbered frames.
// Photos are tiles 0 to 11 of coffee-photos.jpg, cut from the first half of public/example-sheet.jpg.
type Frame = { caption: string; photos?: number[]; code?: string[]; search?: string };

const WAYS: Record<"browser" | "single" | "script", Frame[]> = {
  browser: [
    { caption: "Search the site", search: "coffee cup", photos: [] },
    { caption: "Take a screenshot", search: "coffee cup", photos: [0, 1, 2, 3] },
    { caption: "Scroll, take another", search: "coffee cup", photos: [4, 5, 6, 7] },
    { caption: "Scroll, take another", search: "coffee cup", photos: [8, 9, 10, 11] },
  ],
  single: [
    { caption: "Download one, look", photos: [0] },
    { caption: "Download one, look", photos: [6] },
    { caption: "Download one, look", photos: [7] },
    { caption: "Download one, look", photos: [11] },
  ],
  script: [
    { caption: "Download a batch", photos: [0, 3, 5, 7] },
    { caption: "Write a script", code: ["for photo in photos:", "  resize(photo)", "  sheet.paste(photo)"] },
    { caption: "Fix the script", code: ["Error: cannot open", "  photo_7.jpg", "Trying again..."] },
    { caption: "Look at the result", photos: [0, 1, -1, 3, 4, 5, 7, -1, 11] },
  ],
};

const props = defineProps<{ way: keyof typeof WAYS }>();
const frames = WAYS[props.way];

const tile = (photo: number) => ({
  backgroundPosition: `${(photo % 6) * 20}% ${Math.floor(photo / 6) * 100}%`,
});
</script>

<template>
  <ol class="photo-steps">
    <li v-for="(frame, index) in frames" :key="index">
      <div class="frame" aria-hidden="true">
        <div v-if="frame.search" class="bar"><span>{{ frame.search }}</span></div>
        <pre v-if="frame.code" class="code">{{ frame.code.join("\n") }}</pre>
        <div v-else class="photos" :class="`count-${frame.photos?.length}`">
          <template v-for="(photo, i) in frame.photos" :key="i">
            <span v-if="photo < 0" class="missing">?</span>
            <span v-else class="photo" :style="tile(photo)" />
          </template>
        </div>
      </div>
      <span class="caption">{{ index + 1 }}. {{ frame.caption }}</span>
    </li>
  </ol>
</template>

<style scoped>
.vp-doc .photo-steps {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
  margin: 16px 0;
  padding: 0;
  list-style: none;
}

.vp-doc .photo-steps li {
  margin: 0;
}

.frame {
  display: flex;
  flex-direction: column;
  aspect-ratio: 4 / 3;
  overflow: hidden;
  border: 1px solid var(--vp-c-divider);
  border-radius: 6px;
  background: var(--vp-c-bg-soft);
}

.bar {
  padding: 5px 6px;
  border-bottom: 1px solid var(--vp-c-divider);
}

.bar span {
  display: block;
  padding: 0 8px;
  border-radius: 8px;
  background: var(--vp-c-bg);
  color: var(--vp-c-text-2);
  font-size: 10px;
  line-height: 16px;
}

.photos {
  display: grid;
  flex: 1;
  grid-template-columns: 1fr 1fr;
  grid-auto-rows: 1fr;
  gap: 3px;
  padding: 3px;
}

.count-1 {
  grid-template-columns: 1fr;
}

.count-9 {
  grid-template-columns: repeat(3, 1fr);
}

.photo {
  background-image: url("./coffee-photos.jpg");
  background-size: 600% 200%;
}

.missing {
  display: grid;
  place-items: center;
  border: 1px dashed var(--vp-c-text-3);
  color: var(--vp-c-text-2);
  font-size: 12px;
  line-height: 1;
}

.vp-doc .code {
  flex: 1;
  margin: 0;
  padding: 10px 8px;
  overflow: hidden;
  color: var(--vp-c-text-2);
  font-family: var(--vp-font-family-mono);
  font-size: 10px;
  line-height: 1.7;
}

.caption {
  display: block;
  margin-top: 6px;
  color: var(--vp-c-text-2);
  font-size: 13px;
  line-height: 1.4;
}

@media (max-width: 639px) {
  .vp-doc .photo-steps {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
