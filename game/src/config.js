// Windribbon Courier tuning: one bright archipelago, three mail runs, one wind ribbon.
export const FIELD = { width: 1280, height: 720 };
export const STEP = 1 / 60;
export const BEST_KEY = 'windribbon-courier-best';

// The runway on the big island, heading 035 degrees. Final approach comes from the south-west.
export const RUNWAY = { x: 430, z: -720, headingDeg: 35, length: 840, width: 82, elevation: 18 };

// Islands: ellipse centres, radii and peak heights. The sea is y=0, beaches sit just above it.
export const ISLANDS = [
  { x: 150, z: -680, rx: 900, rz: 640, peak: 185 },
  { x: -1150, z: -350, rx: 430, rz: 330, peak: 140 },
  { x: 1250, z: -1150, rx: 520, rz: 400, peak: 165 },
  { x: -700, z: -1450, rx: 560, rz: 420, peak: 205 },
  { x: 950, z: 250, rx: 460, rz: 340, peak: 118 },
  { x: -1250, z: 650, rx: 500, rz: 380, peak: 105 },
  { x: 250, z: 1150, rx: 620, rz: 430, peak: 96 },
  { x: 1650, z: -250, rx: 380, rz: 300, peak: 150 },
  { x: -1750, z: -1150, rx: 460, rz: 360, peak: 175 },
];
// Volcano and mountain cones riding on the islands.
export const PEAKS = [
  { x: -360, z: -980, r: 430, h: 290 },
  { x: -60, z: -1180, r: 360, h: 235 },
  { x: 1280, z: -1180, r: 330, h: 215 },
  { x: -720, z: -1480, r: 380, h: 255 },
  { x: -1180, z: -380, r: 300, h: 175 },
];
// The river winds from the volcano foot to a turquoise mouth on the south coast.
export const RIVER = [
  [-300, -1020], [-150, -880], [-40, -760], [70, -640], [10, -500], [80, -380], [40, -240], [110, -90],
];

// Three mail runs. Rings are [x, altitude, z, radius]; wind is knots, fuel is seconds.
export const COURSES = [
  {
    name: 'COURSE 1 - COASTAL POST', wind: 9, fuel: 240, comboSeconds: 14,
    rings: [
      [-40, 255, -300, 78], [120, 285, -560, 74], [-90, 320, -820, 72], [180, 300, -1080, 70],
      [520, 330, -1180, 70], [760, 290, -900, 68], [640, 260, -600, 68], [430, 230, -330, 66],
    ],
  },
  {
    name: 'COURSE 2 - RIVER RUN', wind: 15, fuel: 225, comboSeconds: 12,
    rings: [
      [-60, 240, -280, 70], [60, 300, -540, 66], [-160, 350, -800, 64], [60, 390, -1080, 62],
      [430, 360, -1240, 62], [820, 320, -1080, 60], [900, 270, -720, 60], [700, 240, -430, 58],
      [470, 215, -250, 58],
    ],
  },
  {
    name: 'COURSE 3 - GALE DELIVERY', wind: 22, fuel: 210, comboSeconds: 10,
    rings: [
      [-80, 230, -260, 62], [90, 310, -520, 58], [-220, 380, -780, 56], [-40, 430, -1120, 54],
      [380, 400, -1300, 54], [860, 350, -1160, 52], [980, 290, -760, 52], [760, 245, -450, 50],
      [520, 210, -240, 50], [430, 190, -60, 50],
    ],
  },
];

export const PLANE = {
  startX: -210, startZ: 260, startAlt: 255, startHeadingDeg: 18,
  minSpeed: 38, maxSpeed: 152, stallSpeed: 56, cruiseThrottle: 0.62,
};
export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';
export const PALETTE = {
  ink: '#07303c', panel: 'rgba(4,48,62,0.84)', panelEdge: '#ffd94d',
  cream: '#fff7dd', gold: '#ffd94d', orange: '#ff7a29', coral: '#ff4f5e',
  teal: '#0e7c86', sky: '#8fe3f2',
};
