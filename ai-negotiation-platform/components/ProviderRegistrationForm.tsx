"use client";
import React, { useState } from 'react';

type ProviderForm = {
  businessName: string;
  contactName: string;
  phone?: string;
  email: string;
  location?: string;
  services: string;
  priceRange?: string;
  availableHours?: string;
  turnaroundTime?: string;
  yearsOfExperience?: number;
  portfolioUrl?: string;
  licenses?: string;
  serviceArea?: string;
  stripeAccountId?: string;
  profileImageUrl?: string;
};

export default function ProviderRegistrationForm() {
  const [form, setForm] = useState<ProviderForm>({ businessName: '', contactName: '', email: '', services: '' });
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setMessage(null);
    const res = await fetch('/api/providers/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    });
    const data = await res.json();
    if (res.ok) {
      setMessage('Registered successfully');
    } else {
      setMessage(data.error || 'Registration failed');
    }
    setLoading(false);
  }

  function input(name: keyof ProviderForm, props?: React.InputHTMLAttributes<HTMLInputElement>) {
    return (
      <input
        {...props}
        value={(form[name] as any) ?? ''}
        onChange={(e) => setForm((f) => ({ ...f, [name]: props?.type === 'number' ? Number(e.target.value) : e.target.value }))}
        className="w-full bg-slate-900 border border-slate-700 rounded px-3 py-2"
      />
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {input('businessName', { placeholder: 'Business Name*' })}
        {input('contactName', { placeholder: 'Full Name of Contact*' })}
        {input('phone', { placeholder: 'Phone Number' })}
        {input('email', { placeholder: 'Email*', type: 'email' })}
        {input('location', { placeholder: 'Location (City, State)' })}
        {input('services', { placeholder: 'Type of Services Offered*' })}
        {input('priceRange', { placeholder: 'Price Range ($/hour or per project)' })}
        {input('availableHours', { placeholder: 'Available Work Hours' })}
        {input('turnaroundTime', { placeholder: 'Project Turnaround Time' })}
        {input('yearsOfExperience', { placeholder: 'Years of Experience', type: 'number' })}
        {input('portfolioUrl', { placeholder: 'Portfolio URL' })}
        {input('licenses', { placeholder: 'License/Certifications (Text or URL)' })}
        {input('serviceArea', { placeholder: 'Service Area' })}
        {input('stripeAccountId', { placeholder: 'Stripe Account (Connect ID)' })}
        {input('profileImageUrl', { placeholder: 'Profile Image/Logo URL' })}
      </div>
      <button disabled={loading} className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 px-4 py-2 rounded">
        {loading ? 'Submitting...' : 'Register Provider'}
      </button>
      {message && <p className="text-sm text-slate-300">{message}</p>}
    </form>
  );
}