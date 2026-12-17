#!/bin/sh
# Runs when the container starts: puts API_PROXY_TARGET (the backend's URL) into the nginx config.
set -e
target="${API_PROXY_TARGET%/}"   # no trailing slash, so /api/... is passed on unchanged
if [ -z "$target" ]; then
  echo "Set API_PROXY_TARGET to your backend's URL, e.g. -e API_PROXY_TARGET=https://api.example.com" >&2
  exit 1
fi
sed "s#__API_PROXY_TARGET__#${target}#" /etc/nginx/job-hunt.conf > /etc/nginx/conf.d/default.conf
echo "Forwarding /api to ${target}"
