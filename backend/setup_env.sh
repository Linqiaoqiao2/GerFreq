#!/bin/bash
# 设置 Gemini API Key 的辅助脚本

echo "🔧 Gemini API Key 配置工具"
echo "================================"
echo ""

# 检查 .env 文件是否存在
if [ -f .env ]; then
    echo "⚠️  .env 文件已存在"
    echo ""
    echo "当前内容（隐藏敏感信息）："
    grep -E "^GEMINI_API_KEY=" .env | sed 's/\(GEMINI_API_KEY=\).\{10\}/\1********/' || echo "未找到 GEMINI_API_KEY"
    echo ""
    read -p "是否要覆盖？(y/N): " overwrite
    if [ "$overwrite" != "y" ] && [ "$overwrite" != "Y" ]; then
        echo "已取消"
        exit 0
    fi
fi

echo ""
echo "请选择配置方式："
echo "1. 手动输入 API Key"
echo "2. 从环境变量读取"
echo ""
read -p "请选择 (1/2): " choice

if [ "$choice" = "1" ]; then
    echo ""
    echo "请输入你的 Gemini API Key:"
    echo "（可以从 https://makersuite.google.com/app/apikey 获取）"
    read -p "API Key: " api_key
    
    if [ -z "$api_key" ]; then
        echo "❌ API Key 不能为空"
        exit 1
    fi
    
    # 创建或更新 .env 文件
    if [ -f .env ]; then
        # 如果文件存在，更新 GEMINI_API_KEY
        if grep -q "^GEMINI_API_KEY=" .env; then
            sed -i.bak "s|^GEMINI_API_KEY=.*|GEMINI_API_KEY=$api_key|" .env
        else
            echo "GEMINI_API_KEY=$api_key" >> .env
        fi
    else
        # 创建新文件
        echo "GEMINI_API_KEY=$api_key" > .env
    fi
    
    echo ""
    echo "✅ API Key 已保存到 .env 文件"
    
elif [ "$choice" = "2" ]; then
    if [ -z "$GEMINI_API_KEY" ]; then
        echo "❌ 环境变量 GEMINI_API_KEY 未设置"
        exit 1
    fi
    
    echo "GEMINI_API_KEY=$GEMINI_API_KEY" > .env
    echo "✅ 已从环境变量创建 .env 文件"
else
    echo "❌ 无效的选择"
    exit 1
fi

echo ""
echo "📝 .env 文件内容（验证）："
echo "================================"
cat .env | sed 's/\(GEMINI_API_KEY=\).\{10\}/\1********/'
echo "================================"
echo ""
echo "✅ 配置完成！"
echo ""
echo "⚠️  重要：请重启后端服务器以使配置生效"
echo "   运行: ./start_server.sh"
echo ""

