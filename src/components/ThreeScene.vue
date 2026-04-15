<template>
  <div class="three-container" ref="container">
    <div class="controls-overlay">
      <el-card class="status-panel">
        <template #header>
          <div class="card-header">
            <span>产线实时状态</span>
            <el-tag :type="statusType" size="small">{{ lineStatus }}</el-tag>
          </div>
        </template>
        <div class="device-list">
          <div v-for="device in devices" :key="device.id" class="device-item" @click="handleDeviceClick(device)">
            <span class="status-dot" :class="device.status"></span>
            <span class="device-name">{{ device.name }}</span>
            <el-tag v-if="device.status === 'fault'" type="danger" size="small" class="fault-code">{{ device.faultCode
              }}</el-tag>
          </div>
        </div>
      </el-card>

      <!-- 环境信息看板 -->
      <el-card class="env-panel">
        <template #header>
          <div class="card-header">
            <span>厂房环境与能耗</span>
            <el-tag type="success" size="small">Green Energy</el-tag>
          </div>
        </template>
        <div class="env-stats">
          <div class="env-item">
            <span class="label">温度:</span>
            <span class="value">{{ knowledgeBase.environment.temperature }}</span>
          </div>
          <div class="env-item">
            <span class="label">湿度:</span>
            <span class="value">{{ knowledgeBase.environment.humidity }}</span>
          </div>
          <div class="env-item">
            <span class="label">能耗:</span>
            <span class="value">{{ knowledgeBase.environment.energy_consumption.today_total }}</span>
          </div>
          <div class="env-item">
            <span class="label">安全:</span>
            <span class="value status-secure">{{ knowledgeBase.environment.safety_status }}</span>
          </div>
        </div>
      </el-card>

      <div class="interaction-tip">
        <el-alert title="点击场景中的设备或车架可查看详细信息" type="info" :closable="false" show-icon />
      </div>
    </div>

    <!-- 车架详情弹窗 -->
    <el-dialog v-model="showProductDialog" title="产品工艺实时档案" width="400px">
      <div v-if="selectedProduct" class="product-detail">
        <div class="detail-header">
          <el-icon :size="40" color="#00d2ff">
            <Van />
          </el-icon>
          <h3>{{ selectedProduct.name }}</h3>
        </div>
        <el-descriptions :column="1" border size="small">
          <el-descriptions-item label="当前工序">{{ selectedProduct.stage }}</el-descriptions-item>
          <el-descriptions-item label="进入时间">{{ selectedProduct.entryTime }}</el-descriptions-item>
          <el-descriptions-item label="质量判定">
            <el-tag type="success">合格</el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="实时位置">X: {{ selectedProduct.x.toFixed(2) }}</el-descriptions-item>
        </el-descriptions>
      </div>
    </el-dialog>

    <!-- AI 诊断弹窗 -->
    <el-dialog v-model="showAIDialog" :title="`AI 故障诊断: ${selectedDevice?.name}`" width="50%" draggable>
      <div v-if="loadingAI" class="loading-container">
        <el-skeleton :rows="5" animated />
        <p>AI 正在分析故障原因并调取维修手册...</p>
      </div>
      <div v-else class="ai-result">
        <el-descriptions title="设备信息" :column="2" border>
          <el-descriptions-item label="设备名称">{{ selectedDevice?.name }}</el-descriptions-item>
          <el-descriptions-item label="故障代码">
            <el-tag type="danger">{{ selectedDevice?.faultCode }}</el-tag>
          </el-descriptions-item>
        </el-descriptions>

        <div class="ai-diagnosis-content">
          <h4>诊断结果 (通义千问 Qwen-Turbo 提供):</h4>
          <div class="diagnosis-text" v-html="aiResponse"></div>
        </div>
      </div>
      <template #footer>
        <el-button @click="showAIDialog = false">关闭</el-button>
        <el-button type="primary" @click="handleAIFix">模拟下发维修任务</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted, computed } from 'vue'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader'
import { CSS2DRenderer, CSS2DObject } from 'three/examples/jsm/renderers/CSS2DRenderer'
import { gsap } from 'gsap'
import { ChatOpenAI } from '@langchain/openai'
import { ElMessage } from 'element-plus'
import { Van } from '@element-plus/icons-vue'
import knowledgeBase from '../mock/knowledge_base.json'

