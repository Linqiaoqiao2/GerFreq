import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { IoSearch, IoArrowDown, IoArrowUp, IoTrendingUp, IoTrendingDown, IoBarChart } from 'react-icons/io5';
import { apiService, WordFrequencyData } from '../utils/api';
import './WordListPage.css';

interface WordWithFrequency {
  word: string;
  frequency?: WordFrequencyData;
  data?: any;
}

const WordListPage = () => {
  const navigate = useNavigate();
  const [words, setWords] = useState<Record<string, any>>({});
  const [wordFrequencies, setWordFrequencies] = useState<Record<string, WordFrequencyData>>({});
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'frequency' | 'alphabetical'>('frequency');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [isLoading, setIsLoading] = useState(true);
  const [learnedWords, setLearnedWords] = useState<string[]>([]);

  useEffect(() => {
    const loadData = async () => {
      try {
        setIsLoading(true);
        // Load words
        const wordsData = await apiService.getWords();
        setWords(wordsData);

        // Load learned words
        const learned = JSON.parse(localStorage.getItem('learnedWords') || '[]');
        setLearnedWords(learned);

        // Load word frequencies
        const wordKeys = Object.keys(wordsData);
        if (wordKeys.length > 0) {
          try {
            const frequencies = await apiService.getWordFrequencies(wordKeys, 'de');
            const freqMap: Record<string, WordFrequencyData> = {};
            frequencies.results.forEach((freq: WordFrequencyData) => {
              freqMap[freq.word] = freq;
            });
            setWordFrequencies(freqMap);
          } catch (error) {
            console.error('Error loading word frequencies:', error);
          }
        }
      } catch (error) {
        console.error('Error loading words:', error);
      } finally {
        setIsLoading(false);
      }
    };

    loadData();
  }, []);

  // Filter and sort words
  const filteredAndSortedWords = useMemo(() => {
    let wordList: WordWithFrequency[] = Object.keys(words).map(word => ({
      word,
      frequency: wordFrequencies[word],
      data: words[word],
    }));

    // Filter by search query
    if (searchQuery) {
      wordList = wordList.filter(item =>
        item.word.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.data?.Translation?.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }

    // Sort
    if (sortBy === 'frequency') {
      wordList.sort((a, b) => {
        const freqA = a.frequency?.frequency || 0;
        const freqB = b.frequency?.frequency || 0;
        return sortOrder === 'desc' ? freqB - freqA : freqA - freqB;
      });
    } else {
      wordList.sort((a, b) => {
        return sortOrder === 'asc'
          ? a.word.localeCompare(b.word)
          : b.word.localeCompare(a.word);
      });
    }

    return wordList;
  }, [words, wordFrequencies, searchQuery, sortBy, sortOrder]);

  const handleSortChange = (newSortBy: 'frequency' | 'alphabetical') => {
    if (sortBy === newSortBy) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(newSortBy);
      setSortOrder(newSortBy === 'frequency' ? 'desc' : 'asc');
    }
  };

  const getDifficultyBadge = (frequency?: WordFrequencyData) => {
    if (!frequency || !frequency.available) {
      return <span className="difficulty-badge unknown">未知</span>;
    }

    const category = frequency.category;
    const badges = {
      very_common: { label: '非常常见', class: 'very-common' },
      common: { label: '常见', class: 'common' },
      uncommon: { label: '不常见', class: 'uncommon' },
      rare: { label: '罕见', class: 'rare' },
    };

    const badge = badges[category] || badges.uncommon;
    return <span className={`difficulty-badge ${badge.class}`}>{badge.label}</span>;
  };

  const handleWordClick = (word: string) => {
    navigate(`/learning/${word}`);
  };

  if (isLoading) {
    return (
      <div className="word-list-screen">
        <div className="loading-container">
          <div className="loading-spinner"></div>
          <p>加载单词和词频数据中...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="word-list-screen">
      <div className="word-list-content">
        <h1 className="page-title">单词列表</h1>

        {/* Search and Sort Controls */}
        <div className="controls-section">
          <div className="search-box">
            <IoSearch size={20} />
            <input
              type="text"
              placeholder="搜索单词..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="search-input"
            />
          </div>

          <div className="sort-controls">
            <button
              className={`sort-button ${sortBy === 'frequency' ? 'active' : ''}`}
              onClick={() => handleSortChange('frequency')}
            >
              <IoBarChart size={18} />
              <span>按词频</span>
              {sortBy === 'frequency' && (
                sortOrder === 'desc' ? <IoArrowDown size={16} /> : <IoArrowUp size={16} />
              )}
            </button>
            <button
              className={`sort-button ${sortBy === 'alphabetical' ? 'active' : ''}`}
              onClick={() => handleSortChange('alphabetical')}
            >
              <span>按字母</span>
              {sortBy === 'alphabetical' && (
                sortOrder === 'asc' ? <IoArrowUp size={16} /> : <IoArrowDown size={16} />
              )}
            </button>
          </div>
        </div>

        {/* Word List */}
        <div className="words-grid">
          {filteredAndSortedWords.map((item) => {
            const isLearned = learnedWords.includes(item.word);
            const frequency = item.frequency;

            return (
              <div
                key={item.word}
                className={`word-card ${isLearned ? 'learned' : ''}`}
                onClick={() => handleWordClick(item.word)}
              >
                <div className="word-card-header">
                  <h3 className="word-title">{item.word}</h3>
                  {isLearned && <span className="learned-badge">已学</span>}
                </div>

                {item.data?.Translation && (
                  <p className="word-translation">{item.data.Translation}</p>
                )}

                <div className="word-card-footer">
                  {getDifficultyBadge(frequency)}
                  {frequency && frequency.available && (
                    <div className="frequency-info">
                      <span className="frequency-value">
                        {frequency.frequency_per_million.toFixed(0)}/百万
                      </span>
                    </div>
                  )}
                </div>

                {frequency && frequency.available && (
                  <div className="frequency-bar">
                    <div
                      className="frequency-bar-fill"
                      style={{
                        width: `${Math.min(frequency.frequency * 10000, 100)}%`,
                      }}
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {filteredAndSortedWords.length === 0 && (
          <div className="empty-state">
            <p>没有找到匹配的单词</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default WordListPage;

