import json
from wordfreq import top_n_list, zipf_frequency
from deep_translator import GoogleTranslator
from tqdm import tqdm
import time

def get_cefr_level(zipf):
    if zipf > 5.5: return "A1"
    if zipf > 4.5: return "A2"
    if zipf > 3.8: return "B1"
    if zipf > 3.2: return "B2"
    if zipf > 2.5: return "C1"
    return "C2"

def generate_vocab(limit=5000):
    lang = 'de'
    # 1. 获取前 N 个高频词
    raw_words = top_n_list(lang, limit + 500) # 多取一点作为过滤缓冲
    
    translator = GoogleTranslator(source='de', target='en')
    vocab_data = []
    
    print(f"开始处理前 {limit} 个德语高频词...")
    
    count = 0
    for i, word in enumerate(tqdm(raw_words)):
        if count >= limit: break
        
        # 过滤规则：长度太短的(除常用小词外)或包含特殊符号的
        if len(word) < 2 and word.lower() not in ['a', 'i', 'o']: continue
        
        zipf = zipf_frequency(word, lang)
        level = get_cefr_level(zipf)
        
        # 翻译 (为了防止被封IP，每100个词歇一下，或者你可以分批跑)
        try:
            translation = translator.translate(word)
            # 德语名词首字母大写处理
            display_word = word.capitalize() if word[0].isupper() else word
            
            vocab_data.append({
                "rank": count + 1,
                "word": display_word,
                "translation": translation,
                "zipf": round(zipf, 2),
                "level": level
            })
            count += 1
            
            # 适当限速，保护 IP
            if i % 200 == 0: time.sleep(1)
            
        except Exception as e:
            print(f"跳过单词 {word}: {e}")
            continue

    with open('german_vocab_5000.json', 'w', encoding='utf-8') as f:
        json.dump(vocab_data, f, ensure_ascii=False, indent=2)
    
    print(f"成功导出 {len(vocab_data)} 个单词到 german_vocab_5000.json")

if __name__ == "__main__":
    generate_vocab(5000)