#
# Copyright (C) 2026 Arthur97172 <Arthur97172@users.noreply.github.com>
#
# This is free software, licensed under the GNU General Public License v3.0
# (SPDX: GPL-3.0-only).
#

include $(TOPDIR)/rules.mk

PKG_NAME:=luci-app-tailscale
PKG_VERSION:=1.6.4
PKG_RELEASE:=1
PKG_PO_VERSION:=$(PKG_VERSION)-r$(PKG_RELEASE)
PKG_LICENSE:=GPL-3.0-only
LUCI_MAINTAINER:=Arthur97172 <Arthur97172@users.noreply.github.com>
LUCI_URL:=https://github.com/Arthur97172/luci-app-tailscale

LUCI_TITLE:=LuCI app support for Tailscale
LUCI_DEPENDS:=+luci-base +rpcd-mod-ucode +ucode-mod-fs +ucode-mod-uci +ucode-mod-ubus +ucode-mod-html +curl
LUCI_PKGARCH:=all

define Package/luci-app-tailscale/conffiles
/etc/config/tailscale
endef

define Build/Prepare/$(PKG_NAME)
	$(SED) "s/^const ASSET_VERSION = '[^']*';/const ASSET_VERSION = '$(PKG_VERSION)-r$(PKG_RELEASE)';/" $(PKG_BUILD_DIR)/htdocs/luci-static/resources/tailscale/common.js
	chmod 0755 $(PKG_BUILD_DIR)/root/etc/init.d/tailscale \
		$(PKG_BUILD_DIR)/root/etc/uci-defaults/99-tailscale \
		$(PKG_BUILD_DIR)/root/usr/libexec/rpcd/tailscale \
		$(PKG_BUILD_DIR)/root/usr/libexec/tailscale/cli-dispatch.sh \
		$(PKG_BUILD_DIR)/root/usr/libexec/tailscale/update.sh \
		$(PKG_BUILD_DIR)/root/usr/libexec/tailscale/wrapper.sh
endef

define Package/$(PKG_NAME)/postinst
#!/bin/sh
[ -n "$${IPKG_INSTROOT}" ] && exit 0
INITD=/etc/init.d
UPGRADE_MARKER=/tmp/tailscale-luci-app-upgrade
if [ "$${PKG_UPGRADE}" = "1" ] || [ -e "$${UPGRADE_MARKER}" ]; then
	rm -f "$${UPGRADE_MARKER}"
else
	/usr/libexec/tailscale/update.sh restore >/dev/null 2>&1 || true
	$${INITD}/tailscale enable
	( setsid "$${INITD}/tailscale" start </dev/null >/dev/null 2>&1 & )
fi
$${INITD}/rpcd reload >/dev/null 2>&1 || true
rm -f /tmp/luci-indexcache* 2>/dev/null
rm -rf /tmp/luci-modulecache 2>/dev/null

exit 0
endef

define Package/$(PKG_NAME)/prerm
#!/bin/sh
[ -n "$${IPKG_INSTROOT}" ] && exit 0
/usr/libexec/tailscale/update.sh uninstall "$$@" >/dev/null 2>&1 || true
rm -f /tmp/luci-indexcache* 2>/dev/null
rm -rf /tmp/luci-modulecache 2>/dev/null

exit 0
endef

define Package/$(PKG_NAME)/postrm
#!/bin/sh
[ -n "$${IPKG_INSTROOT}" ] && exit 0

# opkg runs postrm on real removal, but also with "upgrade" (and the rollback
# verbs) while replacing the package; apk registers it as post-deinstall,
# which only runs on real removal. The cleanup below deletes the configuration
# and logs every browser out, so running it during a self-update wipes the
# user's settings and freezes the progress poll (the destroyed session leaves
# subsequent RPCs unauthorized forever).
[ "$${PKG_UPGRADE}" = "1" ] && exit 0
case "$${1:-}" in
	upgrade|abort-upgrade|abort-install|disappear)
		exit 0
		;;
esac

# Same-version reinstall is a remove+install to opkg: postrm runs as "remove"
# with no PKG_UPGRADE. The package's prerm hook leaves this marker when update.sh
# recognises a package-manager replacement (its pkg_upgrading check), so the
# marker is the reliable sign that this is an update, not a real uninstall.
[ -e /tmp/tailscale-luci-app-upgrade ] && exit 0

rm -f /etc/config/tailscale /etc/config/tailscale-opkg /etc/config/tailscale.apk-new
rm -rf /tmp/.uci/tailscale
rm -f /tmp/tailscale-luci-app-backup.tar.gz
PURGE_LIST=/tmp/tailscale-luci-app-purge
if [ -f "$${PURGE_LIST}" ]; then
	while IFS= read -r path; do
		case "$${path}" in
			/?*)
				tries=0
				while [ -d "$${path}/fw-worker/lock" ] && [ "$${tries}" -lt 30 ]; do
					sleep 1
					tries=$$((tries + 1))
				done
				rm -rf "$${path}"
				;;
		esac
	done <"$${PURGE_LIST}"
	rm -f "$${PURGE_LIST}"
fi
# Destroy persisted rpcd sessions and restart rpcd after the package manager returns, so every LuCI login is logged out.
if [ -d /var/run/rpcd/sessions ]; then
	for file in /var/run/rpcd/sessions/*; do
		[ -f "$${file}" ] || continue
		sid="$${file##*/}"
		ubus call session destroy "{\"ubus_rpc_session\":\"$${sid}\"}" >/dev/null 2>&1 || true
	done
	rm -f /var/run/rpcd/sessions/*
fi
if [ -x /etc/init.d/rpcd ]; then
	if command -v setsid >/dev/null 2>&1; then
		( setsid sh -c 'sleep 1; /etc/init.d/rpcd restart >/dev/null 2>&1' </dev/null >/dev/null 2>&1 & )
	else
		( sleep 1; /etc/init.d/rpcd restart >/dev/null 2>&1 ) </dev/null >/dev/null 2>&1 &
	fi
fi
/etc/init.d/rpcd reload >/dev/null 2>&1 || true
rm -rf /tmp/luci-*

exit 0
endef

include $(TOPDIR)/feeds/luci/luci.mk

# call BuildPackage - OpenWrt buildroot signature


