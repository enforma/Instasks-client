"use client";
import React, { useEffect, useState } from 'react';

type Provider = {
  id: string;
  businessName: string;
  services: string;
  location?: string;
  rating?: number;
  priceRange?: string;
};

export default function SearchDirectory() {
  const [q, setQ] = useState('');
  const [location, setLocation] = useState('');
  const [results, setResults] = useState<Provider[]>([]);
  const [loading, setLoading] = useState(false);

  async function search() {
    setLoading(true);
    const res = await fetch(`/api/providers/search?q=${encodeURIComponent(q)}&location=${encodeURIComponent(location)}`);
    const data = await res.json();
    setResults(data.providers || []);
    setLoading(false);
  }

  useEffect(() => {
    search();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <input className="flex-1 bg-slate-900 border border-slate-700 rounded px-3 py-2" placeholder="Search by category/services" value={q} onChange={(e) => setQ(e.target.value)} />
        <input className="w-64 bg-slate-900 border border-slate-700 rounded px-3 py-2" placeholder="Location" value={location} onChange={(e) => setLocation(e.target.value)} />
        <button onClick={search} className="bg-slate-700 hover:bg-slate-600 px-4 py-2 rounded">Search</button>
      </div>
      {loading ? (
        <p>Loading...</p>
      ) : (
        <ul className="divide-y divide-slate-800 border border-slate-800 rounded">
          {results.map((p) => (
            <li key={p.id} className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium">{p.businessName}</p>
                  <p className="text-sm text-slate-400">{p.services}</p>
                  <p className="text-xs text-slate-500">{p.location || 'Remote'} • {p.priceRange || 'N/A'} • ⭐ {p.rating ?? '—'}</p>
                </div>
                <a href="/client" className="bg-blue-600 hover:bg-blue-700 px-3 py-1.5 rounded text-sm">Negotiate</a>
              </div>
            </li>
          ))}
          {results.length === 0 && <li className="p-4 text-slate-400">No providers found.</li>}
        </ul>
      )}
    </div>
  );
}