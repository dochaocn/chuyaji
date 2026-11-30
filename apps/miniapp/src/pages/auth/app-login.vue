<template>
  <view class="page">
    <view class="glow glow--one" aria-hidden="true" />
    <view class="glow glow--two" aria-hidden="true" />

    <view class="content">
      <view class="brand">
        <view class="brand-mark"><text>芽</text></view>
        <text class="brand-name">初芽记</text>
      </view>

      <view class="intro">
        <text class="eyebrow">GROW TOGETHER</text>
        <text class="title">{{ isRegister ? "从这里开始记录" : "欢迎回来" }}</text>
        <text class="subtitle">把每一个小小的成长，安心收进日常。</text>
      </view>

      <view class="form-card">
        <text class="form-title">{{ isRegister ? "创建 App 账号" : "账号登录" }}</text>

        <view class="field">
          <text class="label">用户名</text>
          <input
            v-model="username"
            class="input"
            type="text"
            maxlength="32"
            placeholder="3–32 位字母、数字或下划线"
            placeholder-class="placeholder"
            confirm-type="next"
            autocomplete="username"
          />
        </view>

        <view class="field">
          <text class="label">密码</text>
          <input
            v-model="password"
            class="input"
            type="password"
            maxlength="128"
            :placeholder="isRegister ? '至少 8 位' : '请输入密码'"
            placeholder-class="placeholder"
            :confirm-type="isRegister ? 'next' : 'done'"
            autocomplete="current-password"
            @confirm="isRegister ? undefined : submit()"
          />
        </view>

        <view v-if="isRegister" class="field field--last">
          <text class="label">确认密码</text>
          <input
            v-model="confirmPassword"
            class="input"
            type="password"
            maxlength="128"
            placeholder="再输入一次密码"
            placeholder-class="placeholder"
            confirm-type="done"
            autocomplete="new-password"
            @confirm="submit"
          />
        </view>

        <text v-if="errorMessage" class="error">{{ errorMessage }}</text>

        <button class="submit" :loading="loading" :disabled="loading" @click="submit">
          {{ loading ? "请稍候" : isRegister ? "创建账号" : "登录" }}
        </button>
        <view class="switch-mode" @click="toggleMode">
          <text>{{ isRegister ? "已经有账号？" : "还没有账号？" }}</text>
          <text class="switch-action">{{ isRegister ? "去登录" : "创建账号" }}</text>
        </view>
      </view>

      <text class="footnote">你的记录仅用于家庭成长管理</text>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref } from "vue";
import { useAuthStore } from "@/store/auth";

const auth = useAuthStore();
const isRegister = ref(false);
const username = ref("");
const password = ref("");
const confirmPassword = ref("");
const loading = ref(false);
const errorMessage = ref("");

function toggleMode() {
  isRegister.value = !isRegister.value;
  errorMessage.value = "";
}

function getErrorMessage(error: unknown) {
  const message = error instanceof Error ? error.message : "";
  if (message.includes("HTTP 409")) return "这个用户名已经被使用了";
  if (message.includes("HTTP 401")) return "用户名或密码不正确";
  if (message.includes("HTTP 400")) return "请检查用户名和密码格式";
  return "暂时无法连接，请检查网络后重试";
}

async function submit() {
  if (loading.value) return;
  errorMessage.value = "";
  const normalizedUsername = username.value.trim();
  if (!/^[a-zA-Z0-9_]{3,32}$/.test(normalizedUsername)) {
    errorMessage.value = "用户名需为 3–32 位字母、数字或下划线";
    return;
  }
  if (isRegister.value && [...password.value].length < 8) {
    errorMessage.value = "密码至少需要 8 位";
    return;
  }
  if (isRegister.value && password.value !== confirmPassword.value) {
    errorMessage.value = "两次输入的密码不一致";
    return;
  }

  loading.value = true;
  try {
    if (isRegister.value) {
      await auth.registerAppAccount(normalizedUsername, password.value);
    } else {
      await auth.loginWithAppPassword(normalizedUsername, password.value);
    }
    uni.reLaunch({ url: "/pages/baby/home" });
  } catch (error) {
    errorMessage.value = getErrorMessage(error);
  } finally {
    loading.value = false;
  }
}
</script>

