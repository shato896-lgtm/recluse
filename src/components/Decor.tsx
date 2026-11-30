// ホームのメインビジュアル。イメージボード（色の面のカードを扇形に重ねる・グラデーションの球）に合わせ、
// 5つの行き先（売る・直す・リメイク・譲る・回収）をカードにして並べる。真ん中の球は「次の行き先＝惑星」。
import { DESTINATIONS } from '../data/destinations';
import type { DestinationId } from '../types';

const FAN: DestinationId[] = ['repair', 'remake', 'sell', 'give', 'collect'];

export function HeroArt() {
  return (
    <div className="hero-fan" aria-hidden="true">
      {FAN.map((id, i) => {
        const d = DESTINATIONS[id];
        const k = i - 2;
        return (
          <div
            key={id}
            className={`fan-card ${k > 0 ? 'right' : ''}`}
            style={{
              background: d.soft,
              transform: `translateX(calc(-50% + ${k * 62}px)) translateY(${Math.abs(k) * 16}px) rotate(${k * 9}deg)`,
              zIndex: 10 - Math.abs(k),
            }}
          >
            <b>{d.label}</b>
            <small>{d.orbit}</small>
            <span className="fan-icon">
              <d.Icon size={22} strokeWidth={1.8} />
            </span>
          </div>
        );
      })}
      <div className="hero-orb">
        <span className="hero-orb-dot" />
      </div>
    </div>
  );
}
