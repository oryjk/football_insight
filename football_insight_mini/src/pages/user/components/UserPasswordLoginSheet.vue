<template>
  <FiBottomSheet
    :visible="visible"
    eyebrow="H5 登录"
    title="账号密码登录"
    fit-content
    :z-index="80"
    respect-window-bottom
    :close-on-mask="!submitting"
    @update:visible="close"
  >
    <view class="password-login-form">
      <input
        v-model="form.accountIdentifier"
        class="auth-input"
        type="text"
        placeholder="请输入账号或手机号"
        confirm-type="next"
      />
      <input
        v-model="form.password"
        class="auth-input"
        type="text"
        password
        placeholder="请输入密码"
        confirm-type="done"
        @confirm="submit"
      />
    </view>

    <template #footer>
      <view class="sheet-actions">
        <button class="primary-action primary-action--ghost" :class="{ 'primary-action--disabled': submitting }" :disabled="submitting" @click="close">取消</button>
        <button class="primary-action" :class="{ 'primary-action--disabled': submitting }" :disabled="submitting" @click="submit">
          {{ submitting ? '登录中...' : '登录' }}
        </button>
      </view>
    </template>
  </FiBottomSheet>
</template>

<script setup lang="ts">
import { reactive } from 'vue'
import FiBottomSheet from '../../../components/FiBottomSheet.vue'
import { validatePasswordLoginForm } from '../loginHelpers'

const props = defineProps<{
  visible: boolean
  submitting: boolean
}>()

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void
  (e: 'submit', form: { accountIdentifier: string; password: string }): void
}>()

const form = reactive({
  accountIdentifier: '',
  password: '',
})

function close(): void {
  if (props.submitting) {
    return
  }

  emit('update:visible', false)
  form.password = ''
}

function submit(): void {
  const validationError = validatePasswordLoginForm(form)
  if (validationError) {
    uni.showToast({ title: validationError, icon: 'none' })
    return
  }

  emit('submit', { accountIdentifier: form.accountIdentifier, password: form.password })
  form.password = ''
}
</script>

<style scoped lang="css">
.auth-input {
  width: 100%;
  height: 92rpx;
  padding: 0 var(--fi-space-24);
  border-radius: var(--fi-radius-md);
  border: var(--fi-border-divider);
  background: var(--fi-color-page-soft);
  font-size: var(--fi-font-28);
}

.primary-action {
  font-weight: var(--fi-weight-extrabold);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  align-self: flex-start;
  padding: var(--fi-space-20) var(--fi-space-30);
  border-radius: var(--fi-radius-round);
  background: var(--fi-color-lime);
  color: var(--fi-color-night);
  font-size: var(--fi-font-28);
  white-space: nowrap;
  line-height: 1;
}

.primary-action--ghost {
  background: var(--fi-color-page);
  color: var(--fi-color-text-secondary);
}

.primary-action--disabled {
  opacity: 0.5;
}

.password-login-form {
  margin-top: 22rpx;
  display: flex;
  flex-direction: column;
  gap: var(--fi-space-16);
}

.sheet-actions {
  width: 100%;
  display: flex;
  gap: var(--fi-space-16);
}
</style>
