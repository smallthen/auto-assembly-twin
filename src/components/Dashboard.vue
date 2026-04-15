<template>
  <div class="dashboard-container">
    <el-row :gutter="20" class="top-stats">
      <el-col :span="6" v-for="stat in statsList" :key="stat.label">
        <el-card shadow="hover" class="stat-card">
          <div class="stat-content">
            <div class="stat-icon" :style="{ color: stat.color }">
              <el-icon size="40"><component :is="stat.icon" /></el-icon>
            </div>
            <div class="stat-info">
              <div class="stat-label">{{ stat.label }}</div>
              <div class="stat-value">
                <span class="number">{{ stat.value }}</span>
                <span class="unit">{{ stat.unit }}</span>
              </div>
            </div>
          </div>
        </el-card>
      </el-col>
    </el-row>
    
    <el-row :gutter="20" class="charts-row">
      <el-col :span="12">
        <el-card class="chart-card">
          <template #header>产线 OEE 实时波动图</template>
          <div ref="oeeChart" class="chart-box"></div>
        </el-card>
      </el-col>
      <el-col :span="12">
        <el-card class="chart-card">
          <template #header>工位健康度评分</template>
          <div ref="healthChart" class="chart-box"></div>
        </el-card>
      </el-col>
    </el-row>
    
    <el-row :gutter="20" class="charts-row">
      <el-col :span="8">
        <el-card class="chart-card">
          <template #header>故障类型分布</template>
          <div ref="faultTypeChart" class="chart-box"></div>
        </el-card>
      </el-col>
      <el-col :span="16">
        <el-card class="chart-card">
          <template #header>近 24 小时产能趋势</template>
          <div ref="capacityChart" class="chart-box"></div>
        </el-card>
      </el-col>
    </el-row>
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted } from 'vue'
import * as echarts from 'echarts'
import axios from 'axios'

const statsList = ref([
  { label: '产线 OEE', value: '92.5', unit: '%', icon: 'PieChart', color: '#00d2ff' },
  { label: '当前产能', value: '42', unit: '台/h', icon: 'Finished', color: '#00ff00' },
  { label: '平均修复时间', value: '18', unit: 'min', icon: 'Timer', color: '#ff9800' },
  { label: '一次性合格率', value: '98.2', unit: '%', icon: 'CircleCheck', color: '#4caf50' }
])

const oeeChart = ref(null)
const healthChart = ref(null)
const faultTypeChart = ref(null)
const capacityChart = ref(null)

let charts = []

const initCharts = () => {
  // OEE 实时波动图
  const oee = echarts.init(oeeChart.value, 'dark')
  oee.setOption({
    backgroundColor: 'transparent',
    grid: { left: '3%', right: '4%', bottom: '3%', containLabel: true },
    xAxis: { type: 'category', data: Array.from({length: 12}, (_, i) => `${i*2}:00`) },
    yAxis: { type: 'value', min: 80, max: 100 },
    series: [{
      data: [90, 92, 95, 91, 88, 93, 94, 96, 92, 90, 91, 93],
      type: 'line',
      smooth: true,
      areaStyle: { opacity: 0.2, color: '#00d2ff' },
      lineStyle: { color: '#00d2ff', width: 3 },
      symbol: 'none'
    }]
  })
  
  // 工位健康度 (雷达图)
  const health = echarts.init(healthChart.value, 'dark')
  health.setOption({
    backgroundColor: 'transparent',
    radar: {
      indicator: [
        { name: 'VIN 扫码站', max: 100 },
        { name: '底盘拧紧站', max: 100 },
        { name: '内饰检测站', max: 100 },
        { name: '漆面检测站', max: 100 },
        { name: '成品下线站', max: 100 }
      ],
      splitArea: { show: false },
      axisLine: { lineStyle: { color: 'rgba(255, 255, 255, 0.2)' } }
    },
    series: [{
      type: 'radar',
      data: [{ value: [95, 88, 92, 70, 98], name: '实时健康度' }],
      areaStyle: { color: 'rgba(0, 210, 255, 0.4)' },
      lineStyle: { color: '#00d2ff' }
    }]
  })
  
  // 故障类型分布 (饼图)
  const fault = echarts.init(faultTypeChart.value, 'dark')
  fault.setOption({
    backgroundColor: 'transparent',
    series: [{
      type: 'pie',
      radius: ['40%', '70%'],
      avoidLabelOverlap: false,
      itemStyle: { borderRadius: 10, borderColor: '#0b1a3d', borderWidth: 2 },
      label: { show: false },
      data: [
        { value: 10, name: '扭矩超限' },
        { value: 5, name: '识别失败' },
        { value: 15, name: '读取超时' },
        { value: 8, name: '过载停机' }
      ]
    }]
  })
  
  // 产能趋势 (柱状图)
  const cap = echarts.init(capacityChart.value, 'dark')
  cap.setOption({
    backgroundColor: 'transparent',
    xAxis: { type: 'category', data: Array.from({length: 12}, (_, i) => `${i*2}:00`) },
    yAxis: { type: 'value' },
    series: [{
      data: [35, 38, 42, 40, 30, 45, 48, 44, 42, 40, 38, 41],
      type: 'bar',
      itemStyle: { color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
        { offset: 0, color: '#00d2ff' },
        { offset: 1, color: '#0066ff' }
      ])}
    }]
  })
  
  charts = [oee, health, fault, cap]
}

const handleResize = () => {
  charts.forEach(c => c.resize())
}

onMounted(() => {
  initCharts()
  window.addEventListener('resize', handleResize)
})

onUnmounted(() => {
  window.removeEventListener('resize', handleResize)
})
</script>

<style scoped lang="scss">
.dashboard-container {
  padding: 10px;
  height: 100%;
  overflow-y: auto;
}

.top-stats {
  margin-bottom: 20px;
}

.stat-card {
  .stat-content {
    display: flex;
    align-items: center;
    gap: 15px;
    
    .stat-info {
      .stat-label { font-size: 0.9rem; color: #8ab4f8; }
      .stat-value {
        margin-top: 5px;
        .number { font-size: 1.5rem; font-weight: bold; color: #00d2ff; }
        .unit { font-size: 0.8rem; margin-left: 5px; color: #5c7080; }
      }
    }
  }
}

.charts-row {
  margin-bottom: 20px;
}

.chart-card {
  .chart-box {
    height: 300px;
    width: 100%;
  }
}
</style>
