<template>
  <div class="ai-assistant-container">
    <div class="chat-layout">
      <!-- 侧边栏：知识库概览 -->
      <div class="kb-sidebar">
        <el-card class="kb-card">
          <template #header>
            <div class="card-header">
              <span>RAG 知识库概览</span>
              <el-tag size="small" type="info">静态 JSON</el-tag>
            </div>
          </template>
          <el-scrollbar max-height="600px">
            <div class="kb-section">
              <h5>常见故障码</h5>
              <el-tag v-for="f in knowledgeBase.fault_codes" :key="f.code" size="small" class="kb-tag" @click="askAbout(f.code)">
                {{ f.code }}: {{ f.fault_name }}
              </el-tag>
            </div>
            <div class="kb-section">
              <h5>工位信息</h5>
              <el-tag v-for="s in knowledgeBase.factory_info.stations" :key="s" size="small" type="success" class="kb-tag">
                {{ s }}
              </el-tag>
            </div>
          </el-scrollbar>
        </el-card>
      </div>
      
      <!-- 主聊天窗口 -->
      <div class="chat-window">
        <div class="messages-container" ref="messageBox">
          <div v-for="(msg, index) in messages" :key="index" :class="['message', msg.role]">
            <div class="avatar">
              <el-icon v-if="msg.role === 'assistant'" :size="24"><Cpu /></el-icon>
              <el-icon v-else :size="24"><User /></el-icon>
            </div>
            <div class="content-wrapper">
              <div class="bubble">
                <div v-if="msg.type === 'text'" v-html="msg.content"></div>
                <div v-else-if="msg.type === 'chart'" class="chart-message">
                  <p>{{ msg.text }}</p>
                  <div :id="`chart-${index}`" class="mini-chart"></div>
                </div>
              </div>
              <div class="time">{{ msg.time }}</div>
            </div>
          </div>
          <div v-if="loading" class="message assistant loading">
            <el-icon class="is-loading"><Loading /></el-icon>
            <span>AI 思考中...</span>
          </div>
        </div>
        
        <div class="input-area">
          <el-input v-model="userInput" placeholder="你可以问: 'E101故障怎么处理？' 或 '今天产线OEE是多少？'" @keyup.enter="handleSend" :disabled="loading">
            <template #append>
              <el-button @click="handleSend" :icon="Position" :disabled="loading"></el-button>
            </template>
          </el-input>
          <div class="suggestions">
            <span v-for="s in suggestions" :key="s" @click="userInput = s" class="s-tag">{{ s }}</span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, nextTick } from 'vue'
import * as echarts from 'echarts'
import { ChatOpenAI } from '@langchain/openai'
import knowledgeBase from '../mock/knowledge_base.json'
import { Position, Cpu, User, Loading } from '@element-plus/icons-vue'
import axios from 'axios'

const userInput = ref('')
const loading = ref(false)
const messageBox = ref(null)
const messages = ref([
  {
    role: 'assistant',
    type: 'text',
    content: '你好！我是总装检测线 AI 助手。我可以帮你查询实时数据、诊断故障或检索维保手册。请问有什么可以帮您的？',
    time: new Date().toLocaleTimeString()
  }
])

const suggestions = [
  'E101故障怎么处理？',
  '今天产线OEE是多少？',
  '不良率最高的工位是哪个？',
  '查看底盘拧紧站健康度'
]

const scrollToBottom = async () => {
  await nextTick()
  if (messageBox.value) {
    messageBox.value.scrollTop = messageBox.value.scrollHeight
  }
}

const askAbout = (code) => {
  userInput.value = `${code}故障怎么处理？`
  handleSend()
}

const handleSend = async () => {
  if (!userInput.value || loading.value) return
  
  const text = userInput.value
  userInput.value = ''
  
  messages.value.push({
    role: 'user',
    type: 'text',
    content: text,
    time: new Date().toLocaleTimeString()
  })
  
  loading.value = true
  await scrollToBottom()
  
  try {
    // 逻辑分流：数据查询 vs 故障诊断 (RAG)
    if (text.includes('OEE') || text.includes('产能') || text.includes('不良率')) {
      await handleDataQuery(text)
    } else {
      await handleRAGQuery(text)
    }
  } catch (err) {
    console.error(err)
    messages.value.push({
      role: 'assistant',
      type: 'text',
      content: '抱歉，我现在无法处理您的请求。请稍后再试。',
      time: new Date().toLocaleTimeString()
    })
  } finally {
    loading.value = false
    await scrollToBottom()
  }
}

const handleDataQuery = async (query) => {
  const res = await axios.get('/api/line/stats')
  const data = res.data.data
  
  let content = ''
  let chartType = ''
  
  if (query.includes('OEE')) {
    content = `当前产线 OEE 为 <strong>${data.oee}%</strong>，处于正常水平。`
    chartType = 'gauge'
  } else if (query.includes('不良率')) {
    content = `当前综合不良率为 <strong>${data.defectRate}%</strong>。不良率最高的工位是<strong>内饰检测站</strong>。`
    chartType = 'bar'
  } else {
    content = `当前小时产能为 <strong>${data.capacity} 台</strong>。`
    chartType = 'line'
  }
  
  const msgIndex = messages.value.length
  messages.value.push({
    role: 'assistant',
    type: 'chart',
    text: content,
    chartType,
    time: new Date().toLocaleTimeString()
  })
  
  // 渲染图表
  nextTick(() => {
    renderMiniChart(msgIndex, chartType, data)
  })
}

