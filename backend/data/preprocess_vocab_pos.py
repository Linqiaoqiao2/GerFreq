#!/usr/bin/env python3
"""
预处理脚本：使用 spaCy 为德语词汇添加词性（POS）标记
并使用 Gemini AI 为名词添加性别、复数后缀等信息
适配最新版 google.genai SDK (官方推荐)
"""

import json
import sys
import os
import time
import random
from pathlib import Path
from typing import Dict, Optional, Any
from dotenv import load_dotenv, find_dotenv

try:
    import spacy
except ImportError:
    print("错误: 未安装 spaCy。请运行: pip install spacy")
    print("然后下载德语模型: python -m spacy download de_core_news_sm")
    sys.exit(1)

# -------------------------- 全局配置 --------------------------
# Gemini SDK 状态（使用官方最新版 google.genai）
GEMINI_AVAILABLE = False
genai = None
try:
    from google import genai
    GEMINI_AVAILABLE = True
    print("✓ 加载官方最新版 Google GenAI SDK (google.genai)")
except ImportError:
    print("警告: 未安装最新版 google-genai。请运行: pip install --upgrade google-genai")
    print("Gemini AI 功能将被禁用。")

# API调用限流配置
REQUEST_DELAY_BASE = 1.5  # 基础延迟（秒）
REQUEST_DELAY_RANDOM = 0.5  # 随机延迟范围
MAX_RETRIES = 3  # 单个单词最大重试次数

# 可用的Gemini模型列表（官方最新版）
GEMINI_MODELS = [
    "gemini-1.5-flash",
    "gemini-1.5-pro",
    "gemini-2.0-flash"
]


def load_env_variables() -> Dict[str, str]:
    """加载环境变量，优先加载脚本目录的.env文件"""
    env_paths = [
        Path(__file__).parent / ".env",
        Path(__file__).parent.parent / ".env",
        Path.cwd() / ".env",
        find_dotenv()
    ]
    
    loaded = False
    for env_path in env_paths:
        if env_path and Path(env_path).exists():
            load_dotenv(dotenv_path=env_path)
            loaded = True
            print(f"✓ 从 {env_path} 加载环境变量")
            break
    
    if not loaded:
        print("⚠ 未找到.env文件，将使用系统环境变量")
    
    return {
        "GEMINI_API_KEY": os.getenv("GEMINI_API_KEY", ""),
    }


def load_spacy_model() -> Optional[spacy.Language]:
    """加载 spaCy 德语模型"""
    try:
        nlp = spacy.load("de_core_news_sm")
        print("✓ 成功加载 spaCy 德语模型: de_core_news_sm")
        return nlp
    except OSError:
        print("\n错误: 未找到德语模型 'de_core_news_sm'")
        print("请运行以下命令下载模型:")
        print("  python -m spacy download de_core_news_sm")
        sys.exit(1)
    except Exception as e:
        print(f"\n错误: 加载 spaCy 模型失败: {e}")
        return None


def load_gemini_client() -> Optional[genai.Client]:
    """
    加载并配置 Gemini AI 客户端（官方最新版 SDK）
    返回: 配置好的 Client 实例，失败返回None
    """
    if not GEMINI_AVAILABLE or genai is None:
        return None
    
    # 加载环境变量
    env_vars = load_env_variables()
    api_key = env_vars["GEMINI_API_KEY"]
    
    # 验证API Key
    if not api_key or api_key == "YOUR_GEMINI_API_KEY":
        print("⚠ Gemini API Key 未配置或使用默认占位符")
        return None
    
    try:
        # 最新版 SDK 客户端创建方式（无 configure 方法）
        client = genai.Client(
            api_key=api_key,
            # 配置超时（通过客户端级别设置）
            timeout=30.0
        )
        
        # 测试客户端连接和模型可用性
        available_models = []
        for model_name in GEMINI_MODELS:
            try:
                # 获取模型信息（测试可用性）
                model = client.get_model(model_name)
                available_models.append(model_name)
                print(f"✓ 模型 {model_name} 可用")
                
                # 测试生成内容（最简调用）
                response = client.generate_content(
                    model=model_name,
                    contents="test"
                )
                if response.text:
                    print(f"✓ 成功配置 Gemini 客户端 (使用模型: {model_name})")
                    return client
                    
            except Exception as e:
                print(f"  - 模型 {model_name} 不可用: {str(e)[:80]}")
                continue
        
        if not available_models:
            print("⚠ 没有找到可用的 Gemini 模型")
            return None
        
        # 使用第一个可用模型
        print(f"✓ 使用第一个可用模型: {available_models[0]}")
        return client
            
    except Exception as e:
        print(f"⚠ 配置 Gemini 客户端失败: {str(e)}")
        return None


