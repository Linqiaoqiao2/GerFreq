import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { IoStarOutline, IoTrophy, IoLockClosed } from 'react-icons/io5';
import { GlobalColors } from '../styles/GlobalColors';
import { apiService, WordFrequencyData } from '../utils/api';
import './HomePage.css';

interface LevelStep {
  id: string;
  level: string; // A1, A2, B1, B2, C1, C2
  stepNumber: number;
  words: string[];
  completed: boolean;
  current: boolean;
  locked: boolean;
}

interface CEFRLevel {
  name: string;
  minFreq: number;
  maxFreq: number;
  description: string;
}

const CEFR_LEVELS: CEFRLevel[] = [
  { name: 'A1', minFreq: 500, maxFreq: 800, description: 'Basic user - Can understand and use familiar everyday expressions. Vocabulary: 500-800 words' },
  { name: 'A2', minFreq: 1000, maxFreq: 1500, description: 'Basic user - Can communicate in simple tasks. Vocabulary: 1,000-1,500 words' },
  { name: 'B1', minFreq: 2000, maxFreq: 3000, description: 'Independent user - Can handle most situations while traveling. Vocabulary: 2,000-3,000 words' },
  { name: 'B2', minFreq: 4000, maxFreq: 5000, description: 'Independent user - Can read news and express fluently in professional fields. Vocabulary: 4,000-5,000 words' },
  { name: 'C1', minFreq: 7000, maxFreq: 8000, description: 'Proficient user - Can understand literature and recognize metaphors. Vocabulary: 7,000-8,000 words' },
  { name: 'C2', minFreq: 15000, maxFreq: Infinity, description: 'Proficient user - Near-native level, close to educated native speakers. Vocabulary: 15,000+ words' },
];

const STEPS_PER_LEVEL = 20; // 每个等级20个小步

