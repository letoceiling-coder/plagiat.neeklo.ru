#!/usr/bin/env bash
echo '== PORTS =='
ss -tlnp 2>/dev/null | grep -E ':80 |:443 |:4000 |:8080 |:5432 |:6379 ' || echo 'none of interest'
echo '== SERVICES =='
for s in nginx apache2 caddy docker; do printf '%s: ' "$s"; systemctl is-active "$s" 2>/dev/null || echo none; done
echo '== BINS =='
for b in nginx caddy docker certbot; do printf '%s: ' "$b"; command -v "$b" 2>/dev/null || echo no; done
printf 'docker-compose-plugin: '; docker compose version 2>/dev/null | head -1 || echo no
echo '== NGINX SITES =='
ls -1 /etc/nginx/sites-enabled 2>/dev/null
echo '-- conf.d --'
ls -1 /etc/nginx/conf.d 2>/dev/null
echo '== LE CERTS (DO NOT TOUCH) =='
ls -1 /etc/letsencrypt/live 2>/dev/null
echo '== DOCKER PS =='
docker ps --format '{{.Names}} | {{.Image}} | {{.Ports}}' 2>/dev/null
echo '== DNS plagiat.neeklo.ru =='
getent hosts plagiat.neeklo.ru || echo 'no resolve'
echo '== THIS SERVER PUBLIC IP =='
curl -s --max-time 8 ifconfig.me 2>/dev/null; echo
echo '== DISK =='
df -h / | tail -1
echo '== MEM =='
free -h | awk 'NR<=2'
echo END
