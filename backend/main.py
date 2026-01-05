import os
import json
import random
import re
import traceback
from pathlib import Path
from typing import Dict, List, Optional, Tuple, Any

import httpx
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, UploadFile, File, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field
from deep_translator import GoogleTranslator
from wordfreq import word_frequency, zipf_frequency, top_n_list, available_languages
from google import genai

# ==========================================
# 1. 配置与环境加载
# ==========================================

# 优先加载同目录下的 .env
env_path = Path(__file__).parent / ".env"
load_dotenv(dotenv_path=env_path) if env_path.exists() else load_dotenv()

# 常量定义
GERMAN_LANG = "de"
ENGLISH_LANG = "en"
CHINESE_LANG = "zh"
DATA_DIR = Path(__file__).parent / "data"
IMAGES_DIR = Path(__file__).parent / "uploads" / "images"
UNITS_PROGRESS_FILE = DATA_DIR / "units_progress.json"
VOCAB_FILE = DATA_DIR / "german_vocab_5000.json"
VOCAB_WITH_POS_FILE = DATA_DIR / "german_vocab_5000_with_pos.json"
WORDS_FILE = DATA_DIR / "words.json"
PROGRESS_FILE = DATA_DIR / "progress.json"

# 确保目录存在
IMAGES_DIR.mkdir(parents=True, exist_ok=True)
DATA_DIR.mkdir(parents=True, exist_ok=True)

# API Keys
PEXELS_API_KEY = os.getenv("PEXELS_API_KEY", "")
PEXELS_API_URL = "https://api.pexels.com/v1/search"
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "")
DEEPSEEK_API_KEY = os.getenv("DEEPSEEK_API_KEY", "")
DEEPSEEK_API_URL = "https://api.deepseek.com/v1/chat/completions"

# 初始化 Gemini Client
GEMINI_CLIENT = None
if GEMINI_API_KEY and len(GEMINI_API_KEY) > 10 and "YOUR_" not in GEMINI_API_KEY:
    try:
        GEMINI_CLIENT = genai.Client(api_key=GEMINI_API_KEY)
        print("[Config] Gemini API configured successfully.")
    except Exception as e:
        print(f"[Config] Failed to init Gemini: {e}")
else:
    print("[Config] Warning: GEMINI_API_KEY is missing or invalid.")

# 检查 DeepSeek API Key
DEEPSEEK_AVAILABLE = bool(DEEPSEEK_API_KEY and len(DEEPSEEK_API_KEY) > 10 and "YOUR_" not in DEEPSEEK_API_KEY)
if DEEPSEEK_AVAILABLE:
    print("[Config] DeepSeek API configured successfully.")
else:
    print("[Config] Warning: DEEPSEEK_API_KEY is missing or invalid.")

# ==========================================
# 2. 数据模型 (Pydantic)
# ==========================================

class OptionData(BaseModel):
    text: str
    type: str
    isCorrect: bool

class WordData(BaseModel):
    # 核心字段（映射 JSON）
    German: str = Field(alias="word")
    English: str = Field(alias="translation")
    Pronunciation: str = ""
    POS: str = Field(alias="pos")
    Article: Optional[str] = None
    Plural: Optional[str] = None
    Category: str = "Uncategorized"
    Image: str = ""
    Sound: str = ""
    Sentence_DE: str = ""
    Sentence_EN: str = ""
    Options: Optional[List[OptionData]] = None
    
    # JSON 扩展字段
    rank: Optional[int] = None
    zipf: Optional[float] = None
    level: str = ""
    pos_tag: str = ""
    pos_explanation: str = ""
    lemma: str = ""
    morph: str = ""
    gender: str = ""
    plural_suffix: str = ""
    display_form: str = ""
    def parse_article_from_morph(self) -> Optional[str]:
        """从 morph 字段自动解析德语名词的冠词（主格单数）"""
        if self.POS != "NOUN":  # 只处理名词
            return None
        
        # 提取 morph 中的性别和数
        gender_match = re.search(r"Gender=(Mascul|Fem|Neut)", self.morph)
        number_match = re.search(r"Number=(Sing|Plur)", self.morph)
        
        if not gender_match or (number_match and number_match.group(1) != "Sing"):
            return None
        
        # 性别映射到冠词（主格单数）
        gender = gender_match.group(1)
        article_map = {
            "Mascul": "der",  # 阳性
            "Fem": "die",     # 阴性
            "Neut": "das"     # 中性
        }
        self.Article = article_map.get(gender)
        return self.Article

    def ai_supplement_noun_info(self) -> Dict[str, Optional[str]]:
        """调用 DeepSeek AI 补充名词的缺失信息（冠词/复数）"""
        if self.POS != "NOUN":
            return {"article": self.Article, "plural": self.Plural}
        
        if not DEEPSEEK_AVAILABLE:
            return {"article": self.Article, "plural": self.Plural}
        
        # 构造精准的提示词，确保 DeepSeek 返回结构化 JSON
        prompt = f"""
        你是严谨的德语词汇专家，只需要补充以下德语名词的缺失信息，严格按要求输出。
        单词：{self.German}
        翻译：{self.English}
        已解析冠词：{self.Article or "无"}
        现有复数：{self.Plural or "无"}
        形态信息：{self.morph}

        任务要求：
        1. 若冠词缺失，补充 **主格单数** 冠词，只能是 der/die/das 三者之一；
        2. 若复数缺失，补充复数后缀，格式为 "-后缀"，无变化则填 "-"；
        3. 只返回 JSON 格式，不要任何额外文字，JSON 字段为 article 和 plural；
        4. 已有信息的字段，直接沿用，不要修改。

        示例输出：{{"article": "das", "plural": "-n"}}
        """

        try:
            # 使用 httpx 同步客户端调用 DeepSeek API
            with httpx.Client(timeout=30.0) as client:
                response = client.post(
                    DEEPSEEK_API_URL,
                    headers={
                        "Content-Type": "application/json",
                        "Authorization": f"Bearer {DEEPSEEK_API_KEY}"
                    },
                    json={
                        "model": "deepseek-chat",
                        "messages": [
                            {"role": "user", "content": prompt}
                        ],
                        "temperature": 0.1,
                        "response_format": {"type": "json_object"}
                    }
                )
                
                if response.status_code == 200:
                    data = response.json()
                    if "choices" in data and len(data["choices"]) > 0:
                        # 解析 AI 返回的结果
                        ai_result = json.loads(data["choices"][0]["message"]["content"])
                        
                        # 只更新缺失的字段
                        if self.Article is None and ai_result.get("article"):
                            self.Article = ai_result["article"]
                        if self.Plural is None and ai_result.get("plural"):
                            self.Plural = ai_result["plural"]
                else:
                    print(f"DeepSeek API 错误 ({response.status_code}): {response.text[:100]}")
            
            return {"article": self.Article, "plural": self.Plural}
        
        except Exception as e:
            print(f"DeepSeek 调用失败：{e}")
            return {"article": self.Article, "plural": self.Plural}

    def get_german_display_text(self) -> str:
        """生成 der Tag,-e 格式的显示文本"""
        display_text = self.German
        
        # 拼接冠词
        if self.Article and self.Article.strip():
            display_text = f"{self.Article} {display_text}"
        
        # 拼接复数后缀
        if self.Plural and self.Plural.strip():
            plural = self.Plural if self.Plural.startswith('-') else f"-{self.Plural}"
            display_text += f"{plural}"
        
        return display_text