def get_gemini_word_info(
    word: str,
    lemma: str,
    morph: str,
    gemini_client: genai.Client,
    retry_count: int = 0
) -> Dict[str, str]:
    """
    使用最新版 Google GenAI 获取德语名词信息
    确保返回 der Tag, -e 格式的 display_form
    """
    # 递归终止条件
    if retry_count >= MAX_RETRIES:
        print(f"  ⚠ 单词 {word} 重试{MAX_RETRIES}次失败，跳过")
        return {"gender": "", "plural_suffix": "", "display_form": ""}
    
    # 添加随机延迟，避免限流
    delay = REQUEST_DELAY_BASE + random.uniform(0, REQUEST_DELAY_RANDOM)
    time.sleep(delay)
    
    # 优化的Prompt（明确要求返回格式）
    prompt = f"""
你是德语语法专家，请严格按照以下要求处理单词信息：

输入信息：
- 单词：{word}
- 词根：{lemma}
- 形态特征：{morph}

输出要求：
1. 仅返回JSON格式字符串，不要添加任何其他文字、解释或代码块
2. JSON必须包含以下字段：
   - gender：仅填写 der/die/das（仅名词），非名词填空字符串
   - plural_suffix：仅填写复数后缀（如 -e, -er, -en, -s），非名词填空字符串
   - display_form：格式必须为 "冠词 词根, 复数后缀"（如 "der Tag, -e" 或 "das Jahr, -e"）
3. 严格遵循德语语法规则，确保准确性
4. 如果无法确定信息，对应字段填空字符串

正确示例：
{{"gender":"der","plural_suffix":"-e","display_form":"der Tag, -e"}}
{{"gender":"die","plural_suffix":"-en","display_form":"die Frau, -en"}}
{{"gender":"das","plural_suffix":"-er","display_form":"das Kind, -er"}}
"""
    
    try:
        # 最新版 SDK 调用方式（无 timeout 参数）
        response = gemini_client.generate_content(
            model=GEMINI_MODELS[0],  # 使用第一个可用模型
            contents=[{"role": "user", "parts": [{"text": prompt}]}],
            generation_config={
                "temperature": 0.1,
                "top_p": 0.95,
                "max_output_tokens": 200
            },
            safety_settings=[
                genai.types.SafetySetting(
                    category=genai.types.HarmCategory.HARM_CATEGORY_HARASSMENT,
                    threshold=genai.types.HarmBlockThreshold.BLOCK_NONE
                ),
                genai.types.SafetySetting(
                    category=genai.types.HarmCategory.HARM_CATEGORY_HATE_SPEECH,
                    threshold=genai.types.HarmBlockThreshold.BLOCK_NONE
                ),
                genai.types.SafetySetting(
                    category=genai.types.HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT,
                    threshold=genai.types.HarmBlockThreshold.BLOCK_NONE
                ),
                genai.types.SafetySetting(
                    category=genai.types.HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT,
                    threshold=genai.types.HarmBlockThreshold.BLOCK_NONE
                )
            ]
        )
        
        if not response or not response.text:
            raise ValueError("Gemini返回空响应")
        
        # 清理响应文本
        response_text = response.text.strip()
        # 移除可能的代码块标记
        response_text = response_text.replace('```json', '').replace('```', '').strip()
        # 只保留JSON部分
        if '{' in response_text and '}' in response_text:
            start_idx = response_text.index('{')
            end_idx = response_text.rindex('}') + 1
            response_text = response_text[start_idx:end_idx]
        
        # 解析JSON
        result = json.loads(response_text)
        
        # 验证并格式化结果
        clean_result = {
            "gender": result.get("gender", "").strip(),
            "plural_suffix": result.get("plural_suffix", "").strip(),
            "display_form": result.get("display_form", "").strip()
        }
        
        # 格式修复
        if clean_result["display_form"] and "," not in clean_result["display_form"]:
            if clean_result["gender"] and lemma and clean_result["plural_suffix"]:
                clean_result["display_form"] = f"{clean_result['gender']} {lemma}, {clean_result['plural_suffix']}"
        
        return clean_result
        
    except json.JSONDecodeError as e:
        print(f"  ⚠ 单词 {word} JSON解析失败: {e}")
        print(f"    响应内容: {response_text[:200] if 'response_text' in locals() else '无'}")
        return get_gemini_word_info(word, lemma, morph, gemini_client, retry_count + 1)
    except Exception as e:
        error_msg = str(e)
        if retry_count == 0:
            print(f"  ⚠ 单词 {word} API调用失败: {error_msg[:80]}")
        return get_gemini_word_info(word, lemma, morph, gemini_client, retry_count + 1)