<style lang="scss" scoped>
.page {
  position: relative;
  min-height: 100vh;
  overflow: hidden;
  padding: 72rpx $cj-page-pad-x 48rpx;
  background:
    radial-gradient(ellipse at 92% 8%, rgba(225, 178, 145, 0.2), transparent 38%),
    linear-gradient(155deg, #fbf7f1 0%, #f5ebe1 56%, #f1e4d9 100%);
  box-sizing: border-box;
}

.glow {
  position: absolute;
  border: 1rpx solid rgba(177, 111, 82, 0.14);
  border-radius: 50%;
  pointer-events: none;
}

.glow--one {
  width: 480rpx;
  height: 480rpx;
  top: -250rpx;
  right: -170rpx;
}

.glow--two {
  width: 300rpx;
  height: 300rpx;
  top: -160rpx;
  right: -78rpx;
}

.content {
  position: relative;
  width: 100%;
  max-width: 680rpx;
  margin: 0 auto;
}

.brand {
  display: flex;
  align-items: center;
  gap: 14rpx;
}

.brand-mark {
  display: flex;
  width: 52rpx;
  height: 52rpx;
  align-items: center;
  justify-content: center;
  border-radius: 18rpx 18rpx 18rpx 5rpx;
  background: $cj-primary-dark;
  color: #fffaf5;
  font-size: 29rpx;
  font-weight: 700;
}

.brand-name {
  color: $cj-ink;
  font-size: 27rpx;
  font-weight: $cj-fw-title;
  letter-spacing: 2rpx;
}

.intro {
  display: flex;
  flex-direction: column;
  margin: 88rpx 0 44rpx;
}

.eyebrow {
  color: $cj-primary-dark;
  font-size: 19rpx;
  font-weight: 700;
  letter-spacing: 4rpx;
}

.title {
  margin-top: 18rpx;
  color: $cj-ink;
  font-size: 48rpx;
  font-weight: $cj-fw-display;
  letter-spacing: 1rpx;
}

.subtitle {
  margin-top: 14rpx;
  color: $cj-text-secondary;
  font-size: 25rpx;
  line-height: 1.6;
}

.form-card {
  padding: 38rpx 34rpx 30rpx;
  border: 1rpx solid rgba(255, 255, 255, 0.82);
  border-radius: 30rpx;
  background: rgba(255, 253, 249, 0.88);
  box-shadow: 0 20rpx 60rpx rgba(98, 66, 46, 0.1);
}

.form-title {
  display: block;
  margin-bottom: 32rpx;
  color: $cj-ink;
  font-size: 32rpx;
  font-weight: $cj-fw-title;
}

.field {
  margin-bottom: 24rpx;
}

.field--last {
  margin-bottom: 0;
}

.label {
  display: block;
  margin-bottom: 12rpx;
  color: $cj-text-secondary;
  font-size: 22rpx;
  font-weight: 600;
}

.input {
  box-sizing: border-box;
  width: 100%;
  height: 88rpx;
  padding: 0 22rpx;
  border: 1rpx solid #e9ddd2;
  border-radius: 15rpx;
  background: #fffdfa;
  color: $cj-ink;
  font-size: 27rpx;
}

.input:focus {
  border-color: $cj-accent;
}

.placeholder {
  color: #b7aaa0;
  font-size: 24rpx;
}

.error {
  display: block;
  margin-top: 22rpx;
  color: #b54f44;
  font-size: 23rpx;
  line-height: 1.5;
}

.submit {
  height: 88rpx;
  margin: 34rpx 0 0;
  border: 0;
  border-radius: 18rpx;
  background: linear-gradient(155deg, $cj-primary-gradient-top 0%, $cj-primary-dark 100%);
  box-shadow: 0 10rpx 24rpx rgba(150, 86, 66, 0.2);
  color: #fffdfa;
  font-size: 28rpx;
  font-weight: 650;
  line-height: 88rpx;
}

.submit::after {
  border: 0;
}

.submit[disabled] {
  opacity: 0.68;
}

.switch-mode {
  display: flex;
  justify-content: center;
  gap: 8rpx;
  margin-top: 26rpx;
  color: $cj-text-secondary;
  font-size: 23rpx;
}

.switch-action {
  color: $cj-primary-dark;
  font-weight: 700;
}

.footnote {
  display: block;
  margin-top: 38rpx;
  color: #998a7e;
  font-size: 21rpx;
  text-align: center;
}
</style>
