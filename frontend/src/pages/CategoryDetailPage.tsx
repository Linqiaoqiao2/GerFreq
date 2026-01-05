import { useParams, useNavigate } from 'react-router-dom';
import { IoArrowBack, IoLockClosed } from 'react-icons/io5';
import './CategoryDetailPage.css';

interface Level {
  id: string;
  label: string;
  level: string; // A1, A2, B1, B2, C1, C2
  progress: number;
  locked: boolean;
  wordCount: number;
  learnedCount: number;
}

const CategoryDetailPage = () => {
  const { categoryId } = useParams<{ categoryId: string }>();
  const navigate = useNavigate();

  // Mock data - in real app, this would come from API
  const categoryTitle = categoryId 
    ? categoryId.split('-').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ')
    : 'Category';

  const levels: Level[] = [
    { id: 'c2', label: 'C2', level: 'C2', progress: 0, locked: true, wordCount: 200, learnedCount: 0 },
    { id: 'c1', label: 'C1', level: 'C1', progress: 0, locked: true, wordCount: 180, learnedCount: 0 },
    { id: 'b2', label: 'B2', level: 'B2', progress: 45, locked: false, wordCount: 150, learnedCount: 68 },
    { id: 'b1', label: 'B1', level: 'B1', progress: 80, locked: false, wordCount: 120, learnedCount: 96 },
    { id: 'a2', label: 'A2', level: 'A2', progress: 100, locked: false, wordCount: 100, learnedCount: 100 },
    { id: 'a1', label: 'A1', level: 'A1', progress: 100, locked: false, wordCount: 80, learnedCount: 80 },
  ];

  const handleLevelClick = (level: Level) => {
    if (!level.locked) {
      navigate(`/learning?category=${categoryId}&level=${level.level}`);
    }
  };

  return (
    <div className="category-detail-screen">
      <div className="category-detail-content">
        <button className="back-button" onClick={() => navigate('/statistics')}>
          <IoArrowBack size={24} />
          <span>Back to Statistics</span>
        </button>

        <h1 className="category-detail-title">{categoryTitle}</h1>

        <div className="levels-grid">
          {levels.map((level) => (
            <div
              key={level.id}
              className={`level-card ${level.locked ? 'locked' : ''} ${level.progress === 100 ? 'completed' : ''}`}
              onClick={() => handleLevelClick(level)}
            >
              <div className="level-card-header">
                <h2 className="level-label">{level.label}</h2>
                {level.locked && (
                  <div className="level-lock-icon">
                    <IoLockClosed size={20} />
                  </div>
                )}
              </div>

              <div className="level-progress">
                <div className="level-progress-bar">
                  <div 
                    className="level-progress-fill" 
                    style={{ width: `${level.progress}%` }}
                  ></div>
                </div>
                <div className="level-progress-text">
                  {level.locked ? (
                    <span className="locked-text">Locked</span>
                  ) : (
                    <span>{level.learnedCount} / {level.wordCount} words</span>
                  )}
                </div>
              </div>

              {level.progress === 100 && !level.locked && (
                <div className="level-complete-badge">
                  <span>Complete</span>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default CategoryDetailPage;

