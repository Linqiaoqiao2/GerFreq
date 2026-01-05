#!/usr/bin/env python3
"""
检查 Gemini API Key 的工具脚本
"""
import os
import sys
from pathlib import Path
from dotenv import load_dotenv

# 加载 .env 文件
env_path = Path(__file__).parent / ".env"
if env_path.exists():
    load_dotenv(dotenv_path=env_path)
    print(f"✅ Loaded .env from: {env_path}")
else:
    print(f"❌ .env file not found at: {env_path}")
    load_dotenv()

api_key = os.getenv("GEMINI_API_KEY", "")

print("\n" + "="*50)
print("Gemini API Key 检查")
print("="*50)

if not api_key:
    print("❌ GEMINI_API_KEY 未设置")
    sys.exit(1)

# 清理 API Key
api_key_clean = api_key.strip()
print(f"\n📝 API Key 信息:")
print(f"   原始长度: {len(api_key)}")
print(f"   清理后长度: {len(api_key_clean)}")
print(f"   前10个字符: {api_key_clean[:10]}...")
print(f"   后10个字符: ...{api_key_clean[-10:]}")

# 检查格式
print(f"\n🔍 格式检查:")
if len(api_key_clean) < 20:
    print(f"   ⚠️  长度过短 ({len(api_key_clean)} 字符)")
    print(f"   ℹ️  Gemini API Key 通常是 39 个字符")
elif len(api_key_clean) > 50:
    print(f"   ⚠️  长度过长 ({len(api_key_clean)} 字符)")
else:
    print(f"   ✅ 长度正常 ({len(api_key_clean)} 字符)")

if api_key_clean.startswith("AIza"):
    print(f"   ✅ 格式正确（以 AIza 开头）")
else:
    print(f"   ⚠️  格式可能不正确（应该以 'AIza' 开头）")

if " " in api_key_clean:
    print(f"   ⚠️  包含空格，这可能导致问题")
if "\n" in api_key_clean or "\r" in api_key_clean:
    print(f"   ⚠️  包含换行符，这可能导致问题")

# 测试 API
print(f"\n🧪 测试 API 调用:")
try:
    from google import genai
    client = genai.Client(api_key=api_key_clean)
    
    # 优先使用的模型列表（优先使用 gemini-2.0-flash）
    preferred_models = [
        'gemini-2.0-flash',
        'gemini-2.5-flash',
        'gemini-1.5-flash',
        'gemini-pro'
    ]
    
    # 尝试使用优先模型列表
    response = None
    model_used = None
    for model_name in preferred_models:
        try:
            response = client.models.generate_content(
                model=model_name,
                contents="Say 'OK'"
            )
            model_used = model_name
            print(f"   ℹ️  使用模型: {model_name}")
            break
        except Exception as e:
            continue
    
    if not response:
        print(f"   ❌ 无法使用任何模型")
        raise Exception("No available Gemini model found")
    if response and hasattr(response, 'text'):
        print(f"   ✅ API 调用成功！")
        print(f"   📄 响应: {response.text.strip()[:50]}")
    else:
        print(f"   ❌ API 调用失败：无效响应")
except Exception as e:
    print(f"   ❌ API 调用失败：{str(e)}")
    if "API key not valid" in str(e) or "not found" in str(e).lower():
        print(f"\n💡 建议:")
        print(f"   1. 检查 API Key 是否正确复制（没有多余空格）")
        print(f"   2. 确认 API Key 是否有效（访问 https://makersuite.google.com/app/apikey）")
        print(f"   3. 检查 API Key 是否已启用 Gemini API")
        print(f"   4. 尝试重新生成 API Key")
        if "v1beta" in str(e):
            print(f"   5. 模型可能不支持当前 API 版本，尝试更新 google-generativeai 库")

print("\n" + "="*50)

