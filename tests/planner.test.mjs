import assert from 'node:assert/strict';
import test from 'node:test';
import { shortlistTownEvents } from '../server/planner.mjs';

test('town shortlist uses the month of lodging or priorities and keeps earlier entries', () => {
  const arrival = { id: 'lodging-oregon', state: 'OR', status: 'tentative', start: '2027-03-26', end: '2027-04-03' };
  const priorityTrip = { id: 'pikes-peak', state: 'CO', priority: true, start: '2027-06-27', end: '2027-06-27' };
  const priorEvent = { id: 'older-colorado-option', state: 'CO', start: '2027-03-14', end: '2027-03-14' };
  const imported = (number, state, start, options) => ({
    id: `town2027-${String(number).padStart(16, '0')}`, state, start, end: start, ...options,
  });
  const sameState = imported(1, 'OR', '2027-03-09');
  const borderingState = imported(2, 'ID', '2027-04-27');
  const distantState = imported(3, 'CO', '2027-03-14');
  const noTripThatMonth = imported(4, 'OR', '2027-05-03');
  const routine = imported(5, 'OR', '2027-03-22');
  const nearPriority = imported(6, 'UT', '2027-06-02');
  const starredImport = imported(7, 'MT', '2027-09-01', { priority: true });
  const events = [arrival, priorityTrip, priorEvent, sameState, borderingState, distantState,
    noTripThatMonth, routine, nearPriority, starredImport];
  const candidates = [sameState, borderingState, distantState, noTripThatMonth, nearPriority];
  const { active, archived } = shortlistTownEvents(events, candidates.map(event => event.id));
  assert.deepEqual(active, [arrival, priorityTrip, priorEvent, sameState, borderingState, nearPriority, starredImport]);
  assert.deepEqual(archived, [distantState, noTripThatMonth, routine]);
});
