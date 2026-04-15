# 汽车总装检测线数字孪生可视化看板 + AI 故障诊断助手

这是一个纯前端开发的工业 4.0 数字孪生演示项目，集成了 3D 建模、实时数据监控、全链路追溯以及基于 RAG 的 AI 故障诊断。

## 🚀 核心功能

- **3D 数字孪生**：基于 Three.js 实现的产线实时状态映射。
- **AI 诊断助手**：利用 LangChain.js 调用通义千问 (Qwen-Turbo) 进行 RAG 知识库检索。
- **数据追溯**：一车一档全链路数据对齐展示。
- **实时看板**：工业级 ECharts 模版展示 OEE、产能及健康度。

## 🛠️ 技术栈

- **框架**: Vue 3 + Vite
- **3D/图表**: Three.js + ECharts
- **UI**: Element Plus
- **AI**: LangChain.js + 通义千问 API
- **数据**: Mock.js + Faker.js

## 📦 快速启动

1. 安装依赖：
   ```bash
   npm install
   ```
2. 启动开发服务器：
   ```bash
   npm run dev
   ```
3. 构建生产版本：
   ```bash
   npm run build
   ```

## 🌐 部署到 Vercel

1. 将本项目上传至 GitHub 仓库。
2. 登录 [Vercel](https://vercel.com/) 并导入该仓库。
3. 框架选择 **Vite**，点击 **Deploy**。
4. 部署完成后即可获得永久在线链接。

## 📝 Demo 说明

本 Demo 模拟了汽车总装线中拧紧、扫码、视觉检测等核心工位。AI 助手通过读取本地 `knowledge_base.json` 实现离线 RAG 检索，点击 3D 场景中的红色故障设备即可发起智能诊断，并自动生成排查步骤。
