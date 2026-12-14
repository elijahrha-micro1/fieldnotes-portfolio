const palette: Record<string, readonly [ink: string, fill: string]> = {
  AB: ['#3730a3', '#c7d2fe'],
  AZ: ['#713f12', '#fde68a'],
  BC: ['#115e59', '#99f6e4'],
  CO: ['#075985', '#bae6fd'],
  ID: ['#5b21b6', '#ddd6fe'],
  MT: ['#991b1b', '#fecaca'],
  OR: ['#166534', '#bbf7d0'],
  UT: ['#9a3412', '#fed7aa'],
  WA: ['#9d174d', '#fbcfe8'],
  WY: ['#57534e', '#d6d3d1'],
};

export function regionColor(region: string) {
  return palette[region] ?? ['#334155', '#e2e8f0'];
}
