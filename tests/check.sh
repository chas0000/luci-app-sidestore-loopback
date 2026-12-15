#!/bin/sh
set -eu
extra_command() { :; }
. "$(dirname "$0")/../files/etc/init.d/sidestore-loopback"
valid_ip 192.168.100.1
if valid_ip ''; then exit 1; fi
if valid_ip '1.2.3.999'; then exit 1; fi
if valid_ip '1.2.3.4
'; then exit 1; fi
nft() { return 1; }
cleanup
printf 'Validation and idempotent cleanup passed\n'
