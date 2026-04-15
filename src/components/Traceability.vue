<template>
  <div class="traceability-container">
    <div class="search-bar">
      <el-input v-model="snInput" placeholder="请输入产品序列号 (如: SN-20240415-001)" clearable style="width: 400px">
        <template #append>
          <el-button @click="handleSearch" type="primary">追溯检索</el-button>
        </template>
      </el-input>
      <el-button type="info" @click="handleRandom" plain style="margin-left: 10px">随机生成</el-button>
    </div>
    
    <div v-if="loading" class="loading-state">
      <el-skeleton :rows="10" animated />
    </div>
    
    <div v-else-if="traceData" class="trace-content">
      <el-row :gutter="20">
        <!-- 基础信息 -->
        <el-col :span="6">
          <el-card class="info-card">
            <template #header>
              <div class="card-header">
                <span>车辆基础档案</span>
                <el-tag type="success" size="small">{{ traceData.status }}</el-tag>
              </div>
            </template>
            <el-descriptions :column="1" border size="small">
              <el-descriptions-item label="序列号">{{ traceData.sn }}</el-descriptions-item>
              <el-descriptions-item label="VIN 码">{{ traceData.vin }}</el-descriptions-item>
              <el-descriptions-item label="车型">{{ traceData.model }}</el-descriptions-item>
              <el-descriptions-item label="生产线下线">2024-04-15</el-descriptions-item>
            </el-descriptions>
          </el-card>
          
          <el-card class="timeline-card" style="margin-top: 20px">
            <template #header>全链路追溯链条</template>
            <el-timeline>
              <el-timeline-item v-for="node in traceData.processChain" :key="node.name" :timestamp="node.time" :type="node.status" size="large">
                {{ node.name }}
              </el-timeline-item>
            </el-timeline>
          </el-card>
        </el-col>
        
        <!-- 异构数据对齐图表 -->
        <el-col :span="18">
          <el-card class="timeline-chart-card">
            <template #header>异构数据对齐分析 (拧紧扭矩 vs 视觉检测)</template>
            <div ref="timelineChart" class="timeline-chart-box"></div>
            <div class="chart-legend">
              <p><i class="dot blue"></i> 蓝色折线：底盘拧紧站实时扭矩 (N·m)</p>
              <p><i class="dot green"></i> 绿色阶梯：视觉检测合格状态 (1=合格, 0=不合格)</p>
            </div>
          </el-card>
        </el-col>
      </el-row>
    </div>
    
    <el-empty v-else description="请输入产品序列号开始追溯" />
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted } from 'vue'
import * as echarts from 'echarts'
import axios from 'axios'

const snInput = ref('')
const loading = ref(false)
const traceData = ref(null)
const timelineChart = ref(null)
let chartInstance = null

const handleSearch = async () => {
  if (!snInput.value) return
  loading.value = true
  try {
    const res = await axios.get(`/api/traceability/${snInput.value}`)
    traceData.value = res.data.data
    // 给 DOM 渲染时间
    setTimeout(initTimelineChart, 100)
  } catch (err) {
    console.error(err)
  } finally {
    loading.value = false
  }
}

const handleRandom = () => {
  snInput.value = `SN-20240415-00${Math.floor(Math.random() * 900) + 100}`
  handleSearch()
}

const initTimelineChart = () => {
  if (!timelineChart.value || !traceData.value) return
  
  if (chartInstance) chartInstance.dispose()
  chartInstance = echarts.init(timelineChart.value, 'dark')
  
  const option = {
    backgroundColor: 'transparent',
    tooltip: { trigger: 'axis' },
    legend: { data: ['扭矩数据', '视觉状态'], bottom: 10 },
    grid: { left: '3%', right: '4%', bottom: '15%', containLabel: true },
    xAxis: {
      type: 'category',
      boundaryGap: false,
      data: traceData.value.charts.torque.map(d => d[0]),
      axisLine: { lineStyle: { color: '#8ab4f8' } }
    },
    yAxis: [
      {
        name: '扭矩 (N·m)',
        type: 'value',
        min: 35, max: 50,
        axisLine: { lineStyle: { color: '#00d2ff' } }
      },
      {
        name: '视觉状态',
        type: 'value',
        min: 0, max: 1.2,
        interval: 1,
        axisLine: { lineStyle: { color: '#00ff00' } }
      }
    ],
    series: [
      {
        name: '扭矩数据',
        type: 'line',
        data: traceData.value.charts.torque.map(d => d[1]),
        smooth: true,
        lineStyle: { color: '#00d2ff', width: 2 },
        symbol: 'none'
      },
      {
        name: '视觉状态',
        type: 'line',
        step: 'start',
        yAxisIndex: 1,
        data: traceData.value.charts.vision.map(d => d[1]),
        lineStyle: { color: '#00ff00', width: 2 },
        areaStyle: { color: 'rgba(0, 255, 0, 0.1)' },
        symbol: 'none'
      }
    ]
  }
  
  chartInstance.setOption(option)
}

const handleResize = () => {
  chartInstance && chartInstance.resize()
}

onMounted(() => {
  window.addEventListener('resize', handleResize)
})

onUnmounted(() => {
  window.removeEventListener('resize', handleResize)
})
</script>

<style scoped lang="scss">
.traceability-container {
  padding: 20px;
  height: 100%;
  overflow-y: auto;
}

.search-bar {
  margin-bottom: 30px;
  display: flex;
  justify-content: center;
  align-items: center;
}

.trace-content {
  .info-card, .timeline-card, .timeline-chart-card {
    height: 100%;
  }
}

.timeline-chart-box {
  height: 500px;
  width: 100%;
}

.chart-legend {
  margin-top: 15px;
  padding: 10px;
  background: rgba(255, 255, 255, 0.05);
  border-radius: 4px;
  font-size: 0.85rem;
  color: #8ab4f8;
  
  p { margin: 5px 0; display: flex; align-items: center; gap: 8px; }
  .dot { width: 8px; height: 8px; border-radius: 50%; }
  .dot.blue { background: #00d2ff; }
  .dot.green { background: #00ff00; }
}
</style>
