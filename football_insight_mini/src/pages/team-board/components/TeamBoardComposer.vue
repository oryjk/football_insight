<template>
  <view class="team-board-composer" @click.self="emit('close')">
    <view class="team-board-composer__dialog">
      <FiSectionHeading kicker="发布观点" :title="selectedPreset.label">
        <template #meta>
          <button class="team-board-composer__close" @click="emit('close')">关闭</button>
        </template>
      </FiSectionHeading>

      <TeamBoardSnapshot :snapshot="selectedPreset.snapshot" composer />

      <input
        v-model="title"
        class="team-board-composer__input"
        maxlength="120"
        placeholder="例如：头部火力还是太集中"
      />

      <textarea
        v-model="commentary"
        class="team-board-composer__textarea"
        maxlength="280"
        placeholder="把你真正想说的判断写出来，不要复述数据。"
      />

      <text v-if="composerErrorMessage" class="team-board-composer__error">{{ composerErrorMessage }}</text>

      <button class="team-board-composer__submit" @click="emit('publish')">发布观点</button>
    </view>
  </view>
</template>

<script setup lang="ts">
import FiSectionHeading from '../../../components/FiSectionHeading.vue'
import { computed } from 'vue'
import type { TeamBoardComposerPreset } from '../../../types/teamBoard'
import TeamBoardSnapshot from './TeamBoardSnapshot.vue'

const props = defineProps<{
  selectedPreset: TeamBoardComposerPreset
  postTitle: string
  postCommentary: string
  composerErrorMessage: string
}>()
const emit = defineEmits<{
  (e: 'close'): void
  (e: 'publish'): void
  (e: 'update:postTitle', value: string): void
  (e: 'update:postCommentary', value: string): void
}>()
const title = computed({
  get: () => props.postTitle,
  set: (value: string) => emit('update:postTitle', value),
})
const commentary = computed({
  get: () => props.postCommentary,
  set: (value: string) => emit('update:postCommentary', value),
})
</script>

<style scoped lang="css">
@import '../team-board-shared.css';

.team-board-composer__close {
  margin: 0 0 0 auto;
}
.team-board-composer {
  position: fixed;
  inset: 0;
  z-index: 30;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  padding: var(--fi-space-28);
  background: var(--fi-color-overlay);
  animation: fi-overlay-fade-in var(--fi-motion-duration-fast) var(--fi-motion-ease-out) both;
}
.team-board-composer__dialog {
  width: 100%;
  max-height: 84vh;
  overflow-y: auto;
  animation: fi-sheet-up var(--fi-motion-duration-base) var(--fi-motion-ease-out) both;
}
.team-board-composer__textarea {
  min-height: 180rpx;
}
.team-board-composer__error {
  display: block;
  margin-top: var(--fi-space-12);
  color: var(--fi-color-state-card-error-text-color);
  font-size: var(--fi-font-24);
}
</style>
