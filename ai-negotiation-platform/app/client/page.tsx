"use client";
import React from 'react';
import ClientRequestForm from '@/components/ClientRequestForm';
import SearchDirectory from '@/components/SearchDirectory';
import ContractDemo from './contract-demo';

export default function ClientPage() {
  const [projectId, setProjectId] = React.useState<string | null>(null);
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Client Portal</h1>
      <ClientRequestForm onSubmitted={setProjectId} />
      {projectId && <ContractDemo projectId={projectId} />}
      <div>
        <h2 className="text-xl font-semibold mb-2">Browse Providers</h2>
        <SearchDirectory />
      </div>
    </div>
  );
}