# 测试你的示例数据（ende）
if __name__ == "__main__":
    noun_json = {
        "rank": 192,
        "word": "ende",
        "translation": "end",
        "zipf": 5.67,
        "level": "A1",
        "pos": "NOUN",
        "pos_tag": "NN",
        "pos_explanation": "名词",
        "lemma": "ende",
        "morph": "Case=Nom|Gender=Neut|Number=Sing",
        "gender": "",
        "plural_suffix": "",
        "display_form": ""
    }

    # 1. 初始化模型
    word = WordData(**noun_json)
    
    # 2. 自动解析冠词（从 morph 提取，得到 das）
    word.parse_article_from_morph()
    print("解析冠词：", word.Article)
    
    # 3. 调用 DeepSeek 补充复数
    ai_result = word.ai_supplement_noun_info()
    print("AI 补充复数：", ai_result["plural"])  # 预期返回 -n
    
    # 4. 生成最终格式
    print("最终显示：", word.get_german_display_text())  # das ende,-n

class ProgressData(BaseModel):
    learnedWords: List[str]
    totalWords: int
    score: int
    timeSpent: int

class LearningUnit(BaseModel):
    unit_id: int
    level: str
    word_count: int
    words: List[str]
    is_locked: bool
    is_completed: bool = False

class LevelUnitsResponse(BaseModel):
    level: str
    total_units: int
    completed_units: int
    unlocked_units: int
    units: List[LearningUnit]

class UnitProgressUpdate(BaseModel):
    unit_id: int
    level: str
    completed: bool

class WordLearningResponse(BaseModel):
    word: str
    zipf: float
    level: str
    options: List[str]
    article: str = ""

class WordTranslationResponse(BaseModel):
    german_word: str
    level: str
    german_sentence: str
    english_sentence: str
    correct_option_en: str
    all_options_en: List[str]

# ==========================================
# 3. 全局缓存与配置
# ==========================================

VOCAB_LIST: List[Dict] = []
VOCAB_WITH_POS: List[Dict] = []
VOCAB_BY_LEVEL: Dict[str, List[Dict]] = {}
WORD_CACHE: Dict[str, List[Tuple[str, float]]] = {}
_translator_cache: Dict[str, str] = {}

CEFR_LEVELS = {
    "A1": (5.5, 10.0),
    "A2": (4.5, 5.5),
    "B1": (3.8, 4.5),
    "B2": (3.2, 3.8),
    "C1": (2.5, 3.2),
    "C2": (0.0, 2.5),
}

LEVEL_CONFIG = {
    "A1": {"total_words": 800, "units": 10},
    "A2": {"total_words": 1000, "units": 15},
    "B1": {"total_words": 1200, "units": 30},
    "B2": {"total_words": 1500, "units": 40},
    "C1": {"total_words": 2000, "units": 60},
    "C2": {"total_words": 2500, "units": 100},
}

# ==========================================
# 4. 辅助函数
# ==========================================

def load_vocab_data():
    """加载基础词汇表"""
    global VOCAB_LIST, VOCAB_BY_LEVEL, VOCAB_WITH_POS
    if VOCAB_FILE.exists():
        try:
            with open(VOCAB_FILE, 'r', encoding='utf-8') as f:
                VOCAB_LIST = json.load(f)
            VOCAB_BY_LEVEL = {}
            for item in VOCAB_LIST:
                lvl = item.get('level', 'A1').upper()
                if lvl not in VOCAB_BY_LEVEL:
                    VOCAB_BY_LEVEL[lvl] = []
                VOCAB_BY_LEVEL[lvl].append(item)
            print(f"[Data] Loaded {len(VOCAB_LIST)} words.")
        except Exception as e:
            print(f"[Data] Error loading vocab: {e}")
    
    # 加载带POS信息的词汇表
    if VOCAB_WITH_POS_FILE.exists():
        try:
            with open(VOCAB_WITH_POS_FILE, 'r', encoding='utf-8') as f:
                VOCAB_WITH_POS = json.load(f)
            print(f"[Data] Loaded {len(VOCAB_WITH_POS)} words with POS tags.")
        except Exception as e:
            print(f"[Data] Error loading vocab with POS: {e}")

def get_word_pos(word: str) -> Optional[str]:
    """从VOCAB_WITH_POS中查找单词的词性"""
    if not word or not VOCAB_WITH_POS:
        return None
    word_lower = word.lower()
    for item in VOCAB_WITH_POS:
        if item.get('word', '').lower() == word_lower:
            return item.get('pos', None)
    return None

