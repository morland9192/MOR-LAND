#!/bin/sh
cd /workspace
setsid node tmp/dlflutter.cjs > /tmp/flutter_dl.log 2>&1 < /dev/null &
echo launched
