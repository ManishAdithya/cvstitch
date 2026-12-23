const icon = (path: string) =>
  function Icon({ size = 18 }: { size?: number }) {
    return (
      <svg width={size} height={size} viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true" className="flex-none">
        <path d={path} />
      </svg>
    );
  };

export const ArrowUp = icon("M9 15.5V3.5M4 8.5l5-5 5 5");
export const ArrowDown = icon("M9 2.5v12M4 9.5l5 5 5-5");
export const DrawnTick = ({ size = 16 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true" className="flex-none">
    <path className="draw" pathLength={1} d="M3.5 9.5l3.7 3.7L14.5 5" />
  </svg>
);
export const Pencil = icon("M3.5 14.5l.8-3.3 7.4-7.4 2.5 2.5-7.4 7.4zM10.2 5.3l2.5 2.5");
export const UndoArrow = icon("M6.5 3L3 6.5 6.500 10M3.500 6.500H11a4 4 0 0 1 0 8H7");
export const RedoArrow = icon("M11.500 3L15 6.500 11.500 10M14.500 6.500H7a4 4 0 0 0 0 8h4");
export const Home = icon("M2.5 8.5L9 3l6.500 5.500M4.500 7v8h9V7M7.500 15v-4.500h3V15");
export const Plus = icon("M9 3v12M3 9h12");
export const Warning = icon("M9 2.5L16.2 15H1.8zM9 7v4M9 12.4v1.2");
