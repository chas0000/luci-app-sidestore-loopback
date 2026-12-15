include $(TOPDIR)/rules.mk

PKG_NAME:=luci-app-sidestore-loopback
PKG_VERSION:=2.3.6
PKG_RELEASE:=5

PKG_LICENSE:=MIT
PKG_MAINTAINER:=chas0000

include $(INCLUDE_DIR)/package.mk

define Package/luci-app-sidestore-loopback
  SECTION:=luci
  CATEGORY:=LuCI
  SUBMENU:=3. Applications
  TITLE:=LAN loopback (10.7.0.1 reflector) for SideStore / Reloc
  DEPENDS:=+luci-base +rpcd-mod-file +firewall4
  PKGARCH:=all
endef

define Package/luci-app-sidestore-loopback/description
  Reflects IPv4 packets sent by LAN devices to a configured target address
  back to the sending device, so tools that rely on a local loopback
  (SideStore, Reloc, ...) work over Wi-Fi without a VPN on the client.
  Opt-in: the service stays disabled until enabled in LuCI.
endef

define Package/luci-app-sidestore-loopback/conffiles
/etc/config/sidestore-loopback
endef

define Package/luci-app-sidestore-loopback/postinst
#!/bin/sh
[ -n "$$IPKG_INSTROOT" ] && exit 0
[ -r /www/luci-static/resources/view/sidestore-loopback/overview.js ] || {
	logger -t sidestore-loopback 'Installation failed: LuCI view missing'
	exit 1
}
# Require explicit opt-in even when replacing an older enabled package.
/etc/init.d/sidestore-loopback stop || exit 1
uci set sidestore-loopback.settings=settings || exit 1
uci set sidestore-loopback.settings.enabled=0 || exit 1
uci commit sidestore-loopback || exit 1
/etc/init.d/sidestore-loopback enable || exit 1
rm -f /tmp/luci-indexcache
rm -rf /tmp/luci-modulecache
/etc/init.d/rpcd reload
exit 0
endef

define Package/luci-app-sidestore-loopback/prerm
#!/bin/sh
[ -n "$$IPKG_INSTROOT" ] && exit 0
/etc/init.d/sidestore-loopback stop || exit 1
/etc/init.d/sidestore-loopback disable
exit 0
endef

define Package/luci-app-sidestore-loopback/postrm
#!/bin/sh
[ -n "$$IPKG_INSTROOT" ] && exit 0
rm -f /tmp/luci-indexcache
rm -rf /tmp/luci-modulecache
/etc/init.d/rpcd reload
exit 0
endef

define Build/Compile
endef

define Package/luci-app-sidestore-loopback/install
	$(INSTALL_DIR) $(1)/etc/config
	$(INSTALL_DATA) ./files/etc/config/sidestore-loopback $(1)/etc/config/
	$(INSTALL_DIR) $(1)/etc/init.d
	$(INSTALL_BIN) ./files/etc/init.d/sidestore-loopback $(1)/etc/init.d/
	$(INSTALL_DIR) $(1)/usr/share/luci/menu.d
	$(INSTALL_DATA) ./files/usr/share/luci/menu.d/luci-app-sidestore-loopback.json $(1)/usr/share/luci/menu.d/
	$(INSTALL_DIR) $(1)/usr/share/rpcd/acl.d
	$(INSTALL_DATA) ./files/usr/share/rpcd/acl.d/luci-app-sidestore-loopback.json $(1)/usr/share/rpcd/acl.d/
	$(INSTALL_DIR) $(1)/www/luci-static/resources/view/sidestore-loopback
	$(INSTALL_DATA) ./files/www/luci-static/resources/view/sidestore-loopback/overview.js $(1)/www/luci-static/resources/view/sidestore-loopback/
endef

$(eval $(call BuildPackage,luci-app-sidestore-loopback))
