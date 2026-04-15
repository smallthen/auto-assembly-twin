<template>
  <el-container class="app-container">
    <el-header height="60px" class="header">
      <div class="logo">
        <el-icon :size="24">
          <Platform />
        </el-icon>
        <span>汽车总装检测线数字孪生可视化看板 + AI故障诊断助手</span>
      </div>
      <div class="header-right">
        <el-tag type="success">实时在线</el-tag>
      </div>
    </el-header>

    <el-main class="main-content">
      <el-tabs v-model="activeTab" class="full-height-tabs">
        <el-tab-pane label="3D数字孪生产线" name="three">
          <ThreeScene />
        </el-tab-pane>

        <el-tab-pane label="一车一档追溯" name="trace">
          <Traceability />
        </el-tab-pane>

        <el-tab-pane label="预测性维护" name="predictive">
          <PredictiveMaintenance />
        </el-tab-pane>

        <el-tab-pane label="实时数据看板" name="dashboard">
          <Dashboard />
        </el-tab-pane>

        <el-tab-pane label="AI故障诊断助手" name="ai">
          <AIAssistant />
        </el-tab-pane>
      </el-tabs>
    </el-main>
  </el-container>
</template>

<script setup>
import { ref } from 'vue'
import ThreeScene from './components/ThreeScene.vue'
import Traceability from './components/Traceability.vue'
import PredictiveMaintenance from './components/PredictiveMaintenance.vue'
import Dashboard from './components/Dashboard.vue'
import AIAssistant from './components/AIAssistant.vue'

const activeTab = ref('three')
</script>

<style lang="scss">
body {
  margin: 0;
  padding: 0;
  font-family: 'Helvetica Neue', Helvetica, 'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', Arial, sans-serif;
  background-color: #0b1a3d;
  color: #fff;
  overflow: hidden;
}

.app-container {
  height: 100vh;
  display: flex;
  flex-direction: column;
}

.header {
  background: rgba(11, 26, 61, 0.9);
  border-bottom: 1px solid rgba(0, 150, 255, 0.3);
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 20px;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.5);

  .logo {
    display: flex;
    align-items: center;
    gap: 10px;
    font-size: 1.2rem;
    font-weight: bold;
    color: #00d2ff;
    text-shadow: 0 0 10px rgba(0, 210, 255, 0.5);
  }
}

.main-content {
  flex: 1;
  padding: 10px;
  background: radial-gradient(circle at center, #0b1a3d 0%, #050c1f 100%);
  overflow: hidden;
}

.full-height-tabs {
  height: 100%;
  display: flex;
  flex-direction: column;

  .el-tabs__header {
    margin-bottom: 10px;
  }

  .el-tabs__content {
    flex: 1;
    overflow: auto;

    .el-tab-pane {
      height: 100%;
    }
  }
}

// 覆盖 Element Plus 默认样式以匹配暗色工业风
.el-tabs__item {
  color: #8ab4f8 !important;

  &.is-active {
    color: #00d2ff !important;
  }
}

.el-tabs__nav-wrap::after {
  background-color: rgba(255, 255, 255, 0.1) !important;
}

.el-tabs__active-bar {
  background-color: #00d2ff !important;
}

.el-card {
  background: rgba(15, 32, 70, 0.8) !important;
  border: 1px solid rgba(0, 150, 255, 0.2) !important;
  color: #fff !important;
}
</style>
