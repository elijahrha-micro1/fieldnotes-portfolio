import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { PlannerEvent } from './EventPlanner';

const regions = {
  AB: 'Alberta', AZ: 'Arizona', BC: 'British Columbia', CO: 'Colorado', ID: 'Idaho',
  MT: 'Montana', OR: 'Oregon', UT: 'Utah', WA: 'Washington', WY: 'Wyoming',
};

export type StayDraft = {
  title: string;
  location: string;
  state: string;
  start: string;
  end: string;
  status: 'tentative' | 'scheduled';
  note: string;
  shareTentativeStay: boolean;
};

export default function PlannerStayForm({ stay, date, onClose, onSave }: {
  stay?: PlannerEvent;
  date: string;
  onClose: () => void;
  onSave: (draft: StayDraft) => Promise<void>;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState<StayDraft>({
    title: stay?.title ?? '',
    location: stay?.location ?? '',
    state: stay?.state ?? '',
    start: stay?.start ?? date,
    end: stay?.end ?? date,
    status: stay?.status === 'scheduled' ? 'scheduled' : 'tentative',
    note: stay?.note ?? '',
    shareTentativeStay: stay ? Boolean(stay.shareTentativeStay) : true,
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  function setField<K extends keyof StayDraft>(field: K, value: StayDraft[K]) {
    setDraft(current => ({ ...current, [field]: value }));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError('');
    try { await onSave(draft); }
    catch (failure) { setError((failure as Error).message); }
    finally { setSaving(false); }
  }

  return <dialog ref={dialog} className="planner-stay-dialog" aria-labelledby="planner-stay-form-title"
    onCancel={event => { event.preventDefault(); if (!saving) onClose(); }}>
    <form onSubmit={event => void submit(event)}>
      <h2 id="planner-stay-form-title">{stay ? 'Edit stay' : 'Add stay'}</h2>
      <label>Location<input autoFocus required maxLength={140} value={draft.location}
        onChange={event => setField('location', event.target.value)} placeholder="City or region"/></label>
      <div className="planner-stay-fields">
        <label>State or province<select required value={draft.state} onChange={event => setField('state', event.target.value)}>
          <option value="" disabled>Choose a region</option>
          {Object.entries(regions).map(([code, name]) => <option key={code} value={code}>{name}</option>)}
        </select></label>
        <label>Status<select value={draft.status} onChange={event => setField('status', event.target.value === 'scheduled' ? 'scheduled' : 'tentative')}>
          <option value="tentative">Tentative</option><option value="scheduled">Confirmed</option>
        </select></label>
      </div>
      <div className="planner-stay-fields">
        <label>Start date<input type="date" required value={draft.start} onChange={event => setField('start', event.target.value)}/></label>
        <label>End date<input type="date" required min={draft.start} value={draft.end} onChange={event => setField('end', event.target.value)}/></label>
      </div>
      <label>Stay name <input maxLength={140} value={draft.title} onChange={event => setField('title', event.target.value)} placeholder="Optional"/></label>
      {draft.status === 'tentative' && <label className="planner-stay-sharing"><input type="checkbox" checked={draft.shareTentativeStay}
        onChange={event => setField('shareTentativeStay', event.target.checked)}/>Show this tentative stay on the shared calendar</label>}
      <label>Private notes<textarea rows={2} maxLength={320} value={draft.note} onChange={event => setField('note', event.target.value)}/></label>
      {(draft.status === 'scheduled' || draft.shareTentativeStay) &&
        <p>The shared calendar shows the stay name, location, and dates. Your notes are private.</p>}
      {error && <p role="alert">{error}</p>}
      <div className="planner-stay-form-actions">
        <button type="button" className="button" disabled={saving} onClick={onClose}>Cancel</button>
        <button type="submit" className="button primary" disabled={saving}>{saving ? 'Saving…' : 'Save stay'}</button>
      </div>
    </form>
  </dialog>;
}
