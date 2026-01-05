#!/bin/bash
# 停止占用8000端口的进程

echo "查找占用8000端口的进程..."
PIDS=$(lsof -ti:8000)

if [ -z "$PIDS" ]; then
    echo "✅ 8000端口没有被占用"
else
    echo "找到以下进程占用8000端口:"
    echo "$PIDS"
    echo ""
    read -p "是否要停止这些进程? (y/n) " -n 1 -r
    echo ""
    if [[ $REPLY =~ ^[Yy]$ ]]; then
        echo "$PIDS" | xargs kill -9
        echo "✅ 已停止占用8000端口的进程"
    else
        echo "❌ 取消操作"
    fi
fi

