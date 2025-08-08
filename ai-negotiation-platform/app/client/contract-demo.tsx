"use client";
import React, { useState } from 'react';

export default function ContractDemo({ projectId }: { projectId: string }) {
  const [form, setForm] = useState({ taskDescription: '', price: 0, paymentTerms: '', timeline: '', disputePolicy: '' });
  const [contractId, setContractId] = useState<string | null>(null);

  async function submit() {
    const res = await fetch('/api/contracts/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ projectId, ...form }),
    });
    const data = await res.json();
    if (res.ok) setContractId(data.contractId);
    else alert(data.error || 'Failed');
  }

  return (
    <div className="space-y-2 border border-slate-800 rounded p-4">
      <h3 className="font-semibold">Contract Generator</h3>
      <input className="w-full bg-slate-900 border border-slate-700 rounded px-3 py-2" placeholder="Task Description" value={form.taskDescription} onChange={(e) => setForm(f => ({ ...f, taskDescription: e.target.value }))} />
      <input type="number" className="w-full bg-slate-900 border border-slate-700 rounded px-3 py-2" placeholder="Price (cents)" value={form.price} onChange={(e) => setForm(f => ({ ...f, price: Number(e.target.value) }))} />
      <input className="w-full bg-slate-900 border border-slate-700 rounded px-3 py-2" placeholder="Payment Terms" value={form.paymentTerms} onChange={(e) => setForm(f => ({ ...f, paymentTerms: e.target.value }))} />
      <input className="w-full bg-slate-900 border border-slate-700 rounded px-3 py-2" placeholder="Timeline" value={form.timeline} onChange={(e) => setForm(f => ({ ...f, timeline: e.target.value }))} />
      <input className="w-full bg-slate-900 border border-slate-700 rounded px-3 py-2" placeholder="Dispute Policy" value={form.disputePolicy} onChange={(e) => setForm(f => ({ ...f, disputePolicy: e.target.value }))} />
      <button onClick={submit} className="bg-slate-700 hover:bg-slate-600 px-3 py-1.5 rounded">Generate Contract</button>
      {contractId && <p className="text-sm text-emerald-400">Contract created: {contractId}</p>}
    </div>
  );
}