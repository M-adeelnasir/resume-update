'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';

export default function EarningsPage() {
  const [summary, setSummary] = useState<any>(null);
  const [items, setItems] = useState<any[]>([]);
  const [source, setSource] = useState('upwork');
  const [client, setClient] = useState('');
  const [amount, setAmount] = useState<string>('');
  const [currency, setCurrency] = useState('USD');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const reload = () =>
    Promise.all([api.earningsSummary(), api.listEarnings()])
      .then(([s, l]) => {
        setSummary(s);
        setItems(l);
      })
      .catch((e) => setErr(e.message));
  useEffect(() => {
    reload();
  }, []);

  const submit = async () => {
    const n = Number(amount);
    if (!n || n <= 0) return;
    setBusy(true);
    try {
      await api.addEarning({
        source,
        client: client || null,
        amount: n,
        currency,
        note: note || null,
      });
      setAmount('');
      setClient('');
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
      <h1 className="text-2xl font-semibold">Earnings</h1>

      {summary && (
        <div className="card">
          <div className="section-title mb-2">Totals (all time)</div>
          {Object.keys(summary.total_by_currency).length === 0 ? (
            <div className="text-ink-500 text-sm">No earnings yet.</div>
          ) : (
            <div className="space-y-1 text-sm">
              {Object.entries(summary.total_by_currency).map(([c, v]: any) => (
                <div key={c}>
                  <b>{c}</b> {v.toLocaleString()}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <section className="card space-y-2">
        <div className="section-title">Log an earning</div>
        <div className="grid grid-cols-5 gap-2">
          <select className="input" value={source} onChange={(e) => setSource(e.target.value)}>
            <option value="upwork">Upwork</option>
            <option value="direct">Direct client</option>
            <option value="salary">Salary</option>
            <option value="bonus">Bonus</option>
            <option value="other">Other</option>
          </select>
          <input
            className="input col-span-2"
            placeholder="Client / employer"
            value={client}
            onChange={(e) => setClient(e.target.value)}
          />
          <input
            className="input"
            type="number"
            step="0.01"
            placeholder="Amount"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
          <select className="input" value={currency} onChange={(e) => setCurrency(e.target.value)}>
            <option value="USD">USD</option>
            <option value="AED">AED</option>
            <option value="EUR">EUR</option>
            <option value="GBP">GBP</option>
            <option value="PKR">PKR</option>
          </select>
        </div>
        <input
          className="input"
          placeholder="Note"
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
        <button className="btn-primary" disabled={busy} onClick={submit}>
          + Log earning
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
                <th className="py-1 pr-2">Source</th>
                <th className="py-1 pr-2">Client</th>
                <th className="py-1 pr-2">Amount</th>
                <th className="py-1 pr-2">Currency</th>
                <th className="py-1 pr-2">Note</th>
              </tr>
            </thead>
            <tbody>
              {items.map((r) => (
                <tr key={r.id} className="border-t border-gray-100">
                  <td className="py-1 pr-2">{new Date(r.received_at).toLocaleString()}</td>
                  <td className="py-1 pr-2">{r.source}</td>
                  <td className="py-1 pr-2">{r.client}</td>
                  <td className="py-1 pr-2">{r.amount}</td>
                  <td className="py-1 pr-2">{r.currency}</td>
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