const container = ref(null)
const devices = ref([])
const showAIDialog = ref(false)
const showProductDialog = ref(false)
const selectedDevice = ref(null)
const selectedProduct = ref(null)
const loadingAI = ref(false)
const aiResponse = ref('')

const lineStatus = computed(() => {
  return devices.value.some(d => d.status === 'fault') ? '运行受阻' : '正常运行'
})

const statusType = computed(() => {
  return devices.value.some(d => d.status === 'fault') ? 'danger' : 'success'
})

// 初始化 Three.js 场景
let scene, camera, renderer, labelRenderer, controls, animationId
const deviceObjects = []
const productObjects = []

const initThree = () => {
  scene = new THREE.Scene()
  scene.background = new THREE.Color(0x050c1f)
  scene.fog = new THREE.FogExp2(0x050c1f, 0.02)

  camera = new THREE.PerspectiveCamera(75, container.value.clientWidth / container.value.clientHeight, 0.1, 1000)
  camera.position.set(20, 15, 25)

  renderer = new THREE.WebGLRenderer({ antialias: true })
  renderer.setSize(container.value.clientWidth, container.value.clientHeight)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  container.value.appendChild(renderer.domElement)

  // 初始化 CSS2D 渲染器
  labelRenderer = new CSS2DRenderer()
  labelRenderer.setSize(container.value.clientWidth, container.value.clientHeight)
  labelRenderer.domElement.style.position = 'absolute'
  labelRenderer.domElement.style.top = '0px'
  labelRenderer.domElement.style.left = '0px'
  labelRenderer.domElement.style.pointerEvents = 'none'
  labelRenderer.domElement.style.zIndex = '100' // 确保在最上层
  container.value.appendChild(labelRenderer.domElement)

  controls = new OrbitControls(camera, renderer.domElement)
  controls.enableDamping = true
  controls.maxPolarAngle = Math.PI / 2.1

  // 光源
  const ambientLight = new THREE.AmbientLight(0xffffff, 1)
  scene.add(ambientLight)

  const directionalLight = new THREE.DirectionalLight(0xffffff, 2)
  directionalLight.position.set(20, 30, 20)
  directionalLight.castShadow = true
  directionalLight.shadow.mapSize.set(2048, 2048)
  scene.add(directionalLight)

  // 地面
  const floorGeom = new THREE.PlaneGeometry(200, 200)
  const floorMat = new THREE.MeshStandardMaterial({
    color: 0x111111,
    metalness: 0.5,
    roughness: 0.8
  })
  const floor = new THREE.Mesh(floorGeom, floorMat)
  floor.rotation.x = -Math.PI / 2
  floor.receiveShadow = true
  scene.add(floor)

  const gridHelper = new THREE.GridHelper(200, 100, 0x333333, 0x111111)
  gridHelper.position.y = 0.01
  scene.add(gridHelper)

  // 搭建传送带和工站
  createConveyor()
  createIndustrialStations()

  window.addEventListener('resize', onWindowResize)
  animate()

  startAutoFaultSimulation()
}

