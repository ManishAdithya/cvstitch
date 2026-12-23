/**
 * Quiet drawings for the empty parts of a background: a dot grid, the way a paper plane flew, and the
 * crease lines it leaves when it is unfolded. The parent needs `isolate`. They sit behind everything.
 */

const PLANE = "M42 1L1 17l12 5zM42 1L17 24l12 6zM13.500 24.500l.5 8.500 4.500-6z";

/** An unfolded page with the creases of a paper plane, all through the middle of its top edge. */
const Creases = ({ at, turn, size = 1 }: { at: [number, number]; turn: number; size?: number }) => (
  <g transform={`translate(${at[0]} ${at[1]}) rotate(${turn}) scale(${size})`}>
    <path d="M-210 0h420v594h-420z" />
    <path strokeDasharray="9 8" d="M0 0V594M0 0L-210 210M0 0L210 210M0 0L-210 507M0 0L210 507M0 0L-89 594M0 0L89 594M0 0L-210 87M0 0L210 87" />
  </g>
);

/** A dashed way through the air with a small outlined plane at the end of it. They keep to where no text is. */
const Flight = ({ d, end, turn }: { d: string; end: [number, number]; turn: number }) => (
  <g>
    <path className="flight" strokeDasharray="3 13" strokeLinecap="round" strokeWidth="2.6" d={d} />
    <path className="flight-end" strokeWidth="1.3" strokeLinejoin="round" transform={`translate(${end[0]} ${end[1]}) rotate(${turn}) scale(1.35) translate(-21 -15)`} d={PLANE} />
  </g>
);

/** Small marks, like the ones a printer leaves around a page. */
const Marks = ({ at }: { at: [number, number][] }) => <path d={at.map(([x, y], i) => (i % 3 === 2 ? `M${x - 8} ${y}a8 8 0 1 0 16 0a8 8 0 1 0 -16 0` : `M${x - 9} ${y}h18M${x} ${y - 9}v18`)).join("")} />;

const DRAWINGS = {
  /** Behind the opening, which is several screens tall. */
  sky: {
    height: 2900,
    art: (
      <>
        <Flight d="M440 960C480 930 500 880 560 860S800 560 660 520S480 700 700 760S1120 700 1300 430" end={[1318, 402]} turn={-22} />
        <Creases at={[180, 1010]} turn={-14} size={1.05} />
        <Flight d="M1480 1180C1240 1240 1120 1500 860 1480S560 1240 700 1180S900 1380 700 1560S300 1700 150 1640" end={[118, 1622]} turn={-122} />
        <Creases at={[640, 1960]} turn={18} size={0.9} />
        <Marks at={[[80, 640], [720, 180], [1370, 760], [610, 1090], [60, 1500], [560, 1780], [90, 2120], [420, 2380], [1380, 1900]]} />
      </>
    ),
  },
  /** A wide section. */
  fold: {
    height: 1100,
    art: (
      <>
        <Creases at={[1250, -90]} turn={24} size={1.1} />
        <Creases at={[60, 560]} turn={-28} size={0.95} />
        <Flight d="M930 -20C920 50 950 130 1040 136S1140 56 1070 52S1020 150 1140 140S1250 104 1280 92" end={[1304, 80]} turn={-8} />
        <Marks at={[[60, 90], [880, 60], [1390, 620], [700, 560], [420, 1010], [1240, 980]]} />
      </>
    ),
  },
  /** The other way round, so two sections in a row differ. */
  drift: {
    height: 1100,
    art: (
      <>
        <Creases at={[150, -120]} turn={-20} size={1.05} />
        <Creases at={[1330, 480]} turn={16} size={1.15} />
        <Flight d="M1480 30C1360 70 1240 20 1130 44S1010 100 970 66S1040 -6 1050 40S930 84 850 58" end={[822, 46]} turn={-122} />
        <Marks at={[[620, 90], [1380, 90], [70, 700], [760, 620], [980, 1010], [330, 960]]} />
      </>
    ),
  },
};

export function Backdrop({ art, className = "" }: { art: keyof typeof DRAWINGS; className?: string }) {
  const { height, art: drawing } = DRAWINGS[art];
  return (
    <div aria-hidden="true" className={`backdrop ${className}`}>
      <svg viewBox={`0 0 1440 ${height}`} fill="none" stroke="currentColor" strokeWidth="1.4">
        {drawing}
      </svg>
    </div>
  );
}
