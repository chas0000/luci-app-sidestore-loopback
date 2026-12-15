# luci-app-sidestore-loopback

OpenWrt **25.12**（apk 包管理）的 LAN 回环 LuCI 插件：把 LAN 设备发往指定 IPv4 地址的报文反射回原设备。

移植自 [LitchiCherry/loopbackviawifi](https://github.com/LitchiCherry/loopbackviawifi)（原版面向 OpenWrt / iStoreOS 24.10，`.ipk` / opkg）。功能、界面、nft 规则与上游保持一致，只改打包方式：用 OpenWrt SDK 构建 APK v3 格式的 `.apk`。

## 功能

- 默认停用，手动启用并应用后加载独立 nftables 表（`ip sidestore_lan`）。
- 停用或卸载时移除本插件规则。
- 显示命中包数、流量及最近访问日志时间。
- 提供运行日志和可选、限速的访问日志，支持 IP / 协议筛选。
- SideStore：`Connection Config` 关闭 `Use Local VPN`，`Device IP` 填 `10.7.0.1`，连上 Wi-Fi 即可手动刷新。Reloc 等依赖 `10.7.0.1` 本机回环的工具同理。
- 可选「上游网段」：当本路由还有一层上层路由（如 WAN 接在 192.168.1.0/24 下）时，把上游网段的请求也一并反射。

## 跨一层路由（上游网段）

本路由 WAN 口接在上级路由的 LAN 里（例如 WAN = 192.168.1.90，上级 = 192.168.1.1），要让上级网段的设备也能用回环，需要三件事：

1. **上级路由**加一条静态路由：`10.7.0.1/32 → 192.168.1.90`（否则上级会把包按默认路由扔到公网）。
2. **本插件**填写「上游接口」`wan` 和「上游网段」`192.168.1.0/24`。插件会多生成一条 `iifname wan ip saddr 192.168.1.0/24 ip daddr 10.7.0.1` 的反射规则。
3. 插件自动在 fw4 里维护一条 `sidestore_reflect` 规则（`src wan`、`src_ip 10.7.0.1`、`dest_ip <上游网段>`、`ACCEPT`），放行反射后从 WAN 口 hairpin 出去的报文——swap 之后源地址变成 `10.7.0.1`，`forward_wan` 里按原网段匹配的规则接不住。

停用插件时，这条防火墙规则会一起删除。

## 安装（OpenWrt 25.12）

```sh
apk add --allow-untrusted /tmp/luci-app-sidestore-loopback-2.3.6-r3.apk
```

自编译包没有签名，必须带 `--allow-untrusted`。装完刷新 LuCI，在「服务 → LAN 回环」里填写实际 LAN 接口和网段。

> 用 LuCI 的「上传软件包」可能因为签名被拒，命令行最稳。

## 与 24.10 版的差异

| | 24.10 原版 | 本仓库（25.12） |
|---|---|---|
| 包格式 | `.ipk`（opkg） | `.apk`（APK v3 / adb） |
| 构建方式 | `build.py` 手工拼 tar | OpenWrt SDK + 标准包 Makefile |
| 安装命令 | `opkg install` | `apk add --allow-untrusted` |
| 运行时依赖 | `luci-base, rpcd-mod-file, firewall4` | 同上（已确认 25.12 仓库里都有） |
| 插件代码 | — | 未改动（init.d / config / menu.d / acl.d / overview.js） |

25.12 的 apk 安装脚本由 SDK 自动从 `Package/.../postinst`、`prerm`、`postrm` 生成成 apk 的 `post-install` / `pre-deinstall` / `post-deinstall` / `post-upgrade`，语义与 24.10 一致。

## 构建

需要 OpenWrt 25.12 SDK（x86_64）和宿主机依赖 `rsync`、`gawk`、`libncurses-dev`、`zstd`：

```sh
curl -fsSLO https://downloads.openwrt.org/releases/25.12.6/targets/x86/64/openwrt-sdk-25.12.6-x86-64_gcc-14.3.0_musl.Linux-x86_64.tar.zst
tar --zstd -xf openwrt-sdk-25.12.6-*.tar.zst
SDK=$(ls -d openwrt-sdk-*)
mkdir -p "$SDK/package/luci-app-sidestore-loopback"
cp -a files Makefile "$SDK/package/luci-app-sidestore-loopback/"
cd "$SDK"
make defconfig
sed -i 's/^CONFIG_PACKAGE_luci-app-sidestore-loopback=.*/CONFIG_PACKAGE_luci-app-sidestore-loopback=y/' .config
make package/luci-app-sidestore-loopback/compile V=s
ls bin/packages/*/base/luci-app-sidestore-loopback-*.apk
```

也可以直接推 tag，GitHub Actions 会用同一套步骤构建并发布 Release。

## 检查

```sh
sh -n files/etc/init.d/sidestore-loopback
node --check files/www/luci-static/resources/view/sidestore-loopback/overview.js
sh tests/check.sh
```

## 实现

使用独立 `ip sidestore_lan` 表，在 prerouting priority -350 改写源/目的 IPv4 并设置 `notrack`。只匹配配置接口、源网段和目标地址。

设备发往目标地址的流量必须到达路由器。本机 VPN、OpenClash 策略及 LAN 转发策略可能影响回环。内核需支持 nftables 地址改写、notrack；可选访问日志还需要 nft log 支持。

## 许可证

[MIT License](LICENSE)，版权归原作者 LitchiCherry。
