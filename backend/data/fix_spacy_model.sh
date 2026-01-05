#!/bin/bash
# Fix script for downloading spaCy German model

echo "正在修复 spaCy 德语模型下载问题..."

# 激活虚拟环境
cd "$(dirname "$0")"
source ../venv/bin/activate

# 方法 1: 尝试升级 spaCy
echo "步骤 1: 升级 spaCy..."
pip install --upgrade spacy

# 方法 2: 尝试直接下载模型
echo "步骤 2: 尝试下载德语模型..."
python -m spacy download de_core_news_sm

# 如果方法 2 失败，尝试方法 3: 使用 pip 直接安装（兼容 spaCy 3.7.2）
if [ $? -ne 0 ]; then
    echo "步骤 3: 尝试使用 pip 直接安装模型..."
    # 尝试不同版本的模型（兼容 spaCy 3.7.x）
    pip install https://github.com/explosion/spacy-models/releases/download/de_core_news_sm-3.7.0/de_core_news_sm-3.7.0-py3-none-any.whl || \
    pip install https://github.com/explosion/spacy-models/releases/download/de_core_news_sm-3.6.0/de_core_news_sm-3.6.0-py3-none-any.whl
fi

# 验证安装
echo "步骤 4: 验证模型安装..."
python -c "import spacy; nlp = spacy.load('de_core_news_sm'); print('✓ 模型安装成功!')" 2>/dev/null

if [ $? -eq 0 ]; then
    echo "✓ 完成! 模型已成功安装。"
else
    echo "✗ 模型安装可能仍有问题，请检查错误信息。"
fi

