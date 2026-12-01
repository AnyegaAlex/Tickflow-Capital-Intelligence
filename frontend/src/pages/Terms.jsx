import { Link } from 'react-router-dom';
import { ArrowLeft, Radar } from 'lucide-react';
import LegalDocumentBody from '@/components/legal/LegalDocumentBody';
import termsDocument from '@/legal/documents/terms.json';

const DraftNotice = () => (
  <aside role="note" className="mb-8 rounded-xl border border-amber-700/50 bg-amber-950/30 p-4 text-sm text-amber-100">
    <p className="font-semibold">Draft for review. Not yet effective.</p>
    <p className="mt-1 text-amber-100/80">
      This document is not legal advice or an approved contract. It requires factual review,
      Kenyan legal review and company approval before publication.
    </p>
  </aside>
);

const Terms = () => (
  <main className="min-h-screen bg-black text-gray-300">
    <div className="mx-auto max-w-4xl px-4 py-12">
      <Link to="/" className="mb-6 inline-flex items-center text-gray-400 hover:text-white">
        <ArrowLeft className="mr-2 h-4 w-4" /> Back to Home
      </Link>
      <header className="mb-6 flex items-center gap-3">
        <div className="rounded-xl bg-gray-800 p-2">
          <Radar className="h-8 w-8 text-gray-400" strokeWidth={1.8} />
        </div>
        <div>
          <h1 className="text-3xl font-bold text-white">Terms of Service</h1>
          <p className="mt-1 text-sm text-gray-500">TickFlow Intelligence hosted app</p>
        </div>
      </header>
      <DraftNotice />
      <p className="mb-5 text-sm text-gray-500">Version: {termsDocument.version} | No effective date</p>
      <div className="space-y-4 leading-7">
        <LegalDocumentBody document={termsDocument} />
      </div>
    </div>
  </main>
);

export default Terms;
