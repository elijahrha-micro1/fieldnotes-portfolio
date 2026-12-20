import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { PlannerEvent } from './EventPlanner';

type EventFields = Pick<PlannerEvent, 'title' | 'location' | 'state' | 'interest' | 'status' | 'url' | 'note'>;
export type EventDraft = EventFields & { start: string | null; end: string | null; publicDetails: string };
const statuses = { scheduled: 'Scheduled', tentative: 'Tentative', flexible: 'Flexible dates', watch: 'Date pending' } as const;

export default function PlannerEventForm({ event, date, interests, onClose, onSave }: {
  event?: PlannerEvent;
  date: string;
  interests: Record<PlannerEvent['interest'], readonly [string, string]>;
  onClose: () => void;
  onSave: (draft: EventDraft) => Promise<void>;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState<EventDraft>({
    title: event?.title ?? '', location: event?.location ?? '', state: event?.state ?? '',
    interest: event?.interest ?? 'outdoors', status: event?.status ?? 'scheduled',
    start: event ? event.start : date, end: event ? event.end : date,
    url: event?.url ?? '', publicDetails: event?.publicDetails ?? '', note: event?.note ?? '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const datesRequired = draft.status === 'scheduled' || draft.status === 'tentative';
  const regions = Object.entries({ AB: 'Alberta', AZ: 'Arizona', BC: 'British Columbia', CO: 'Colorado', ID: 'Idaho',
    MT: 'Montana', OR: 'Oregon', UT: 'Utah', WA: 'Washington', WY: 'Wyoming', Online: 'Online' });

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  function setField<K extends keyof EventDraft>(field: K, value: EventDraft[K]) {
    setDraft(current => ({ ...current, [field]: value }));
  }

  async function submit(form: FormEvent<HTMLFormElement>) {
    form.preventDefault();
    if (saving) return;
    setSaving(true);
    setError('');
    try { await onSave({ ...draft, end: draft.start && (draft.end || draft.start) }); }
    catch (failure) { setError((failure as Error).message); }
    finally { setSaving(false); }
  }

  return <dialog ref={dialog} className="planner-stay-dialog" aria-labelledby="planner-event-form-title"
    onCancel={event => { event.preventDefault(); if (!saving) onClose(); }}>
    <form onSubmit={event => void submit(event)}>
      <h2 id="planner-event-form-title">{event ? 'Edit event' : 'Add event'}</h2>
      <label>Event name<input autoFocus required maxLength={140} value={draft.title}
        onChange={event => setField('title', event.target.value)}/></label>
      <div className="planner-stay-fields">
        <label>Location<input required maxLength={140} value={draft.location}
          onChange={event => setField('location', event.target.value)} placeholder="City or venue"/></label>
        <label>State or province<select required value={draft.state} onChange={event => setField('state', event.target.value)}>
          <option value="" disabled>Choose a region</option>
          {regions.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select></label>
      </div>
      <div className="planner-stay-fields">
        <label>Interest<select value={draft.interest} onChange={event => setField('interest', event.target.value as PlannerEvent['interest'])}>
          {Object.entries(interests).map(([id, [label]]) => <option key={id} value={id}>{label}</option>)}
        </select></label>
        <label>Status<select value={draft.status} onChange={event => setField('status', event.target.value as PlannerEvent['status'])}>
          {Object.entries(statuses).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select></label>
      </div>
      <div className="planner-stay-fields">
        <label>Start date<input type="date" required={datesRequired} value={draft.start ?? ''}
          onChange={event => {
            const start = event.target.value || null;
            setDraft(current => ({ ...current, start, end: start && current.end && start <= current.end ? current.end : null }));
          }}/></label>
        <label>End date<input type="date" min={draft.start ?? undefined} disabled={!draft.start} value={draft.end ?? ''}
          onChange={event => setField('end', event.target.value || null)}/></label>
      </div>
      <label>Event link<input type="url" maxLength={600} value={draft.url}
        onChange={event => setField('url', event.target.value)} placeholder="Optional"/></label>
      <label>Public details<textarea rows={2} maxLength={320} value={draft.publicDetails}
        onChange={event => setField('publicDetails', event.target.value)}/></label>
      <label>Private notes<textarea rows={2} maxLength={320} value={draft.note}
        onChange={event => setField('note', event.target.value)}/></label>
      {error && <p role="alert">{error}</p>}
      <div className="planner-stay-form-actions">
        <button type="button" className="button" disabled={saving} onClick={onClose}>Cancel</button>
        <button type="submit" className="button primary" disabled={saving}>{saving ? 'Saving…' : 'Save event'}</button>
      </div>
    </form>
  </dialog>;
}
