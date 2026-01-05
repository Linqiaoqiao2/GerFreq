import { IoImageOutline } from 'react-icons/io5';
import { GlobalColors } from '../styles/GlobalColors';
import './WordImage.css';

interface WordImageProps {
  imageSource?: string;
  article?: string;
  word: string;
}

const WordImage: React.FC<WordImageProps> = ({ imageSource, article, word }) => {
  if (imageSource) {
    return (
      <img
        src={imageSource}
        alt={`${article || ''} ${word}`.trim()}
        className="word-image"
      />
    );
  }

  return (
    <div className="placeholder-fallback" aria-label="Image not available">
      <IoImageOutline size={40} color={GlobalColors.subText} />
      <span className="upload-text">Image not found</span>
    </div>
  );
};

export default WordImage;

