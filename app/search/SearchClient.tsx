'use client';

import { useState, useRef, useCallback, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import type { ThreadResult, ThreadPreview, TopMember, AnonMember } from '@/app/api/search/route';

interface SearchData {
  answer: string;
  threads: (ThreadResult | ThreadPreview)[];
  topMembers: (TopMember | AnonMember)[];
}

type Tab = 'ai' | 'contributors' | 'threads';

function isFullThread(t: ThreadResult | ThreadPreview): t is ThreadResult {
  return 'slack_url' in t;
}

function isNamedMember(m: TopMember | AnonMember): m is TopMember {
  return 'name' in m;
}

function formatDate(iso: string) {
  const d = new Date(iso);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function GuestCTA() {
  return (
    <div className="text-center py-12">
      <p className="text-sm text-gray-500 mb-4">
        Guests can see anonymized summaries.
      </p>
      <a
        href="/members/login?from=/search"
        className="inline-block bg-[#011224] text-white text-sm font-medium px-5 py-2.5 rounded-lg hover:bg-[#011224]/80 transition-colors"
      >
        Log in here
      </a>
    </div>
  );
}

function AnswerTab({ answer, threadCount }: { answer: string; threadCount: number }) {
  if (!answer) {
    return (
      <div className="text-sm text-gray-400 text-center py-10">
        No insights found. Try rephrasing your question.
      </div>
    );
  }
  return (
    <div className="bg-[#011224] rounded-xl p-5">
      <div className="text-xs text-gray-400 mb-3">
        Based on {threadCount} relevant {threadCount === 1 ? 'thread' : 'threads'}
      </div>
      <div className="text-sm text-gray-200 leading-relaxed whitespace-pre-wrap">{answer}</div>
    </div>
  );
}

function ContributorsTab({
  members,
  isLoggedIn,
}: {
  members: (TopMember | AnonMember)[];
  isLoggedIn: boolean;
}) {
  if (!isLoggedIn) return <GuestCTA />;
  if (!members.length) return <div className="text-sm text-gray-400 text-center py-10">No contributors found.</div>;

  return (
    <div className="space-y-2">
      {members.map((m, i) => {
        const label = isNamedMember(m) ? m.name : `Member ${m.rank}`;
        const initial = isNamedMember(m) ? m.name.charAt(0).toUpperCase() : String(m.rank);
        return (
          <div
            key={i}
            className="flex items-center gap-3 border border-gray-200 rounded-lg px-4 py-3"
          >
            <div className="w-8 h-8 rounded-full bg-[#011224] text-white text-sm flex items-center justify-center font-medium shrink-0">
              {initial}
            </div>
            <span className="text-sm font-medium text-[#011224] flex-1">{label}</span>
            <span className="text-xs text-gray-400">{m.post_count} {m.post_count === 1 ? 'post' : 'posts'}</span>
          </div>
        );
      })}
    </div>
  );
}

function ThreadsTab({
  threads,
  isLoggedIn,
}: {
  threads: (ThreadResult | ThreadPreview)[];
  isLoggedIn: boolean;
}) {
  if (!isLoggedIn) return <GuestCTA />;
  if (!threads.length) return <div className="text-sm text-gray-400 text-center py-10">No threads found.</div>;

  return (
    <div className="space-y-3">
      {threads.map((thread, i) => {
        const full = isFullThread(thread);
        const preview = full ? thread.messages[0]?.text_clean || '' : '';
        const previewText = preview.length > 120 ? preview.slice(0, 120) + '…' : preview;

        return (
          <div key={i} className="border border-gray-200 rounded-lg p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex-1 min-w-0">
                <div className="flex items-center flex-wrap gap-2 mb-1.5">
                  <span className="text-xs font-medium text-[#c4921a] bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200 shrink-0">
                    #{thread.channel_name}
                  </span>
                  <span className="text-xs text-gray-400">{formatDate(thread.posted_at)}</span>
                  {thread.reply_count > 0 && (
                    <span className="text-xs text-gray-400">
                      {thread.reply_count} {thread.reply_count === 1 ? 'reply' : 'replies'}
                    </span>
                  )}
                </div>
                {full && previewText && (
                  <p className="text-sm text-gray-600 leading-relaxed">{previewText}</p>
                )}
              </div>
              <div className="shrink-0 mt-0.5">
                {!thread.can_view_in_slack ? (
                  <span className="text-xs text-gray-400 whitespace-nowrap">Older than 30 days</span>
                ) : full ? (
                  <a
                    href={thread.slack_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs font-medium text-[#011224] hover:text-[#c4921a] underline underline-offset-2 transition-colors whitespace-nowrap"
                  >
                    Open in Slack ↗
                  </a>
                ) : null}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default function SearchClient({ isLoggedIn }: { isLoggedIn: boolean }) {
  const searchParams = useSearchParams();
  const initialQ = searchParams.get('q') ?? '';
  const [query, setQuery] = useState(initialQ);
  const [data, setData] = useState<SearchData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<Tab>('ai');
  const abortRef = useRef<AbortController | null>(null);
  const didAutoSearch = useRef(false);

  const search = useCallback(async (q: string) => {
    if (!q.trim()) return;
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;

    setLoading(true);
    setError(null);
    setData(null);
    setActiveTab('ai');

    try {
      const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`, {
        signal: ctrl.signal,
      });
      const json = await res.json();
      if (json.error) throw new Error(json.error);
      setData(json);
    } catch (e: unknown) {
      if (e instanceof DOMException && e.name === 'AbortError') return;
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialQ && !didAutoSearch.current) {
      didAutoSearch.current = true;
      search(initialQ);
    }
  }, [initialQ, search]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    search(query);
  };

  const contributorCount = data?.topMembers?.length ?? 0;
  const threadCount = data?.threads?.length ?? 0;

  const tabs: { id: Tab; label: string }[] = [
    { id: 'ai', label: 'AI Summary' },
    { id: 'contributors', label: `Top Contributors${data ? ` (${contributorCount})` : ''}` },
    { id: 'threads', label: `Relevant Threads${data ? ` (${threadCount})` : ''}` },
  ];

  return (
    <div>
      <form onSubmit={handleSubmit} className="flex gap-2 mb-8">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="e.g. How are teams using AI for forecasting?"
          className="flex-1 border border-gray-300 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#c4921a] focus:border-transparent"
          autoFocus
        />
        <button
          type="submit"
          disabled={loading || !query.trim()}
          className="bg-[#011224] text-white px-5 py-2.5 rounded-lg text-sm font-medium hover:bg-[#011224]/90 disabled:opacity-40 transition-opacity"
        >
          {loading ? 'Searching…' : 'Search'}
        </button>
      </form>

      {error && (
        <div className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-4 py-3 mb-4">
          {error}
        </div>
      )}

      {loading && (
        <div className="text-center py-10">
          <div className="text-sm text-gray-400 mb-1">Searching and synthesizing insights…</div>
          <div className="text-xs text-gray-300">This may take a few seconds</div>
        </div>
      )}

      {data !== null && !loading && (
        <div>
          {/* Tab bar */}
          <div className="border-b border-gray-200 mb-6">
            <nav className="-mb-px flex gap-6">
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`text-sm font-medium pb-3 border-b-2 transition-colors whitespace-nowrap ${
                    activeTab === tab.id
                      ? 'border-[#c4921a] text-[#011224]'
                      : 'border-transparent text-gray-400 hover:text-gray-600'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </nav>
          </div>

          {/* Tab content */}
          {activeTab === 'ai' && (
            <AnswerTab answer={data.answer} threadCount={threadCount} />
          )}
          {activeTab === 'contributors' && (
            <ContributorsTab members={data.topMembers} isLoggedIn={isLoggedIn} />
          )}
          {activeTab === 'threads' && (
            <ThreadsTab threads={data.threads} isLoggedIn={isLoggedIn} />
          )}
        </div>
      )}
    </div>
  );
}
