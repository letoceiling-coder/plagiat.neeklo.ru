#!/bin/bash
grep -r "parser" /etc/nginx/sites-enabled/ /etc/nginx/conf.d/ 2>/dev/null | head -30
echo "---"
grep -r "api.neeklo" /etc/nginx/ 2>/dev/null | head -20
