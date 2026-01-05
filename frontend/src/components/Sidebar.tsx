import { useLocation, useNavigate } from 'react-router-dom';
import { IoHome, IoHomeOutline, IoStatsChart, IoStatsChartOutline, IoBookmark, IoBookmarkOutline, IoPerson, IoPersonOutline, IoClose, IoCheckmark, IoList, IoListOutline } from 'react-icons/io5';
import { 
  IoPaw, IoRestaurant, IoCart, IoBook, IoLeaf, IoAirplane, IoPencil, IoTrophy 
} from 'react-icons/io5';
import { useState } from 'react';
import { useTheme } from '../contexts/ThemeContext';
import './Sidebar.css';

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

const Sidebar = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { theme, toggleTheme } = useTheme();
  const [isCategoryMenuOpen, setIsCategoryMenuOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState('Top 1000');

  const menuItems = [
    { path: '/', icon: IoHome, iconOutline: IoHomeOutline, label: 'Home' },
    { path: '/word-list', icon: IoList, iconOutline: IoListOutline, label: 'Word List' },
    { path: '/statistics', icon: IoStatsChart, iconOutline: IoStatsChartOutline, label: 'Statistics' },
    { path: '/saved-words', icon: IoBookmark, iconOutline: IoBookmarkOutline, label: 'Saved Words' },
    { path: '/profile', icon: IoPerson, iconOutline: IoPersonOutline, label: 'Profile' },
  ];

  const isActive = (path: string) => {
    if (path === '/') {
      return location.pathname === '/';
    }
    return location.pathname.startsWith(path);
  };

  const handleSelectCategory = (name: string) => {
    if (name === 'Custom') {
      navigate('/saved-words');
      setIsCategoryMenuOpen(false);
    } else {
      setSelectedCategory(name);
      setIsCategoryMenuOpen(false);
    }
  };

  const currentCategoryObj = CATEGORIES.find(c => c.name === selectedCategory);
  const CategoryIcon = currentCategoryObj?.icon || IoTrophy;

  return (
    <>
      <div className="sidebar">
        <div className="sidebar-header">
          <h1 className="logo-text">DArticle</h1>
          <button 
            className="close-button"
            onClick={() => {/* 可以添加关闭侧边栏的逻辑 */}}
            aria-label="Close sidebar"
          >
            <IoClose size={24} />
          </button>
        </div>

        {/* Category Selector at the top */}
        <div className="category-section">
          <button 
            className="category-selector-button"
            onClick={() => setIsCategoryMenuOpen(!isCategoryMenuOpen)}
          >
            <div className="category-icon-wrapper">
              {selectedCategory === 'Top 1000' ? (
                <div className="category-text-small">
                  <span>TOP</span>
                  <span>1000</span>
                </div>
              ) : (
                <CategoryIcon size={20} />
              )}
            </div>
            <span className="category-label">{selectedCategory}</span>
          </button>
        </div>

        <nav className="sidebar-nav">
          {menuItems.map((item) => {
            const active = isActive(item.path);
            const Icon = active ? item.icon : item.iconOutline;
            return (
              <button
                key={item.path}
                className={`nav-item ${active ? 'active' : ''}`}
                onClick={() => navigate(item.path)}
                aria-label={item.label}
              >
                <Icon size={24} />
                <span className="nav-label">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <div className="stats-section">
            <div className="stat-item">
              <span className="stat-label">New Words</span>
              <span className="stat-value">40</span>
            </div>
            <div className="stat-item">
              <span className="stat-label">To Review</span>
              <span className="stat-value">4</span>
            </div>
          </div>
        </div>
      </div>

      {/* Category Dropdown Overlay */}
      {isCategoryMenuOpen && (
        <div className="category-overlay" onClick={() => setIsCategoryMenuOpen(false)}>
          <div className="category-dropdown" onClick={(e) => e.stopPropagation()}>
            <div className="dropdown-title">SELECT CATEGORY</div>
            <div className="category-grid">
              {CATEGORIES.map((category) => {
                const isActive = selectedCategory === category.name;
                const Icon = category.icon;
                return (
                  <button
                    key={category.id}
                    className={`category-item ${isActive ? 'active' : ''}`}
                    onClick={() => handleSelectCategory(category.name)}
                  >
                    <div className="category-item-icon">
                      <Icon size={24} />
                    </div>
                    <span className="category-item-label">{category.name}</span>
                    {isActive && (
                      <div className="active-checkmark">
                        <IoCheckmark size={16} />
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default Sidebar;