def get_pos_tag(word: str, nlp: spacy.Language) -> Dict[str, str]:
    """获取单词的词性标记，修复德语名词词根识别问题"""
    if not nlp or not word:
        return {
            "pos": "UNKNOWN",
            "tag": "UNKNOWN",
            "pos_": "未知",
            "morph": "",
            "lemma": ""
        }
    
    # 德语名词首字母大写处理
    processed_word = word.capitalize() if word.islower() else word
    doc = nlp(processed_word)
    
    token = doc[0] if len(doc) > 0 else None
    if not token:
        return {
            "pos": "UNKNOWN",
            "tag": "UNKNOWN",
            "pos_": "未知",
            "morph": "",
            "lemma": ""
        }
    
    # 德语词性映射
    pos_mapping = {
        "NOUN": "名词",
        "PROPN": "专有名词",
        "VERB": "动词",
        "ADJ": "形容词",
        "ADV": "副词",
        "PRON": "代词",
        "DET": "限定词",
        "ADP": "介词",
        "CONJ": "连词",
        "CCONJ": "并列连词",
        "SCONJ": "从属连词",
        "NUM": "数词",
        "PART": "小品词",
        "INTJ": "感叹词",
        "PUNCT": "标点",
        "X": "其他",
        "AUX": "助动词"
    }
    
    # 修复词根识别错误
    lemma = token.lemma_
    if token.pos_ == "NOUN" and lemma != processed_word.lower():
        lemma = processed_word.lower()
    
    return {
        "pos": token.pos_,
        "tag": token.tag_,
        "pos_": pos_mapping.get(token.pos_, "未知"),
        "morph": str(token.morph) if token.morph else "",
        "lemma": lemma
    }


