#!/bin/bash
# 启动后端服务器

PORT=${1:-8000}

echo "🚀 启动GerFreq后端服务器..."
echo "端口: $PORT"
echo ""

# 检查端口是否被占用
if lsof -ti:$PORT > /dev/null 2>&1; then
    echo "⚠️  端口 $PORT 已被占用"
    echo "正在尝试停止占用该端口的进程..."
    lsof -ti:$PORT | xargs kill -9 2>/dev/null
    sleep 2
fi

# 启动服务器
python3 -m uvicorn main:app --host 0.0.0.0 --port $PORT --reload

