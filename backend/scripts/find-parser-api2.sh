#!/bin/bash
find /opt -maxdepth 4 -type f \( -name '*parser*' -o -name '*Parser*' \) 2>/dev/null | grep -v node_modules | grep -v bun.lock | head -40
echo "---"
ls /opt/neeklo-platform/src 2>/dev/null
echo "---"
grep -rl "neeklo.ru/parser" /opt 2>/dev/null | grep -v node_modules | head -15
