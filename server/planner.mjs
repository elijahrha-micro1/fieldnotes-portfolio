import { safeUrl } from './validation.mjs';

const interests = new Set(['cars', 'aviation', 'cards', 'photo', 'tattoo', 'wildlife', 'fire', 'outdoors', 'western', 'festival', 'vintage', 'volunteer']);
const statuses = new Set(['scheduled', 'tentative', 'flexible', 'watch']);
const states = new Set(['AB', 'AZ', 'BC', 'CO', 'ID', 'MT', 'OR', 'UT', 'WA', 'WY', 'Online']);
const lodgingId = id => /(^|-)lodging(-|$)/.test(id);

export const isPlannerStay = event => Boolean(
  event && lodgingId(event.id) && (event.status === 'scheduled' || event.status === 'tentative')
);

function date(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(value);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().startsWith(value);
}

function label(value, limit) {
  if (typeof value !== 'string' || !value.trim() || value.length > limit) throw new Error('Check the event name and location.');
  return value.trim();
}

export function plannerInput(input) {
  if (!input || input.version !== 1 || !Array.isArray(input.events) || input.events.length > 150) {
    throw new Error('Choose a Fieldnotes planner export with up to 150 events.');
  }
  const ids = new Set();
  return input.events.map(event => {
    if (!event || typeof event.id !== 'string' || !/^[a-z0-9-]{1,80}$/.test(event.id) || ids.has(event.id)) {
      throw new Error('Each event needs a distinct ID.');
    }
    ids.add(event.id);
    if (!interests.has(event.interest) || !statuses.has(event.status) || !states.has(event.state)) {
      throw new Error('Check the interest, status, and state on each event.');
    }
    const { start, end, coordinates } = event;
    const hasDates = event.status === 'scheduled' || event.status === 'tentative';
    if (start === null ? hasDates || end !== null : !date(start) || !date(end) || start > end) {
      throw new Error('Check the event dates.');
    }
    if (coordinates !== null && (!Array.isArray(coordinates) || coordinates.length !== 2 ||
      !coordinates.every(Number.isFinite) ||
      coordinates[0] < 25 || coordinates[0] > 60 || coordinates[1] < -140 || coordinates[1] > -101)) {
      throw new Error('Check the event coordinates.');
    }
    if (event.priority !== undefined && typeof event.priority !== 'boolean') throw new Error('Check the event priority.');
    const priority = event.priority ? { priority: true } : {};
    if (event.shareTentativeStay !== undefined && typeof event.shareTentativeStay !== 'boolean') {
      throw new Error('Check the tentative stay sharing setting.');
    }
    const sharing = event.shareTentativeStay ? { shareTentativeStay: true } : {};
    const title = label(event.title, 140);
    const location = label(event.location, 140);
    const url = safeUrl(label(event.url, 600));
    const note = event.note ? label(event.note, 320) : '';
    const publicDetails = !lodgingId(event.id) && event.publicDetails
      ? { publicDetails: label(event.publicDetails, 320) } : {};
    return { id: event.id, title, location, state: event.state, interest: event.interest, status: event.status, start, end, coordinates, url, note, ...publicDetails, ...priority, ...sharing };
  });
}

export function sharedPlannerEvents(events) {
  return events.flatMap(({ id, title, location, state, interest, status, start, end, coordinates, url, publicDetails, shareTentativeStay }) => {
    const lodging = lodgingId(id);
    if (lodging && status !== 'scheduled' && !(status === 'tentative' && shareTentativeStay)) return [];
    return [{
      id, title, location, state, interest, status, start, end,
      coordinates: lodging ? null : coordinates,
      url: lodging ? 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(location) : url,
      note: '',
      ...(!lodging && publicDetails ? { publicDetails } : {}),
    }];
  });
}

export function stayInput(id, input, existing) {
  if (!input || !states.has(input.state) || input.state === 'Online' ||
    (input.status !== 'scheduled' && input.status !== 'tentative')) {
    throw new Error('Choose a state or province and a stay status.');
  }
  const location = label(input.location, 140);
  const sameLocation = existing?.location === location && existing.state === input.state;
  const title = typeof input.title === 'string' ? input.title.trim() : '';
  const [stay] = plannerInput({ version: 1, events: [{
    id, title: title || location.split(',')[0].slice(0, 135).trim() + ' stay', location, state: input.state,
    interest: existing?.interest ?? 'outdoors', status: input.status,
    start: input.start, end: input.end, coordinates: sameLocation ? existing.coordinates : null,
    url: sameLocation ? existing.url : 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(location + ' ' + input.state),
    note: input.note, priority: existing?.priority, shareTentativeStay: input.shareTentativeStay,
  }] });
  return stay;
}

export function eventInput(id, input, existing) {
  if (!input) throw new Error('Fill in the event details.');
  const { title, state, interest, status, start, end, note, publicDetails } = input;
  const location = label(input.location, 140);
  const sameLocation = existing?.location === location && existing.state === state;
  const url = input.url || 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(`${location} ${state}`);
  const [event] = plannerInput({ version: 1, events: [{ id, title, location, state, interest, status, start, end, url, note,
    publicDetails, coordinates: sameLocation ? existing.coordinates : null, priority: existing?.priority }] });
  return event;
}

const normalized = (value) => value.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '');
export const eventKeys = (event) => {
  const title = normalized(event.title);
  const location = normalized(event.location);
  const parts = event.url ? new URL(event.url) : null;
  const source = parts ? parts.hostname.replace(/^(www|m)\./, '') + parts.pathname.replace(/\/$/, '') : '';
  return [
    event.id,
    'event:' + event.start + ':' + title + ':' + location + ':' + event.state,
    ...(source ? ['source:' + event.start + ':' + source] : []),
  ];
};

export function newPlannerEvents(existing, removed, incoming) {
  const known = new Set([...removed, ...existing.flatMap(eventKeys)]);
  return incoming.filter(event => {
    const keys = eventKeys(event);
    if (keys.some(key => known.has(key))) return false;
    for (const key of keys) known.add(key);
    return true;
  });
}

const neighboringRegions = {
  AB: ['BC', 'MT'], AZ: ['UT'], BC: ['AB', 'ID', 'MT', 'WA'], CO: ['UT', 'WY'],
  ID: ['BC', 'MT', 'OR', 'UT', 'WA', 'WY'], MT: ['AB', 'BC', 'ID', 'WY'],
  OR: ['ID', 'WA'], UT: ['AZ', 'CO', 'ID', 'WY'], WA: ['BC', 'ID', 'OR'],
  WY: ['CO', 'ID', 'MT', 'UT'],
};
const isTownImport = event => /^town2027-[a-f0-9]{16}$/.test(event.id);

export function shortlistTownEvents(events, candidateIds) {
  const candidates = new Set(candidateIds);
  const trips = events.filter(event => event.start && event.end &&
    (isPlannerStay(event) || (event.priority && !isTownImport(event))));
  const active = [];
  const archived = [];
  for (const event of events) {
    const eligible = candidates.has(event.id) && event.start && event.end && trips.some(trip =>
      (trip.state === event.state || neighboringRegions[trip.state]?.includes(event.state)) &&
      trip.start.slice(0, 7) <= event.end.slice(0, 7) &&
      trip.end.slice(0, 7) >= event.start.slice(0, 7));
    const keep = !isTownImport(event) || event.priority || eligible;
    (keep ? active : archived).push(event);
  }
  return { active, archived };
}
