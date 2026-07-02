#!/bin/bash
ls -la /opt/neeklo-platform/src/routes/
echo "---"
head -100 /opt/neeklo-platform/src/index.js
echo "---"
grep -r "parser\|Parser" /opt/neeklo-platform/src/routes/ /opt/neeklo-platform/src/services/ 2>/dev/null | head -40
