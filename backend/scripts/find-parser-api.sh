#!/bin/bash
echo "== neeklo platform parser routes =="
grep -r "parser" /opt/neeklo-platform/src 2>/dev/null | head -30
echo "== academic parser =="
grep -r "X-Parser\|parser" /opt/academic-p1 2>/dev/null | grep -iE 'header|route|post|get' | head -30