// 模拟创建工业传送带
const createConveyor = () => {
  const conveyorGroup = new THREE.Group()
  scene.add(conveyorGroup)

  const geometry = new THREE.BoxGeometry(30, 0.8, 5)
  const material = new THREE.MeshStandardMaterial({ color: 0x222222, metalness: 0.9, roughness: 0.2 })
  const conveyor = new THREE.Mesh(geometry, material)
  conveyor.position.y = 0.4
  conveyor.receiveShadow = true
  conveyorGroup.add(conveyor)

  // 传送带侧边工业质感护栏
  const railGeom = new THREE.BoxGeometry(30, 0.5, 0.15)
  const railMat = new THREE.MeshStandardMaterial({ color: 0x333333, metalness: 1 })
  for (let i = -1; i <= 1; i += 2) {
    const rail = new THREE.Mesh(railGeom, railMat)
    rail.position.set(0, 0.8, i * 2.5)
    conveyorGroup.add(rail)

    // 增加护栏立柱
    for (let j = -15; j <= 15; j += 5) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1, 0.2), railMat)
      post.position.set(j, 0.5, i * 2.5)
      conveyorGroup.add(post)
    }
  }

  // 传送带上的产品 (车架)
  for (let i = 0; i < 5; i++) {
    const carGroup = new THREE.Group()
    // 车身主体
    const carBody = new THREE.Mesh(
      new THREE.BoxGeometry(3.5, 1, 2.2),
      new THREE.MeshStandardMaterial({ color: 0xaaaaaa, metalness: 0.7 })
    )
    carBody.position.y = 1
    carGroup.add(carBody)

    // 细节
    const topPart = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 0.8, 1.8),
      new THREE.MeshStandardMaterial({ color: 0x999999 })
    )
    topPart.position.y = 1.9
    carGroup.add(topPart)

    carGroup.position.set(-10 + i * 6, 0.25, 0)
    carGroup.userData = {
      type: 'product',
      id: `PROD-${i}`,
      name: `车架-00${i + 1}`,
      stage: i < 2 ? '待检测' : (i === 2 ? '检测中' : '已入库'),
      entryTime: '14:20:00'
    }
    scene.add(carGroup)
    productObjects.push(carGroup)

    // 添加产品标签
    const pLabelDiv = document.createElement('div')
    pLabelDiv.className = 'product-label'
    pLabelDiv.textContent = `SN: ${carGroup.userData.id}`
    const pLabel = new CSS2DObject(pLabelDiv)
    pLabel.position.set(0, 3, 0)
    carGroup.add(pLabel)

    // 移动动画
    gsap.to(carGroup.position, {
      x: carGroup.position.x + 6,
      duration: 6,
      repeat: -1,
      ease: "none",
      onUpdate: () => {
        if (carGroup.position.x > 15) carGroup.position.x = -15
      }
    })
  }
}

const loader = new GLTFLoader()

// 模拟创建更真实的工业工站 (使用开源 GLTF 模型库)
const createIndustrialStations = () => {
  const stations = [
    { id: 'station-01', name: 'VIN 扫码机器人', type: 'robot', pos: [-10, 0, 0], status: 'running' },
    { id: 'station-02', name: '底盘拧紧机器人', type: 'robot', pos: [0, 0, 0], status: 'running' },
    { id: 'station-03', name: '视觉检测工站', type: 'camera_array', pos: [10, 0, 0], status: 'fault', faultCode: 'E202' }
  ]

  devices.value = stations.map(s => ({ ...s, status: s.status, faultCode: s.faultCode }))

  stations.forEach(cfg => {
    const group = new THREE.Group()
    group.position.set(...cfg.pos)
    scene.add(group)

    // 添加 CSS2D 文字描述标签
    const labelDiv = document.createElement('div')
    labelDiv.className = 'device-label'
    labelDiv.innerHTML = `
      <div class="label-title">${cfg.name}</div>
      <div class="label-status ${cfg.status}">${cfg.status === 'fault' ? 'FAULT: ' + cfg.faultCode : 'NORMAL'}</div>
    `
    const label = new CSS2DObject(labelDiv)
    label.position.set(0, 8, 0) // 设置高一点，避免被模型挡住
    group.add(label)

    // 底座
    const baseGeom = new THREE.BoxGeometry(5, 0.5, 5)
    const baseMat = new THREE.MeshStandardMaterial({ color: 0x222222, metalness: 0.9, roughness: 0.1 })
    const base = new THREE.Mesh(baseGeom, baseMat)
    base.position.y = 0.25
    group.add(base)

    if (cfg.type === 'robot') {
      // 加载开源工业模型
      const robotUrl = 'https://threejs.org/examples/models/gltf/RobotExpressive/RobotExpressive.glb'
      loader.load(robotUrl, (gltf) => {
        const model = gltf.scene
        model.scale.set(0.6, 0.6, 0.6)
        model.position.y = 0.5
        model.rotation.y = Math.PI / 2

        // 标记可交互对象
        model.traverse(node => {
          if (node.isMesh) {
            node.userData = cfg
            deviceObjects.push(node)
            node.castShadow = true
            node.receiveShadow = true
            // 如果故障，设置红色自发光
            if (cfg.status === 'fault') {
              node.material.emissive = new THREE.Color(0xff0000)
              node.material.emissiveIntensity = 0.5
            }
          }
        })
        group.add(model)

        // 动画效果
        const mixer = new THREE.AnimationMixer(model)
        const action = mixer.clipAction(gltf.animations.find(a => a.name === 'Wave') || gltf.animations[0])
        action.play()

        // 在主渲染循环中更新 mixer
        const clock = new THREE.Clock()
        const updateMixer = () => {
          mixer.update(clock.getDelta())
          requestAnimationFrame(updateMixer)
        }
        updateMixer()
      }, undefined, (err) => {
        console.warn('GLTF 模型加载失败，降级为精细几何体：', err)
        createDetailedRobot(group, cfg)
      })
    } else {
      createDetailedCameraArray(group, cfg)
    }
  })
}

