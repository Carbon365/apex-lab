export interface CircuitArchive {
  opened: string
  firstF1: string
  landmarkEn: string
  landmarkZh: string
}

// Public circuit archives and championship records; dates are opening / first F1 world championship appearance.
export const CIRCUIT_ARCHIVE: Record<string, CircuitArchive> = {
  monaco: {
    opened: '1929',
    firstF1: '1950',
    landmarkEn: 'Public roads through Monte Carlo and La Condamine.',
    landmarkZh: '穿过蒙特卡洛与拉孔达米讷的公共道路。',
  },
  monza: {
    opened: '1922',
    firstF1: '1950',
    landmarkEn: 'Long straights, heavy braking and the Parabolica.',
    landmarkZh: '长直道、重刹区与抛物线弯。',
  },
  silverstone: {
    opened: '1948',
    firstF1: '1950',
    landmarkEn: 'A former airfield; Arena layout added in 2010.',
    landmarkZh: '由机场改建，2010 年加入 Arena 路段。',
  },
  shanghai: {
    opened: '2004',
    firstF1: '2004',
    landmarkEn: 'Tightening first sector feeding a 1.17 km straight.',
    landmarkZh: '收紧的第一计时段，接 1.17 公里长直道。',
  },
  suzuka: {
    opened: '1962',
    firstF1: '1987',
    landmarkEn: 'A figure-eight layout with the 130R and Spoon Curve.',
    landmarkZh: '8 字形布局，包含 130R 与勺弯。',
  },
  spa: {
    opened: '1921',
    firstF1: '1950',
    landmarkEn: 'Seven-kilometre layout through the Ardennes since 1979.',
    landmarkZh: '1979 年起使用的七公里阿登森林布局。',
  },
}
