# ReadSeed 读籽 · 安卓平板 APK 云端一键打包与版本更新指南

本工程已完成 **Capacitor Android 原生封装**（包名：`cn.readseed.tablet`，强制平板横屏 `sensorLandscape`，支持离线 MP3 连续播放与本地进度持久化），并配置好了 **GitHub Actions 免费云端自动构建**，电脑**无需安装 8GB 的 Android Studio / JDK** 即可生成标准 `.apk` 安装包。

---

## 一、首次拿到 `ReadSeed-v1.0.0.apk`（约 5 分钟）

1. **在 GitHub 新建一个私有仓库（免费）**
   - 登录 [github.com](https://github.com)，右上角点 `+` → `New repository`，取名如 `readseed-tablet`，选择 **Private（私有）**，点击创建。
2. **把 `D:\work\AI_PRO\Rading_Book` 上传到这个仓库**
   - 推荐安装 [GitHub Desktop](https://desktop.github.com/)（图形界面，不用记命令）：`File → Add Local Repository` 选择 `D:\work\AI_PRO\Rading_Book` → `Publish repository` 推送到刚才建的私有仓库。
   - `.gitignore` 已自动排除 `node_modules/`、`dist/` 与 2,000+ 个音频文件（云端会自动生成并缓存），整个代码仓库只有约 **24 MB**，上传非常快。
3. **等待云端自动打包完成并下载 APK**
   - 推送完成后，打开仓库页面顶部的 **Actions** 标签页，能看到 `Build ReadSeed Android APK` 正在自动运行（首次需生成 4 套童声/女声 MP3 约 4–5 分钟，后续命中缓存只需 1–2 分钟）。
   - 绿色对勾完成后，在仓库右侧 **Releases**（或该次 Action 页面底部的 **Artifacts**）中直接下载 `ReadSeed-v1.0.0-build1.apk`。
4. **安装到安卓平板**
   - 把 `.apk` 文件通过数据线、网盘或微信“用其他应用打开”传到平板，点击安装即可。
   - 安装完成后 **100% 离线可用**，无需电脑开机、无需连 Wi-Fi，打开即锁横屏。

---

## 二、如何保证“以后每个版本覆盖安装，不丢进度和生词本”？（推荐一次性配置）

安卓系统要求：**覆盖升级同一个 App 时，新旧 `.apk` 必须使用同一把签名密钥（Keystore），且 `versionCode` 递增**。本工程已自动用 GitHub `run_number` 递增 `versionCode`，你只需在首次打包前（或换正式签名前）在 GitHub 仓库里配置一次永久签名密钥：

1. 生成一把专属签名文件（在任意装有 JDK 的环境或 GitHub Cloud Shell 运行一次，妥善保存生成的 `readseed-release.keystore` 文件）：
   ```bash
   keytool -genkey -v -keystore readseed-release.keystore -alias readseed -keyalg RSA -keysize 2048 -validity 10000
   ```
2. 把密钥转为 Base64 文本：
   ```bash
   base64 -w 0 readseed-release.keystore
   ```
3. 打开 GitHub 仓库 → **Settings → Secrets and variables → Actions → New repository secret**，添加 4 个变量：
   - `READSEED_KEYSTORE_BASE64`：上一步复制的 Base64 字符串
   - `READSEED_KEYSTORE_PASSWORD`：你设置的 keystore 密码
   - `READSEED_KEY_ALIAS`：`readseed`
   - `READSEED_KEY_PASSWORD`：你设置的 key 密码

配置完后，以后无论隔半年还是两年更新 `v1.1.0`、`v2.0.0`，平板直接安装新 `.apk` 即可**无损覆盖升级，两个孩子的已读记录、生词本与偏好设置 100% 保留**。

---

## 三、以后文章不够用了，怎么更新内容？

有两种方式，按需任选：

### 方式 1：大批量加新故事 / 补高清 AI 水彩图 → 自动出新版 `.apk`
1. 在 `src/data/storiesL1.ts` / `storiesL2.ts` / `storiesL3.ts` 新增故事，或往 `public/illustrations/<bookId>/scene*.jpg` 放入新水彩图并在 `src/components/AssetImage.tsx` 登记；
2. 顺手把 `src/data/builtinBooks.ts` 中的 `BUILTIN_SCHEMA_VERSION` 数值 `+1`（例如从 `3` 改为 `4`，这样旧平板覆盖安装后会自动把新故事写入本地书架）；
3. 推送到 GitHub（或在 **Actions → Build ReadSeed Android APK → Run workflow** 手动填入新版本号如 `1.1.0`）；
4. 下载新版 `.apk` 传给平板直接覆盖安装！

### 方式 2：平时临时加 1–2 篇新故事 → 免重装 `.zip` 直接导入
- 不想重新打包 APK 时，按 `radingbook.md` 规范打成 `.zip` 传到平板，在 App 右上角点击 **“导入绘本 (.zip)”** 即可立即可读，同样永久保存在本地。

---

## 四、本地命令速查（如在有 Android Studio 的电脑上本地构建）
```bash
npm run test            # 校验词典 100% 覆盖、音频与书库完整性
npm run build:android   # 生成安卓专用 Web 产物（禁用 SW 防覆盖缓存冲突）
npm run cap:sync        # 同步至 android/ 原生工程
npx cap open android    # 在 Android Studio 中打开并构建 APK
```
