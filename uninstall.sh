#!/usr/bin/env bash
# Takes Claude Ninja out again and puts your settings back: the same as  ./install.sh --uninstall
exec "$(cd "$(dirname "$0")" && pwd)/install.sh" --uninstall
