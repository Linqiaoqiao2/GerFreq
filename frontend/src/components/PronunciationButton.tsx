import { IoVolumeMediumOutline } from 'react-icons/io5';
import { GlobalColors } from '../styles/GlobalColors';
import './PronunciationButton.css';

interface PronunciationButtonProps {
  word: string;
  pronunciation: string;
  onPress?: () => void;
}

const PronunciationButton: React.FC<PronunciationButtonProps> = ({ 
  word, 
  pronunciation, 
  onPress 
}) => {
  const handleClick = () => {
    onPress?.();
  };

  return (
    <div className="pronunciation-container">
      <button
        className="audio-button"
        onClick={handleClick}
        aria-label={`Play pronunciation for ${word}`}
      >
        <IoVolumeMediumOutline size={24} color={GlobalColors.subText} />
      </button>
      {pronunciation && (
        <span className="pronunciation-text">{pronunciation}</span>
      )}
    </div>
  );
};

export default PronunciationButton;

