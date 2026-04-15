<template>
  <div class="predictive-container">
    <el-row :gutter="20">
      <el-col :span="16">
        <el-card class="main-card">
          <template #header>
            <div class="card-header">
              <span>设备健康预测 (PHM) 实时监控</span>
              <el-tag type="warning">预测性维护模式已开启</el-tag>
            </div>
          </template>
          <div ref="rulChart" class="rul-chart-box"></div>
        </el-card>
      </el-col>
      <el-col :span="8">
        <el-card class="status-card">
          <template #header>风险工位预警</template>
          <div class="risk-list">
            <div v-for="item in riskDevices" :key="item.name" class="risk-item">
              <div class="risk-info">
                <span class="device-name">{{ item.name }}</span>
                <span class="risk-label" :class="item.level">风险: {{ item.risk }}%</span>
              </div>
              <el-progress :percentage="item.risk" :status="item.status" />
              <div class="rul-text">预计剩余寿命 (RUL): <strong>{{ item.rul }}</strong> 小时</div>
            </div>
          </div>
        </el-card>
      </el-col>
    </el-row>

    <el-row :gutter="20" style="margin-top: 20px">
      <el-col :span="24">
        <el-card>
          <template #header>预测性维护建议</template>
          <el-table :data="maintenanceAdvice" style="width: 100%" class="dark-table">
            <el-table-column prop="device" label="设备名称" width="180" />
            <el-table-column prop="parameter" label="关键指标" width="180">
              <template #default="scope">
                <el-tag size="small">{{ scope.row.parameter }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column prop="trend" label="演变趋势">
              <template #default="scope">
                <span style="color: #ff4d4f" v-if="scope.row.trend === 'up'">持续上升 ↑</span>
                <span style="color: #52c41a" v-else>保持平稳 →</span>
              </template>
            </el-table-column>
            <el-table-column prop="advice" label="建议动作" />
            <el-table-column label="操作">
              <template #default="scope">
                <el-button size="small" type="primary" plain @click="handleSchedule(scope.row)">预约维保</el-button>
              </template>
            </el-table-column>
          </el-table>
        </el-card>
      </el-col>
    </el-row>
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted } from 'vue'
import * as echarts from 'echarts'
import { ElMessage } from 'element-plus'

const rulChart = ref(null)
let chartInstance = null

const riskDevices = ref([
  { name: '底盘拧紧机器人 #1', risk: 78, level: 'high', status: 'exception', rul: 120 },
  { name: '视觉检测工位', risk: 45, level: 'medium', status: 'warning', rul: 450 },
  { name: '主传送带驱动电机', risk: 12, level: 'low', status: 'success', rul: 1200 }
])

const maintenanceAdvice = ref([
  { device: '底盘拧紧机器人 #1', parameter: '伺服电机电流', trend: 'up', advice: '建议在 48 小时内检查减速机润滑油位，防止过热导致停机。' },
  { device: '视觉检测工位', parameter: '光源亮度衰减', trend: 'up', advice: '检测到光源亮度下降 15%，建议下周更换 LED 模组。' },
  { device: 'VIN 扫码枪', parameter: '识别耗时', trend: 'stable', advice: '性能良好，继续按月度保养计划执行。' }
])

const initRulChart = () => {
  if (!rulChart.value) return
  chartInstance = echarts.init(rulChart.value, 'dark')
  
  const data = []
  const now = new Date()
  for (let i = 0; i < 24; i++) {
    data.push([
      new Date(now.getTime() - (24 - i) * 3600 * 1000).toLocaleTimeString(),
      (Math.random() * 10 + 70 - i).toFixed(2)
    ])
  }

  const option = {
    backgroundColor: 'transparent',
    title: { text: '设备剩余寿命 (RUL) 演变趋势', textStyle: { color: '#00d2ff', fontSize: 14 } },
    tooltip: { trigger: 'axis' },
    xAxis: { type: 'category', boundaryGap: false },
    yAxis: { type: 'value', name: 'RUL (Hours)' },
    series: [{
      name: 'RUL 预测值',
      type: 'line',
      smooth: true,
      data: data,
      areaStyle: {
        color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
          { offset: 0, color: 'rgba(0, 210, 255, 0.3)' },
          { offset: 1, color: 'transparent' }
        ])
      },
      lineStyle: { color: '#00d2ff' }
    }]
  }
  chartInstance.setOption(option)
}

const handleSchedule = (row) => {
  ElMessage.success(`已为 ${row.device} 生成预防性维修计划`)
}

const handleResize = () => {
  chartInstance && chartInstance.resize()
}

onMounted(() => {
  initRulChart()
  window.addEventListener('resize', handleResize)
})

onUnmounted(() => {
  window.removeEventListener('resize', handleResize)
})
</script>

<style scoped lang="scss">
.predictive-container {
  padding: 20px;
  height: 100%;
  overflow-y: auto;
}

.rul-chart-box {
  height: 400px;
  width: 100%;
}

.risk-list {
  display: flex;
  flex-direction: column;
  gap: 20px;
  
  .risk-item {
    .risk-info {
      display: flex;
      justify-content: space-between;
      margin-bottom: 8px;
      .device-name { font-weight: bold; }
      .risk-label {
        font-size: 0.85rem;
        &.high { color: #ff4d4f; }
        &.medium { color: #ffa940; }
        &.low { color: #52c41a; }
      }
    }
    .rul-text {
      font-size: 0.8rem;
      color: #8ab4f8;
      margin-top: 5px;
    }
  }
}

.dark-table {
  --el-table-bg-color: transparent;
  --el-table-tr-bg-color: transparent;
  --el-table-header-bg-color: rgba(255, 255, 255, 0.05);
  color: #e0e0e0;
}
</style>