def capitalize_german_noun(word: str) -> str:
    """德语名词首字母大写逻辑 - 只对名词首字母大写，其他词性保持原样"""
    if not word: return ""
    
    word_lower = word.lower()
    
    # 黑名单：明显不是名词的单词（即使词汇表错误标记为NOUN）
    # 这些通常是过去分词、动词形式等
    non_noun_blacklist = {
        'erfunden', 'gegeben', 'gemacht', 'gesagt', 'gekommen', 'gegangen',
        'gesehen', 'gewesen', 'gehabt', 'gewusst', 'gedacht', 'gefunden',
        'genommen', 'gebracht', 'geschrieben', 'gelesen', 'verstanden',
        'gekauft', 'verkauft', 'geöffnet', 'geschlossen', 'gegessen', 'getrunken'
    }
    
    # 如果单词在黑名单中，即使标记为NOUN也不大写
    if word_lower in non_noun_blacklist:
        return word
    
    # 检查词性：只有名词(NOUN)和专有名词(PROPN)才首字母大写
    pos = get_word_pos(word)
    if pos:
        # 标准化词性：转大写 + 过滤空值
        pos_normalized = pos.strip().upper()
        if pos_normalized in ['NOUN', 'PROPN']:
            # 如果是名词，首字母大写
            return word[0].upper() + word[1:] if len(word) > 0 else word
    
    # 其他词性（动词、形容词等）保持原样
    return word

def is_proper_noun(word: str) -> bool:
    """简单过滤专有名词"""
    if not word: return False
    # 简单的黑名单或正则过滤
    bad_patterns = [r'^[A-Z][a-z]+$', r'^(Deutschland|Berlin|Euro)$'] # 示例
    # 实际应用中这里的逻辑可以更复杂，目前保持简单返回 False 以允许大部分单词
    return False 

def get_cached_translation(text: str, src=GERMAN_LANG, dest=ENGLISH_LANG) -> str:
    """带缓存的翻译功能"""
    key = f"{src}:{dest}:{text}"
    if key in _translator_cache:
        return _translator_cache[key]
    try:
        res = GoogleTranslator(source=src, target=dest).translate(text)
        res = res.strip().replace(';', ' /').replace(',', ' /') # 格式化多义词
        _translator_cache[key] = res
        return res
    except Exception as e:
        print(f"[Translate] Error: {e}")
        return text

def is_default_sentence(sentence: str, word: str) -> bool:
    """判断是否为默认模板句"""
    if not sentence or len(sentence) < 5: return True
    w_lower = word.lower()
    s_lower = sentence.lower()
    return f"das {w_lower} ist wichtig" in s_lower or "is important" in s_lower

def get_word_gender(word: str) -> str:
    """从 VOCAB_WITH_POS 中获取名词的性别（der/die/das）"""
    if not word or not VOCAB_WITH_POS:
        return "das"  # 默认使用中性
    word_lower = word.lower()
    for item in VOCAB_WITH_POS:
        if item.get('word', '').lower() == word_lower:
            gender = item.get('gender', '').lower()
            if gender in ['der', 'die', 'das']:
                return gender
            # 如果 gender 字段是其他格式，尝试从 morph 中提取
            morph = item.get('morph', '')
            if 'Gender=Masc' in morph:
                return 'der'
            elif 'Gender=Fem' in morph:
                return 'die'
            elif 'Gender=Neut' in morph:
                return 'das'
    return "das"  # 默认使用中性

def generate_fallback_sentence(word: str) -> str:
    """
    当 AI 生成失败时，使用模板生成简单的德语例句作为后备。
    根据词性生成合适的例句模板。
    """
    pos = get_word_pos(word)
    word_lower = word.lower()
    word_cap = capitalize_german_noun(word)
    
    # 对于名词，获取正确的性别
    if pos == 'NOUN':
        article = get_word_gender(word)
    else:
        article = None
    
    # 根据词性选择不同的模板
    templates = {
        'NOUN': [
            f"{article.capitalize()} {word_cap} ist wichtig.",
            f"Ich sehe {article} {word_cap}.",
            f"{article.capitalize()} {word_cap} gefällt mir.",
            f"Hier ist {article} {word_cap}.",
            f"{article.capitalize()} {word_cap} steht dort.",
            f"Das ist {article} {word_cap}.",
            f"Ich mag {article} {word_cap}."
        ] if article else [
            f"Das {word_cap} ist wichtig.",
            f"Ich sehe das {word_cap}.",
            f"Das {word_cap} gefällt mir.",
            f"Hier ist das {word_cap}.",
            f"Das {word_cap} steht dort."
        ],
        'PROPN': [
            f"{word_cap} ist schön.",
            f"Ich mag {word_cap}.",
            f"{word_cap} ist bekannt.",
            f"Ich komme aus {word_cap}."
        ],
        'VERB': [
            f"Ich {word_lower} gerne.",
            f"Wir {word_lower} zusammen.",
            f"Er kann {word_lower}.",
            f"Sie möchte {word_lower}.",
            f"Man sollte {word_lower}."
        ],
        'ADJ': [
            f"Das ist {word_lower}.",
            f"Es ist sehr {word_lower}.",
            f"Sie ist {word_lower}.",
            f"Das Wetter ist {word_lower}.",
            f"Alles ist {word_lower}."
        ],
        'ADV': [
            f"Das ist {word_lower} gut.",
            f"Er arbeitet {word_lower}.",
            f"Sie spricht {word_lower}.",
            f"Es geht {word_lower} weiter.",
            f"Das funktioniert {word_lower}."
        ],
        'PRON': [
            f"{word_cap} ist hier.",
            f"Ich sehe {word_lower}.",
            f"{word_cap} kommt später.",
            f"Das ist {word_lower}."
        ],
        'DET': [
            f"{word_cap} Buch ist gut.",
            f"{word_cap} Haus ist groß.",
            f"{word_cap} Auto fährt schnell.",
            f"{word_cap} Kind spielt."
        ],
        'ADP': [
            f"Ich gehe {word_lower} das Haus.",
            f"Das Buch liegt {word_lower} dem Tisch.",
            f"Er kommt {word_lower} der Schule.",
            f"Sie steht {word_lower} der Tür.",
            f"Wir sind {word_lower} dem Park."
        ],
        'CCONJ': [
            f"Ich {word_lower} du gehen zusammen.",
            f"Er liest {word_lower} schreibt.",
            f"Das ist gut {word_lower} wichtig.",
            f"Sie kommt {word_lower} bleibt.",
            f"Kaffee {word_lower} Tee, bitte."
        ],
        'SCONJ': [
            f"Ich weiß, {word_lower} es wichtig ist.",
            f"Er sagt, {word_lower} er kommt.",
            f"Sie denkt, {word_lower} es gut ist."
        ],
        'NUM': [
            f"Es gibt {word_lower} Bücher.",
            f"Ich habe {word_lower} Äpfel.",
            f"Das kostet {word_lower} Euro.",
            f"Es sind {word_lower} Personen."
        ],
        'AUX': [
            f"Er {word_lower} gekommen.",
            f"Sie {word_lower} gegangen.",
            f"Ich {word_lower} gelesen.",
            f"Wir {word_lower} gelaufen."
        ]
    }
    
    # 根据词性选择模板，如果没有匹配则使用通用模板
    if pos in templates:
        import random
        sentence = random.choice(templates[pos])
        # 确保句子包含原词（忽略大小写）
        if word_lower not in sentence.lower():
            # 如果模板生成的句子不包含原词，使用第一个模板
            sentence = templates[pos][0]
        return sentence
    else:
        # 通用模板：尝试生成一个简单的句子
        # 检查是否是常见的小词（如冠词、连词等）
        common_words = {
            'der': 'Der Mann kommt.',
            'die': 'Die Frau geht.',
            'das': 'Das Kind spielt.',
            'und': 'Ich und du gehen.',
            'oder': 'Kaffee oder Tee?',
            'aber': 'Es ist gut, aber teuer.',
            'mit': 'Ich gehe mit dir.',
            'von': 'Das ist von mir.',
            'zu': 'Ich gehe zu Hause.',
            'in': 'Ich bin in Berlin.',
            'auf': 'Das Buch liegt auf dem Tisch.',
            'für': 'Das ist für dich.',
            'ist': 'Das ist gut.',
            'sind': 'Wir sind hier.',
            'war': 'Er war gestern da.',
            'hat': 'Sie hat ein Buch.',
            'haben': 'Wir haben Zeit.',
            'wird': 'Es wird regnen.',
            'werden': 'Sie werden kommen.',
            'kann': 'Er kann schwimmen.',
            'muss': 'Ich muss gehen.',
            'soll': 'Du sollst kommen.',
            'will': 'Sie will lernen.',
            'ich': 'Ich bin hier.',
            'du': 'Du bist gut.',
            'er': 'Er kommt später.',
            'sie': 'Sie geht jetzt.',
            'es': 'Es ist schön.',
            'wir': 'Wir sind Freunde.',
            'ihr': 'Ihr seid nett.',
            'sie_pl': 'Sie sind da.'
        }
        
        if word_lower in common_words:
            return common_words[word_lower]
        
        # 最后的通用模板
        return f"Das {word_cap} ist wichtig."

