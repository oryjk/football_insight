<template>
  <page-meta :page-style="navigationPageStyle + (locked ? 'overflow: hidden;' : '')" />
  <FiSecondaryNav :shareable="false" @back="goBackFromSecondaryPage('/pages/rankings/index')" />
  <view class="club-values">
    <MarketValueBoard v-if="clubId" :club-id="clubId" :teams="[]" @lock="locked = $event" />
    <text v-else>未找到球队，请返回榜单重新选择</text>
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import FiSecondaryNav from '../../components/FiSecondaryNav.vue'
import { useNavigationLayout } from '../../composables/useNavigationLayout'
import { goBackFromSecondaryPage } from '../../utils/secondaryNavigation'
import MarketValueBoard from './MarketValueBoard.vue'

const { navigationPageStyle } = useNavigationLayout()
const locked = ref(false)
const clubId = ref<number | null>(null)
onLoad(query => {
  const id = Number(query?.team)
  if (Number.isSafeInteger(id) && id > 0) clubId.value = id
})
</script>

<style scoped>
.club-values {
  min-height: 100vh;
  box-sizing: border-box;
  padding: calc(var(--fi-brand-nav-height) + var(--fi-space-24)) var(--fi-space-24) var(--fi-space-48);
  background: var(--fi-color-surface);
}
</style>
