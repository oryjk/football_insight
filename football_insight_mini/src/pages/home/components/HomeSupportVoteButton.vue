<template>
  <button
    class="home-support-vote"
    :class="{ 'home-support-vote--supported': supported, 'home-support-vote--disabled': disabled && !supported }"
    :disabled="disabled"
    :aria-label="`${team.team_name}，${label}，${team.support_count} 次助力${supported && !disabled ? '，点击取消助力' : ''}`"
    hover-class="home-support-vote--pressed"
    @click.stop="emit('vote', team.team_id)"
  >
    <image v-if="!supported" :src="thumbsUpWhiteIcon" mode="aspectFit" class="home-support-vote__icon" aria-hidden="true" />
    <text class="home-support-vote__label">{{ label }}</text>
    <text class="home-support-vote__count">{{ team.support_count }}</text>
  </button>
</template>

<script setup lang="ts">
import type { SupportMatchTeam } from '../../../types/support'
import thumbsUpWhiteIcon from '../../../static/home/support-thumbs-up-white.svg'

defineProps<{ team: SupportMatchTeam; label: string; disabled: boolean; supported: boolean }>()
const emit = defineEmits<{ (event: 'vote', teamId: number): void }>()
</script>

<style scoped>
.home-support-vote {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--fi-space-6);
  box-sizing: border-box;
  max-width: 100%;
  min-height: var(--fi-space-56);
  margin: 0;
  padding: var(--fi-space-8) var(--fi-space-20);
  border: 0;
  border-radius: var(--fi-radius-round);
  background: var(--fi-color-light-glass);
  color: var(--fi-color-on-night);
  font-size: var(--fi-font-24);
  line-height: var(--fi-leading-none);
}
.home-support-vote::after { border: 0; }
.home-support-vote.home-support-vote--supported {
  background: var(--fi-gradient-sprint);
  color: var(--fi-color-night);
  font-weight: var(--fi-weight-bold);
}
.home-support-vote.home-support-vote--disabled {
  background: var(--fi-color-night-glass);
  color: var(--fi-color-night-muted);
}
.home-support-vote--pressed { opacity: var(--fi-opacity-pressed); }
.home-support-vote__icon {
  width: var(--fi-space-28);
  height: var(--fi-space-28);
  flex-shrink: 0;
}
.home-support-vote__label { white-space: nowrap; }
.home-support-vote__count {
  font-weight: var(--fi-weight-bold);
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}
</style>
