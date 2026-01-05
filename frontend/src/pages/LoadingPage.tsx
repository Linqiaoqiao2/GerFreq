import { useEffect } from 'react';
import './LoadingPage.css';

interface LoadingPageProps {
  onFinish: () => void;
}

const LoadingPage: React.FC<LoadingPageProps> = ({ onFinish }) => {
  useEffect(() => {
    const timer = setTimeout(() => {
      if (onFinish) onFinish();
    }, 2000);

    return () => {
      clearTimeout(timer);
    };
  }, [onFinish]);

  return (
    <div className="loading-screen">
      <div className="loading-container">
        <div className="cat-dancing">
          <span className="cat-emoji">🐱</span>
        </div>
      </div>
    </div>
  );
};

export default LoadingPage;

