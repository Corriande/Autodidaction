import { MathText } from '../interactive/MathText';
import type { Side } from './model';
export function CardFace({ side }: { side: Side }) {
  return (
    <div className="gg-face">
      <MathText text={side.text} />
      {side.image && <img alt={side.text.slice(0, 150)} src={side.image} />}
    </div>
  );
}
