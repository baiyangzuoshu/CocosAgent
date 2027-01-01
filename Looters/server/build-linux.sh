#!/bin/sh
set -eu
cd "$(dirname "$0")"
mkdir -p .build/skynet data
# This checkout has an empty jemalloc submodule. Use libc in a private build tree.
cp -R ../../skynet/3rd ../../skynet/skynet-src ../../skynet/service-src ../../skynet/lualib-src \
    ../../skynet/Makefile ../../skynet/platform.mk .build/skynet/
make -C .build/skynet all PLAT=linux MALLOC_STATICLIB= SKYNET_DEFINES=-DNOUSE_JEMALLOC \
    SKYNET_LIBS="-lpthread -lm -ldl -lrt"
cc -std=c11 -O2 -fPIC -shared -I.build/skynet/3rd/lua -o .build/storage.so storage.c -lsqlite3 -lcrypto
echo 'Run .build/skynet/skynet config from Looters/server'