async def generate_german_sentence_gemini(word: str) -> Optional[str]:
    """
    使用 Gemini 生成例句。
    返回 None 表示生成失败。
    """
    if not GEMINI_CLIENT:
        return None

    # 只对名词首字母大写，其他词性保持原样
    capitalized_word = capitalize_german_noun(word)
    prompt = (
        f"Erstelle einen kurzen, einfachen und natürlichen deutschen Satz "
        f"mit dem Wort '{capitalized_word}'. "
        f"Der Satz sollte für Deutschlerner verständlich sein (Niveau A2-B1). "
        f"Gib NUR den Satz aus, ohne Anführungszeichen oder Erklärungen."
    )

    # 优先使用的模型列表（尝试不同的格式）
    # 新版本 SDK 可能需要 models/ 前缀，或者直接使用模型名
    models_to_try = [
        'gemini-2.0-flash-exp',  # 最新实验版本
        'gemini-2.0-flash',
        'gemini-1.5-flash',
        'gemini-1.5-pro',
        'models/gemini-2.0-flash-exp',  # 带前缀的格式
        'models/gemini-2.0-flash',
        'models/gemini-1.5-flash',
        'models/gemini-1.5-pro',
    ]

    for model_name in models_to_try:
        try:
            response = GEMINI_CLIENT.models.generate_content(
                model=model_name,
                contents=prompt
            )
            if response and hasattr(response, 'text') and response.text:
                sentence = response.text.strip().replace('"', '').replace("'", "")
                # 基本校验：句子必须包含原词（忽略大小写）
                if word.lower() in sentence.lower():
                    return sentence
        except Exception as e:
            # 记录错误但不中断，继续尝试下一个模型
            error_msg = str(e)
            if "404" in error_msg or "not found" in error_msg.lower():
                # 模型不存在，继续尝试下一个
                continue
            elif "rate limit" in error_msg.lower() or "quota" in error_msg.lower():
                # 速率限制，返回 None 以便尝试 DeepSeek
                print(f"[Gemini] ❌ 速率限制 (Rate Limit) - 单词: {word}")
                print(f"[Gemini] 💡 提示: Gemini API 已达到速率限制，将尝试使用 DeepSeek")
                return None
            # 其他错误也继续尝试
            continue
    
    # 所有模型都失败时，打印警告
    print(f"[Gemini] ❌ 所有模型都失败 - 单词: {word}")
    print(f"[Gemini] 💡 提示: 将尝试使用 DeepSeek 或后备模板")
    return None

