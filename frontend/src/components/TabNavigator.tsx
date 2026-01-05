import { Routes, Route } from 'react-router-dom';
import Sidebar from './Sidebar';
import HomePage from '../pages/HomePage';
import LearningPage from '../pages/LearningPage';
import ProfilePage from '../pages/ProfilePage';
import StatisticsPage from '../pages/StatisticsPage';
import CategoryDetailPage from '../pages/CategoryDetailPage';
import SavedWordsPage from '../pages/SavedWordsPage';
import WordListPage from '../pages/WordListPage';
import './TabNavigator.css';

const TabNavigator = () => {
  return (
    <div className="app-layout">
      <Sidebar />
      <div className="main-content">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/learning" element={<LearningPage />} />
          <Route path="/learning/:word" element={<LearningPage />} />
          <Route path="/word-list" element={<WordListPage />} />
          <Route path="/statistics" element={<StatisticsPage />} />
          <Route path="/statistics/category/:categoryId" element={<CategoryDetailPage />} />
          <Route path="/saved-words" element={<SavedWordsPage />} />
          <Route path="/profile" element={<ProfilePage />} />
        </Routes>
      </div>
    </div>
  );
};

export default TabNavigator;

