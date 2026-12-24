# ReadSeed 读籽 · 小学英语分级阅读平板 App

基于 [radingbook.md](./radingbook.md) 实现的 **Local-First（本地优先 / 离线可用）** 小学英语分级绘本阅读平板应用，采用 React + TypeScript + Vite PWA 架构，并预留 Capacitor 配置支持后续打包为原生 Android APK。

## 核心特性
- **横屏平板优先体验**：护眼暖纸色调，左图右文沉浸式绘本阅读器。
- **内置 4 本 L1–L4 原创分级绘本**：共 24 页手绘风格矢量插画（含成都小熊猫、都江堰竹桥发明家等本土化主题）。
- **逐句朗读与高亮**：支持绘本包内置 MP3 优先播放，无音频时无缝降级为离线英语 TTS，支持整页连读与语速调节（0.7x / 0.85x / 1.0x / 1.15x）。
- **可隐藏的双语翻译**：默认隐藏中文鼓励独立读英文，支持全局一键显示/隐藏或单句点击“译”偷看。
- **点词查义与生词本**：内置小学核心离线英汉词典（含复数/过去式/不规则动词词形还原），轻点任意英文单词即可听发音、查中文并收藏，内置**翻转闪卡复习**模式。
- **标准 `.zip` 绘本包离线导入与导出**：支持直接导入外部 `.zip` 绘本包并持久化至本地 IndexedDB，也支持一键下载或体验导入示例 `.zip` 包。

## 本地运行与构建
```bash
npm install
npm run dev      # 启动开发服务器（--host 允许同一局域网下的 Android 平板直接访问）
npm run test     # 运行核心单元测试（词典覆盖率、词形还原、ZIP 打包规范）
npm run build    # TypeScript 类型检查 + 生产构建（含 PWA Service Worker）
```

## 在 Android 平板上使用
1. **方式一（推荐，零安装折腾）**：在电脑运行 `npm run dev` 或部署 `dist/` 后，用 Android 平板 Chrome/Edge 访问地址，点击浏览器菜单 **“添加到主屏幕 / 安装应用”**，即可全屏横屏离线使用。
2. **方式二（打包原生 `.apk`）**：安装 Android Studio 与 JDK 后执行：
   ```bash
   npm install @capacitor/core @capacitor/android
   npx cap add android
   npm run build
   npx cap sync android
   npx cap open android
   ```
