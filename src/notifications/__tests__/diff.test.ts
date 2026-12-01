import { diffSchedule, entryFor, fingerprint, keyFromOsId, osIdFor } from '../diff';
import { planNotifications } from '../planner';
import { input, log } from './helpers';

const NOW = new Date(2026, 11, 2, 12, 30);

describe('OS ids', () => {
  it('encode the key and a content fingerprint', () => {
    const [n] = planNotifications(input({ now: NOW }));
    const id = osIdFor(n);
    expect(id.startsWith(`mizan#${n.key}#`)).toBe(true);
    expect(keyFromOsId(id)).toBe(n.key);
    expect(keyFromOsId('someone-else')).toBeNull();
    expect(osIdFor({ ...n })).toBe(id);
    expect(osIdFor({ ...n, body: 'changed' })).not.toBe(id);
    expect(osIdFor({ ...n, fireAt: new Date(0).toISOString() })).not.toBe(id);
    expect(fingerprint('a')).not.toBe(fingerprint('b'));
  });
});

describe('diffSchedule', () => {
  const plan = planNotifications(input({ now: NOW }));
  const records = plan.map(entryFor);

  it('schedules everything the first time', () => {
    const d = diffSchedule(plan, [], { now: NOW });
    expect(d.toSchedule).toHaveLength(plan.length);
    expect(d.toCancel).toEqual([]);
    expect(d.keep).toEqual([]);
  });

  it('does nothing when the plan is unchanged', () => {
    const d = diffSchedule(plan, records, { now: NOW, pendingIds: new Set(records.map((r) => r.osId)) });
    expect(d.toSchedule).toEqual([]);
    expect(d.toCancel).toEqual([]);
    expect(d.keep).toEqual(records);
  });

  it('cancels just the check-ins of newly logged prayers', () => {
    // Before: nothing logged, so Dhuhr and Asr check-ins are pending. Logging three prayers clears both.
    const after = planNotifications(input({ now: NOW, todayLogs: [log('salah', '2026-12-02', { count: 3 })] }));
    const d = diffSchedule(after, records, { now: NOW });
    expect(d.toSchedule).toEqual([]);
    expect(d.toCancel.map(keyFromOsId)).toEqual(['checkIn:2026-12-02:dhuhr', 'checkIn:2026-12-02:asr']);
  });

  it('replaces notifications whose text changed', () => {
    const urdu = planNotifications(input({ now: NOW, language: 'ur' }));
    const d = diffSchedule(urdu, records, { now: NOW });
    expect(d.toSchedule).toHaveLength(urdu.length);
    expect(d.toCancel).toHaveLength(records.length);
  });

  it('drops delivered records quietly', () => {
    const later = new Date(NOW.getTime() + 3 * 3600_000);
    const replan = planNotifications(input({ now: later }));
    const d = diffSchedule(replan, records, { now: later });
    const delivered = records.filter((r) => Date.parse(r.fireAt) <= later.getTime());
    expect(delivered.length).toBeGreaterThan(0);
    for (const r of delivered) expect(d.toCancel).not.toContain(r.osId);
    expect(d.keep.length + delivered.length).toBe(records.length);
  });

  it('reschedules what the OS lost and cancels our orphans, leaving foreign ids alone', () => {
    const lost = records[0];
    const pending = new Set(records.slice(1).map((r) => r.osId));
    pending.add('mizan#habit:gone:2026-12-03:0#abc');
    pending.add('other-app-id');
    const d = diffSchedule(plan, records, { now: NOW, pendingIds: pending });
    expect(d.toSchedule.map(osIdFor)).toEqual([lost.osId]);
    expect(d.toCancel).toEqual(['mizan#habit:gone:2026-12-03:0#abc']);
  });

  it('adopts pending notifications missing from the records', () => {
    const pending = new Set(records.map((r) => r.osId));
    const d = diffSchedule(plan, records.slice(0, 3), { now: NOW, pendingIds: pending });
    expect(d.toSchedule).toEqual([]);
    expect(d.keep).toHaveLength(records.length);
  });
});
