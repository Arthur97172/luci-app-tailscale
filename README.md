# Tailscale 控制台（luci-app-tailscale）

简体中文 | [English](README.en.md)

一个为 OpenWrt / LuCI 编写的 Tailscale 管理面板：在 LuCI 中完成登录、节点状态查看、网络与防火墙配置、Tailscale 核心安装和更新、日志与诊断，无需在终端反复输入命令。前端使用 LuCI JavaScript 编写，后端是 ucode 编写的 rpcd 服务以及 shell 管理脚本，核心二进制（`tailscaled` / `tailscale`）由插件按需下载、校验、安装和回滚。

插件入口显示为「服务 → Tailscale」（`admin/services/tailscale`），默认打开「基本信息」页面。

![luci-app-tailscale 界面截图](screenshot.png)

## 安装

### 从 Releases 安装

1. 打开 [Releases](https://github.com/Arthur97172/luci-app-tailscale/releases) 页面，下载对应安装包。
2. 把安装包上传到设备（例如 `/tmp`），然后安装：

   **OpenWrt 24.10 及更早（opkg）**

   ```sh
   opkg install /tmp/luci-app-tailscale_*.ipk

   # 可选，安装简体中文语言包：
   opkg install /tmp/luci-i18n-tailscale-zh-cn_*.ipk
   ```

   **OpenWrt 25.12+（apk）**

   ```sh
   apk add --allow-untrusted /tmp/luci-app-tailscale-*.apk

   # 可选，安装简体中文语言包：
   apk add --allow-untrusted /tmp/luci-i18n-tailscale-zh-cn-*.apk
   ```

3. 刷新 LuCI，入口出现在「服务 → Tailscale」。

> 未安装语言包时界面显示英文。界面语言跟随 LuCI 的当前语言：LuCI 为简体中文时显示中文，为英文时显示英文。安装包架构为 `all`，ARM / x86 / MIPS 等平台通用。

> 安装包不包含 Tailscale 核心二进制；安装插件后请到「服务 → Tailscale → 安装部署」页面下载安装，或使用系统已有的 `tailscale` 包。


### 从源码编译

```sh
cd openwrt
./scripts/feeds update -a
./scripts/feeds install -a
git clone https://github.com/Arthur97172/luci-app-tailscale.git package/luci-app-tailscale
make menuconfig     # LuCI → Applications → luci-app-tailscale
make package/luci-app-tailscale/compile V=s
```

编译产物位于 `bin/packages/<架构>/base/` 目录下，同时会生成简体中文语言包 `luci-i18n-tailscale-zh-cn`。

### 卸载

```sh
opkg remove luci-app-tailscale    # OpenWrt 24.10 及更早
apk del luci-app-tailscale        # OpenWrt 25.12+
```

卸载时会停止并禁用 Tailscale 服务、清理防火墙与网络配置、删除 `/etc/config/tailscale`、由插件管理的核心二进制、状态文件、定时更新任务及临时文件，并注销 OpenWrt / LuCI 登录会话。升级插件不会删除配置与登录状态。

## 功能

### 基本信息

- 登录状态与开关：一键启用 / 停用 Tailscale 服务，重启服务；未登录时可打开登录面板，显示登录链接与二维码，支持用 Auth Key 登录，也支持重新认证和退出登录。
- Tail IP 与主机名展示、一键复制；Tailnet 信息、密钥过期时间、DERP 延迟与在线设备数量。
- 实时上下行速率、累计流量；系统资源卡片展示 Tailscale 进程 CPU / 内存占用率，以及磁盘空间用量和临时空间用量。
- 拓扑图展示本机与在线 / 离线节点；DERP 延迟测量。
- 核心缺失时显示安装提示，可直接跳转到安装部署页面。

### 网络设置

网络设置将原有的「设备」与「网络」内容合并到同一标签页，卡片顺序为：基本设置、网络接口、防火墙 Zone、防火墙放行、Tailscale 网络、守护与高级。

- 基本设置：主机名（不影响路由器系统主机名）、UDP 端口、SOCKS5 上游代理、出站 HTTP 代理监听地址、Operator 用户、登录服务器（可留空使用官方控制平面，或填写 Headscale 地址）。
- 网络接口：为隧道设备创建 netifd 接口（TUN / Userspace 模式下自动适配设备名）、配置逻辑接口名与 TUN 接口名、选择 TUN / Userspace 运行模式、处理已有接口冲突；可设置停止时是否重新加载网络配置。
- 防火墙 Zone：创建并关联 Tailscale 防火墙区域，配置区域名和冲突处理策略。
- 防火墙放行：支持 Tailscale ↔ LAN、Tailscale ↔ WAN、WAN ↔ Tailscale 转发开关，以及 Masquerade、MSS clamping。
- Tailscale 网络：接受 tailnet DNS、接受子网路由、Tailscale SSH、Shields up、子网路由 SNAT、宣告为出口节点、出口节点允许访问本地 LAN、有状态过滤、Netfilter 模式、宣告子网路由（可从直连 LAN 子网中勾选，也可手动添加 / 删除 CIDR）、使用出口节点。
- 守护与高级：启动延迟、崩溃重试时间窗口 / 等待时间 / 重试次数、状态目录、守护进程 socket 路径、临时目录。
- 应用前会检查配置与设备状态；保存并应用后会重启 Tailscale 服务使配置生效。

### 安装部署

安装部署将原有的「节点」与「内核」内容合并到同一标签页；节点列表显示在「核心与环境」与「版本与定时更新」上方。

- 节点列表：显示本机与所有 tailnet 节点的主机名、IP、操作系统、在线状态、最后在线时间、连接方式（P2P 直连 / DERP 中继）、延迟与所使用的 DERP 区域。
- 搜索与筛选：按名称、IP、操作系统搜索；可按全部、直连、中继、离线、子网路由筛选。
- 子网路由状态：显示节点已批准和待批准的子网路由，并提示需要在管理后台批准的路由。
- 首选 DERP 区域：可选择自动或指定区域；仅在需要中继时优先使用所选区域，直连连接不受影响。
- 刷新节点延迟，复制节点 IP。
- 核心与环境：显示已安装版本、架构、二进制路径与就绪状态、当前防火墙驱动，可删除由插件管理的核心二进制。
- 版本与定时更新：通过 cron 每隔 X 天在指定时间自动检查并更新，可设置备份与回滚策略。
- 更新通道：默认自定义通道从 GitHub 仓库 [`Arthur97172/tailscale-build`](https://github.com/Arthur97172/tailscale-build) 获取自动同步编译的官方 Tailscale 内核，也可切换到官方通道（从 `pkgs.tailscale.com` 下载官方静态 Linux 构建，仅支持最新稳定版）；镜像源还支持 GitLab / Cloudflare R2，可指定版本、架构和文件。
- 在线检查与下载安装：显示当前版本、最新版本、架构与文件列表，安装前动态检查下载缓存、安装分区、临时分区与备份空间。
- 自动备份与回滚：更新前备份现有二进制，更新后等待服务健康检查；失败时自动恢复原版本。
- 手动上传：上传解压后的 `tailscaled` 二进制，先在内存 / 临时目录暂存并校验版本，再覆盖安装，不影响在线更新通道。
- LuCI 应用更新：同时支持检查并更新 `luci-app-tailscale` 自身安装包。

### 运行日志

运行日志标签页集中显示日志查看、日志设置与状态采集。

- 日志设置：启用守护进程与命令日志、日志大小上限、仅保留警告和错误。
- 运行日志：查看 `tailscaled` 守护进程日志。
- 后端命令日志：查看 LuCI 后端调用 `tailscale` 命令的输出。
- Tailnet 状态：查看 `tailscale status` 输出和核心版本。
- 诊断信息导出：汇总二进制状态、版本、登录状态、IP、主机名、tailnet、节点信息、UCI 配置、防火墙状态、定时任务和路由表；支持一键复制 / 下载导出文本，也可以清空日志。

## 界面

- 自动跟随 LuCI 亮色 / 暗色主题，不需要手动切换。
- 适配 `luci-theme-bootstrap`（OpenWrt 24.10 / 25.12 默认主题）与 `luci-theme-argon` 3.x。
- 手机优先布局：窄屏下状态头部折叠、对话框变为底部抽屉、按钮与表单改为单列并适配安全区域（刘海屏）。
- 语言跟随 LuCI 设置：英文环境显示英文，简体中文环境显示简体中文。

## 主题与兼容性

- 颜色优先使用 LuCI 主题暴露的 CSS 变量（Bootstrap 的 `--background-color-*`、`--text-color-*`、`--border-color-*`、`--primary-color-*`、`--success-color-*`、`--error-color-*`，Argon 的 `--surface-*`、`--text-*`、`--border-color`、`--primary`、`--success`、`--danger`），主题没有提供变量时使用内置的亮色 / 暗色调色板。
- 暗色模式通过 `data-darkmode`、`data-argon-mode`、`data-theme`、`data-bs-theme` 等主题标记判断；没有标记时，依次按主题 class、`color-scheme`、页面背景亮度和 `prefers-color-scheme` 自动判断。
- 主题切换（包括跟随系统深色模式、在 LuCI 中切换主题）会在页面打开期间自动生效，不需要刷新。
- 页面菜单使用 LuCI 原生顶部标签栏（`#tabmenu`，由菜单定义自动生成，包含基本信息 / 网络设置 / 安装部署 / 运行日志），窄屏下可横向滑动；窄屏（≤ 720px）下状态头部折叠为可展开摘要，弹窗和 LuCI 原生模态框变为底部抽屉，按钮、表单、登录链接变为单列，页面、标签栏、抽屉和提示条均适配 `env(safe-area-inset-*)` 安全区域。
- 图标为内联 SVG，二维码由本地 `qrcode.js` 生成，不依赖外部字体、图标库或二维码服务。

## 安全说明

- 所有管理操作都经过 LuCI 登录认证和 rpcd ACL 授权；ACL 只授予 `tailscale` ubus 对象的方法、`tailscale` UCI 配置读写、`/tmp/tailscale/manual/*` 文件写入和 `cgi-io` 上传权限。
- 登录 Auth Key、控制服务器、代理、日志、更新通道等配置保存在 `/etc/config/tailscale`（UCI），节点身份与密钥保存在状态目录（默认 `/etc/tailscale`）。任何能登录 LuCI 管理员的用户都能读取或修改这些信息，请妥善保护 LuCI 管理员凭证与设备访问。
- 网络设置页面会修改 `/etc/config/network` 与 `/etc/config/firewall` 中由插件标记（`ts_managed`）的受管接口、区域和转发规则；停止或卸载服务时会清理这些受管配置（可通过选项保留网络重载策略）。
- 核心更新默认从 GitHub 仓库 `Arthur97172/tailscale-build` 的 Releases 下载，也可使用官方 `pkgs.tailscale.com` 或自定义镜像（GitLab / GitHub / Cloudflare R2）；下载后会校验大小 / 校验和、验证二进制可执行版本，安装失败时自动回滚。手动上传的文件只暂存在 `/tmp/tailscale/manual` 并由管理员主动安装。
- 更新任务、日志和临时文件位于配置的临时目录（默认 `/tmp/tailscale`），日志按配置的大小上限截断。
- 页面输出经过转义后写入 DOM；不会把节点名、日志或命令输出当作 HTML 执行。
- 更新 LuCI 应用自身时使用系统包管理器（opkg / apk）安装同名框架编译的安装包。

## 工作原理

- 前端入口是 `htdocs/luci-static/resources/view/tailscale/` 下的 LuCI JavaScript 视图（overview、settings、update、logs，分别对应基本信息、网络设置、安装部署、运行日志；原 nodes、network 视图已分别合并到 update、settings）；`tailscale/common.js` 提供公共外壳、导航、主题同步、登录面板、确认框、提示条和 rpcd 调用封装；`tailscale/theme.js` 统一检测 LuCI 亮 / 暗主题；`tailscale/style.css` 提供主题变量驱动的样式；`tailscale/vendor/qrcode.js` 在本地生成登录二维码。
- 后端是 `root/usr/libexec/rpcd/tailscale`（ucode），通过 ubus 暴露 `getStatus`、`getConfig`、`setConfig`、`applyNetwork`、`applyUp`、`applyCron`、`getLogin`、`logout`、`reauth`、`serviceAction`、`pingPeers`、`getLogs`、`clearLogs`、`diag` 以及核心更新相关方法。
- `root/usr/libexec/tailscale/update.sh` 负责核心与 LuCI 应用的下载、版本比较、架构识别、校验、备份、安装、回滚、卸载清理和自动更新；`wrapper.sh` 负责守护进程日志采集与截断；`cli-dispatch.sh` 拦截 `tailscale update --yes` 并转交给本插件更新脚本。
- `root/etc/init.d/tailscale` 是 procd 服务脚本：启动 `tailscaled`，应用 UCI 配置与防火墙 / 网络规则，处理崩溃重试、启动延迟、TUN / Userspace 模式、socket 等待和 DERP 区域偏好；服务启动和停止时同步创建或清理受管接口、区域和转发规则。
- 配置保存在 `/etc/config/tailscale`；插件首次安装通过 `root/etc/uci-defaults/99-tailscale` 启用服务并清理旧的受管防火墙标记。

## 文件结构

```
luci-app-tailscale/
├── .github/workflows/build.yml                   # 自动编译 ipk / apk 并发布 Release
├── Makefile                                      # OpenWrt / LuCI 打包定义
├── htdocs/luci-static/resources/
│   ├── tailscale/
│   │   ├── common.js                             # 公共外壳、导航、登录、rpcd 封装
│   │   ├── style.css                             # 主题变量驱动的响应式样式
│   │   ├── theme.js                              # 亮色 / 暗色主题检测与同步
│   │   └── vendor/qrcode.js                      # 本地二维码生成
│   └── view/tailscale/
│       ├── overview.js                           # 基本信息
│       ├── nodes.js                              # 旧版节点视图（已合并到 update.js）
│       ├── settings.js                           # 网络设置（含接口、防火墙）
│       ├── network.js                            # 旧版网络视图（已合并到 settings.js）
│       ├── update.js                             # 安装部署（节点列表、核心与环境、版本与定时更新）
│       └── logs.js                               # 运行日志
├── po/
│   ├── templates/tailscale.pot                   # 翻译模板
│   └── zh_Hans/tailscale.po                      # 简体中文翻译
├── root/
│   ├── etc/
│   │   ├── config/tailscale                      # 默认 UCI 配置
│   │   ├── init.d/tailscale                      # procd 服务与防火墙 / 网络集成
│   │   └── uci-defaults/99-tailscale             # 首次安装初始化
│   ├── usr/libexec/
│   │   ├── rpcd/tailscale                        # ucode rpcd 后端
│   │   └── tailscale/
│   │       ├── update.sh                         # 核心更新、回滚与清理
│   │       ├── wrapper.sh                        # 日志采集包装器
│   │       └── cli-dispatch.sh                   # tailscale CLI 转发
│   └── usr/share/
│       ├── luci/menu.d/luci-app-tailscale.json   # LuCI 菜单
│       └── rpcd/acl.d/luci-app-tailscale.json    # rpcd ACL
├── README.md / README.en.md
└── LICENSE
```

## 依赖

- 运行时：`luci-base`、`rpcd-mod-ucode`、`ucode-mod-fs`、`ucode-mod-uci`、`ucode-mod-ubus`、`ucode-mod-html`、`curl`。
- 系统自带：BusyBox、`/etc/init.d/network`、`firewall4`（`fw4`）、procd。
- Tailscale 核心：`tailscaled` 与 `tailscale` 二进制需位于配置的安装目录（默认 `/opt/tailscale`）；可先通过安装部署页面的官方通道或自定义通道下载安装，也可使用系统已有的 Tailscale 包。

## 编译

在 OpenWrt 源码树或 SDK 中把本仓库放到 `package/luci-app-tailscale`，执行：

```sh
make package/luci-app-tailscale/compile V=s
```

`luci.mk` 会自动编译 `po/zh_Hans/tailscale.po` 生成简体中文语言包；`Makefile` 的 `Build/Prepare` 会把前端资源版本号写入 `common.js`，用于刷新浏览器缓存。

GitHub Actions 会在每次推送到 `main` 时分别使用 OpenWrt 24.10.8 SDK（生成 `.ipk`）和 25.12.6 SDK（生成 `.apk`），并同时生成 `luci-i18n-tailscale-zh-cn`，最后创建同名 Release。工作流见 `.github/workflows/build.yml`。

## 许可证

[GPL-3.0-only](LICENSE)