const createDetailedRobot = (group, cfg) => {
  const robotGroup = new THREE.Group()
  robotGroup.position.y = 0.5
  group.add(robotGroup)

  const armMat = new THREE.MeshStandardMaterial({ color: 0xffcc00, metalness: 0.8, roughness: 0.2 })
  const jointMat = new THREE.MeshStandardMaterial({ color: 0x333333, metalness: 0.9 })

  // 第一段关节 (Base)
  const baseJoint = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.2, 0.8, 32), jointMat)
  robotGroup.add(baseJoint)

  // 大臂 (Lower Arm)
  const arm1Group = new THREE.Group()
  arm1Group.position.y = 0.4
  robotGroup.add(arm1Group)
  const arm1 = new THREE.Mesh(new THREE.BoxGeometry(0.8, 4, 0.8), armMat)
  arm1.position.y = 2
  arm1Group.add(arm1)

  // 第二关节 (Elbow)
  const joint2 = new THREE.Mesh(new THREE.SphereGeometry(0.6), jointMat)
  joint2.position.y = 4
  arm1Group.add(joint2)

  // 小臂 (Upper Arm)
  const arm2Group = new THREE.Group()
  arm2Group.position.y = 4
  arm1Group.add(arm2Group)
  const arm2 = new THREE.Mesh(new THREE.BoxGeometry(0.6, 3.5, 0.6), armMat)
  arm2.position.y = 1.75
  arm2Group.add(arm2)

  // 腕部与工具端 (Wrist & Tool)
  const toolGroup = new THREE.Group()
  toolGroup.position.y = 3.5
  arm2Group.add(toolGroup)

  const toolBase = new THREE.Mesh(new THREE.SphereGeometry(0.4), jointMat)
  toolGroup.add(toolBase)

  const tool = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.3, 1.2), jointMat)
  tool.position.z = 0.6
  tool.rotation.x = Math.PI / 2
  tool.userData = cfg
  toolGroup.add(tool)
  deviceObjects.push(tool)

  // 复杂联动动画
  gsap.to(arm1Group.rotation, { z: 0.2, duration: 3, repeat: -1, yoyo: true, ease: "sine.inOut" })
  gsap.to(arm2Group.rotation, { z: -0.4, duration: 2.5, repeat: -1, yoyo: true, ease: "sine.inOut" })
  gsap.to(robotGroup.rotation, { y: Math.PI / 4, duration: 5, repeat: -1, yoyo: true, ease: "sine.inOut" })
}

const createDetailedCameraArray = (group, cfg) => {
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x555555, metalness: 0.7 })
  const camMat = new THREE.MeshStandardMaterial({
    color: cfg.status === 'fault' ? 0xff0000 : 0x00ff00,
    emissive: cfg.status === 'fault' ? 0xff0000 : 0x00ff00,
    emissiveIntensity: 0.5
  })

  // 门架结构
  const post1 = new THREE.Mesh(new THREE.BoxGeometry(0.2, 8, 0.2), frameMat)
  post1.position.set(-2, 4, 0)
  group.add(post1)

  const post2 = new THREE.Mesh(new THREE.BoxGeometry(0.2, 8, 0.2), frameMat)
  post2.position.set(2, 4, 0)
  group.add(post2)

  const beam = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.2, 0.2), frameMat)
  beam.position.set(0, 8, 0)
  group.add(beam)

  // 相机阵列
  for (let i = -1; i <= 1; i++) {
    const cam = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.6, 1), camMat)
    cam.position.set(i * 1.5, 7.5, 0)
    cam.rotation.x = Math.PI / 4
    cam.userData = cfg
    group.add(cam)
    deviceObjects.push(cam)

    if (cfg.status === 'fault') {
      gsap.to(cam.material, { emissiveIntensity: 2, duration: 0.5, repeat: -1, yoyo: true })
    }
  }
}

// 自动模拟故障弹窗
const startAutoFaultSimulation = () => {
  setTimeout(() => {
    const faultDevice = devices.value.find(d => d.status === 'fault')
    if (faultDevice) {
      handleDeviceClick(faultDevice)
      ElMessage({
        message: `检测到 ${faultDevice.name} 发生 ${faultDevice.faultCode} 故障，AI Agent 已介入诊断`,
        type: 'warning',
        duration: 5000,
        showClose: true
      })
    }
  }, 3000)
}

