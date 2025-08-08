import './globals.css';
import React from 'react';

export const metadata = {
  title: 'AI Negotiation Platform',
  description: 'Clients and Providers negotiate via AI agents',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">
        <div className="max-w-6xl mx-auto px-4 py-6">
          <header className="flex items-center justify-between py-4 border-b border-slate-800">
            <a href="/" className="text-xl font-semibold">AI Negotiation</a>
            <nav className="space-x-4 text-sm">
              <a className="hover:underline" href="/client">Client Portal</a>
              <a className="hover:underline" href="/provider">Provider Portal</a>
            </nav>
          </header>
          <main className="py-6">{children}</main>
        </div>
      </body>
    </html>
  );
}