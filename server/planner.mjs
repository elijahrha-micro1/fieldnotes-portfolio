import { safeUrl } from './validation.mjs';

const interests = new Set(['cars', 'aviation', 'cards', 'photo', 'tattoo', 'wildlife', 'fire', 'outdoors', 'western', 'festival', 'vintage', 'volunteer']);
const statuses = new Set(['scheduled', 'tentative', 'flexible', 'watch']);
const states = new Set(['CO', 'ID', 'MT', 'OR', 'UT', 'WA', 'WY', 'Online']);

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
      coordinates[0] < 25 || coordinates[0] > 52 || coordinates[1] < -128 || coordinates[1] > -101)) {
      throw new Error('Check the event coordinates.');
    }
    const title = label(event.title, 140);
    const location = label(event.location, 140);
    const url = safeUrl(label(event.url, 600));
    const note = event.note ? label(event.note, 320) : '';
    return { id: event.id, title, location, state: event.state, interest: event.interest, status: event.status, start, end, coordinates, url, note };
  });
}