const handleDeviceClick = async (device) => {
  if (device.status !== 'fault') return

  selectedDevice.value = device
  showAIDialog.value = true
  loadingAI.value = true

  try {
    // 寻找知识库中的匹配项
    const faultInfo = knowledgeBase.fault_codes.find(f => f.code === device.faultCode) || {}

    // 调用通义千问 (这里模拟 LangChain 调用)
    // 提示词工程
    const prompt = `
      你是工业设备专家。根据以下故障信息提供详细诊断：
      故障代码：${device.faultCode}
      故障名称：${faultInfo.fault_name}
      描述：${faultInfo.description}
      历史案例：${faultInfo.history_cases}

      请输出：
      1. 故障根因分析
      2. 分步排查方案
      3. 标准解决流程

      请使用 Markdown 格式。
    `

    // 使用 LangChain 调用通义千问 (Qwen-Turbo)
    // 自动降级逻辑：如果 API KEY 为占位符或请求失败，则进入“本地模式”
    const apiKey = 'YOUR_QWEN_API_KEY_HERE'

    if (apiKey === 'YOUR_QWEN_API_KEY_HERE') {
      // 模拟本地 Agent 响应
      await new Promise(resolve => setTimeout(resolve, 1500))
      aiResponse.value = `
        <div class="local-agent-badge">本地 Agent 已介入 (API 未配置)</div>
        <p><strong>故障根因分析：</strong> 根据产线实时遥测数据，该故障属于 <strong>${faultInfo.fault_name || '未知故障'}</strong>。根因可能是：${faultInfo.description || '设备通讯中断或传感器读数异常'}。</p>
        <p><strong>分步排查方案：</strong>
          <ol>
            <li>检查工位 ${device.name} 的电源指示灯是否正常；</li>
            <li>执行硬件复位操作并观察 PLC 心跳信号；</li>
            <li>参照知识库 E-Code ${device.faultCode} 进行深度检查。</li>
          </ol>
        </p>
        <p><strong>标准解决流程：</strong> ${faultInfo.solution || '请联系现场维保工程师进行手动复位。'}</p>
        <p><strong>维保文档参考：</strong> <a href="${faultInfo.doc_link || '#'}" target="_blank" style="color: #00d2ff; text-decoration: underline;">${faultInfo.fault_name} 技术手册.pdf</a></p>
        <p><strong>预测性维护建议：</strong> 该设备在过去 24 小时内抖动率上升了 12%，建议在本次排修中一并更换轴承。</p>
      `
    } else {
      const model = new ChatOpenAI({
        openAIApiKey: apiKey,
        configuration: { baseURL: 'https://dashscope.aliyuncs.com/compatible-mode/v1' },
        modelName: 'qwen-turbo',
      })
      const res = await model.invoke(prompt)
      aiResponse.value = res.content.replace(/\n/g, '<br/>')
    }
  } catch (err) {
    console.error(err)
    aiResponse.value = 'AI 服务暂时不可用，请检查 API Key 配置。'
  } finally {
    loadingAI.value = false
  }
}

const onWindowResize = () => {
  camera.aspect = container.value.clientWidth / container.value.clientHeight
  camera.updateProjectionMatrix()
  renderer.setSize(container.value.clientWidth, container.value.clientHeight)
  labelRenderer.setSize(container.value.clientWidth, container.value.clientHeight)
}

const animate = () => {
  animationId = requestAnimationFrame(animate)
  controls.update()
  renderer.render(scene, camera)
  labelRenderer.render(scene, camera)
}

const handleAIFix = () => {
  ElMessage.success('维修任务已下发至维保人员手持终端 (工单号: TICKET-8829)')
  showAIDialog.value = false
}

