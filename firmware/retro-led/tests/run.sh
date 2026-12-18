#!/bin/sh
set -eu
cd "$(dirname "$0")"
bin=$(mktemp)
trap 'rm -f "$bin"' EXIT
g++ -std=c++11 -Wall -Wextra -I.. tests.cpp -o "$bin"
"$bin"
echo "Retro LED tests passed"
