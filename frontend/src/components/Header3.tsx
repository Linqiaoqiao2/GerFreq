import { useNavigate } from 'react-router-dom';
import { IoArrowBack, IoBookmarkOutline } from 'react-icons/io5';
import { GlobalColors } from '../styles/GlobalColors';
import './Header3.css';

interface Header3Props {
  onBackPress?: () => void;
  onBookmarkPress?: () => void;
  headerTextColor?: string;
  progress?: number;
}

const Header3: React.FC<Header3Props> = ({ 
  onBackPress, 
  onBookmarkPress, 
  headerTextColor = GlobalColors.text,
  progress = 0 
}) => {
  const navigate = useNavigate();

  const handleBack = () => {
    if (onBackPress) {
      onBackPress();
    } else {
      navigate(-1);
    }
  };

  return (
    <div className="header3-container">
      <button className="back-button" onClick={handleBack}>
        <IoArrowBack size={24} color={headerTextColor} />
      </button>
      
      <div className="progress-container">
        <div className="progress-bar-track">
          <div 
            className="progress-bar-fill" 
            style={{ width: `${progress}%` }}
          ></div>
        </div>
      </div>

      <button className="bookmark-button" onClick={onBookmarkPress}>
        <IoBookmarkOutline size={24} color={headerTextColor} />
      </button>
    </div>
  );
};

export default Header3;