async def generate_german_sentence_deepseek(word: str) -> Optional[str]:
    """
    使用 DeepSeek API 生成例句。
    返回 None 表示生成失败。
    """
    if not DEEPSEEK_AVAILABLE:
        return None

    # 只对名词首字母大写，其他词性保持原样
    capitalized_word = capitalize_german_noun(word)
    prompt = (
        f"Erstelle einen kurzen, einfachen und natürlichen deutschen Satz "
        f"mit dem Wort '{capitalized_word}'. "
        f"Der Satz sollte für Deutschlerner verständlich sein (Niveau A2-B1). "
        f"Gib NUR den Satz aus, ohne Anführungszeichen oder Erklärungen."
    )

    try:
        async with httpx.AsyncClient(timeout=30.0) as client:
            response = await client.post(
                DEEPSEEK_API_URL,
                headers={
                    "Content-Type": "application/json",
                    "Authorization": f"Bearer {DEEPSEEK_API_KEY}"
                },
                json={
                    "model": "deepseek-chat",
                    "messages": [
                        {
                            "role": "user",
                            "content": prompt
                        }
                    ],
                    "temperature": 0.7,
                    "max_tokens": 100
                }
            )
            
            if response.status_code == 200:
                data = response.json()
                if "choices" in data and len(data["choices"]) > 0:
                    sentence = data["choices"][0]["message"]["content"].strip()
                    sentence = sentence.replace('"', '').replace("'", "")
                    # 基本校验：句子必须包含原词（忽略大小写）
                    if word.lower() in sentence.lower():
                        print(f"[DeepSeek] 成功生成例句: {word}")
                        return sentence
                    else:
                        print(f"[DeepSeek] 生成的句子不包含原词: {word}")
            else:
                error_msg = response.text if hasattr(response, 'text') else str(response.status_code)
                # 解析错误信息
                try:
                    error_data = response.json()
                    if "error" in error_data:
                        error_detail = error_data["error"]
                        error_type = error_detail.get("type", "unknown")
                        error_message = error_detail.get("message", error_msg)
                        
                        if response.status_code == 402:
                            print(f"[DeepSeek] ❌ 余额不足 (Insufficient Balance) - 单词: {word}")
                            print(f"[DeepSeek] 💡 提示: DeepSeek API 账户余额不足，请充值后重试")
                        elif response.status_code == 429:
                            print(f"[DeepSeek] ❌ 速率限制 (Rate Limit) - 单词: {word}")
                            print(f"[DeepSeek] 💡 提示: DeepSeek API 已达到速率限制，请稍后重试")
                        elif response.status_code == 401:
                            print(f"[DeepSeek] ❌ API Key 无效 - 单词: {word}")
                            print(f"[DeepSeek] 💡 提示: 请检查 DEEPSEEK_API_KEY 是否正确")
                        else:
                            print(f"[DeepSeek] ❌ API 错误 ({response.status_code}): {error_message[:100]}")
                    else:
                        print(f"[DeepSeek] ❌ API 错误 ({response.status_code}): {error_msg[:100]}")
                except:
                    print(f"[DeepSeek] ❌ API 错误 ({response.status_code}): {error_msg[:100]}")
    except httpx.TimeoutException:
        print(f"[DeepSeek] ❌ 请求超时 - 单词: {word}")
        print(f"[DeepSeek] 💡 提示: 网络请求超时，将使用后备模板")
    except Exception as e:
        error_msg = str(e)
        if "rate limit" in error_msg.lower() or "quota" in error_msg.lower():
            print(f"[DeepSeek] ❌ 速率限制 (Rate Limit) - 单词: {word}")
            print(f"[DeepSeek] 💡 提示: DeepSeek API 已达到速率限制，将使用后备模板")
        else:
            print(f"[DeepSeek] ❌ 错误: {error_msg[:100]}")
    
    return None

async def generate_german_sentence_ai(word: str) -> Optional[str]:
    """
    生成德语例句的主函数。
    优先使用 Gemini，失败后尝试 DeepSeek，最后使用后备模板。
    始终返回一个有效的句子，不会返回 None。
    """
    # 1. 优先尝试 Gemini
    if GEMINI_CLIENT:
        print(f"[AI] 🔄 尝试使用 Gemini 生成例句: {word}")
        sentence = await generate_german_sentence_gemini(word)
        if sentence:
            print(f"[AI] ✅ Gemini 成功生成例句: {word}")
            return sentence
        print(f"[AI] ⚠️  Gemini 失败，切换到 DeepSeek: {word}")
    else:
        print(f"[AI] ⚠️  Gemini 未配置，直接尝试 DeepSeek: {word}")
    
    # 2. 如果 Gemini 失败或不可用，尝试 DeepSeek
    if DEEPSEEK_AVAILABLE:
        print(f"[AI] 🔄 尝试使用 DeepSeek 生成例句: {word}")
        sentence = await generate_german_sentence_deepseek(word)
        if sentence:
            print(f"[AI] ✅ DeepSeek 成功生成例句: {word}")
            return sentence
        print(f"[AI] ⚠️  DeepSeek 失败，使用后备模板: {word}")
    else:
        print(f"[AI] ⚠️  DeepSeek 未配置，使用后备模板: {word}")
    
    # 3. 如果所有 AI 都失败，使用后备模板
    print(f"[AI] 📝 使用后备模板生成例句: {word}")
    fallback_sentence = generate_fallback_sentence(word)
    print(f"[AI] ✅ 后备模板生成成功: {word} -> {fallback_sentence}")
    return fallback_sentence

def preload_word_cache(top_n=50000):
    """预加载高频词到内存"""
    global WORD_CACHE
    lang = GERMAN_LANG
    print(f"[Cache] Preloading top {top_n} words...")
    
    # 清空旧缓存
    for k in CEFR_LEVELS: WORD_CACHE[k] = []

    try:
        top_words = top_n_list(lang, top_n)
        for word in top_words:
            if is_proper_noun(word): continue
            
            # 转换 Zipf
            zipf = zipf_frequency(word, lang)
            if zipf <= 0: continue
            
            word_cap = capitalize_german_noun(word)
            
            # 分级归档
            assigned = False
            for level, (min_z, max_z) in CEFR_LEVELS.items():
                if level == "A1" and zipf > 5.5:
                    WORD_CACHE["A1"].append((word_cap, zipf))
                    assigned = True; break
                elif level == "C2" and zipf < 2.5:
                    WORD_CACHE["C2"].append((word_cap, zipf))
                    assigned = True; break
                elif min_z <= zipf < max_z:
                    WORD_CACHE[level].append((word_cap, zipf))
                    assigned = True; break
    except Exception as e:
        print(f"[Cache] Error preloading: {e}")

# ==========================================
# 5. 核心逻辑：单词管理
# ==========================================

def load_words_json() -> Dict[str, Dict]:
    if WORDS_FILE.exists():
        try:
            with open(WORDS_FILE, 'r', encoding='utf-8') as f:
                return json.load(f)
        except:
            return {}
    return {}

def save_words_json(data: Dict):
    with open(WORDS_FILE, 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, indent=2)

