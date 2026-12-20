import { useEffect, useMemo, useState, type ChangeEvent, type CSSProperties, type FormEvent } from 'react';
import { ArrowLeft, ArrowUpRight, BedDouble, CalendarDays, ChevronLeft, ChevronRight, Compass, MapPin, Pencil, Plus, Star, Trash2, Upload } from 'lucide-react';
import PlannerMap from './PlannerMap';
import PlannerStayForm, { type StayDraft } from './PlannerStayForm';
import PlannerEventForm, { type EventDraft } from './PlannerEventForm';
import { regionColor } from './plannerRegionColors';
import './event-planner.css';

const interests = {
  cars: ['Cars & rally', '#963f32'], aviation: ['Aviation', '#275e88'],
  cards: ['Pokémon & cards', '#9b5410'], photo: ['Photography & film', '#74518a'],
  tattoo: ['Tattoos', '#863a6b'], wildlife: ['Cats & wildlife', '#436a24'],
  fire: ['Wildfire science', '#bd3e27'], outdoors: ['Biking & outdoors', '#15736d'],
  western: ['Rodeo & skijoring', '#87583c'], festival: ['Festivals', '#4d59a1'],
  vintage: ['Vintage', '#966516'], volunteer: ['Volunteering', '#2d7050'],
} as const;

export type PlannerEvent = {
  id: string;
  title: string;
  location: string;
  state: string;
  interest: keyof typeof interests;
  status: 'scheduled' | 'tentative' | 'flexible' | 'watch';
  start: string | null;
  end: string | null;
  coordinates: [number, number] | null;
  url: string;
  note: string;
  publicDetails?: string;
  priority?: boolean;
  shareTentativeStay?: boolean;
};

const toDate = (date: string) => new Date(`${date}T12:00:00Z`);
const key = (date: Date) => date.toISOString().slice(0, 10);
const dateInOwnerZone = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' });
const shortDate = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric' });
const fullDate = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', month: 'long', day: 'numeric', year: 'numeric' });
const monthLabel = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', month: 'long', year: 'numeric' });
const bounds = (month: string) => {
  const [year, index] = month.split('-').map(Number);
  return [`${month}-01`, key(new Date(Date.UTC(year, index, 0)))];
};
const offset = (date: string, days: number) => {
  const value = toDate(date);
  value.setUTCDate(value.getUTCDate() + days);
  return key(value);
};
const color = (event: PlannerEvent) => interests[event.interest][1];
const regionStyle = (region: string) => {
  const [ink, fill] = regionColor(region);
  return { '--region-text': ink, '--region-background': fill } as CSSProperties;
};
const eventDate = (event: PlannerEvent) => {
  if (!event.start) return event.status === 'watch' ? 'Date pending' : 'Flexible dates';
  const first = shortDate.format(toDate(event.start));
  return event.end && event.end !== event.start ? `${first} – ${shortDate.format(toDate(event.end))}` : first;
};
const compareDate = (a: PlannerEvent, b: PlannerEvent) => (a.start ?? '9999').localeCompare(b.start ?? '9999') || Number(Boolean(b.priority)) - Number(Boolean(a.priority)) || a.title.localeCompare(b.title);
const byRange = (event: PlannerEvent, start: string, end: string) => Boolean(event.start && event.end && event.start <= end && event.end >= start);
const onCalendar = (event: PlannerEvent) => event.status === 'scheduled' || event.status === 'tentative';
const isStay = (event: PlannerEvent) => onCalendar(event) && /(^|-)lodging(-|$)/.test(event.id);
const isConfirmedStay = (event: PlannerEvent) => isStay(event) && event.status === 'scheduled';
const isTentativeStay = (event: PlannerEvent) => isStay(event) && event.status === 'tentative';
const regionsFor = (events: PlannerEvent[]) => [...new Set(events.map(event => event.state))].sort();
const firstPlannerDate = '2027-01-01';

