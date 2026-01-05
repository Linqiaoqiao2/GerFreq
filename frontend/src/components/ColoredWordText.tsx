import { GlobalColors } from '../styles/GlobalColors';
import './ColoredWordText.css';

interface ColoredWordTextProps {
  sentence: string;
  word: string;
  color: string;
  genderDescription: string;
}

const ColoredWordText: React.FC<ColoredWordTextProps> = ({ 
  sentence, 
  word, 
  color, 
  genderDescription 
}) => {
  const parts = sentence.split(new RegExp(`(${word})`, 'gi')).filter(Boolean);

  return (
    <div 
      className="sentence-display-de"
      aria-label={`${sentence}. The word ${word} is ${genderDescription}.`}
    >
      {parts.map((part, i) =>
        part.toLowerCase() === word.toLowerCase() ? (
          <span key={i} style={{ color, fontWeight: '600' }}>
            {part}
          </span>
        ) : (
          <span key={i}>{part}</span>
        )
      )}
    </div>
  );
};

export default ColoredWordText;

