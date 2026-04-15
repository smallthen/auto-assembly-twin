import Mock from 'mockjs'
import { faker } from '@faker-js/faker'

// 产线实时数据
Mock.mock('/api/line/stats', 'get', {
  code: 200,
  data: {
    oee: () => Mock.mock('@integer(85, 98)'),
    capacity: () => Mock.mock('@integer(30, 50)'), // 每小时产能
    defectRate: () => Mock.mock('@float(0.1, 1.5, 2, 2)'), // 不良率
    downtime: () => Mock.mock('@integer(0, 30)'), // 停机时长(min)
    mttr: () => Mock.mock('@integer(10, 25)'), // 平均修复时间(min)
  }
})

// 一车一档追溯数据
Mock.mock(/\/api\/traceability\/\w+/, 'get', (options) => {
  const sn = options.url.split('/').pop()
  const timelineCount = 20
  const torqueData = []
  const visionStatus = []
  
  for (let i = 0; i < timelineCount; i++) {
    torqueData.push([
      `10:${i < 10 ? '0' + i : i}:00`,
      (40 + Math.random() * 5).toFixed(2)
    ])
    visionStatus.push([
      `10:${i < 10 ? '0' + i : i}:00`,
      Math.random() > 0.05 ? 1 : 0 // 1-合格, 0-不合格
    ])
  }

  return {
    code: 200,
    data: {
      sn,
      vin: faker.vehicle.vin(),
      model: faker.vehicle.model(),
      status: '已完成',
      processChain: [
        { name: '物料入厂', time: '09:00:15', status: 'success' },
        { name: 'VIN扫码', time: '09:45:22', status: 'success' },
        { name: '底盘拧紧', time: '10:05:10', status: 'success' },
        { name: '视觉检测', time: '10:15:45', status: 'success' },
        { name: 'PLC强互锁记录', time: '10:16:00', status: 'success' },
        { name: '整车下线', time: '10:30:00', status: 'success' }
      ],
      charts: {
        torque: torqueData,
        vision: visionStatus
      }
    }
  }
})

// 设备状态模拟
Mock.mock('/api/devices/status', 'get', {
  code: 200,
  data: [
    { id: 'gun-01', name: '拧紧枪 #1', status: 'running' },
    { id: 'cam-01', name: '视觉相机 #1', status: 'running' },
    { id: 'scan-01', name: '扫码枪 #1', status: 'fault', faultCode: 'E303' },
    { id: 'belt-01', name: '主传送带', status: 'running' },
    { id: 'plc-01', name: '中控PLC', status: 'running' }
  ]
})
