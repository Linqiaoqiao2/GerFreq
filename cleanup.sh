#!/bin/bash

# 清理脚本 - 删除所有 React Native 相关文件

echo "开始清理 React Native 相关文件..."

# 删除 React Native 相关目录
echo "删除 components/..."
rm -rf components 2>/dev/null

echo "删除 screens/..."
rm -rf screens 2>/dev/null

echo "删除 navigation/..."
rm -rf navigation 2>/dev/null

echo "删除 TabNavigator/..."
rm -rf TabNavigator 2>/dev/null

echo "删除 styles/..."
rm -rf styles 2>/dev/null

echo "删除 utils/..."
rm -rf utils 2>/dev/null

echo "删除 data/..."
rm -rf data 2>/dev/null

echo "删除 AppStore/..."
rm -rf AppStore 2>/dev/null

echo "删除 assets/..."
rm -rf assets 2>/dev/null

echo "尝试删除根目录的 node_modules/..."
if [ -d "node_modules" ]; then
    echo "警告: node_modules 目录存在，可能需要 sudo 权限"
    echo "请手动执行: sudo rm -rf node_modules"
fi

echo ""
echo "清理完成！"
echo "如果 node_modules 目录仍然存在，请手动删除："
echo "  sudo rm -rf node_modules"

