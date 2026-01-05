import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { IoCheckmarkCircle, IoChevronDown, IoLockClosed, IoFlash, IoBarChart, IoTrendingUp } from 'react-icons/io5';
import { apiService, WordFrequencyData } from '../utils/api';
import { 
  IoFootball, IoMail, IoHammer, IoRestaurant, IoDocumentText, IoSparkles, 
  IoPaw, IoHome, IoPerson, IoBriefcase, IoColorPalette, IoGlasses, 
  IoLeaf, IoHeart, IoStar, IoChatbubbles, IoBeaker, IoFitness, 
  IoHardwareChip, IoTime, IoAirplane
} from 'react-icons/io5';
import './StatisticsPage.css';

interface Category {
  id: string;
  title: string;
  description: string;
  icon: any;
  progress: number; // 0-3 lightning bolts
  locked: boolean;
}

const StatisticsPage = () => {
  const navigate = useNavigate();
  const [isTotalWordsExpanded, setIsTotalWordsExpanded] = useState(false);
  const [isFrequencyExpanded, setIsFrequencyExpanded] = useState(false);
  const [isCategoryListExpanded, setIsCategoryListExpanded] = useState(false);
  const [learnedWords, setLearnedWords] = useState<string[]>([]);
  const [wordFrequencies, setWordFrequencies] = useState<Record<string, WordFrequencyData>>({});
  const [isLoadingFrequencies, setIsLoadingFrequencies] = useState(false);
  
  // Mock data - in real app, this would come from API
  const progressPercentage = 31;
  const totalWords = 6007;
  const learnedWordsCount = Math.floor(totalWords * progressPercentage / 100);
  const todayGoal = 50;
  const todayCompleted = 50;
  const totalWordsCount = 1892;

  useEffect(() => {
    const learned = JSON.parse(localStorage.getItem('learnedWords') || '[]');
    setLearnedWords(learned);
  }, []);

  // Load word frequencies for learned words
  useEffect(() => {
    if (learnedWords.length > 0 && isFrequencyExpanded) {
      setIsLoadingFrequencies(true);
      apiService.getWordFrequencies(learnedWords, 'de')
        .then(response => {
          const freqMap: Record<string, WordFrequencyData> = {};
          response.results.forEach((freq: WordFrequencyData) => {
            freqMap[freq.word] = freq;
          });
          setWordFrequencies(freqMap);
        })
        .catch(error => {
          console.error('Error loading word frequencies:', error);
        })
        .finally(() => {
          setIsLoadingFrequencies(false);
        });
    }
  }, [learnedWords, isFrequencyExpanded]);

  // Calculate frequency distribution
  const frequencyDistribution = useMemo(() => {
    const distribution = {
      very_common: 0,
      common: 0,
      uncommon: 0,
      rare: 0,
      unknown: 0,
    };

    learnedWords.forEach(word => {
      const freq = wordFrequencies[word];
      if (!freq || !freq.available) {
        distribution.unknown++;
      } else {
        distribution[freq.category as keyof typeof distribution]++;
      }
    });

    return distribution;
  }, [learnedWords, wordFrequencies]);
  
  // Weekly progress (0 = not done, 1 = done)
  const weeklyProgress = [
    { day: 'Mon', completed: false },
    { day: 'Tue', completed: false },
    { day: 'Wed', completed: false },
    { day: 'Thu', completed: false },
    { day: 'Fri', completed: false },
    { day: 'Sat', completed: false },
    { day: 'Sun', completed: true },
  ];

  // Categories data
  const categories: Category[] = [
    { id: 'football', title: 'Talking Football', description: 'Talk to Germans about their favourite sport', icon: IoFootball, progress: 0, locked: true },
    { id: 'questions', title: 'Questions', description: 'Always ask questions in German. Kant and Nietzsche did.', icon: IoMail, progress: 0, locked: true },
    { id: 'bureaucracy', title: 'German Bureaucracy', description: 'Learn the most common words of German bureaucracy with this course.', icon: IoHammer, progress: 0, locked: true },
    { id: 'food', title: 'Food', description: 'A course on food and nutrition', icon: IoRestaurant, progress: 0, locked: true },
    { id: 'prepositions', title: 'Prepositional Phrases', description: 'Learn the most common prepositional phrases in German with this course.', icon: IoDocumentText, progress: 3, locked: false },
    { id: 'articles', title: 'Articles', description: 'Practise all nouns together with their nominative articles.', icon: IoSparkles, progress: 2, locked: false },
    { id: 'animals', title: 'Animals', description: 'Discover the animal kingdom in German', icon: IoPaw, progress: 0, locked: true },
    { id: 'house', title: 'Around the House', description: 'Floors to ceilings and everything in between', icon: IoHome, progress: 3, locked: false },
    { id: 'body', title: 'Body Parts', description: 'Learn about the body', icon: IoPerson, progress: 3, locked: false },
    { id: 'business', title: 'Business', description: 'Learn to communicate with your overseas colleagues', icon: IoBriefcase, progress: 3, locked: false },
    { id: 'numbers', title: 'Cardinal Numbers', description: 'Learn the basic numbers', icon: IoStar, progress: 0, locked: true },
    { id: 'colors', title: 'Colours', description: 'All of the basic colours', icon: IoColorPalette, progress: 3, locked: false },
    { id: 'fantasy', title: 'Fantasy and Mythology', description: 'If you\'re fond of fantasy or mythical creatures, those are right here', icon: IoGlasses, progress: 0, locked: true },
    { id: 'fruits', title: 'Fruit and Vegetables', description: 'All about fruit and vegetables', icon: IoLeaf, progress: 0, locked: true },
    { id: 'health', title: 'Health and Wellbeing', description: 'Everything related to keeping yourself healthy', icon: IoHeart, progress: 0, locked: true },
    { id: 'ordinal', title: 'Ordinal Numbers', description: 'First, second, third... Learn these here', icon: IoStar, progress: 0, locked: true },
    { id: 'social', title: 'Personal Life and Social Situations', description: 'How to talk about social relations', icon: IoChatbubbles, progress: 3, locked: false },
    { id: 'science', title: 'Science', description: 'A course for the science enthusiasts', icon: IoBeaker, progress: 0, locked: true },
    { id: 'sports', title: 'Sports', description: 'Talk about your favourite sports and players', icon: IoFitness, progress: 3, locked: false },
    { id: 'technology', title: 'Technology', description: 'Keep up with the latest technological developments', icon: IoHardwareChip, progress: 3, locked: false },
    { id: 'time', title: 'Time and Dates', description: 'How to speak about time', icon: IoTime, progress: 3, locked: false },
    { id: 'travel', title: 'Travel', description: 'Vocabulary for your next big holiday', icon: IoAirplane, progress: 3, locked: false },
  ];

  const handleCategoryClick = (category: Category) => {
    if (!category.locked) {
      navigate(`/statistics/category/${category.id}`);
    }
  };

  const renderProgressIcons = (progress: number) => {
    return Array.from({ length: 3 }, (_, i) => (
      <IoFlash 
        key={i} 
        size={14} 
        className={i < progress ? 'progress-icon active' : 'progress-icon'} 
      />
    ));
  };

  return (
    <div className="statistics-screen">
      <div className="statistics-content">
        {/* Top Section: Progress Cards */}
        <div className="progress-cards-section">
          {/* My Progress Card */}
          <div className="stat-card progress-card">
            <h2 className="card-title">My progress</h2>
            
            {/* Active word progress */}
            <div className="progress-section">
              <div className="progress-header">
                <span className="progress-label">Active word progress</span>
              </div>
              <div className="progress-stats">
                <span className="progress-text">{progressPercentage}% of {totalWords.toLocaleString()}</span>
              </div>
              <div className="progress-bar-container">
                <div className="progress-bar">
                  <div 
                    className="progress-bar-fill" 
                    style={{ width: `${progressPercentage}%` }}
                  >
                    <div className="progress-bar-start"></div>
                  </div>
                </div>
              </div>
            </div>

            {/* Total words */}
            <div className="total-words-section">
              <div className="total-words-header">
                <span className="total-words-label">Total words</span>
                <button 
                  className="expand-button"
                  onClick={() => setIsTotalWordsExpanded(!isTotalWordsExpanded)}
                  aria-label="Expand total words"
                >
                  <span className="total-words-value">{totalWordsCount.toLocaleString()}</span>
                  <IoChevronDown 
                    size={16} 
                    className={`chevron-icon ${isTotalWordsExpanded ? 'expanded' : ''}`}
                  />
                </button>
              </div>
              {isTotalWordsExpanded && (
                <div className="expanded-details">
                  <div className="detail-item">
                    <span className="detail-label">Learned</span>
                    <span className="detail-value">{learnedWords.toLocaleString()}</span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-label">In Progress</span>
                    <span className="detail-value">{(totalWords - learnedWords).toLocaleString()}</span>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Today's Goal Card */}
          <div className="stat-card goal-card">
            <div className="card-header">
              <h2 className="card-title">Today's goal</h2>
              <button className="change-goal-link">Change goal</button>
            </div>
            
            <div className="goal-status">
              <span className="goal-text">{todayCompleted} / {todayGoal} cards</span>
            </div>

            {/* Weekly Progress */}
            <div className="weekly-progress">
              <div className="week-row">
                {weeklyProgress.map((item, index) => (
                  <div key={index} className="day-box empty"></div>
                ))}
              </div>
              <div className="week-row">
                {weeklyProgress.map((item, index) => (
                  <div key={index} className="week-day-label">{item.day}</div>
                ))}
              </div>
              <div className="week-row">
                {weeklyProgress.map((item, index) => (
                  <div 
                    key={index} 
                    className={`day-box ${item.completed ? 'completed' : 'empty'}`}
                  >
                    {item.completed && <IoCheckmarkCircle size={16} />}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Goal Complete Card */}
          {todayCompleted >= todayGoal && (
            <div className="stat-card complete-card">
              <div className="complete-header">
                <div className="complete-icon">
                  <IoCheckmarkCircle size={32} />
                </div>
                <h2 className="card-title">Goal complete</h2>
              </div>
              <p className="complete-message">You have done {todayCompleted} cards.</p>
              <p className="complete-description">
                {todayGoal} cards are the recommended goal for optimal learning.
              </p>
            </div>
          )}
        </div>

        {/* Bottom Section: Categories Grid and Frequency Analysis */}
        <div className="categories-section">
          <h2 className="section-title">My decks</h2>
          <div className="categories-grid">
            {categories.map((category) => {
              const Icon = category.icon;
              return (
                <div
                  key={category.id}
                  className={`category-card ${category.locked ? 'locked' : ''}`}
                  onClick={() => handleCategoryClick(category)}
                >
                  <div className="category-card-header">
                    <div className="category-icon">
                      <Icon size={24} />
                    </div>
                    {category.locked && (
                      <div className="lock-icon">
                        <IoLockClosed size={16} />
                      </div>
                    )}
                  </div>
                  <h3 className="category-title">{category.title}</h3>
                  <p className="category-description">{category.description}</p>
                  <div className="category-footer">
                    <div className="progress-indicators">
                      {renderProgressIcons(category.progress)}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Word Frequency Analysis Card */}
          <div className="stat-card frequency-card" style={{ marginTop: '32px' }}>
            <div className="card-header">
              <h2 className="card-title">
                <IoBarChart size={20} style={{ marginRight: 8 }} />
                词频分析
              </h2>
              <button
                className="expand-button"
                onClick={() => setIsFrequencyExpanded(!isFrequencyExpanded)}
                aria-label="Expand frequency analysis"
              >
                <IoChevronDown
                  size={16}
                  className={`chevron-icon ${isFrequencyExpanded ? 'expanded' : ''}`}
                />
              </button>
            </div>
            {isFrequencyExpanded && (
              <div className="frequency-analysis-content">
                {isLoadingFrequencies ? (
                  <div className="loading-text">加载中...</div>
                ) : (
                  <>
                    <div className="frequency-stats">
                      <div className="frequency-stat-item">
                        <span className="frequency-stat-label">已学单词</span>
                        <span className="frequency-stat-value">{learnedWords.length}</span>
                      </div>
                      <div className="frequency-stat-item">
                        <span className="frequency-stat-label">有词频数据</span>
                        <span className="frequency-stat-value">
                          {learnedWords.length - frequencyDistribution.unknown}
                        </span>
                      </div>
                    </div>
                    <div className="frequency-distribution">
                      <div className="distribution-item">
                        <div className="distribution-header">
                          <span className="distribution-label">非常常见</span>
                          <span className="distribution-count">{frequencyDistribution.very_common}</span>
                        </div>
                        <div className="distribution-bar">
                          <div
                            className="distribution-bar-fill very-common"
                            style={{
                              width: `${learnedWords.length > 0 ? (frequencyDistribution.very_common / learnedWords.length) * 100 : 0}%`
                            }}
                          />
                        </div>
                      </div>
                      <div className="distribution-item">
                        <div className="distribution-header">
                          <span className="distribution-label">常见</span>
                          <span className="distribution-count">{frequencyDistribution.common}</span>
                        </div>
                        <div className="distribution-bar">
                          <div
                            className="distribution-bar-fill common"
                            style={{
                              width: `${learnedWords.length > 0 ? (frequencyDistribution.common / learnedWords.length) * 100 : 0}%`
                            }}
                          />
                        </div>
                      </div>
                      <div className="distribution-item">
                        <div className="distribution-header">
                          <span className="distribution-label">不常见</span>
                          <span className="distribution-count">{frequencyDistribution.uncommon}</span>
                        </div>
                        <div className="distribution-bar">
                          <div
                            className="distribution-bar-fill uncommon"
                            style={{
                              width: `${learnedWords.length > 0 ? (frequencyDistribution.uncommon / learnedWords.length) * 100 : 0}%`
                            }}
                          />
                        </div>
                      </div>
                      <div className="distribution-item">
                        <div className="distribution-header">
                          <span className="distribution-label">罕见</span>
                          <span className="distribution-count">{frequencyDistribution.rare}</span>
                        </div>
                        <div className="distribution-bar">
                          <div
                            className="distribution-bar-fill rare"
                            style={{
                              width: `${learnedWords.length > 0 ? (frequencyDistribution.rare / learnedWords.length) * 100 : 0}%`
                            }}
                          />
                        </div>
                      </div>
                    </div>
                    <div className="frequency-insight">
                      <IoTrendingUp size={16} />
                      <span>
                        {learnedWords.length > 0
                          ? `你已学习 ${((frequencyDistribution.very_common + frequencyDistribution.common) / learnedWords.length * 100).toFixed(0)}% 的常见单词`
                          : '开始学习以查看词频分析'}
                      </span>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default StatisticsPage;
