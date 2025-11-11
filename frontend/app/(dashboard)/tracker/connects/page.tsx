'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';

export default function ConnectsPage() {
  const [summary, setSummary] = useState<any>(null);
  const [items, setItems] = useState<any[]>([]);
  const [action, setAction] = useState('purchase');
  const [amount, setAmount] = useState<number>(0);
  const [cost, setCost] = useState<string>('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const reload = () =>
    Promise.all([api.connectsSummary(), api.listConnects()])
      .then(([s, l]) => {
        setSummary(s);
        setItems(l);
      })
      .catch((e) => setErr(e.message));
  useEffect(() => {
    reload();
  }, []);

  const submit = async () => {
    if (!amount || amount <= 0) return;
    setBusy(true);
    try {
      await api.addConnects({
        action,
        amount,
        cost_usd: action === 'purchase' && cost ? Number(cost) : null,
        note: note || null,
      });
      setAmount(0);
      setCost('');
      setNote('');
      await reload();
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-semibold">Upwork connects</h1>

      {summary && (
        <div className="grid grid-cols-4 gap-3">
          <Stat label="Balance" value={summary.balance} />
          <Stat label="Spent total" value={summary.spent_total} />
          <Stat label="Spent 30d" value={summary.spent_30d} />
          <Stat label="Cost 30d (USD)" value={`$${summary.cost_30d_usd.toFixed(2)}`} />
        </div>
      )}

      <section className="card space-y-2">
        <div className="section-title">Log connects activity</div>
        <div className="grid grid-cols-4 gap-2">
          <select className="input" value={action} onChange={(e) => setAction(e.target.value)}>
            <option value="purchase">Purchase</option>
            <option value="spend">Spend</option>
            <option value="refund">Refund</option>
            <option value="free">Free</option>
          </select>
          <input
            className="input"
            type="number"
            placeholder="Amount (connects)"
            value={amount || ''}
            onChange={(e) => setAmount(Number(e.target.value))}
          />
          {action === 'purchase' ? (
            <input
              className="input"
              type="number"
              step="0.01"
              placeholder="Cost USD"
              value={cost}
              onChange={(e) => setCost(e.target.value)}
            />
          ) : (
            <div />
          )}
          <input
            className="input"
            placeholder="Note (optional)"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </div>
        <button className="btn-primary" disabled={busy} onClick={submit}>
          + Log entry
        </button>
      </section>

      <section className="card">
        <div className="section-title mb-2">History</div>
        {items.length === 0 ? (
          <div className="text-ink-500 text-sm">No entries yet.</div>
        ) : (
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-ink-500">
              <tr>
                <th className="py-1 pr-2">When</th>
                <th className="py-1 pr-2">Action</th>
                <th className="py-1 pr-2">Amount</th>
                <th className="py-1 pr-2">Cost</th>
                <th className="py-1 pr-2">Note</th>
              </tr>
            </thead>
            <tbody>
              {items.map((r) => (
                <tr key={r.id} className="border-t border-gray-100">
                  <td className="py-1 pr-2">{new Date(r.occurred_at).toLocaleString()}</td>
                  <td className="py-1 pr-2">{r.action}</td>
                  <td className="py-1 pr-2">{r.amount}</td>
                  <td className="py-1 pr-2">{r.cost_usd ? `$${r.cost_usd}` : ''}</td>
                  <td className="py-1 pr-2">{r.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {err && <div className="text-red-600 text-sm">{err}</div>}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: any }) {
  return (
    <div className="card">
      <div className="text-xs uppercase text-ink-500">{label}</div>
      <div className="text-2xl font-semibold mt-1">{value}</div>
    </div>
  );
}
