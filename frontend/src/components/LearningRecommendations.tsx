import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { IoArrowForward, IoBarChart, IoTrendingUp, IoStar } from 'react-icons/io5';
import { apiService, WordFrequencyData } from '../utils/api';
import './LearningRecommendations.css';

interface RecommendationWord {
  word: string;
  frequency: WordFrequencyData;
  data?: any;
}

const LearningRecommendations = () => {
  const navigate = useNavigate();
  const [recommendations, setRecommendations] = useState<RecommendationWord[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const loadRecommendations = async () => {
      try {
        setIsLoading(true);
        // Get all words
        const words = await apiService.getWords();
        const wordKeys = Object.keys(words);
        
        // Get learned words
        const learnedWords = JSON.parse(localStorage.getItem('learnedWords') || '[]');
        
        // Filter out learned words
        const unlearnedWords = wordKeys.filter(word => !learnedWords.includes(word));
        
        if (unlearnedWords.length === 0) {
          setRecommendations([]);
          setIsLoading(false);
          return;
        }
        
        // Get frequencies for unlearned words
        const frequencies = await apiService.getWordFrequencies(unlearnedWords, 'de');
        
        // Create recommendation list with frequency data
        const recs: RecommendationWord[] = frequencies.results
          .filter((freq: WordFrequencyData) => freq.available)
          .map((freq: WordFrequencyData) => ({
            word: freq.word,
            frequency: freq,
            data: words[freq.word],
          }))
          // Sort by frequency (most common first)
          .sort((a, b) => b.frequency.frequency - a.frequency.frequency)
          // Take top 10
          .slice(0, 10);
        
        setRecommendations(recs);
      } catch (error) {
        console.error('Error loading recommendations:', error);
      } finally {
        setIsLoading(false);
      }
    };

    loadRecommendations();
  }, []);

  const handleWordClick = (word: string) => {
    navigate(`/learning/${word}`);
  };

  const getDifficultyColor = (category: string) => {
    switch (category) {
      case 'very_common':
        return '#10B981';
      case 'common':
        return '#3B82F6';
      case 'uncommon':
        return '#FBBF24';
      case 'rare':
        return '#EF4444';
      default:
        return 'var(--color-sub-text)';
    }
  };

  if (isLoading) {
    return (
      <div className="recommendations-card">
        <div className="recommendations-header">
          <h3 className="recommendations-title">
            <IoTrendingUp size={20} />
            学习建议
          </h3>
        </div>
        <div className="loading-state">加载中...</div>
      </div>
    );
  }

  if (recommendations.length === 0) {
    return (
      <div className="recommendations-card">
        <div className="recommendations-header">
          <h3 className="recommendations-title">
            <IoTrendingUp size={20} />
            学习建议
          </h3>
        </div>
        <div className="empty-state">
          <IoStar size={32} />
          <p>太棒了！你已经学习了所有推荐的单词</p>
        </div>
      </div>
    );
  }

  return (
    <div className="recommendations-card">
      <div className="recommendations-header">
        <h3 className="recommendations-title">
          <IoTrendingUp size={20} />
          学习建议
        </h3>
        <p className="recommendations-subtitle">根据词频推荐，优先学习常见单词</p>
      </div>

      <div className="recommendations-list">
        {recommendations.map((rec, index) => (
          <div
            key={rec.word}
            className="recommendation-item"
            onClick={() => handleWordClick(rec.word)}
          >
            <div className="recommendation-rank">
              <span className="rank-number">{index + 1}</span>
            </div>
            <div className="recommendation-content">
              <div className="recommendation-word-header">
                <h4 className="recommendation-word">{rec.word}</h4>
                <span
                  className="difficulty-dot"
                  style={{ backgroundColor: getDifficultyColor(rec.frequency.category) }}
                />
              </div>
              {rec.data?.Translation && (
                <p className="recommendation-translation">{rec.data.Translation}</p>
              )}
              <div className="recommendation-meta">
                <span className="frequency-badge">
                  <IoBarChart size={12} />
                  {rec.frequency.frequency_per_million.toFixed(0)}/百万
                </span>
                <span className="category-badge">
                  {rec.frequency.category === 'very_common' ? '非常常见' :
                   rec.frequency.category === 'common' ? '常见' :
                   rec.frequency.category === 'uncommon' ? '不常见' : '罕见'}
                </span>
              </div>
            </div>
            <IoArrowForward size={20} className="arrow-icon" />
          </div>
        ))}
      </div>

      <button
        className="view-all-button"
        onClick={() => navigate('/word-list')}
      >
        查看所有单词
        <IoArrowForward size={16} />
      </button>
    </div>
  );
};

export default LearningRecommendations;

