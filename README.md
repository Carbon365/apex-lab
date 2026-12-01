# APEX LAB

纯前端的 F1 策略沙盒：用 2025 赛季真实车手与赛道数据，做可复现的比赛模拟和 What If 对照实验。

线上版本：https://apex-lab-o2vxerxn8kg.qoder.zone

## 功能

| 页面 | 内容 |
| --- | --- |
| 车手实验室 `/drivers` | 21 位 2025 车手，能力评估雷达图 |
| 车库 `/garage` | 赛车部件调校，部件与参数联动 |
| 赛道实验室 `/circuits` | 赛道轮廓、分段、DRS、进站区间 |
| 比赛控制 `/race` | 发车灯、实时排名、轮胎、遥测、独立维修区 |
| 结果分析 `/results` | 圈速曲线、停站、名次变化 |
| What If `/what-if` | 同场双模拟，量化改动的差值 |
| 数据与版权 `/sources` | 数据来源、照片署名、方法说明 |

## 运行

```bash
npm install
npm run dev      # 开发
npm run build    # tsc --noEmit && vite build
npm run preview  # 预览构建产物
```

Node 18+。无需后端，不发起任何运行时 API 请求。

## 技术栈

Vite 5 · React 18 · TypeScript · Tailwind CSS · Zustand（持久化设置）· Framer Motion · Recharts · 自托管 WOFF2 字体子集

## 许可

- **代码**：[MIT](LICENSE)
- **车手照片**：Wikimedia Commons 编辑照片，逐张 CC BY 4.0 / CC BY-SA 4.0 / 2.0 / CC BY 2.0 / CC0 / OGL 3。作者、原始文件链接与署名见 [`src/data/imageCredits.json`](src/data/imageCredits.json)，站内 `/sources` 同步展示。图片许可独立于代码许可。
- **字体**：SIL OFL 1.1（Caveat、霞鹜文楷、马善政、Noto Sans SC、DM Sans）与 Apache-2.0（Permanent Marker），许可全文在 [`public/licenses/`](public/licenses)。
- **数据**：Jolpica F1（赛历、成绩、积分）与 OpenF1（会话数据）的事实性数据。仓库只包含派生指标，原始 OpenF1 会话转储（CC BY-NC-SA 4.0）不随仓库分发。

## 声明

教学与演示项目。物理与比赛模型是简化的工程近似，非真实遥测，不能用于预测比赛或博彩。赛道为示意几何，评分为本项目估算值。与 Formula 1、FIA 及各车队无隶属或授权关系，未使用其标志。
