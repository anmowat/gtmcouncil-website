import { getSession } from '@/lib/auth';
import SearchClient from './SearchClient';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Search Threads | GTM Council',
};

export default async function SearchPage() {
  const session = await getSession();
  const isLoggedIn = !!session;

  return (
    <div className="min-h-screen bg-white">
      <div className="max-w-3xl mx-auto px-4 py-10">
        <h1 className="text-2xl font-bold text-[#011224] mb-1">Search the Community</h1>
        <p className="text-sm text-gray-500 mb-6">
          Ask a question to find insights from GTM Council Slack discussions.
          {!isLoggedIn && (
            <span>
              {' '}
              <a href="/members/login?from=/search" className="text-[#c4921a] hover:underline">
                Sign in
              </a>{' '}
              for detailed answers with specific threads and member names.
            </span>
          )}
        </p>
        <SearchClient isLoggedIn={isLoggedIn} />
      </div>
    </div>
  );
}
