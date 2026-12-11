import React from 'react';

interface QadamLogoProps {
  size?: number;
  showWordmark?: boolean;
}

export const QadamLogo: React.FC<QadamLogoProps> = ({ size = 36, showWordmark = true }) => {
  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '11px', userSelect: 'none' }}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        style={{ flexShrink: 0, display: 'block' }}
      >
        <rect width="64" height="64" rx="15" fill="#13161E" stroke="var(--ebony-border)" strokeWidth="1.5" />
        <circle cx="29" cy="27" r="14.5" stroke="#FFEB3B" strokeWidth="6.5" />
        <rect x="36" y="34" width="7" height="7" rx="1.8" fill="#FFEB3B" />
        <rect x="43.5" y="42" width="7" height="7" rx="1.8" fill="#FFEB3B" />
        <rect x="51" y="50" width="7" height="7" rx="1.8" fill="#FFEB3B" />
      </svg>
      {showWordmark && (
        <div style={{ lineHeight: 1.05 }}>
          <div
            className="font-display"
            style={{
              fontWeight: 800,
              fontSize: size >= 40 ? '21px' : '17px',
              letterSpacing: '0.03em',
              color: 'var(--ink)',
            }}
          >
            QADAM
          </div>
          <div
            style={{
              fontSize: size >= 40 ? '10.5px' : '9.5px',
              letterSpacing: '0.28em',
              fontWeight: 600,
              color: 'var(--ink-subtle)',
              marginTop: '2px',
            }}
          >
            STUDIO
          </div>
        </div>
      )}
    </div>
  );
};
