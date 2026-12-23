const Icon = ({ d, size = 20, width = 3.4 }: { d: string; size?: number; width?: number }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
);

export const Plus = () => <Icon d="M12 4v16M4 12h16" />;
export const Minus = () => <Icon d="M4 12h16" />;
export const Close = () => <Icon d="M5 5l14 14M19 5L5 19" size={24} width={2.8} />;
export const Down = () => <Icon d="M12 4v15M6 13l6 6 6-6" width={2.6} />;
