const icon = (path: string) =>
  function Icon({ size = 18 }: { size?: number }) {
    return (
      <svg width={size} height={size} viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
        <path d={path} />
      </svg>
    );
  };

export const ArrowUp = icon("M9 15.5V3.5M4 8.5l5-5 5 5");
export const ArrowDown = icon("M9 2.5v12M4 9.5l5 5 5-5");
export const Plus = icon("M9 3v12M3 9h12");
export const ArrowRight = icon("M2.5 9h12M9.5 4l5 5-5 5");
