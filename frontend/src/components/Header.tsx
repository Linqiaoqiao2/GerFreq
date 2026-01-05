import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { IoChevronDown, IoChevronUp, IoFlash, IoCheckmark, IoMoon, IoSunny } from 'react-icons/io5';
import { 
  IoPaw, IoRestaurant, IoCart, IoBook, IoLeaf, IoAirplane, IoPencil, IoTrophy 
} from 'react-icons/io5';
import { useTheme } from '../contexts/ThemeContext';
import './Header.css';
// Logo will be loaded from public folder
const logoImage = '/assets/images/logo.png';
import { GlobalColors } from '../styles/GlobalColors';

const CATEGORIES = [
  { id: 1, name: 'Top 1000', icon: IoTrophy },
  { id: 2, name: 'Animals', icon: IoPaw },
  { id: 3, name: 'Food', icon: IoRestaurant },
  { id: 4, name: 'Shopping', icon: IoCart },
  { id: 5, name: 'Study', icon: IoBook },
  { id: 6, name: 'Garden', icon: IoLeaf },
  { id: 7, name: 'Travel', icon: IoAirplane },
  { id: 8, name: 'Custom', icon: IoPencil },
];

const Header: React.FC = () => {
  const navigate = useNavigate();
  const { theme, toggleTheme } = useTheme();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState('Top 1000');

  const toggleMenu = () => {
    setIsMenuOpen(!isMenuOpen);
  };

  const handleSelectCategory = (name: string) => {
    if (name === 'Custom') {
      navigate('/saved-words');
      setIsMenuOpen(false);
    } else {
      setSelectedCategory(name);
      setIsMenuOpen(false);
    }
  };

  const currentCategoryObj = CATEGORIES.find(c => c.name === selectedCategory);
  const CategoryIcon = currentCategoryObj?.icon || IoTrophy;

  return (
    <div className="header-wrapper">
      <div className="header-container">
        <div className="center-section">
          <img src={logoImage} alt="Logo" className="logo-image" />
        </div>

        <button className="left-section" onClick={toggleMenu}>
          <div className={`sticker-circle ${isMenuOpen ? 'active' : ''}`}>
            {selectedCategory === 'Top 1000' ? (
              <span className="sticker-text">Top 1000</span>
            ) : (
              <CategoryIcon size={24} color="#000000" />
            )}
          </div>
          {isMenuOpen ? (
            <IoChevronUp size={18} color={GlobalColors.subText_lighter} />
          ) : (
            <IoChevronDown size={18} color={GlobalColors.subText_lighter} />
          )}
        </button>

        <div className="right-section">
          <button 
            className="theme-toggle-button"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
          >
            {theme === 'dark' ? (
              <IoSunny size={20} color={GlobalColors.yellow} />
            ) : (
              <IoMoon size={20} color={GlobalColors.blue} />
            )}
          </button>
          <IoFlash size={16} color={GlobalColors.yellow} />
          <div className="progress-bar-track">
            <div className="progress-bar-fill"></div>
          </div>
        </div>
      </div>

      {isMenuOpen && (
        <div className="dropdown-overlay">
          <div className="dropdown-title">Select Category</div>
          <div className="grid-container">
            {CATEGORIES.map((category) => {
              const isActive = selectedCategory === category.name;
              const Icon = category.icon;
              return (
                <button
                  key={category.id}
                  className="grid-item-wrapper"
                  onClick={() => handleSelectCategory(category.name)}
                >
                  <div className={`category-token ${isActive ? 'active' : ''}`}>
                    <Icon size={28} color={isActive ? 'white' : GlobalColors.subText_lighter} />
                    <span className={`token-text ${isActive ? 'active' : ''}`}>
                      {category.name}
                    </span>
                  </div>
                  {isActive && (
                    <div className="active-badge">
                      <IoCheckmark size={10} color="white" />
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

export default Header;

