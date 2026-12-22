const weave = (size: number, path: string) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${size}' height='${size}' fill='none' stroke='white' stroke-opacity='.13'><path d='${path}'/></svg>`)}")`;

/** Fabric colours. Ochre needs dark text: white on it is only 2.95:1. */
const FABRICS = [
  { color: "#7a1428", dark: false, image: weave(14, "M7 0v14") },
  { color: "#17356b", dark: false, image: weave(36, "M9 0v36M13 0v36M0 9h36M0 13h36") },
  { color: "#c98a12", dark: true, image: weave(10, "M-2 12L12 -2M-2 2L2 -2M8 12L12 8") },
  { color: "#1f5a43", dark: false, image: weave(16, "M0 0l8 8 8-8M0 8l8 8 8-8") },
  { color: "#4c5560", dark: false, image: weave(24, "M12 0v24M0 12h24") },
] as const;

export const fabricFor = (index: number) => FABRICS[index % FABRICS.length] ?? FABRICS[0];
