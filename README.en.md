# Tailscale Console (luci-app-tailscale)

[简体中文](README.md) | English

A Tailscale management panel for OpenWrt / LuCI: sign in, inspect node status, configure the network and firewall, install and update the Tailscale core, and view logs and diagnostics from LuCI without typing CLI commands over and over. The frontend is written in LuCI JavaScript; the backend is a ucode rpcd service plus shell management scripts, and the core binaries (`tailscaled` / `tailscale`) are downloaded, verified, installed and rolled back on demand by the app.

The menu entry is **Services → Tailscale** (`admin/services/tailscale`) and opens on the **Basic info** page.

![luci-app-tailscale interface screenshot](screenshot.png)

## Installation

### Install from Releases

1. Open the [Releases](https://github.com/Arthur97172/luci-app-tailscale/releases) page and download the matching packages.
2. Upload the packages to the device (for example `/tmp`) and install:

   **OpenWrt 24.10 and earlier (opkg)**

   ```sh
   opkg install /tmp/luci-app-tailscale_*.ipk

   # Optional Simplified Chinese language pack:
   opkg install /tmp/luci-i18n-tailscale-zh-cn_*.ipk
   ```

   **OpenWrt 25.12+ (apk)**

   ```sh
   apk add --allow-untrusted /tmp/luci-app-tailscale-*.apk

   # Optional Simplified Chinese language pack:
   apk add --allow-untrusted /tmp/luci-i18n-tailscale-zh-cn-*.apk
   ```

3. Refresh LuCI and the entry appears under **Services → Tailscale**.

> Without the language pack the interface is shown in English. The interface language follows the current LuCI language: Simplified Chinese in a Chinese LuCI session, English in an English session. The package architecture is `all`, so it works on ARM, x86, MIPS and other platforms.

> The packages do not include the Tailscale core binaries. After installing the app, download and install them from the **Services → Tailscale → Installation** page, or use an existing `tailscale` package on the system.


### Build from source

```sh
cd openwrt
./scripts/feeds update -a
./scripts/feeds install -a
git clone https://github.com/Arthur97172/luci-app-tailscale.git package/luci-app-tailscale
make menuconfig     # LuCI → Applications → luci-app-tailscale
make package/luci-app-tailscale/compile V=s
```

The packages are written to `bin/packages/<arch>/base/`, including the Simplified Chinese language package `luci-i18n-tailscale-zh-cn`.

### Uninstall

```sh
opkg remove luci-app-tailscale    # OpenWrt 24.10 and earlier
apk del luci-app-tailscale        # OpenWrt 25.12+
```

Removing the package stops and disables the Tailscale service, cleans up managed firewall and network settings, deletes `/etc/config/tailscale`, plugin-managed core binaries, state files, scheduled update jobs and temporary files, and logs out OpenWrt / LuCI sessions. Upgrading the package keeps the configuration and login state.

## Features

### Basic info

- Login status and power controls: enable / disable the Tailscale service and restart it; when not logged in, open the login panel with a login URL and QR code, sign in with an Auth Key, re-authenticate, or log out.
- Tail IP and hostname with one-click copy; tailnet details, key expiry, DERP latency and online peer count.
- Live download / upload rates and total traffic; the System resources card shows Tailscale process CPU / memory usage and disk / temporary space usage.
- Topology view with this host and online / offline peers; DERP latency measurement.
- A banner appears when the core is missing, leading directly to the Installation page.

### Network settings

Network settings merges the former Devices and Network tabs into one page. The cards appear in this order: Basic settings, Network interface, Firewall zone, Firewall forwarding, Tailscale network, Daemon and advanced.

- Basic settings: hostname (does not change the router's system hostname), UDP port, upstream SOCKS5 proxy, outbound HTTP proxy listener, operator user, and login server (empty for the official control plane, or a Headscale URL).
- Network interface: create a netifd interface for the tunnel device (device name adapts automatically in TUN / Userspace mode), configure the logical interface name and TUN interface name, choose TUN / Userspace mode, and handle conflicting interfaces; optionally reload the network configuration when the service stops.
- Firewall zone: create and attach the Tailscale firewall zone, with zone name and conflict handling.
- Firewall forwarding: Tailscale ↔ LAN, Tailscale ↔ WAN and WAN ↔ Tailscale forwarding switches, plus Masquerade and MSS clamping.
- Tailscale network: accept tailnet DNS, accept subnet routes, Tailscale SSH, Shields up, subnet route SNAT, advertise as exit node, allow LAN access when using an exit node, stateful filtering, netfilter mode, advertise subnet routes (pick directly connected LAN subnets or add / remove custom CIDRs manually), and use exit node.
- Daemon and advanced settings: boot delay, respawn window / timeout / retry count, state directory, daemon socket path and temp directory.
- Configuration and device state are checked before applying; saving applies the configuration and restarts the Tailscale service.

### Installation

Installation merges the former Nodes and Core tabs into one page; the Node list appears above Core and environment and Version and scheduled update.

- Node list showing this host and all tailnet peers: hostname, IP, OS, online state, last seen time, connection type (P2P direct / DERP relay), latency and the DERP region in use.
- Search and filters: search by name, IP or OS; filter by All, Direct, Relay, Offline or Subnet routes.
- Subnet route status: shows approved and pending subnet routes for each node and notes routes that need approval in the admin console.
- Preferred DERP region: choose Auto or a specific region; the selected region is preferred only when a connection needs DERP, while direct connections stay direct.
- Refresh peer latency and copy peer IPs.
- Core and environment: shows the installed version, architecture, binary path and readiness, and the current firewall driver; plugin-managed core binaries can be deleted here.
- Version and scheduled update: run a cron job every X days at a chosen time to check for and install updates automatically, with configurable backup and rollback behaviour.
- Update channel: the default Custom channel fetches the automatically synced builds of the official Tailscale core from the GitHub repository [`Arthur97172/tailscale-build`](https://github.com/Arthur97172/tailscale-build); you can also switch to the Official channel (official static Linux builds from `pkgs.tailscale.com`, latest stable only). Mirrors on GitLab / Cloudflare R2 are supported as well, with selectable version, architecture and file.
- Online check and install: shows the current version, latest version, architectures and file list, and checks free space in the download cache, install filesystem, temporary filesystem and backup locations dynamically before installing.
- Automatic backup and rollback: the existing binaries are backed up before an update and the service health is checked afterwards; failures restore the previous version automatically.
- Manual upload: upload an extracted `tailscaled` binary; it is staged in RAM / temp storage, version-checked, then installed over the existing binary without changing the online update channel.
- LuCI app update: check for and update `luci-app-tailscale` itself as well.

### Runtime log

The Runtime log tab collects log viewing, log settings and status collection.

- Log settings: enable daemon and command logs, log size limit, warnings and errors only.
- Runtime log: view the `tailscaled` daemon log.
- Backend command log: view output from LuCI backend calls to the `tailscale` CLI.
- Tailnet status: view `tailscale status` output and the core version.
- Diagnostics export: collect binary state, version, login state, IPs, hostname, tailnet, peers, UCI configuration, firewall state, cron entries and the routing table; copy / download the exported text, or clear the logs.

## Interface

- Automatically follows the LuCI light / dark theme; no manual switch is needed.
- Compatible with `luci-theme-bootstrap` (the OpenWrt 24.10 / 25.12 default theme) and `luci-theme-argon` 3.x.
- Mobile-first layout: on narrow screens the status header collapses, dialogs become bottom sheets, buttons and forms switch to a single column, and safe areas (notches) are respected.
- Language follows the LuCI setting: English in an English environment, Simplified Chinese in a Simplified Chinese environment.

## Theme and compatibility

- Colours come from the CSS variables exposed by the LuCI theme (Bootstrap's `--background-color-*`, `--text-color-*`, `--border-color-*`, `--primary-color-*`, `--success-color-*`, `--error-color-*`; Argon's `--surface-*`, `--text-*`, `--border-color`, `--primary`, `--success`, `--danger`). When a variable is missing, the built-in light / dark palette is used.
- Dark mode is detected from theme markers such as `data-darkmode`, `data-argon-mode`, `data-theme` and `data-bs-theme`; without a marker it falls back to theme classes, `color-scheme`, page background luminance and `prefers-color-scheme`.
- Theme changes (including following the system dark mode or switching themes in LuCI) take effect live without reloading the page.
- Page menus use LuCI's native top tab bar (`#tabmenu`, generated from the menu definitions, with Basic info / Network settings / Installation / Runtime log), horizontally scrollable on narrow screens. On narrow screens (≤ 720px) the status header collapses into an expandable summary, dialogs and native LuCI modals become bottom sheets, buttons, forms and the login URL stack into a single column, and the page, tab bar, sheets and toast respect `env(safe-area-inset-*)` safe areas.
- Icons are inline SVG and QR codes are generated locally by `qrcode.js`; there is no dependency on external fonts, icon libraries or QR services.

## Security notes

- All management operations go through LuCI authentication and rpcd ACL authorization. The ACL only grants the `tailscale` ubus object methods, read/write access to the `tailscale` UCI configuration, write access to `/tmp/tailscale/manual/*`, and `cgi-io` upload permission.
- The login Auth Key, control server, proxies, logging and update channel are stored in `/etc/config/tailscale` (UCI); the node identity and keys live in the state directory (default `/etc/tailscale`). Anyone with LuCI admin access can read or change this information, so protect your LuCI admin credentials and device access.
- The Network settings page modifies plugin-marked (`ts_managed`) interfaces, zones and forwarding rules in `/etc/config/network` and `/etc/config/firewall`; stopping the service or uninstalling removes those managed entries (the network reload behaviour can be configured).
- Core updates download by default from the Releases of the GitHub repository `Arthur97172/tailscale-build`; the official `pkgs.tailscale.com` endpoint and custom mirrors (GitLab / GitHub / Cloudflare R2) are also supported. Downloads are checked for size / checksums and the resulting binary version, and failures roll back automatically. Manually uploaded files are only staged in `/tmp/tailscale/manual` and installed when the administrator requests it.
- Update tasks, logs and temporary files live in the configured temp directory (default `/tmp/tailscale`), and logs are truncated at the configured size limit.
- All page output is escaped before being written to the DOM; node names, logs and command output are never executed as HTML.
- Updating the LuCI app itself installs the matching package through the system package manager (opkg / apk).

## How it works

- Frontend entries are the LuCI JavaScript views under `htdocs/luci-static/resources/view/tailscale/` (overview, settings, update and logs, corresponding to Basic info, Network settings, Installation and Runtime log; the former nodes and network views are merged into update and settings). `tailscale/common.js` provides the shared shell, navigation, theme sync, login panel, confirm dialog, toast and rpcd wrappers; `tailscale/theme.js` detects LuCI light / dark themes; `tailscale/style.css` provides theme-variable-driven styles; `tailscale/vendor/qrcode.js` generates the login QR code locally.
- The backend is `root/usr/libexec/rpcd/tailscale` (ucode), exposing `getStatus`, `getConfig`, `setConfig`, `applyNetwork`, `applyUp`, `applyCron`, `getLogin`, `logout`, `reauth`, `serviceAction`, `pingPeers`, `getLogs`, `clearLogs`, `diag` and the core update methods over ubus.
- `root/usr/libexec/tailscale/update.sh` handles downloading, version comparison, architecture detection, verification, backup, installation, rollback, uninstall cleanup and automatic updates for the core and the LuCI app; `wrapper.sh` captures and truncates daemon logs; `cli-dispatch.sh` intercepts `tailscale update --yes` and hands it to the app's update script.
- `root/etc/init.d/tailscale` is the procd service script: it starts `tailscaled`, applies UCI and firewall / network settings, handles crash retries, boot delay, TUN / Userspace mode, socket waiting and DERP region preference, and creates or cleans up managed interfaces, zones and forwarding rules as the service starts and stops.
- Configuration is stored in `/etc/config/tailscale`; `root/etc/uci-defaults/99-tailscale` enables the service and cleans up old managed firewall markers on first install.

## File layout

```
luci-app-tailscale/
├── .github/workflows/build.yml                   # build ipk / apk and publish releases
├── Makefile                                      # OpenWrt / LuCI packaging
├── htdocs/luci-static/resources/
│   ├── tailscale/
│   │   ├── common.js                             # shared shell, navigation, login, rpcd wrappers
│   │   ├── style.css                             # theme-variable-driven responsive styles
│   │   ├── theme.js                              # light / dark theme detection and sync
│   │   └── vendor/qrcode.js                      # local QR code generator
│   └── view/tailscale/
│       ├── overview.js                           # Basic info
│       ├── nodes.js                              # legacy node view (merged into update.js)
│       ├── settings.js                           # Network settings (including interfaces and firewall)
│       ├── network.js                            # legacy network view (merged into settings.js)
│       ├── update.js                             # Installation (node list, core and environment, version and scheduled update)
│       └── logs.js                               # Runtime log
├── po/
│   ├── templates/tailscale.pot                   # translation template
│   └── zh_Hans/tailscale.po                      # Simplified Chinese translations
├── root/
│   ├── etc/
│   │   ├── config/tailscale                      # default UCI configuration
│   │   ├── init.d/tailscale                      # procd service and firewall / network integration
│   │   └── uci-defaults/99-tailscale             # first-install initialisation
│   ├── usr/libexec/
│   │   ├── rpcd/tailscale                        # ucode rpcd backend
│   │   └── tailscale/
│   │       ├── update.sh                         # core update, rollback and cleanup
│   │       ├── wrapper.sh                        # log capture wrapper
│   │       └── cli-dispatch.sh                   # tailscale CLI dispatch
│   └── usr/share/
│       ├── luci/menu.d/luci-app-tailscale.json   # LuCI menu
│       └── rpcd/acl.d/luci-app-tailscale.json    # rpcd ACL
├── README.md / README.en.md
└── LICENSE
```

## Dependencies

- Runtime: `luci-base`, `rpcd-mod-ucode`, `ucode-mod-fs`, `ucode-mod-uci`, `ucode-mod-ubus`, `ucode-mod-html`, `curl`.
- Provided by the system: BusyBox, `/etc/init.d/network`, `firewall4` (`fw4`), procd.
- Tailscale core: `tailscaled` and `tailscale` must be present in the configured install directory (default `/opt/tailscale`). Install them from the Installation page via the official or custom channel, or use an existing Tailscale package on the system.

## Building

Place this repository at `package/luci-app-tailscale` in an OpenWrt source tree or SDK and run:

```sh
make package/luci-app-tailscale/compile V=s
```

`luci.mk` compiles `po/zh_Hans/tailscale.po` into the Simplified Chinese language package automatically; the `Build/Prepare` step in `Makefile` stamps the frontend asset version into `common.js` for browser cache busting.

GitHub Actions runs on every push to `main`, building the package with the OpenWrt 24.10.8 SDK (`.ipk`) and the 25.12.6 SDK (`.apk`), together with `luci-i18n-tailscale-zh-cn`, and then creates a release for the same version. See `.github/workflows/build.yml`.

## License

[GPL-3.0-only](LICENSE)