def get_word_details_logic(word: str, force_regenerate: bool = False) -> Dict:
    """获取单词详情的核心逻辑"""
    words_db = load_words_json()
    # 先尝试原样查找，再尝试首字母大写（仅名词）
    word_cap = capitalize_german_noun(word)
    
    # 1. 获取现有数据或初始化（优先使用原样，再尝试大写形式）
    entry = words_db.get(word) or words_db.get(word_cap) or {}
    
    # 修正已保存数据中的 German 字段：确保非名词不会被错误大写
    if entry and "German" in entry:
        saved_german = entry.get("German", "")
        # 如果保存的单词被错误大写，根据实际词性修正
        if saved_german and saved_german[0].isupper():
            pos = get_word_pos(word)
            if pos:
                pos_normalized = pos.strip().upper()
                # 如果不是名词/专有名词，应该小写
                if pos_normalized not in ['NOUN', 'PROPN']:
                    entry["German"] = word.lower()
                # 或者检查是否在黑名单中
                elif word.lower() in {'erfunden', 'gegeben', 'gemacht', 'gesagt', 'gekommen', 'gegangen',
                                      'gesehen', 'gewesen', 'gehabt', 'gewusst', 'gedacht', 'gefunden',
                                      'genommen', 'gebracht', 'geschrieben', 'gelesen', 'verstanden',
                                      'gekauft', 'verkauft', 'geöffnet', 'geschlossen', 'gegessen', 'getrunken'}:
                    entry["German"] = word.lower()
    
    # 如果是新词，尝试从 VOCAB_LIST 补充基础信息
    if not entry:
        # 使用原始单词，不要强制大写（除非是名词）
        pos = get_word_pos(word)
        if pos:
            pos_normalized = pos.strip().upper()
            display_word = word_cap if pos_normalized in ['NOUN', 'PROPN'] else word
        else:
            display_word = word
        entry = {
            "German": display_word,
            "English": "", 
            "Sentence_DE": "",
            "Sentence_EN": "",
            "Category": "General"
        }
        # 尝试查找翻译和POS信息
        for v in VOCAB_LIST:
            if v.get('word', '').lower() == word.lower():
                entry["English"] = v.get('translation', '')
                entry["Category"] = v.get('level', 'A1')
                break
        
        # 从VOCAB_WITH_POS中获取POS信息
        for v in VOCAB_WITH_POS:
            if v.get('word', '').lower() == word.lower():
                entry["POS"] = v.get('pos', '')
                entry["pos"] = v.get('pos', '')
                if v.get('pos') == 'NOUN' and v.get('gender'):
                    entry["Article"] = v.get('gender', '')
                break

    # 2. 检查例句状态
    current_de = entry.get("Sentence_DE", "")
    needs_gen = force_regenerate or not current_de or is_default_sentence(current_de, word)

    # 3. 翻译缺失时补充
    if not entry.get("English"):
        entry["English"] = get_cached_translation(word_cap)

    # 返回数据对象 (不包含 await 逻辑，由 API 路由层处理 AI 生成)
    return entry, word_cap, needs_gen

# ==========================================
# 6. FastAPI 应用定义
# ==========================================

