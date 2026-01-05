import { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { IoChevronBack, IoVolumeHigh } from 'react-icons/io5';
import { apiService, WordData } from '../utils/api';
import WordImage from '../components/WordImage';
import './LearningPage.css';

const LearningPage = () => {
  const navigate = useNavigate();
  const { word: wordParam } = useParams<{ word?: string }>();
  
  // State
  const [words, setWords] = useState<Record<string, WordData>>({});
  const [currentWord, setCurrentWord] = useState<string>('');
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [showResult, setShowResult] = useState(false);
  const [showTranslation, setShowTranslation] = useState(false);
  const [learnedWords, setLearnedWords] = useState<string[]>([]);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [imageLoading, setImageLoading] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Refs for tracking async operations
  const loadingWordsRef = useRef<Set<string>>(new Set());
  const loadingImagesRef = useRef<Set<string>>(new Set());
  const imageCacheRef = useRef<Record<string, string>>({});
  const lastPlayedSentenceRef = useRef<string>('');

  // -------------------------------------------------------------------------
  // Helper Functions
  // -------------------------------------------------------------------------

  /**
   * 在字典中查找单词（处理大小写不一致的情况）
   */
  const findWordInDict = (word: string, wordsDict: Record<string, WordData>): { word: string; data: WordData | undefined } => {
    if (!word || !wordsDict) return { word, data: undefined };
    
    // 1. 尝试完全匹配
    if (wordsDict[word]) return { word, data: wordsDict[word] };
    
    // 2. 尝试首字母大写 (针对德语名词)
    const capitalized = word.charAt(0).toUpperCase() + word.slice(1);
    if (wordsDict[capitalized]) return { word: capitalized, data: wordsDict[capitalized] };

    // 3. 尝试全小写
    const lower = word.toLowerCase();
    for (const key in wordsDict) {
      if (key.toLowerCase() === lower) return { word: key, data: wordsDict[key] };
    }
    
    return { word, data: undefined };
  };

  /**
   * 根据词性格式化显示 (例如给名词加冠词)
   */
  const formatWordByPOS = (word: string, data: WordData): string => {
    if (!data) return word;
    const pos = data.POS || data.pos || '';
    // 如果是名词且有冠词，显示 "Der/Die/Das Word"
    if ((pos.toUpperCase() === 'NOUN' || pos.toUpperCase() === 'N') && data.Article) {
      return `${data.Article} ${word}`;
    }
    return word;
  };

  /**
   * 播放句子或单词 TTS
   * 优化：尝试获取德语专用语音包
   */
  const speakText = (text: string, rate: number = 0.9) => {
    if (!text || !text.trim()) return;
    
    // 取消之前的发音
    speechSynthesis.cancel();
    
    const utterance = new SpeechSynthesisUtterance(text.trim());
    utterance.lang = 'de-DE';
    utterance.rate = rate;

    // 尝试寻找更高质量的德语语音 (如 Google Deutsch)
    const voices = speechSynthesis.getVoices();
    const germanVoice = voices.find(v => v.lang === 'de-DE' && v.name.includes('Google')) 
                     || voices.find(v => v.lang === 'de-DE');
    
    if (germanVoice) {
      utterance.voice = germanVoice;
    }

    speechSynthesis.speak(utterance);
  };

  // -------------------------------------------------------------------------
  // Effects
  // -------------------------------------------------------------------------

  // 1. 初始化加载单词列表
  useEffect(() => {
    const loadWords = async () => {
      try {
        setIsLoading(true);
        setError(null);
        
        // 获取单词列表
        const data = await apiService.getWords();
        
        if (!data || Object.keys(data).length === 0) {
          setError('No words data available. Please check backend.');
          setIsLoading(false);
          return;
        }
        
        setWords(data);
        
        // 确定初始单词
        const wordKeys = Object.keys(data);
        let initialWord: string;
        
        if (wordParam) {
          const { word: foundWord } = findWordInDict(wordParam, data);
          initialWord = foundWord || wordParam;
        } else {
          initialWord = wordKeys[Math.floor(Math.random() * wordKeys.length)];
        }
        
        setCurrentWord(initialWord);
        
        // 加载进度
        const learned = JSON.parse(localStorage.getItem('learnedWords') || '[]');
        setLearnedWords(learned);
        
      } catch (err) {
        console.error('Error loading words:', err);
        setError('Failed to connect to the server.');
      } finally {
        setIsLoading(false);
      }
    };
    
    loadWords();
    
    // 预加载语音列表 (解决 Chrome 下 getVoices 为空的问题)
    speechSynthesis.getVoices();
    if (speechSynthesis.onvoiceschanged !== undefined) {
      speechSynthesis.onvoiceschanged = () => speechSynthesis.getVoices();
    }
  }, [wordParam]);

  // 2. 单词变化时：加载详情(AI例句) 和 图片
  useEffect(() => {
    if (!currentWord) return;
    
    let isMounted = true;
    const { word: lookupWord, data: currentWordData } = findWordInDict(currentWord, words);

    // --- 逻辑 A: 获取详情 (AI 例句) ---
    // 如果没有例句，或者例句还是旧的默认句（以防万一），则请求详情接口
    const hasValidSentence = currentWordData?.Sentence_DE && 
      currentWordData.Sentence_DE.length > 5 &&
      !currentWordData.Sentence_DE.toLowerCase().includes('ist wichtig') &&
      !currentWordData.Sentence_DE.toLowerCase().includes('is important');
    
    if (!hasValidSentence && !loadingWordsRef.current.has(lookupWord)) {
      loadingWordsRef.current.add(lookupWord);
      
      apiService.getWord(lookupWord)
        .then(wordData => {
          if (!isMounted) return;
          
          setWords(prev => ({
            ...prev,
            [lookupWord]: { ...prev[lookupWord], ...wordData }
          }));
          
          // 自动播放例句 (如果生成成功)
          if (wordData.Sentence_DE && wordData.Sentence_DE.length > 5) {
             const key = `${lookupWord}_${wordData.Sentence_DE}`;
             if (lastPlayedSentenceRef.current !== key) {
               lastPlayedSentenceRef.current = key;
               // 稍微延迟播放，体验更好
               setTimeout(() => speakText(wordData.Sentence_DE), 500);
             }
          }
        })
        .catch(console.error)
        .finally(() => {
          loadingWordsRef.current.delete(lookupWord);
        });
    } else if (hasValidSentence) {
        // 如果已有例句，切换单词时自动播放一次
        const sentence = currentWordData.Sentence_DE;
        const key = `${lookupWord}_${sentence}`;
        if (lastPlayedSentenceRef.current !== key) {
            lastPlayedSentenceRef.current = key;
            setTimeout(() => speakText(sentence), 500);
        }
    }

    // --- 逻辑 B: 加载图片 (Pexels) ---
    // 先检查缓存
    const cachedImg = imageCacheRef.current[lookupWord];
    
    if (cachedImg) {
      setImageUrl(cachedImg);
      setImageLoading(false);
    } else if (!loadingImagesRef.current.has(lookupWord)) {
      loadingImagesRef.current.add(lookupWord);
      setImageLoading(true);
      // 注意：这里不立刻设为 null，防止 UI 闪烁，而是显示加载遮罩
      
      apiService.searchImage(lookupWord, 'landscape')
        .then(result => {
          if (!isMounted) return;
          if (result?.image_url) {
            imageCacheRef.current[lookupWord] = result.image_url;
            setImageUrl(result.image_url);
          } else {
            setImageUrl(null); // 没有图片，回退到默认
          }
        })
        .catch(() => setImageUrl(null))
        .finally(() => {
          if (isMounted) setImageLoading(false);
          loadingImagesRef.current.delete(lookupWord);
        });
    }

    return () => { isMounted = false; };
  }, [currentWord]); // 依赖中去掉 words，防止死循环

  // -------------------------------------------------------------------------
  // Memoized Data (Options Logic)
  // -------------------------------------------------------------------------

  const { word: foundWord, data } = findWordInDict(currentWord, words);
  const displayWord = data ? formatWordByPOS(foundWord || currentWord, data) : (foundWord || currentWord);

  // 生成选项逻辑：如果后端没有提供选项，则从词库随机生成干扰项
  const shuffledOptions = useMemo(() => {
    const translation = data?.Translation || data?.English || "???";
    
    // 1. 如果后端有好的选项，直接用
    if (data?.Options && data.Options.length >= 2) {
      // 简单过滤中文选项（如果你的目标是纯英德学习）
      const hasChinese = data.Options.some(o => /[\u4e00-\u9fa5]/.test(o.text));
      if (!hasChinese) {
        return [...data.Options].sort(() => Math.random() - 0.5);
      }
    }

    // 2. 否则：生成干扰项 (Smart Distractors)
    // 从现有词库中，随机选 3 个 *不是* 当前单词翻译 的词
    const allOtherTranslations = Object.values(words)
      .map(w => w.Translation || w.English)
      .filter(t => t && t.toLowerCase() !== translation.toLowerCase() && t.length > 1);

    // 随机打乱并取前 3 个
    const randomDistractors = allOtherTranslations
      .sort(() => Math.random() - 0.5)
      .slice(0, 3);
    
    // 如果词库太小不够选，回退到硬编码
    const finalDistractors = randomDistractors.length === 3 
      ? randomDistractors 
      : ['Apple', 'House', 'Car']; 

    const allOptions = [
      { text: translation, type: 'n', isCorrect: true },
      ...finalDistractors.map(text => ({ text, type: 'n', isCorrect: false }))
    ];

    return allOptions.sort(() => Math.random() - 0.5);

  }, [data, currentWord, words]); // 这里依赖 words 是安全的，因为 memo 只有 words 变了才重算

  // -------------------------------------------------------------------------
  // Interactions
  // -------------------------------------------------------------------------

  const handleOptionClick = (index: number) => {
    if (showResult || !data) return;
    
    setSelectedOption(index);
    const option = shuffledOptions[index];
    const isCorrect = option.isCorrect;
    
    setShowResult(true);
    
    if (isCorrect) {
      setShowTranslation(false);
      // 更新已学习列表
      if (!learnedWords.includes(currentWord)) {
        const updated = [...learnedWords, currentWord];
        setLearnedWords(updated);
        localStorage.setItem('learnedWords', JSON.stringify(updated));
      }
    } else {
      setShowTranslation(true); // 答错显示正确翻译
    }

    // 2秒后自动切换
    setTimeout(() => {
      moveToNextWord();
    }, 2000);
  };

  const moveToNextWord = () => {
    // 重置状态
    setSelectedOption(null);
    setShowResult(false);
    setShowTranslation(false);
    
    // 算法：优先选未学习的单词
    const allKeys = Object.keys(words);
    const unlearned = allKeys.filter(k => !learnedWords.includes(k) && k !== currentWord);
    
    // 如果都学完了，就从所有词里随机（除了当前这个）
    const pool = unlearned.length > 0 ? unlearned : allKeys.filter(k => k !== currentWord);
    
    if (pool.length === 0) return; // 词库只有一个词的情况

    const next = pool[Math.floor(Math.random() * pool.length)];
    const { word: formattedNext } = findWordInDict(next, words);
    
    setCurrentWord(formattedNext || next);
    navigate(`/learning/${formattedNext || next}`, { replace: true });
  };

  const progressPercentage = Math.min(100, (learnedWords.length / 10) * 100);
  const displayLearnedCount = Math.min(learnedWords.length, 10);

  // -------------------------------------------------------------------------
  // Render
  // -------------------------------------------------------------------------

  if (isLoading) return <div className="learning-screen center"><div className="loading-spinner">Lade Wörter...</div></div>;
  if (error) return <div className="learning-screen center"><div className="error-text">{error}</div></div>;
  if (!data) return <div className="learning-screen center"><div>Word not found</div></div>;

  return (
    <div className="learning-screen">
      {/* 顶部导航与进度 */}
      <div className="learning-header">
        <button className="back-button" onClick={() => navigate('/')}>
          <IoChevronBack size={24} />
        </button>
        <div className="progress-container">
          <div className="progress-bar">
            <div className="progress-fill" style={{ width: `${progressPercentage}%` }} />
          </div>
          <span className="progress-text">{displayLearnedCount} / 10</span>
        </div>
      </div>

      {/* 主要内容区 */}
      <div className="learning-content">
        
        {/* 图片区域 */}
        <div className="word-image-container">
          {imageLoading && <div className="image-loading-overlay">Lade Bild...</div>}
          {imageUrl ? (
            <img src={imageUrl} alt={currentWord} className="word-image" />
          ) : (
            <WordImage word={currentWord} article={data.Article} />
          )}
        </div>

        {/* 单词显示区域 */}
        <div className="word-section">
          <div className="word-title-container">
            <button className="pronunciation-button" onClick={() => speakText(currentWord)}>
              <IoVolumeHigh size={24} />
            </button>
            <div className="word-title-wrapper">
              <h1 className="word-title">{displayWord}</h1>
              {(data.POS || data.pos) && (
                <span className="pos-tag">{data.POS || data.pos}</span>
              )}
            </div>
          </div>
          
          {data.Pronunciation && (
            <div className="pronunciation-section">
              <span className="phonetic">/{data.Pronunciation}/</span>
            </div>
          )}

          {/* 错误提示：正确翻译 */}
          {showTranslation && data.Translation && (
            <div className="translation-hint fade-in">
              <span className="label">Translation: </span>
              <span className="text">{data.Translation || data.English}</span>
            </div>
          )}

          {/* 德语例句 (仅当句子有效且非默认句时显示) */}
          {data.Sentence_DE && data.Sentence_DE.length > 5 && !data.Sentence_DE.toLowerCase().includes('ist wichtig') && !data.Sentence_DE.toLowerCase().includes('is important') && (
            <div className="example-sentence fade-in" onClick={() => speakText(data.Sentence_DE)}>
              <p className="sentence-de">
                {/* 简单的字符串处理，给当前单词加粗 */}
                {data.Sentence_DE.split(' ').map((part, i) => 
                  part.toLowerCase().includes(currentWord.toLowerCase()) 
                    ? <strong key={i}>{part} </strong> 
                    : part + ' '
                )}
                <IoVolumeHigh className="sentence-audio-icon" />
              </p>
              {/* 如果用户答错了，显示英文例句翻译辅助理解 */}
              {(showTranslation || showResult) && data.Sentence_EN && (
                <p className="sentence-en">{data.Sentence_EN}</p>
              )}
            </div>
          )}
        </div>

        {/* 选项区域 */}
        <div className="options-grid">
          {shuffledOptions.map((option, index) => {
            const isSelected = selectedOption === index;
            const isCorrectOption = option.isCorrect;
            
            // 结果状态类名
            let statusClass = '';
            if (showResult) {
              if (isCorrectOption) statusClass = 'correct'; // 总是高亮正确答案
              else if (isSelected) statusClass = 'incorrect'; // 高亮选错的项
            }

            return (
              <button
                key={index}
                className={`option-button ${statusClass} ${isSelected ? 'selected' : ''}`}
                onClick={() => handleOptionClick(index)}
                disabled={showResult}
              >
                {option.text}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default LearningPage;