export default function Page() {
  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-bold">Welcome</h1>
      <p className="text-slate-300">Start as a client or provider to use AI-assisted negotiation.</p>
      <div className="flex gap-3">
        <a className="bg-blue-600 hover:bg-blue-700 px-4 py-2 rounded text-white" href="/client">Client Portal</a>
        <a className="bg-emerald-600 hover:bg-emerald-700 px-4 py-2 rounded text-white" href="/provider">Provider Portal</a>
      </div>
    </div>
  );
}