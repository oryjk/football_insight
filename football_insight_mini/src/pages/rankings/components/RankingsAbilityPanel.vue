<template>
  <view class="ability">
    <view class="ability__heading">
      <text class="ability__title">六维能力</text>
      <text class="ability__caption">{{ caption }}</text>
    </view>
    <view class="ability__body">
      <view class="ability__chart">
        <TeamAbilityHexagon :values="abilityValues" :size="rawTexts ? 220 : 200" show-labels />
      </view>
      <view class="ability__legend" :class="{ 'ability__legend--compact': !rawTexts }">
        <view
          v-for="(axis, index) in TEAM_ABILITY_AXES"
          :key="axis"
          class="ability__legend-item"
        >
          <view class="ability__legend-text">
            <text class="ability__legend-label">{{ axis }}</text>
            <text v-if="rawTexts" class="ability__legend-raw">{{ rawTexts[index] ?? '—' }}</text>
          </view>
          <text class="ability__legend-value">{{ formatAbilityScore(abilityValues[index]) }}</text>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { TEAM_ABILITY_AXES } from '../ability'
import TeamAbilityHexagon from './TeamAbilityHexagon.vue'

defineProps<{
  caption: string
  abilityValues: number[]
  rawTexts?: string[]
}>()

function formatAbilityScore(value: number | undefined): string {
  return `${Math.round((value ?? 0) * 100)}`
}
</script>

<style scoped lang="css">
.ability {
  margin-top: var(--fi-space-22);
  padding: var(--fi-space-22) var(--fi-space-24);
  border-radius: var(--fi-radius-md);
  background: var(--fi-color-page-soft);
  display: grid;
  gap: var(--fi-space-18);
}

.ability__heading {
  display: grid;
  gap: var(--fi-space-6);
}

.ability__title {
  justify-self: start;
  transform: var(--fi-component-sport-tilt);
  background: var(--fi-component-title-mark);
  color: var(--fi-color-text-strong);
  font-size: var(--fi-font-28);
  font-weight: var(--fi-weight-extrabold);
  line-height: var(--fi-leading-none);
}

.ability__caption {
  color: var(--fi-color-text-muted);
  font-size: var(--fi-font-20);
  line-height: var(--fi-leading-tight);
}

.ability__body {
  display: grid;
  gap: var(--fi-space-20);
  justify-items: center;
}

/* 给顶点标注预留空间，避免文字被裁切 */
.ability__chart {
  padding: var(--fi-space-40) var(--fi-space-64);
}

.ability__legend {
  width: 100%;
  display: grid;
  gap: var(--fi-space-12);
}

.ability__legend--compact {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.ability__legend-item {
  display: flex;
  align-items: center;
  gap: var(--fi-space-10);
  min-width: 0;
  padding: var(--fi-space-10) var(--fi-space-14);
  border-radius: var(--fi-radius-sm);
  background: var(--fi-color-surface);
}

.ability__legend-text {
  min-width: 0;
  display: flex;
  align-items: baseline;
  gap: var(--fi-space-8);
}

.ability__legend-label {
  color: var(--fi-color-text-strong);
  font-size: var(--fi-font-24);
  font-weight: var(--fi-weight-bold);
  line-height: var(--fi-leading-none);
  white-space: nowrap;
}

.ability__legend-raw {
  color: var(--fi-color-text-muted);
  font-size: var(--fi-font-20);
  line-height: var(--fi-leading-none);
  white-space: nowrap;
}

.ability__legend-value {
  margin-left: auto;
  transform: var(--fi-component-sport-tilt);
  color: var(--fi-color-pitch);
  font-size: var(--fi-font-28);
  font-weight: var(--fi-weight-extrabold);
  line-height: var(--fi-leading-none);
}
</style>
