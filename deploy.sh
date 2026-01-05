#!/bin/bash

# 部署脚本
# 使用方法: ./deploy.sh [production|staging]

ENV=${1:-production}
BASE_PATH="/gerfreq"

echo "🚀 开始部署 GerFreq 到 $ENV 环境..."

# 进入前端目录
cd frontend

# 安装依赖
echo "📦 安装依赖..."
npm install

# 设置环境变量
if [ "$ENV" = "production" ]; then
    export VITE_BASE_PATH=$BASE_PATH
    export VITE_API_BASE_URL="https://mengmengspace.de/api"
else
    export VITE_BASE_PATH=$BASE_PATH
    export VITE_API_BASE_URL="http://localhost:8000/api"
fi

# 构建
echo "🔨 构建应用..."
npm run build

# 检查构建是否成功
if [ $? -eq 0 ]; then
    echo "✅ 构建成功！"
    echo "📁 构建产物在: frontend/dist/"
    echo ""
    echo "下一步："
    echo "1. 将 frontend/dist/ 目录内容上传到服务器"
    echo "2. 确保服务器配置了正确的重写规则"
    echo "3. 访问 https://mengmengspace.de$BASE_PATH 查看效果"
else
    echo "❌ 构建失败！"
    exit 1
fi

