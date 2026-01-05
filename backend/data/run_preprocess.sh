#!/bin/bash
# 运行词汇预处理脚本的辅助脚本

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

echo "=== 德语词汇词性标注预处理 ==="
echo ""

# 检查 Python
if ! command -v python3 &> /dev/null; then
    echo "错误: 未找到 python3"
    exit 1
fi

# 检查是否在虚拟环境中
if [ -z "$VIRTUAL_ENV" ]; then
    echo "提示: 建议在虚拟环境中运行"
    echo "如果使用虚拟环境，请先激活: source ../venv/bin/activate"
    echo ""
fi

# 检查 spaCy 是否已安装
echo "检查 spaCy 安装..."
if ! python3 -c "import spacy" 2>/dev/null; then
    echo "spaCy 未安装，正在安装..."
    pip install spacy==3.7.2
else
    echo "✓ spaCy 已安装"
fi

# 检查德语模型是否已下载
echo "检查德语模型..."
if ! python3 -c "import spacy; spacy.load('de_core_news_sm')" 2>/dev/null; then
    echo "德语模型未下载，正在下载..."
    python3 -m spacy download de_core_news_sm
else
    echo "✓ 德语模型已下载"
fi

echo ""
echo "开始运行预处理脚本..."
echo ""

# 运行预处理脚本
python3 preprocess_vocab_pos.py

echo ""
echo "=== 完成 ==="