def preprocess_vocab(input_file: Path, output_file: Path, use_gemini: bool = True):
    """预处理词汇文件，添加词性标记和 Gemini AI 增强信息"""
    # 加载模型
    print("=== 加载模型 ===")
    nlp = load_spacy_model()
    if not nlp:
        print("错误: 无法加载spaCy模型，退出")
        sys.exit(1)
    
    gemini_client = None
    if use_gemini:
        print("\n正在加载 Gemini AI 客户端...")
        gemini_client = load_gemini_client()
        if gemini_client:
            print("✓ Gemini AI 已启用")
        else:
            print("⚠ Gemini AI 禁用（仅使用spaCy）")
    
    # 读取输入文件
    print(f"\n=== 读取数据 ===")
    try:
        with open(input_file, 'r', encoding='utf-8') as f:
            vocab_data = json.load(f)
        total_words = len(vocab_data)
        print(f"✓ 成功读取 {total_words} 个单词")
    except Exception as e:
        print(f"错误: 无法读取文件 {input_file}: {e}")
        sys.exit(1)
    
    # 处理单词
    print(f"\n=== 开始处理 ===")
    processed_count = 0
    gemini_count = 0
    
    for i, item in enumerate(vocab_data, 1):
        word = item.get('word', '').strip()
        if not word:
            continue
        
        # 获取词性信息
        pos_info = get_pos_tag(word, nlp)
        
        # 更新基础信息
        item.update({
            'pos': pos_info['pos'],
            'pos_tag': pos_info['tag'],
            'pos_explanation': pos_info['pos_'],
            'lemma': pos_info['lemma'],
            'morph': pos_info['morph'],
            'gender': "",
            'plural_suffix': "",
            'display_form': ""
        })
        
        # 对名词使用Gemini增强
        if gemini_client and pos_info['pos'] in ['NOUN', 'PROPN']:
            gemini_info = get_gemini_word_info(
                word=word,
                lemma=pos_info['lemma'],
                morph=pos_info['morph'],
                gemini_client=gemini_client
            )
            
            if gemini_info and gemini_info["display_form"]:
                item['gender'] = gemini_info['gender']
                item['plural_suffix'] = gemini_info['plural_suffix']
                item['display_form'] = gemini_info['display_form']
                gemini_count += 1
        
        processed_count += 1
        
        # 显示进度
        if i % 50 == 0 or i == total_words:
            progress = i * 100 // total_words
            gemini_status = f" (Gemini: {gemini_count})" if gemini_client else ""
            print(f"进度: {i}/{total_words} ({progress}%){gemini_status}", end='\r')
    
    print()  # 换行
    
    # 保存结果
    print(f"\n=== 保存结果 ===")
    try:
        output_file.parent.mkdir(parents=True, exist_ok=True)
        
        with open(output_file, 'w', encoding='utf-8') as f:
            json.dump(vocab_data, f, ensure_ascii=False, indent=2)
        
        print(f"✓ 成功保存处理结果到: {output_file}")
        print(f"✓ 总共处理 {processed_count} 个单词")
        if gemini_client:
            print(f"✓ Gemini AI 成功增强 {gemini_count} 个名词")
    except Exception as e:
        print(f"错误: 无法保存文件 {output_file}: {e}")
        sys.exit(1)
    
    # 统计信息
    print(f"\n=== 词性统计 ===")
    pos_counts = {}
    for item in vocab_data:
        pos = item.get('pos', 'UNKNOWN')
        pos_counts[pos] = pos_counts.get(pos, 0) + 1
    
    for pos, count in sorted(pos_counts.items(), key=lambda x: x[1], reverse=True):
        percentage = count * 100 / processed_count
        print(f"{pos:15s}: {count:5d} ({percentage:5.2f}%)")
    
    # 展示处理示例
    print(f"\n=== 处理示例 ===")
    sample_items = [item for item in vocab_data if item.get('display_form')][:5]
    if sample_items:
        for item in sample_items:
            print(f"  {item['word']:10s} → {item['display_form']}")
    else:
        print("  暂无Gemini处理的示例（Gemini未启用或无成功处理的名词）")


def main():
    """主函数"""
    import argparse
    
    parser = argparse.ArgumentParser(description='预处理德语词汇，添加词性和 Gemini AI 增强信息')
    parser.add_argument('--no-gemini', action='store_true', 
                       help='禁用 Gemini AI 增强（仅使用 spaCy）')
    parser.add_argument('--input', type=str, 
                       help='输入文件路径（默认：german_vocab_5000.json）')
    parser.add_argument('--output', type=str,
                       help='输出文件路径（默认：german_vocab_5000_with_pos.json）')
    
    args = parser.parse_args()
    
    # 确定文件路径
    script_dir = Path(__file__).parent
    input_file = Path(args.input) if args.input else script_dir / "german_vocab_5000.json"
    output_file = Path(args.output) if args.output else script_dir / "german_vocab_5000_with_pos.json"
    
    # 检查输入文件
    if not input_file.exists():
        print(f"错误: 输入文件不存在: {input_file}")
        sys.exit(1)
    
    # 执行预处理
    print("=== 德语词汇预处理脚本（适配google.genai）===")
    use_gemini = not args.no_gemini
    preprocess_vocab(input_file, output_file, use_gemini=use_gemini)
    
    print("\n=== 处理完成 ===")


if __name__ == "__main__":
    main()