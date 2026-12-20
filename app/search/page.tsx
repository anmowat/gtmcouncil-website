import { getSession } from '@/lib/auth';
import SearchClient from './SearchClient';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Search Threads | GTM Council',
};

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const [session, params] = await Promise.all([getSession(), searchParams]);
  const isLoggedIn = !!session;
  const initialQuery = params.q ?? '';

  return (
    <div className="min-h-screen bg-white">
      <div className="max-w-3xl mx-auto px-4 py-10">
        <h1 className="text-2xl font-bold text-[#011224] mb-1">
          Search the GTM Council Community
        </h1>
        <p className="text-sm text-gray-500 mb-6">
          {isLoggedIn ? (
            'Members can search all discussions since Oct 1, 2026.'
          ) : (
            <>
              Guests can see anonymized summaries.{' '}
              <a
                href="/members/login?from=/search"
                className="inline-block bg-[#011224] text-white text-xs font-medium px-3 py-1 rounded-full hover:bg-[#011224]/80 transition-colors"
              >
                Log in here
              </a>
            </>
          )}
        </p>
        <SearchClient isLoggedIn={isLoggedIn} initialQuery={initialQuery} />
      </div>
    </div>
  );
}
