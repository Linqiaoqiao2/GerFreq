#!/bin/bash
# Python 升级脚本：从 3.9 升级到 3.14

echo "🐍 Python 升级脚本：3.9 → 3.14"
echo "================================"
echo ""

# 检查是否已安装 Python 3.14
if command -v python3.14 &> /dev/null; then
    PYTHON314_VERSION=$(python3.14 --version)
    echo "✅ 已找到 Python 3.14: $PYTHON314_VERSION"
else
    echo "❌ 未找到 Python 3.14"
    echo "   请先安装 Python 3.14"
    echo "   可以运行: brew install python@3.14"
    exit 1
fi

echo ""
echo "📋 当前 Python 版本信息:"
python3.14 --version
echo ""

# 备份旧的虚拟环境（可选）
if [ -d "venv" ]; then
    echo "📦 备份旧的虚拟环境..."
    if [ -d "venv_backup_3.9" ]; then
        echo "⚠️  备份目录已存在，删除旧备份..."
        rm -rf venv_backup_3.9
    fi
    mv venv venv_backup_3.9
    echo "✅ 旧虚拟环境已备份到 venv_backup_3.9"
    echo ""
fi

# 创建新的虚拟环境
echo "🔨 使用 Python 3.14 创建新的虚拟环境..."
python3.14 -m venv venv

# 激活虚拟环境并升级 pip
echo "⬆️  升级 pip..."
source venv/bin/activate
pip install --upgrade pip setuptools wheel

# 安装依赖
echo ""
echo "📥 安装项目依赖..."
if [ -f "requirements.txt" ]; then
    pip install -r requirements.txt
    echo "✅ 依赖安装完成"
else
    echo "⚠️  未找到 requirements.txt"
fi

echo ""
echo "================================"
echo "✅ Python 升级完成！"
echo ""
echo "📝 下一步："
echo "   1. 激活虚拟环境: source venv/bin/activate"
echo "   2. 验证版本: python --version"
echo "   3. 启动服务器: ./start_server.sh"
echo ""
echo "💡 提示：如果遇到问题，可以恢复旧环境:"
echo "   mv venv_backup_3.9 venv"
echo ""

