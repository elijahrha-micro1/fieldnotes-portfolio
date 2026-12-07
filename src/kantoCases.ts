export type Resource = {
  name: string;
  short: string;
  initial: number;
  setup: number;
  fit: [number, number, number, number];
};

export type AllocationCase = {
  id: 'fire' | 'relief' | 'sky' | 'wafer' | 'clock';
  label: string;
  title: string;
  description: string;
  lesson: string;
  units: string;
  timeUnit: string;
  lead: number;
  maxLead: number;
  move: number;
  threats: [string, string, string, string];
  floors: [number, number, number, number];
  resources: [Resource, Resource, Resource];
  source: [string, string];
};

export const allocationCases: AllocationCase[] = [
  {
    id: 'fire',
    label: 'Wildfire',
    title: 'Stage coverage before a wind shift',
    description: 'A west flank and scattered starts already need coverage. A forecast wind shift may put the east approach under pressure. Reassign crew slots while the west flank is still active.',
    lesson: 'A staged crew helps only after it arrives. Moving too many slots can leave the current flank below its coverage floor.',
    units: 'crew slots',
    timeUnit: 'h',
    lead: 5,
    maxLead: 12,
    move: 2,
    threats: ['Active west flank', 'New starts', 'East wind shift', 'Ridge access closes'],
    floors: [55, 54, 50, 54],
    resources: [
      { name: 'West staging', short: 'West', initial: 7, setup: 1, fit: [90, 70, 15, 40] },
      { name: 'East staging', short: 'East', initial: 2, setup: 3, fit: [42, 32, 100, 62] },
      { name: 'Ridge reserve', short: 'Reserve', initial: 3, setup: 2, fit: [57, 93, 58, 90] },
    ],
    source: ['US Forest Service · Initial attack resource allocation', 'https://research.fs.usda.gov/treesearch/46249'],
  },
  {
    id: 'relief',
    label: 'Relief logistics',
    title: 'Move relief stock before a crossing closes',
    description: 'The central depot serves shelters on both banks. Move pallet slots toward a local depot ahead of a possible bridge closure while keeping current distribution running.',
    lesson: 'An inland hub can cover more demand today. Stock on the affected side can keep reaching people after a crossing fails.',
    units: 'pallet slots',
    timeUnit: 'h',
    lead: 8,
    maxLead: 18,
    move: 16,
    threats: ['Shelter replenishment', 'Outlying towns', 'Bridge closure', 'Cold-chain outage'],
    floors: [60, 58, 55, 51],
    resources: [
      { name: 'Central depot', short: 'Central', initial: 65, setup: 2, fit: [97, 88, 30, 30] },
      { name: 'East-bank depot', short: 'East bank', initial: 20, setup: 6, fit: [51, 49, 98, 53] },
      { name: 'Cold-storage depot', short: 'Cold store', initial: 35, setup: 4, fit: [65, 69, 60, 99] },
    ],
    source: ['Balcik & Beamon · Facility location in humanitarian relief', 'https://doi.org/10.1080/13675560701561789'],
  },
  {
    id: 'sky',
    label: 'Astronomy',
    title: 'Reserve the right exposure as an alert matures',
    description: 'A survey can find a poorly localized transient, while a different instrument can classify it once the coordinates are known. Shift booking blocks before the observation window narrows.',
    lesson: 'An instrument that is effective after localization can be a poor use of time while the target position is still uncertain.',
    units: 'observation blocks',
    timeUnit: 'min',
    lead: 90,
    maxLead: 180,
    move: 2,
    threats: ['Uncertain position', 'Faint sources', 'Classification window', 'Rapid fading'],
    floors: [53, 50, 57, 56],
    resources: [
      { name: 'Wide-field imager', short: 'Wide field', initial: 8, setup: 20, fit: [98, 48, 32, 85] },
      { name: 'Spectrograph', short: 'Spectrum', initial: 4, setup: 60, fit: [28, 55, 100, 48] },
      { name: 'Deep imager', short: 'Deep field', initial: 3, setup: 35, fit: [55, 98, 56, 69] },
    ],
    source: ['Rubin Observatory · Gemini transient follow-up', 'https://rubinobservatory.org/for-scientists/resources/rubin-gem'],
  },
  {
    id: 'wafer',
    label: 'Wafer inspection',
    title: 'Move inspection time toward a new defect',
    description: 'An optical tool is covering mostly routine defects. Reserve some inspection capacity for electron-beam review before a batch likely to include finer defects enters the queue.',
    lesson: 'Review capacity targeted at an uncommon defect is useful only if enough throughput stays available for the incoming batch.',
    units: 'review slots',
    timeUnit: 'min',
    lead: 50,
    maxLead: 120,
    move: 12,
    threats: ['Routine surface defects', 'High-volume throughput', 'Fine feature defects', 'Pattern variation'],
    floors: [60, 61, 57, 58],
    resources: [
      { name: 'Optical inspection', short: 'Optical', initial: 55, setup: 10, fit: [94, 97, 35, 52] },
      { name: 'Electron-beam review', short: 'E-beam', initial: 20, setup: 35, fit: [47, 32, 100, 68] },
      { name: 'Pattern metrology', short: 'Metrology', initial: 25, setup: 20, fit: [68, 68, 61, 99] },
    ],
    source: ['ASML · Electron-beam inspection systems', 'https://www.asml.com/en/products/metrology-and-inspection-systems/hmi-escan-1100'],
  },
  {
    id: 'clock',
    label: 'Precision timing',
    title: 'Shift timing weight before a reference drops',
    description: 'A timing network uses a satellite reference, a qualified independent network feed, and local oscillator holdover. Shift reference weight before maintenance interrupts one of the feeds.',
    lesson: 'A backup contributes only after it has been qualified. If two feeds share an upstream clock, they need to be modeled as one dependency.',
    units: 'reference weight points',
    timeUnit: 'min',
    lead: 45,
    maxLead: 90,
    move: 15,
    threats: ['Path jitter', 'Local drift', 'Satellite reference loss', 'Network reference loss'],
    floors: [61, 57, 52, 61],
    resources: [
      { name: 'Satellite reference', short: 'Satellite', initial: 50, setup: 10, fit: [92, 96, 0, 96] },
      { name: 'Independent network feed', short: 'Network', initial: 25, setup: 30, fit: [54, 86, 94, 0] },
      { name: 'Local oscillator', short: 'Oscillator', initial: 25, setup: 15, fit: [95, 38, 75, 75] },
    ],
    source: ['NIST · Resilient time distribution and holdover', 'https://tf.nist.gov/general/pdf/3141.pdf'],
  },
];

export function evaluateTransfer(
  example: AllocationCase, from: number, to: number, amount: number, lead: number, threat: 2 | 3,
) {
  const original = example.resources.map(resource => resource.initial);
  const total = original.reduce((sum, value) => sum + value, 0);
  const ready = lead >= example.resources[to].setup;
  const inTransit = original.map((value, index) => value - (index === from ? amount : 0));
  const staged = inTransit.map((value, index) => value + (index === to ? amount : 0));
  const arrival = ready ? staged : inTransit;
  const columns = [0, 1, threat];
  const normalize = (mix: number[], column: number) => Math.round(
    mix.reduce((sum, weight, index) => sum + weight * example.resources[index].fit[column], 0) / total,
  );
  return {
    original,
    arrival,
    ready,
    coverage: columns.map((column, index) => ({
      name: example.threats[column],
      floor: example.floors[column],
      before: normalize(original, column),
      after: normalize(index === 2 ? arrival : inTransit, column),
    })),
  };
}