app = FastAPI(title="GerFreq API", version="2.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ==========================================
# 7. API 路由
# ==========================================
# 注意：静态文件挂载必须在路由之后，避免与 /api/images/search 路由冲突

@app.get("/")
async def root():
    return {
        "status": "ok",
        "gemini": bool(GEMINI_CLIENT),
        "deepseek": DEEPSEEK_AVAILABLE
    }

@app.get("/api/words")
async def get_words():
    """获取所有单词列表（轻量级，不触发生成）"""
    data = load_words_json()
    # 如果数据文件为空，使用 VOCAB_LIST 填充一部分用于展示
    if not data and VOCAB_LIST:
        result = {}
        for item in VOCAB_LIST[:100]:  # 限制返回数量避免过大
            word = item.get('word', '')
            # 只对名词首字母大写，其他保持原样
            display_word = capitalize_german_noun(word)
            result[display_word] = {
                "German": display_word,
                "English": item.get('translation', ''),
                "Category": item.get('level', 'A1')
            }
        return result
    return data

@app.get("/api/words/{word}")
async def get_word(word: str):
    """获取单个单词详情（自动生成并保存例句，减少API调用）"""
    entry, word_cap, needs_gen = get_word_details_logic(word)
    
    # 如果例句不存在或需要重新生成，自动生成并保存
    if needs_gen:
        # 使用原始单词生成例句，让AI决定如何格式化
        print(f"[API] 🔄 生成例句: {word}")
        ai_sentence = await generate_german_sentence_ai(word)
        
        # generate_german_sentence_ai 现在总是返回一个句子（不会返回 None）
        if ai_sentence and len(ai_sentence.strip()) > 0:
            # 生成成功：更新并保存
            entry["Sentence_DE"] = ai_sentence
            entry["Sentence_EN"] = get_cached_translation(ai_sentence, GERMAN_LANG, ENGLISH_LANG)
            
            # 确保保存到数据库（自动保存，减少后续API调用）
            words_db = load_words_json()
            # 确定数据库键：优先使用原始单词，如果已存在则使用原key，否则使用word_cap
            if word in words_db:
                db_key = word
            elif word_cap in words_db:
                db_key = word_cap
            else:
                # 新词，使用原始单词作为key
                db_key = word
            
            words_db[db_key] = entry
            save_words_json(words_db)
            print(f"[API] ✅ 例句已自动保存: {word} (key: {db_key}) -> {ai_sentence[:50]}...")
        else:
            # 理论上不会到达这里，但保留作为安全检查
            print(f"[API] ⚠️  警告: 例句生成返回空值: {word}")
    else:
        # 例句已存在，确保数据已保存到数据库（防止数据丢失，减少重复API调用）
        words_db = load_words_json()
        # 确定数据库键
        if word in words_db:
            db_key = word
        elif word_cap in words_db:
            db_key = word_cap
        else:
            # 如果都不存在，使用原始单词作为key并保存
            db_key = word
            words_db[db_key] = entry
            save_words_json(words_db)
            print(f"[API] 💾 新数据已保存: {word}")
            return entry
        
        # 如果数据不一致，更新并保存
        if words_db[db_key].get("Sentence_DE") != entry.get("Sentence_DE"):
            words_db[db_key] = entry
            save_words_json(words_db)
            print(f"[API] 💾 数据已更新: {word}")

    return entry

@app.post("/api/words")
async def create_word(word: str, word_data: WordData):
    db = load_words_json()
    db[word] = word_data.dict()
    save_words_json(db)
    return {"message": "Saved"}

@app.delete("/api/words/{word}")
async def delete_word(word: str):
    db = load_words_json()
    if word in db:
        del db[word]
        save_words_json(db)
    return {"message": "Deleted"}

@app.post("/api/words/regenerate-sentences")
async def regenerate_all_sentences():
    """清理所有默认句子"""
    db = load_words_json()
    count = 0
    for k, v in db.items():
        if is_default_sentence(v.get("Sentence_DE", ""), k):
            v["Sentence_DE"] = ""
            v["Sentence_EN"] = ""
            count += 1
    save_words_json(db)
    return {"cleared_count": count}

# --- 学习单元相关 ---

def get_units_cached(level: str):
    progress = {}
    if UNITS_PROGRESS_FILE.exists():
        with open(UNITS_PROGRESS_FILE, 'r') as f: progress = json.load(f)
    
    level_key = f"level_{level}"
    # 如果已经有生成的单元结构，直接返回
    if level_key in progress and "units" in progress[level_key]:
        return progress[level_key]["units"]
    
    # 否则生成新单元
    # 逻辑简化：直接从 WORD_CACHE 切分
    if not WORD_CACHE.get(level):
        preload_word_cache()
    
    words = [w[0] for w in WORD_CACHE.get(level, [])]
    random.shuffle(words)
    
    config = LEVEL_CONFIG.get(level, LEVEL_CONFIG["A1"])
    per_unit = config["total_words"] // config["units"]
    
    units = {}
    for i in range(1, config["units"] + 1):
        start = (i-1) * per_unit
        units[str(i)] = words[start : start + per_unit]
    
    # 初始化保存
    if level_key not in progress:
        progress[level_key] = {"units": units, "completed_units": [], "unlocked_units": [1]}
    else:
        progress[level_key]["units"] = units
    
    with open(UNITS_PROGRESS_FILE, 'w') as f: json.dump(progress, f)
    return units

@app.get("/api/units/{level}", response_model=LevelUnitsResponse)
async def get_learning_units(level: str):
    level = level.upper()
    units_data = get_units_cached(level) # Dict[str_id, List[str]]
    
    # 加载进度
    progress = {}
    if UNITS_PROGRESS_FILE.exists():
        with open(UNITS_PROGRESS_FILE, 'r') as f: progress = json.load(f)
    
    lvl_prog = progress.get(f"level_{level}", {"completed_units": [], "unlocked_units": [1]})
    completed = set(lvl_prog["completed_units"])
    unlocked = set(lvl_prog["unlocked_units"])
    
    # 构建响应
    res_units = []
    # 确保按照 ID 排序
    sorted_ids = sorted([int(k) for k in units_data.keys()])
    
    for uid in sorted_ids:
        res_units.append(LearningUnit(
            unit_id=uid,
            level=level,
            word_count=len(units_data[str(uid)]),
            words=units_data[str(uid)],
            is_locked=uid not in unlocked,
            is_completed=uid in completed
        ))
        
    return LevelUnitsResponse(
        level=level,
        total_units=len(res_units),
        completed_units=len(completed),
        unlocked_units=len(unlocked),
        units=res_units
    )

@app.post("/api/units/complete")
async def complete_unit(update: UnitProgressUpdate):
    if UNITS_PROGRESS_FILE.exists():
        with open(UNITS_PROGRESS_FILE, 'r') as f: progress = json.load(f)
    else:
        progress = {}
        
    lvl_key = f"level_{update.level.upper()}"
    if lvl_key not in progress: progress[lvl_key] = {"completed_units": [], "unlocked_units": [1]}
    
    comp = set(progress[lvl_key]["completed_units"])
    unlo = set(progress[lvl_key]["unlocked_units"])
    
    if update.completed:
        comp.add(update.unit_id)
        # 解锁下一关
        unlo.add(update.unit_id + 1)
        # 简单回溯解锁：如果完成了第5关，确保1-5都解锁
        for i in range(1, update.unit_id + 2): unlo.add(i)
        
    progress[lvl_key]["completed_units"] = list(comp)
    progress[lvl_key]["unlocked_units"] = list(unlo)
    
    with open(UNITS_PROGRESS_FILE, 'w') as f: json.dump(progress, f)
    return {"status": "updated"}

# --- 图片搜索 ---

@app.get("/api/images/search/{word}")
async def search_image(word: str, orientation: str = "landscape"):
    print(f"[Image] 🔍 搜索图片: {word} (orientation: {orientation})")
    
    if not PEXELS_API_KEY:
        print(f"[Image] ❌ Pexels API Key 未配置")
        raise HTTPException(503, "Pexels API Key missing")
        
    # 尝试翻译为英语以获得更好结果
    search_query = get_cached_translation(word, GERMAN_LANG, ENGLISH_LANG)
    print(f"[Image] 📝 搜索查询: {word} -> {search_query}")
    
    try:
        async with httpx.AsyncClient() as client:
            resp = await client.get(
                PEXELS_API_URL,
                headers={"Authorization": PEXELS_API_KEY},
                params={"query": search_query, "orientation": orientation, "per_page": 5},
                timeout=10.0
            )
            
            if resp.status_code != 200:
                print(f"[Image] ❌ Pexels API 错误: {resp.status_code}")
                if resp.status_code == 401:
                    raise HTTPException(401, "Pexels API Key invalid")
                elif resp.status_code == 429:
                    raise HTTPException(429, "Pexels API rate limit exceeded")
                else:
                    raise HTTPException(resp.status_code, f"Pexels Error: {resp.text[:100]}")
                
            photos = resp.json().get("photos", [])
            if not photos:
                print(f"[Image] ⚠️  未找到图片: {word} ({search_query})")
                raise HTTPException(404, f"No images found for '{search_query}'")
                
            img = random.choice(photos)
            image_url = img["src"]["large"]
            print(f"[Image] ✅ 找到图片: {word} -> {image_url[:50]}...")
            return {
                "word": word,
                "image_url": image_url,
                "photographer": img["photographer"]
            }
    except httpx.TimeoutException:
        print(f"[Image] ❌ 请求超时: {word}")
        raise HTTPException(504, "Image search timeout")
    except HTTPException:
        raise
    except Exception as e:
        print(f"[Image] ❌ 错误: {str(e)}")
        raise HTTPException(500, f"Image search error: {str(e)}")

# --- 词频 API (从 german_vocab_5000_with_pos.json 读取) ---

def get_word_zipf_from_vocab(word: str) -> Optional[float]:
    """从 VOCAB_WITH_POS 中查找单词的 zipf 值"""
    if not word or not VOCAB_WITH_POS:
        return None
    word_lower = word.lower()
    for item in VOCAB_WITH_POS:
        if item.get('word', '').lower() == word_lower:
            return item.get('zipf')
    return None

def zipf_to_frequency_per_million(zipf: float) -> float:
    """将 zipf 值转换为每百万词频"""
    # zipf 值的近似转换公式
    # zipf = log10(frequency_per_million) + 6
    # frequency_per_million = 10^(zipf - 6)
    if zipf <= 0:
        return 0.0
    return 10 ** (zipf - 6)

def zipf_to_category(zipf: float) -> str:
    """根据 zipf 值分类"""
    if zipf >= 4.0:
        return "very_common"
    elif zipf >= 3.0:
        return "common"
    elif zipf >= 2.0:
        return "uncommon"
    else:
        return "rare"

class WordFreqBatchRequest(BaseModel):
    words: List[str]
    lang: str = "de"

@app.get("/api/wordfreq/{word}")
async def get_word_frequency(word: str, lang: str = Query("de")):
    """获取单个单词的词频信息（从 german_vocab_5000_with_pos.json 读取）"""
    zipf = get_word_zipf_from_vocab(word)
    
    if zipf is not None:
        freq_per_million = zipf_to_frequency_per_million(zipf)
        category = zipf_to_category(zipf)
        
        return {
            "word": word,
            "normalized_word": word.lower(),
            "language": lang,
            "frequency": freq_per_million / 1000000,  # 转换为频率值
            "frequency_per_million": freq_per_million,
            "category": category,
            "available": True
        }
    else:
        # 如果词汇表中没有，尝试使用 wordfreq 库作为后备
        try:
            freq = word_frequency(word, lang)
            zipf = zipf_frequency(word, lang)
            category = zipf_to_category(zipf)
            
            return {
                "word": word,
                "normalized_word": word.lower(),
                "language": lang,
                "frequency": freq,
                "frequency_per_million": freq * 1000000,
                "category": category,
                "available": True
            }
        except Exception:
            return {
                "word": word,
                "normalized_word": word.lower(),
                "language": lang,
                "frequency": 0,
                "frequency_per_million": 0,
                "category": "rare",
                "available": False
            }

@app.get("/api/wordfreq/batch")
async def get_word_frequencies_batch_get(words: str = Query(...), lang: str = Query("de")):
    """批量获取词频信息 (GET方法) - 从 german_vocab_5000_with_pos.json 读取"""
    word_list = [w.strip() for w in words.split(",") if w.strip()]
    return await process_wordfreq_batch(word_list, lang)

@app.post("/api/wordfreq/batch")
async def get_word_frequencies_batch_post(request: WordFreqBatchRequest):
    """批量获取词频信息 (POST方法) - 从 german_vocab_5000_with_pos.json 读取"""
    return await process_wordfreq_batch(request.words, request.lang)

async def process_wordfreq_batch(words: List[str], lang: str) -> Dict:
    """处理批量词频请求的通用逻辑 - 优先从 VOCAB_WITH_POS 读取"""
    results = []
    for word in words:
        zipf = get_word_zipf_from_vocab(word)
        
        if zipf is not None:
            # 从词汇表读取
            freq_per_million = zipf_to_frequency_per_million(zipf)
            category = zipf_to_category(zipf)
            
            results.append({
                "word": word,
                "normalized_word": word.lower(),
                "language": lang,
                "frequency": freq_per_million / 1000000,
                "frequency_per_million": freq_per_million,
                "category": category,
                "available": True
            })
        else:
            # 如果词汇表中没有，尝试使用 wordfreq 库作为后备
            try:
                freq = word_frequency(word, lang)
                zipf = zipf_frequency(word, lang)
                category = zipf_to_category(zipf)
                
                results.append({
                    "word": word,
                    "normalized_word": word.lower(),
                    "language": lang,
                    "frequency": freq,
                    "frequency_per_million": freq * 1000000,
                    "category": category,
                    "available": True
                })
            except Exception:
                results.append({
                    "word": word,
                    "normalized_word": word.lower(),
                    "language": lang,
                    "frequency": 0,
                    "frequency_per_million": 0,
                    "category": "rare",
                    "available": False
                })
    
    return {
        "language": lang,
        "count": len(results),
        "results": results
    }

@app.get("/api/wordfreq/languages")
async def get_available_languages():
    """获取可用的语言列表"""
    return {"languages": available_languages()}

# --- 其他辅助 API ---

@app.get("/api/gemini/status")
async def gemini_status():
    status = {
        "configured": bool(GEMINI_CLIENT),
        "api_key_set": bool(GEMINI_API_KEY and len(GEMINI_API_KEY) > 10),
        "test_response": "Skipped"
    }
    # 只有在前端显式请求测试时才调用 API，避免消耗额度（可选）
    return status

@app.get("/api/ai/status")
async def ai_status():
    """获取所有 AI 服务的状态"""
    return {
        "gemini": {
            "configured": bool(GEMINI_CLIENT),
            "api_key_set": bool(GEMINI_API_KEY and len(GEMINI_API_KEY) > 10),
        },
        "deepseek": {
            "configured": DEEPSEEK_AVAILABLE,
            "api_key_set": bool(DEEPSEEK_API_KEY and len(DEEPSEEK_API_KEY) > 10),
        }
    }

# --- 静态文件服务（必须在路由之后，避免与 /api/images/search 冲突） ---
app.mount("/api/images/static", StaticFiles(directory=str(IMAGES_DIR)), name="images_static")

# ==========================================
# 8. 启动事件
# ==========================================

@app.on_event("startup")
async def startup():
    load_vocab_data()  # 这会加载 VOCAB_LIST 和 VOCAB_WITH_POS
    preload_word_cache(top_n=30000) # 适量减少预加载数量加快启动
    print("GerFreq API Started.")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)