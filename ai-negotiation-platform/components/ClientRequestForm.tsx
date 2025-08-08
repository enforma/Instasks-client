"use client";
import React, { useState } from 'react';

export type ClientRequest = {
  title: string;
  description: string;
  category?: string;
  location?: string;
  budgetMin?: number;
  budgetMax?: number;
  deadlineDays?: number;
  email?: string;
};

export default function ClientRequestForm({ onSubmitted }: { onSubmitted?: (projectId: string) => void }) {
  const [form, setForm] = useState<ClientRequest>({ title: '', description: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/negotiation/client', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Request failed');
      onSubmitted?.(data.projectId);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <input className="w-full bg-slate-900 border border-slate-700 rounded px-3 py-2" placeholder="Project title" value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} />
      <textarea className="w-full bg-slate-900 border border-slate-700 rounded px-3 py-2" placeholder="Describe your task/project" rows={5} value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <input className="bg-slate-900 border border-slate-700 rounded px-3 py-2" placeholder="Category (e.g. Web Dev)" onChange={e => setForm(f => ({ ...f, category: e.target.value }))} />
        <input className="bg-slate-900 border border-slate-700 rounded px-3 py-2" placeholder="Location (City, State)" onChange={e => setForm(f => ({ ...f, location: e.target.value }))} />
        <input type="number" className="bg-slate-900 border border-slate-700 rounded px-3 py-2" placeholder="Budget Min" onChange={e => setForm(f => ({ ...f, budgetMin: Number(e.target.value) || undefined }))} />
        <input type="number" className="bg-slate-900 border border-slate-700 rounded px-3 py-2" placeholder="Budget Max" onChange={e => setForm(f => ({ ...f, budgetMax: Number(e.target.value) || undefined }))} />
        <input type="number" className="bg-slate-900 border border-slate-700 rounded px-3 py-2" placeholder="Deadline (days)" onChange={e => setForm(f => ({ ...f, deadlineDays: Number(e.target.value) || undefined }))} />
        <input type="email" className="bg-slate-900 border border-slate-700 rounded px-3 py-2" placeholder="Email (optional)" onChange={e => setForm(f => ({ ...f, email: e.target.value }))} />
      </div>
      {error && <p className="text-red-400 text-sm">{error}</p>}
      <button disabled={loading} className="bg-blue-600 hover:bg-blue-700 disabled:opacity-60 px-4 py-2 rounded">
        {loading ? 'Submitting...' : 'Find Providers'}
      </button>
    </form>
  );
}