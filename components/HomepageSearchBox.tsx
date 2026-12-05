'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function HomepageSearchBox({ isLoggedIn }: { isLoggedIn: boolean }) {
  const [query, setQuery] = useState('');
  const router = useRouter();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    router.push(`/search?q=${encodeURIComponent(query.trim())}`);
  };

  return (
    <div className="w-full">
      {!isLoggedIn && (
        <p className="text-xs text-gray-500 mb-2">
          <a
            href="/members/login?from=/search"
            className="text-[#c4921a] font-medium hover:underline"
          >
            Log in
          </a>{' '}
          as a GTM Council member for complete search access.
        </p>
      )}
      <form onSubmit={handleSubmit} className="flex gap-2 items-end">
        <textarea
          rows={2}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              if (query.trim()) handleSubmit(e as unknown as React.FormEvent);
            }
          }}
          placeholder="e.g. How are teams using AI for forecasting?"
          className="flex-1 min-w-0 border-2 border-[#c4921a] rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#c4921a]/40 resize-none"
        />
        <button
          type="submit"
          disabled={!query.trim()}
          className="bg-[#011224] text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-[#011224]/90 disabled:opacity-40 transition-opacity shrink-0"
        >
          Search
        </button>
      </form>
    </div>
  );
}