onMounted(() => {
  initThree()

  // 鼠标点击拾取
  const raycaster = new THREE.Raycaster()
  const mouse = new THREE.Vector2()

  const onClick = (event) => {
    const rect = renderer.domElement.getBoundingClientRect()
    mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1
    mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1

    raycaster.setFromCamera(mouse, camera)

    // 优先检测设备点击
    const deviceIntersects = raycaster.intersectObjects(deviceObjects)
    if (deviceIntersects.length > 0) {
      handleDeviceClick(deviceIntersects[0].object.userData)
      return
    }

    // 检测车架点击 (递归搜索 Group 内部)
    const productIntersects = raycaster.intersectObjects(productObjects, true)
    if (productIntersects.length > 0) {
      // 向上寻找包含 userData 的 Group
      let obj = productIntersects[0].object
      while (obj && !obj.userData.type) {
        obj = obj.parent
      }
      if (obj && obj.userData.type === 'product') {
        selectedProduct.value = { ...obj.userData, x: obj.position.x }
        showProductDialog.value = true
      }
    }
  }

  renderer.domElement.addEventListener('click', onClick)
})

onUnmounted(() => {
  cancelAnimationFrame(animationId)
  window.removeEventListener('resize', onWindowResize)
  if (labelRenderer && labelRenderer.domElement) {
    container.value?.removeChild(labelRenderer.domElement)
  }
})
</script>

<style scoped lang="scss">
.three-container {
  width: 100%;
  height: 100%;
  position: relative;
  border-radius: 8px;
  overflow: hidden;
}

.controls-overlay {
  position: absolute;
  top: 20px;
  left: 20px;
  width: 300px;
  pointer-events: none;
  z-index: 10;
  display: flex;
  flex-direction: column;
  gap: 15px;

  .status-panel,
  .env-panel,
  .interaction-tip {
    pointer-events: auto;
  }
}

.env-panel {
  .env-stats {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 10px;

    .env-item {
      font-size: 0.85rem;

      .label {
        color: #8ab4f8;
        margin-right: 5px;
      }

      .value {
        font-weight: bold;
        color: #00d2ff;
      }

      .status-secure {
        color: #52c41a;
      }
    }
  }
}

.product-detail {
  .detail-header {
    display: flex;
    align-items: center;
    gap: 15px;
    margin-bottom: 20px;

    h3 {
      margin: 0;
      color: #00d2ff;
    }
  }
}

.device-list {
  .device-item {
    display: flex;
    align-items: center;
    padding: 10px;
    border-radius: 4px;
    cursor: pointer;
    transition: background 0.3s;

    &:hover {
      background: rgba(0, 150, 255, 0.1);
    }

    .status-dot {
      width: 10px;
      height: 10px;
      border-radius: 50%;
      margin-right: 12px;

      &.running {
        background-color: #00ff00;
        box-shadow: 0 0 8px #00ff00;
      }

      &.fault {
        background-color: #ff0000;
        box-shadow: 0 0 8px #ff0000;
      }

      &.stop {
        background-color: #999;
      }
    }

    .device-name {
      flex: 1;
      font-size: 0.9rem;
    }

    .fault-code {
      font-family: monospace;
    }
  }
}

.loading-container {
  text-align: center;
  padding: 40px;

  p {
    margin-top: 20px;
    color: #8ab4f8;
  }
}

.ai-diagnosis-content {
  margin-top: 20px;
  background: rgba(0, 0, 0, 0.2);
  padding: 15px;
  border-radius: 8px;
  border-left: 4px solid #00d2ff;

  h4 {
    margin-top: 0;
    color: #00d2ff;
  }

  .diagnosis-text {
    line-height: 1.6;
    color: #e0e0e0;
  }
}
</style>

<style lang="scss">
.device-label {
  pointer-events: none;
  background: rgba(11, 26, 61, 0.85);
  border: 1px solid #00d2ff;
  border-radius: 4px;
  padding: 8px 12px;
  color: #fff;
  font-family: 'PingFang SC', 'Microsoft YaHei', sans-serif;
  box-shadow: 0 0 15px rgba(0, 210, 255, 0.3);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  min-width: 120px;

  .label-title {
    font-size: 14px;
    font-weight: bold;
    color: #00d2ff;
  }

  .label-status {
    font-size: 11px;
    padding: 2px 6px;
    border-radius: 2px;
    background: rgba(255, 255, 255, 0.1);

    &.running {
      color: #52c41a;
    }

    &.fault {
      color: #ff4d4f;
      background: rgba(255, 77, 79, 0.1);
    }
  }
}

.product-label {
  pointer-events: none;
  background: rgba(0, 0, 0, 0.5);
  color: #8ab4f8;
  padding: 2px 6px;
  border-radius: 2px;
  font-size: 10px;
  border: 1px solid rgba(138, 180, 248, 0.3);
}
</style>