const HomePage = () => {
  const navigate = useNavigate();
  const [selectedLevel, setSelectedLevel] = useState<string>('A1'); // Selected level to display
  const [levelSteps, setLevelSteps] = useState<LevelStep[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [learnedWords, setLearnedWords] = useState<string[]>([]);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  const markerData: string[] = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

  useEffect(() => {
    const loadWordsAndCategorize = async () => {
      try {
        setIsLoading(true);
        
        // Load all words
        console.log('Loading words...');
        const words = await apiService.getWords();
        const wordKeys = Object.keys(words);
        console.log(`Loaded ${wordKeys.length} words`);
        
        if (wordKeys.length === 0) {
          console.warn('No words found in data');
          setLevelSteps([]);
          setIsLoading(false);
          return;
        }
        
        // Load learned words
        const learned = JSON.parse(localStorage.getItem('learnedWords') || '[]');
        setLearnedWords(learned);
        
        // Get word frequencies - with error handling
        let wordFreqMap: Record<string, WordFrequencyData> = {};
        try {
          console.log('Fetching word frequencies...');
          const frequencies = await apiService.getWordFrequencies(wordKeys, 'de');
          console.log(`Got frequencies for ${frequencies.results.length} words`);
          
          // Create word-frequency map
          frequencies.results.forEach((freq: WordFrequencyData) => {
            if (freq.available) {
              wordFreqMap[freq.word] = freq;
            }
          });
          console.log(`Mapped ${Object.keys(wordFreqMap).length} words with frequency data`);
        } catch (freqError) {
          console.warn('Failed to fetch word frequencies, using fallback:', freqError);
          // Continue without frequency data - all words will be assigned to A1
        }
        
        // Categorize words by CEFR level
        const categorizedWords: Record<string, string[]> = {};
        CEFR_LEVELS.forEach(level => {
          categorizedWords[level.name] = [];
        });
        
        if (Object.keys(wordFreqMap).length > 0) {
          // Sort words by frequency (highest first)
          const sortedWords = wordKeys
            .filter(word => wordFreqMap[word])
            .sort((a, b) => {
              const freqA = wordFreqMap[a].frequency_per_million;
              const freqB = wordFreqMap[b].frequency_per_million;
              return freqB - freqA; // Descending order
            });
          
          // Assign words to CEFR levels based on frequency
          sortedWords.forEach(word => {
            const freq = wordFreqMap[word].frequency_per_million;
            let assigned = false;
            for (let i = CEFR_LEVELS.length - 1; i >= 0; i--) {
              const level = CEFR_LEVELS[i];
              if (freq >= level.minFreq && freq <= level.maxFreq) {
                categorizedWords[level.name].push(word);
                assigned = true;
                break;
              }
            }
            // If word doesn't fit any level, assign to A1
            if (!assigned) {
              categorizedWords['A1'].push(word);
            }
          });
        }
        
        // Also assign words without frequency data to A1
        wordKeys
          .filter(word => !wordFreqMap[word])
          .forEach(word => {
            categorizedWords['A1'].push(word);
          });
        
        // Ensure A1 has words - if empty, distribute some high-frequency words to A1
        if (categorizedWords['A1'].length === 0 && wordKeys.length > 0) {
          // If no words in A1, assign all words to A1
          wordKeys.forEach(word => {
            if (!categorizedWords['A1'].includes(word)) {
              categorizedWords['A1'].push(word);
            }
          });
        }
        
        console.log('Categorized words:', Object.keys(categorizedWords).map(level => ({
          level,
          count: categorizedWords[level].length
        })));
        
        // Create level steps - each level has exactly 20 steps
        const steps: LevelStep[] = [];
        
        CEFR_LEVELS.forEach((level, levelIndex) => {
          const wordsInLevel = categorizedWords[level.name];
          
          // Create exactly 20 steps for each level
          for (let stepNum = 1; stepNum <= STEPS_PER_LEVEL; stepNum++) {
            // Distribute words across steps
            const wordsPerStep = Math.ceil(wordsInLevel.length / STEPS_PER_LEVEL);
            const startIdx = (stepNum - 1) * wordsPerStep;
            const endIdx = Math.min(startIdx + wordsPerStep, wordsInLevel.length);
            const stepWords = wordsInLevel.slice(startIdx, endIdx);
            
            const stepIdStr = `${level.name}-${stepNum}`;
            const completedWords = stepWords.filter(w => learned.includes(w));
            const isCompleted = stepWords.length > 0 && completedWords.length === stepWords.length;
            const isCurrent = stepWords.length > 0 && !isCompleted && completedWords.length > 0;
            
            // Check if step should be locked
            let isLocked = false;
            
            if (levelIndex === 0 && stepNum === 1) {
              // First step of A1 is always unlocked
              isLocked = false;
            } else if (levelIndex > 0 && stepNum === 1) {
              // First step of a new level: unlock if previous level has at least one completed step
              const prevLevel = CEFR_LEVELS[levelIndex - 1];
              const prevLevelSteps = steps.filter(s => s.level === prevLevel.name);
              isLocked = prevLevelSteps.length === 0 || !prevLevelSteps.some(s => s.completed);
            } else {
              // Subsequent steps: unlock if previous step is completed or is current (in progress)
              const prevStep = steps.find(s => s.level === level.name && s.stepNumber === stepNum - 1);
              if (prevStep) {
                // Lock if previous step is not completed and not current
                isLocked = !prevStep.completed && !prevStep.current;
              } else {
                // If no previous step found, lock it (shouldn't happen normally)
                isLocked = true;
              }
            }
            
            steps.push({
              id: stepIdStr,
              level: level.name,
              stepNumber: stepNum,
              words: stepWords,
              completed: isCompleted,
              current: isCurrent,
              locked: isLocked,
            });
          }
        });
        
        console.log(`Created ${steps.length} steps`);
        setLevelSteps(steps);
      } catch (error) {
        console.error('Error loading words:', error);
        // Even on error, try to create empty steps structure
        const emptySteps: LevelStep[] = [];
        CEFR_LEVELS.forEach((level, levelIndex) => {
          for (let stepNum = 1; stepNum <= STEPS_PER_LEVEL; stepNum++) {
            const stepIdStr = `${level.name}-${stepNum}`;
            emptySteps.push({
              id: stepIdStr,
              level: level.name,
              stepNumber: stepNum,
              words: [],
              completed: false,
              current: false,
              locked: levelIndex > 0 || stepNum > 1,
            });
          }
        });
        setLevelSteps(emptySteps);
      } finally {
        setIsLoading(false);
      }
    };

    loadWordsAndCategorize();
  }, []);

  useEffect(() => {
    if (scrollContainerRef.current) {
      // Reset scroll position when level changes
      scrollContainerRef.current.scrollTop = 0;
    }
  }, [selectedLevel]);

  const handleLevelSelect = (level: string) => {
    setSelectedLevel(level);
  };

  const getPositionForIndex = (index: number) => {
    // Calculate position for steps in the selected level
    // Show 4 steps per row for better layout
    const stepsPerRow = 4;
    const row = Math.floor(index / stepsPerRow);
    const col = index % stepsPerRow;
    
    // Horizontal positioning: distribute evenly with more spacing
    const baseLeft = 60;
    const colSpacing = 220;
    const horizontalOffset = baseLeft + col * colSpacing;
    
    // Vertical spacing: start from top of timeline-wrapper (not overlapping with level info)
    const baseTop = 40;
    const rowSpacing = 180;
    const verticalOffset = baseTop + row * rowSpacing;
    
    return { left: horizontalOffset, top: verticalOffset };
  };

  const handleStepClick = (step: LevelStep) => {
    if (step.locked) return;
    
    // Navigate to learning with first unlearned word
    const unlearnedWord = step.words.find(w => !learnedWords.includes(w));
    if (unlearnedWord) {
      navigate(`/learning/${unlearnedWord}`);
    } else {
      navigate('/learning');
    }
  };

  const getLevelColor = (level: string) => {
    switch (level) {
      case 'A1': return '#10B981'; // Green
      case 'A2': return '#3B82F6'; // Blue
      case 'B1': return '#8B5CF6'; // Purple
      case 'B2': return '#F59E0B'; // Orange
      case 'C1': return '#EF4444'; // Red
      case 'C2': return '#EC4899'; // Pink
      default: return '#6B7280';
    }
  };

  if (isLoading) {
    return (
      <div className="home-screen">
        <div className="home-content">
          <div className="loading-container">
            <div className="loading-spinner"></div>
            <p>加载中...</p>
          </div>
        </div>
      </div>
    );
  }

  // Get steps for the selected level only
  const currentLevelSteps = levelSteps.filter(step => step.level === selectedLevel);
  const selectedLevelInfo = CEFR_LEVELS.find(l => l.name === selectedLevel);
  const completedStepsInLevel = currentLevelSteps.filter(s => s.completed).length;

  // Debug: log levelSteps
  console.log('Level steps:', levelSteps.length, 'Selected level:', selectedLevel, 'Steps in level:', currentLevelSteps.length);

  return (
    <div className="home-screen">
      <div className="home-content">
        {/* Level Selector */}
        <div className="level-selector">
          {markerData.map((marker) => {
            const isSelected = selectedLevel === marker;
            const stepsInLevel = levelSteps.filter(s => s.level === marker);
            const completedSteps = stepsInLevel.filter(s => s.completed).length;
            
            return (
              <button
                key={marker}
                className={`level-selector-button ${isSelected ? 'active' : ''}`}
                onClick={() => handleLevelSelect(marker)}
                style={{
                  backgroundColor: isSelected ? getLevelColor(marker) : undefined,
                  borderColor: getLevelColor(marker),
                }}
              >
                <span className="level-selector-text">{marker}</span>
                <span className="level-selector-progress">
                  {stepsInLevel.length > 0 ? `${completedSteps}/${stepsInLevel.length}` : '0/0'}
                </span>
              </button>
            );
          })}
        </div>

        {/* Level Info Display - Outside scroll container */}
        {selectedLevelInfo && (
          <div className="level-info-display">
            <h2 className="level-title">{selectedLevel}</h2>
            <p className="level-description">{selectedLevelInfo.description}</p>
            <div className="level-progress">
              <span className="level-progress-text">
                进度: {completedStepsInLevel}/{currentLevelSteps.length}
              </span>
            </div>
          </div>
        )}

        <div 
          className="scroll-container"
          ref={scrollContainerRef}
        >
        <div className="timeline-wrapper" style={{ minHeight: `${Math.max(currentLevelSteps.length * 180 / 4 + 200, 600)}px` }}>
          {/* Timeline Line */}
          <div className="timeline-line"></div>

          {/* Level Steps - Only show steps for selected level */}
          {currentLevelSteps.length > 0 ? (
            currentLevelSteps.map((step, index) => {
              // Determine bubble class based on state
              let bubbleClass = 'level-bubble';
              if (step.completed) {
                bubbleClass = 'level-bubble completed';
              } else if (step.current) {
                bubbleClass = 'level-bubble current';
              } else if (step.locked) {
                bubbleClass = 'level-bubble locked';
              } else {
                // Unlocked but not started - use level color
                bubbleClass = 'level-bubble unlocked';
              }

              const pos = getPositionForIndex(index);
              const levelColor = getLevelColor(step.level);
              const progress = step.words.length > 0 
                ? step.words.filter(w => learnedWords.includes(w)).length / step.words.length 
                : 0;

              return (
                <button
                  key={step.id}
                  className={bubbleClass}
                  style={{ 
                    top: `${pos.top}px`, 
                    left: `${pos.left}px`,
                    backgroundColor: step.current ? levelColor : (!step.locked && !step.completed ? levelColor : undefined),
                    borderBottomColor: step.current ? levelColor : (!step.locked && !step.completed ? levelColor : undefined),
                  }}
                  onClick={() => handleStepClick(step)}
                  disabled={step.locked}
                  title={`${step.level} - Step ${step.stepNumber}: ${step.words.length} words`}
                >
                  <div className="shine"></div>
                  <span className="level-text">{step.stepNumber}</span>

                  {step.completed && (
                    <div className="icon-badge">
                      <IoTrophy size={14} color={GlobalColors.yellow} />
                    </div>
                  )}
                  {step.locked && (
                    <div className="lock-badge">
                      <IoLockClosed size={12} color={GlobalColors.subText} />
                    </div>
                  )}
                  
                  {step.completed && (
                    <div className="star-row">
                      <IoStarOutline size={10} color="#423304" />
                      <IoStarOutline size={10} color="#423304" />
                      <IoStarOutline size={10} color="#423304" />
                    </div>
                  )}

                  {step.current && !step.completed && (
                    <div className="progress-ring">
                      <svg width="80" height="80" className="progress-svg">
                        <circle
                          cx="40"
                          cy="40"
                          r="36"
                          fill="none"
                          stroke="rgba(255, 255, 255, 0.3)"
                          strokeWidth="4"
                        />
                        <circle
                          cx="40"
                          cy="40"
                          r="36"
                          fill="none"
                          stroke="white"
                          strokeWidth="4"
                          strokeDasharray={`${2 * Math.PI * 36}`}
                          strokeDashoffset={`${2 * Math.PI * 36 * (1 - progress)}`}
                          strokeLinecap="round"
                          transform="rotate(-90 40 40)"
                        />
                      </svg>
                    </div>
                  )}
                </button>
              );
            })
          ) : (
            <div className="no-steps-message">
              <p>正在加载步骤...</p>
            </div>
          )}
        </div>
      </div>
      </div>
    </div>
  );
};

export default HomePage;