const renderMiniChart = (index, type, data) => {
  const chartDom = document.getElementById(`chart-${index}`)
  if (!chartDom) return
  const myChart = echarts.init(chartDom, 'dark')
  
  let option = { backgroundColor: 'transparent' }
  if (type === 'gauge') {
    option.series = [{
      type: 'gauge',
      progress: { show: true },
      detail: { valueAnimation: true, formatter: '{value}%', fontSize: 14 },
      data: [{ value: data.oee, name: 'OEE' }],
      radius: '90%'
    }]
  } else if (type === 'bar') {
    option.xAxis = { type: 'category', data: ['VIN', '底盘', '内饰', '漆面', '下线'] }
    option.yAxis = { type: 'value' }
    option.series = [{ data: [0.2, 0.5, 1.2, 0.3, 0.1], type: 'bar', itemStyle: { color: '#ff4d4f' } }]
  }
  
  myChart.setOption(option)
}

const handleRAGQuery = async (query) => {
  // 1. RAG 检索：前端用 JS filter 模拟
  const relatedFault = knowledgeBase.fault_codes.find(f => 
    query.toUpperCase().includes(f.code) || query.includes(f.fault_name)
  )
  
  const context = relatedFault ? 
    `故障库信息：${JSON.stringify(relatedFault)}` : 
    `相关维护手册：${knowledgeBase.manual}`
  
  // 2. 调用通义千问 (API 降级处理)
  const apiKey = 'YOUR_QWEN_API_KEY_HERE'
  let responseText = ''
  
  if (apiKey === 'YOUR_QWEN_API_KEY_HERE') {
    await new Promise(resolve => setTimeout(resolve, 1000))
    if (relatedFault) {
      responseText = `
        <div class="local-agent-badge">知识库检索结果 (本地)</div>
        <p>为您找到 <strong>${relatedFault.code} (${relatedFault.fault_name})</strong> 的诊断信息：</p>
        <p><strong>现象描述：</strong> ${relatedFault.description}</p>
        <p><strong>建议方案：</strong> ${relatedFault.solution}</p>
        <p><strong>历史案例参考：</strong> ${relatedFault.history_cases || '暂无历史记录'}</p>
        <p><strong>预测提示：</strong> 该类故障往往与设备长期高负载运行有关，建议缩短维保周期。</p>
      `
    } else {
      responseText = `您咨询的内容在知识库中未找到特定条目。根据通用维护手册：${knowledgeBase.manual}。如有紧急情况，请联系维保组 (Tel: 555-0199)。`
    }
  } else {
    try {
      const model = new ChatOpenAI({
        openAIApiKey: apiKey,
        configuration: { baseURL: 'https://dashscope.aliyuncs.com/compatible-mode/v1' },
        modelName: 'qwen-turbo',
      })
      const res = await model.invoke(`基于以下知识库内容回答问题：\n${context}\n\n问题：${query}`)
      responseText = res.content.replace(/\n/g, '<br/>')
    } catch (err) {
      responseText = '抱歉，在线服务不可用。已自动切换为本地模式：' + context
    }
  }
  
  messages.value.push({
    role: 'assistant',
    type: 'text',
    content: responseText,
    time: new Date().toLocaleTimeString()
  })
}
</script>

<style scoped lang="scss">
.ai-assistant-container {
  height: 100%;
  padding: 10px;
}

.chat-layout {
  display: flex;
  height: 100%;
  gap: 20px;
}

.kb-sidebar {
  width: 300px;
  .kb-card { height: 100%; }
  .kb-section {
    margin-bottom: 20px;
    h5 { color: #00d2ff; margin-bottom: 10px; }
    .kb-tag { margin: 0 5px 5px 0; cursor: pointer; }
  }
}

.chat-window {
  flex: 1;
  display: flex;
  flex-direction: column;
  background: rgba(0, 0, 0, 0.2);
  border-radius: 8px;
  overflow: hidden;
}

.messages-container {
  flex: 1;
  padding: 20px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 20px;
  
  .message {
    display: flex;
    gap: 12px;
    max-width: 80%;
    
    &.user {
      align-self: flex-end;
      flex-direction: row-reverse;
      .bubble { background: #0066ff; color: #fff; }
    }
    
    &.assistant {
      align-self: flex-start;
      .bubble { background: #1f2d4d; color: #e0e0e0; border: 1px solid rgba(0, 210, 255, 0.2); }
    }
    
    .avatar {
      width: 36px;
      height: 36px;
      border-radius: 50%;
      background: rgba(0, 210, 255, 0.1);
      display: flex;
      align-items: center;
      justify-content: center;
      color: #00d2ff;
    }
    
    .bubble {
      padding: 12px 16px;
      border-radius: 12px;
      line-height: 1.5;
      font-size: 0.95rem;
      word-break: break-all;
    }
    
    .time {
      font-size: 0.75rem;
      color: #5c7080;
      margin-top: 5px;
      text-align: right;
    }
  }
}

.mini-chart {
  width: 300px;
  height: 150px;
  margin-top: 10px;
}

.input-area {
  padding: 20px;
  background: rgba(11, 26, 61, 0.8);
  border-top: 1px solid rgba(255, 255, 255, 0.1);
  
  .suggestions {
    margin-top: 10px;
    display: flex;
    gap: 10px;
    .s-tag {
      font-size: 0.8rem;
      color: #8ab4f8;
      cursor: pointer;
      padding: 2px 8px;
      border: 1px solid rgba(138, 180, 248, 0.3);
      border-radius: 12px;
      &:hover { background: rgba(138, 180, 248, 0.1); }
    }
  }
}
</style>