function today() {
  const parts = Object.fromEntries(dateInOwnerZone.formatToParts().map(part => [part.type, part.value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}

type PlannerResponse = { version: number; events: PlannerEvent[] };
type CalendarResponse = { owner: boolean; events: PlannerEvent[]; googleEditing?: boolean };
type PlannerAppendResponse = { added: PlannerEvent[] };
type EntryEditor = { id: string; existing?: PlannerEvent };
const authMessages = {
  retry: 'Sign in with Google to continue editing.',
  denied: 'Use the Google account authorized to edit this calendar.',
  cancelled: 'Google sign-in was cancelled.',
};
async function plannerRequest(): Promise<CalendarResponse>;
async function plannerRequest(body: string, append?: false): Promise<PlannerResponse>;
async function plannerRequest(body: string, append: true): Promise<PlannerAppendResponse>;
async function plannerRequest(body?: string, append = false): Promise<CalendarResponse | PlannerResponse | PlannerAppendResponse> {
  const calendarPath = location.pathname.replace(/\/$/, '').slice('/events'.length);
  const response = body === undefined
    ? await fetch('/api/event-calendar' + calendarPath, { cache: 'no-store' })
    : await fetch('/api/event-planner', {
      method: append ? 'POST' : 'PUT', headers: { 'Content-Type': 'application/json' }, body, cache: 'no-store',
    });
  if (response.status === 401) {
    location.replace('/events?editing=retry');
    throw new Error(authMessages.retry);
  }
  const data = await response.json();
  if (!response.ok) throw new Error(data.error ?? 'Could not open the planner.');
  return data;
}

function Dot({ event }: { event: PlannerEvent }) {
  return <i className="planner-dot" style={{ '--interest': color(event) } as CSSProperties} aria-hidden="true"/>;
}

function PlannerAlertAccess() {
  const [digest, setDigest] = useState('');
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);

  async function updateAccess(value: string | null) {
    setSaving(true);
    setMessage('');
    try {
      const response = await fetch('/api/event-planner/alert-access', {
        method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ digest: value }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? 'Could not update alert access.');
      setDigest('');
      setMessage(data.enabled ? 'Alert access saved.' : 'Alert access revoked.');
    } catch (error) {
      setMessage((error as Error).message);
    } finally {
      setSaving(false);
    }
  }

  function saveAccess(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void updateAccess(digest);
  }

  return <details className="planner-alert-access">
    <summary>Facebook alert access</summary>
    <form onSubmit={saveAccess}>
      <label>Credential fingerprint<input type="text" value={digest} onChange={event => setDigest(event.target.value.trim())}
        required pattern="[a-f0-9]{64}" maxLength={64} autoComplete="off" spellCheck={false}/></label>
      <button type="submit" disabled={saving}>Save alert access</button>
      <button type="button" disabled={saving} onClick={() => void updateAccess(null)}>Revoke alert access</button>
    </form>
    {message && <p role="status">{message}</p>}
  </details>;
}

export default function EventPlanner() {
  const now = today();
  const upcomingStart = now < firstPlannerDate ? firstPlannerDate : now;
  const [month, setMonth] = useState(upcomingStart.slice(0, 7));
  const [nextThirty, setNextThirty] = useState(now >= firstPlannerDate);
  const [events, setEvents] = useState<PlannerEvent[]>();
  const [owner, setOwner] = useState(false);
  const [googleEditing, setGoogleEditing] = useState(false);
  const [interest, setInterest] = useState<keyof typeof interests | 'all'>('all');
  const [region, setRegion] = useState('all');
  const [prioritiesOnly, setPrioritiesOnly] = useState(false);
  const [editing, setEditing] = useState(false);
  const [stayEditor, setStayEditor] = useState<EntryEditor>();
  const [eventEditor, setEventEditor] = useState<EntryEditor>();
  const [active, setActive] = useState<string>();
  const [day, setDay] = useState<string>();
  const [notice, setNotice] = useState(() => {
    const reason = new URLSearchParams(location.search).get('editing');
    return reason && Object.hasOwn(authMessages, reason) ? authMessages[reason as keyof typeof authMessages] : '';
  });
  const [importing, setImporting] = useState(false);
  useEffect(() => {
    let live = true;
    document.title = 'Event calendar · Fieldnotes';
    plannerRequest().then(data => {
      if (!live) return;
      setOwner(data.owner);
      setGoogleEditing(Boolean(data.googleEditing));
      setEvents(data.events);
      if (data.owner) document.title = 'Event planner · Fieldnotes';
    }).catch(error => { if (live) setNotice(error.message); });
    return () => { live = false; };
  }, []);

  const all = useMemo(() => (events ?? []).slice().sort(compareDate), [events]);
  const [monthStart, monthEnd] = bounds(month);
  const monthlyStayRegions = useMemo(() => new Set(
    all.filter(event => isConfirmedStay(event) && byRange(event, monthStart, monthEnd)).map(stay => stay.state)
  ), [all, monthStart, monthEnd]);
  const start = nextThirty ? upcomingStart : monthStart;
  const end = nextThirty ? offset(upcomingStart, 29) : monthEnd;
  const filtered = all.filter(event => isStay(event) || (
    (interest === 'all' || event.interest === interest) &&
    (region === 'all' || event.state === region) && (!prioritiesOnly || event.priority)
  ));
  const scheduled = filtered.filter(event => onCalendar(event) && byRange(event, start, end));
  const visible = day ? scheduled.filter(event => byRange(event, day, day)) : scheduled;
  const flexible = filtered.filter(event => event.status === 'flexible' && (!event.start || byRange(event, start, end)));
  const watch = filtered.filter(event => event.status === 'watch');
  const firstUpcoming = filtered.find(event => onCalendar(event) && event.start && event.start > end);
  const selected = [...visible, ...flexible, ...watch].find(event => event.id === active) ?? visible[0];
  const selectedStay = selected && isStay(selected);
  const visibleEvents = visible.filter(event => !isStay(event));
  const remotes = visibleEvents.filter(event => !event.coordinates).length;
  const regionOptions = [...new Set(all.map(event => event.state))].sort();
  const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const lead = toDate(monthStart).getUTCDay();
  const monthDayCount = Number(monthEnd.slice(-2));
  const cells = Array.from({ length: Math.ceil((lead + monthDayCount) / 7) * 7 }, (_, index) => offset(monthStart, index - lead));

  function showMonth(date: string) {
    setMonth(date.slice(0, 7));
    setNextThirty(false);
    setDay(undefined);
    setActive(undefined);
  }

  function shiftMonth(delta: number) {
    const [year, index] = month.split('-').map(Number);
    showMonth(key(new Date(Date.UTC(year, index - 1 + delta, 1))));
  }

  async function importFile(event: ChangeEvent<HTMLInputElement>, append: boolean) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (file.size > 32 * 1024) {
      setNotice('Choose a planner JSON file smaller than 32 KB.');
      return;
    }
    if (!append && events?.length && !confirm('Replace the existing planner with the events in this file?')) return;
    setImporting(true);
    setNotice('');
    try {
      const contents = await file.text();
      if (append) {
        const { added } = await plannerRequest(contents, true);
        setEvents(current => [...(current ?? []), ...added]);
        const firstDate = added.filter(event => event.start).sort(compareDate)[0]?.start;
        if (firstDate) showMonth(firstDate);
        setNotice(added.length ? 'Added ' + added.length + ' planner entries.' : 'No new planner entries to add.');
      } else {
        const { events } = await plannerRequest(contents);
        setEvents(events);
        setDay(undefined);
        setActive(undefined);
        setNotice('Imported ' + events.length + ' planner entries.');
      }
    } catch (error) {
      setNotice((error as Error).message);
    } finally {
      setImporting(false);
    }
  }

  async function updateEvent(event: PlannerEvent, action: 'priority' | 'remove') {
    const removing = action === 'remove';
    if (removing && !confirm('Remove “' + event.title + '” from your planner?')) return;
    setEditing(true);
    setNotice('');
    try {
      const response = await fetch('/api/event-planner/events/' + encodeURIComponent(event.id), removing ? { method: 'DELETE' } : {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ priority: !event.priority }),
      });
      if (response.status === 401) {
        location.replace('/events?editing=retry');
        return;
      }
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? 'Could not update the event.');
      setEvents(current => removing
        ? current?.filter(entry => entry.id !== event.id)
        : current?.map(entry => entry.id === event.id ? data.event : entry));
      if (removing) setActive(undefined);
      setNotice(removing ? 'Event removed.' : data.event.priority ? 'Marked as a priority.' : 'Priority cleared.');
    } catch (error) {
      setNotice((error as Error).message);
    } finally {
      setEditing(false);
    }
  }

  async function saveEntry(kind: 'stay' | 'event', editor: EntryEditor, draft: StayDraft | EventDraft) {
    const response = await fetch(`/api/event-planner/${kind}s/` + encodeURIComponent(editor.id), {
      method: editor.existing ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(draft),
    });
    if (response.status === 401) {
      location.replace('/events?editing=retry');
      return;
    }
    const data = await response.json();
    if (!response.ok) throw new Error(data.error ?? `Could not save the ${kind}.`);
    const saved: PlannerEvent = data.event;
    setEvents(current => {
      const entries = current ?? [];
      return editor.existing ? entries.map(event => event.id === saved.id ? saved : event) : [...entries, saved];
    });
    if (saved.start && !byRange(saved, start, end)) showMonth(saved.start);
    else if (day && !byRange(saved, day, day)) setDay(undefined);
    setActive(saved.id);
    if (kind === 'stay') setStayEditor(undefined);
    else setEventEditor(undefined);
    const label = kind === 'stay' ? 'Stay' : 'Event';
    setNotice(`${label} ${editor.existing ? 'updated' : 'added'}.`);
  }

  async function signOut() {
    try {
      const response = await fetch('/api/auth/calendar/logout', { method: 'POST' });
      if (!response.ok) throw new Error('Could not sign out. Try again.');
      location.replace('/events');
    } catch (error) { setNotice((error as Error).message); }
  }

  function agendaEntry(event: PlannerEvent) {
    const stay = isStay(event);
    const tentative = event.status === 'tentative';
    const status = stay ? (tentative ? 'Tentative lodging' : 'Confirmed lodging') : tentative ? 'Tentative' : '';
    return <li key={event.id}><button type="button" className="planner-agenda-entry" data-stay={stay} data-tentative-stay={stay && tentative}
      style={stay ? regionStyle(event.state) : undefined} aria-pressed={selected?.id === event.id} onClick={() => setActive(event.id)}>
      {stay ? <BedDouble className="planner-stay-icon" size={16} aria-hidden="true"/> : <Dot event={event}/>}
      <span><strong>{event.priority && <Star className="planner-priority-icon" size={13} fill="currentColor" aria-label="Priority"/>}{event.title}</strong><small>{eventDate(event)} · {event.location}{status && ` · ${status}`}</small></span><ChevronRight size={15} aria-hidden="true"/>
    </button></li>;
  }

  return <div className="planner-shell">
    <header className="planner-top">
      <a href="/" className="planner-brand"><Compass size={24} strokeWidth={1.5}/>Fieldnotes</a>
      <a href="/" className="planner-back"><ArrowLeft size={16}/>Portfolio</a>
    </header>
    <main className="planner-main">
      <div className="planner-title">
        <div><h1>{owner ? 'Event planner' : 'Event calendar'}</h1>
          <p>{nextThirty ? 'Next 30 days' : monthLabel.format(toDate(monthStart))} · {shortDate.format(toDate(start))} – {shortDate.format(toDate(end))}</p></div>
        {owner && <div className="planner-file-actions">
          <button type="button" className="planner-import" disabled={importing || editing || !events}
            onClick={() => setEventEditor({ id: 'manual-' + crypto.randomUUID() })}><Plus size={16} aria-hidden="true"/>Add event</button>
          <button type="button" className="planner-import" disabled={importing || editing || !events}
            onClick={() => setStayEditor({ id: 'lodging-' + crypto.randomUUID() })}><BedDouble size={16} aria-hidden="true"/>Add stay</button>
          <label className="planner-import"><Upload size={16}/>Import events<input type="file" accept=".json,application/json" aria-label="Import events" disabled={importing || editing || !events} onChange={event => void importFile(event, true)}/></label>
          {googleEditing ? <button type="button" className="planner-import" onClick={() => void signOut()}>Sign out</button>
            : <label className="planner-import">Replace from file<input type="file" accept=".json,application/json" aria-label="Replace from file" disabled={importing || editing || !events} onChange={event => void importFile(event, false)}/></label>}
        </div>}
        {!owner && googleEditing && <a className="planner-import" href="/api/auth/calendar/google"><Pencil size={15} aria-hidden="true"/>Edit with Google</a>}
      </div>
      {notice && <p className="planner-notice" role="status">{notice}</p>}
      {!events ? <p className="planner-pending">{notice ? 'Refresh the page to retry.' : 'Loading events…'}</p> : <>
        <div className="planner-filters">
          <div className="planner-interests" aria-label="Filter by interest">
            <button type="button" aria-pressed={interest === 'all'} onClick={() => { setInterest('all'); setDay(undefined); }}>All interests</button>
            {Object.entries(interests).filter(([id]) => all.some(event => event.interest === id)).map(([id, [label, hue]]) => (
              <button key={id} type="button" aria-pressed={interest === id} onClick={() => { setInterest(id as keyof typeof interests); setDay(undefined); }}>
                <i className="planner-dot" style={{ '--interest': hue } as CSSProperties}/>{label}
              </button>
            ))}
          </div>
          <div className="planner-view-options">
          {owner && <button className="planner-priorities" type="button" aria-pressed={prioritiesOnly} onClick={() => { setPrioritiesOnly(value => !value); setDay(undefined); setActive(undefined); }}>
            <Star size={14} fill={prioritiesOnly ? 'currentColor' : 'none'} aria-hidden="true"/>Priorities only
          </button>}
          <label className="planner-region"><span>Region</span>
            <select value={region} onChange={event => { setRegion(event.target.value); setDay(undefined); }}>
              <option value="all">All regions</option>{regionOptions.map(state => <option key={state}>{state}</option>)}
            </select>
          </label>
          </div>
        </div>
        <div className="planner-overview">
          <section className="planner-panel" aria-labelledby="planner-map-title">
            <div className="planner-panel-heading"><h2 id="planner-map-title"><MapPin size={18}/>Map</h2><small>{visibleEvents.length - remotes} mapped{remotes > 0 ? ` · ${remotes} without a pin` : ''}</small></div>
            <PlannerMap events={visibleEvents} stayRegions={monthlyStayRegions} active={selected?.id} color={color} onSelect={setActive}/>
          </section>
          <section className="planner-panel planner-calendar" aria-labelledby="planner-calendar-title">
            <div className="planner-panel-heading"><h2 id="planner-calendar-title"><CalendarDays size={18}/>{monthLabel.format(toDate(monthStart))}</h2>
              <div className="planner-calendar-nav">
                <button type="button" onClick={() => shiftMonth(-1)} aria-label="Previous month"><ChevronLeft size={19}/></button>
                <button type="button" onClick={() => shiftMonth(1)} aria-label="Next month"><ChevronRight size={19}/></button>
              </div>
            </div>
            <div className="planner-weekdays">{weekdays.map(weekday => <span key={weekday}>{weekday}</span>)}</div>
            <div className="planner-days">{cells.map(cell => {
              if (monthStart === firstPlannerDate && cell < firstPlannerDate) return <span key={cell} aria-hidden="true"/>;
              const dayEntries = scheduled.filter(event => byRange(event, cell, cell));
              const cellEvents = dayEntries.filter(event => !isStay(event));
              const confirmedRegions = regionsFor(dayEntries.filter(isConfirmedStay));
              const tentativeRegions = regionsFor(dayEntries.filter(isTentativeStay));
              const mainStayRegions = confirmedRegions.length ? confirmedRegions : tentativeRegions;
              const regions = regionsFor(cellEvents);
              const regionLabel = regions.length ? ` · ${regions.join(', ')}` : '';
              const confirmedLabel = confirmedRegions.length ? ` · Confirmed lodging in ${confirmedRegions.join(', ')}` : '';
              const tentativeLabel = tentativeRegions.length ? ` · Tentative lodging in ${tentativeRegions.join(', ')}` : '';
              return <button key={cell} type="button" data-adjacent={cell.slice(0, 7) !== month} data-today={cell === now} data-stay={mainStayRegions.length > 0}
                data-tentative-stay={!confirmedRegions.length && tentativeRegions.length > 0}
                style={mainStayRegions.length === 1 ? regionStyle(mainStayRegions[0]) : undefined}
                aria-label={`${fullDate.format(toDate(cell))}, ${cellEvents.length} ${cellEvents.length === 1 ? 'event' : 'events'}${regionLabel}${confirmedLabel}${tentativeLabel}`}
                aria-pressed={cell === day} disabled={!dayEntries.length}
                onClick={() => { setDay(current => current === cell ? undefined : cell); setActive(undefined); }}>
                <span>{Number(cell.slice(-2))}</span>
                {confirmedRegions.map(region => <span key={region} className="planner-day-stay" style={regionStyle(region)} aria-hidden="true"><BedDouble size={11}/>{region}</span>)}
                {tentativeRegions.map(region => <span key={region} className="planner-day-stay" data-tentative-stay="true" style={regionStyle(region)} aria-hidden="true"><BedDouble size={11}/>{region}</span>)}
                {regions.length > 0 && <span className="planner-day-regions" aria-hidden="true">
                  {regions.map(region => <span key={region} data-region={region} style={regionStyle(region)}>{region}</span>)}
                </span>}
              </button>;
            })}</div>
            <div className="planner-calendar-foot"><button type="button" onClick={() => { setMonth(upcomingStart.slice(0, 7)); setNextThirty(true); setDay(undefined); setActive(undefined); }}>Next 30 days</button>
              {day && <button type="button" onClick={() => setDay(undefined)}>Clear day</button>}
              {scheduled.some(isConfirmedStay) && <span className="planner-day-stay"><BedDouble size={14} aria-hidden="true"/>Confirmed lodging</span>}
              {scheduled.some(isTentativeStay) && <span className="planner-day-stay" data-tentative-stay="true"><BedDouble size={14} aria-hidden="true"/>Tentative lodging</span>}
            </div>
          </section>
        </div>
        <div className="planner-lower">
          <section className="planner-agenda" aria-label="Event agenda">
            <div className="planner-agenda-heading"><h2>{day ? fullDate.format(toDate(day)) : 'Agenda'}</h2><span>{visibleEvents.length} {visibleEvents.length === 1 ? 'event' : 'events'}</span></div>
            {visible.length ? <ul>{visible.map(agendaEntry)}</ul> : <div className="planner-empty">
              <p>{prioritiesOnly ? 'No priority events in this window.' : owner && !all.length ? 'Import your retained events to fill the planner.' : 'No scheduled events in this window.'}</p>
              {firstUpcoming?.start && <button type="button" className="button primary" onClick={() => showMonth(firstUpcoming.start!)}>Open {monthLabel.format(toDate(firstUpcoming.start))}<ArrowUpRight size={15}/></button>}
            </div>}
            {flexible.length > 0 && <details className="planner-extra"><summary>Flexible dates ({flexible.length})</summary><ul>{flexible.map(agendaEntry)}</ul></details>}
            {watch.length > 0 && <details className="planner-extra"><summary>Watchlist ({watch.length})</summary><ul>{watch.map(agendaEntry)}</ul></details>}
          </section>
          {selected && <aside className="planner-detail" aria-label={selectedStay ? 'Selected stay' : 'Selected event'}>
            {selectedStay
              ? <span className="planner-day-stay" data-tentative-stay={selected.status === 'tentative'} style={regionStyle(selected.state)}><BedDouble size={14} aria-hidden="true"/>{selected.status === 'tentative' ? 'Tentative lodging' : 'Confirmed lodging'}</span>
              : <span className="planner-interest-label"><Dot event={selected}/>{interests[selected.interest][0]}</span>}
            <h2>{selected.title}</h2>
            <p><CalendarDays size={16}/>{eventDate(selected)}{!selectedStay && selected.status === 'tentative' ? ' · Tentative' : ''}</p>
            <p><MapPin size={16}/>{selected.location}</p>
            {!selectedStay && selected.publicDetails && <p className="planner-event-note">{selected.publicDetails}</p>}
            {selected.note && <p className="planner-event-note">{selected.note}</p>}
            <div className="planner-event-actions">
              <a className="button primary" href={selected.url} target="_blank" rel="noreferrer">{selectedStay ? 'Area map' : 'Event source'}<ArrowUpRight size={15}/></a>
              {owner && <>
                <button className="button" type="button" disabled={editing || importing}
                  onClick={() => (selectedStay ? setStayEditor : setEventEditor)({ id: selected.id, existing: selected })}>
                  <Pencil size={15} aria-hidden="true"/>{selectedStay ? 'Edit stay' : 'Edit event'}</button>
                <button className="button" type="button" aria-pressed={Boolean(selected.priority)} disabled={editing || importing} onClick={() => void updateEvent(selected, 'priority')}>
                  <Star size={15} fill={selected.priority ? 'currentColor' : 'none'} aria-hidden="true"/>{selected.priority ? 'Clear priority' : 'Mark as priority'}
                </button>
                <button className="button planner-remove-event" type="button" disabled={editing || importing} onClick={() => void updateEvent(selected, 'remove')}>
                  <Trash2 size={15} aria-hidden="true"/>{selectedStay ? 'Remove stay' : 'Remove event'}
                </button>
              </>}
            </div>
          </aside>}
        </div>
      </>}
      {owner && !googleEditing && <PlannerAlertAccess/>}
      {owner && stayEditor && <PlannerStayForm stay={stayEditor.existing} date={day ?? start}
        onClose={() => setStayEditor(undefined)} onSave={draft => saveEntry('stay', stayEditor, draft)}/>}
      {owner && eventEditor && <PlannerEventForm event={eventEditor.existing} date={day ?? start} interests={interests}
        onClose={() => setEventEditor(undefined)} onSave={draft => saveEntry('event', eventEditor, draft)}/>}
    </main>
  </div>;
}
