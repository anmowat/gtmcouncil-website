'use client';

import { useState, useRef, useCallback } from 'react';
import type { ThreadResult, ThreadPreview, TopMember, AnonMember } from '@/app/api/search/route';

interface SearchData {
  answer: string;
  threads: (ThreadResult | ThreadPreview)[];
  topMembers: (TopMember | AnonMember)[];
}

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

function AnswerCard({
  answer,
  isLoggedIn,
  threadCount,
}: {
  answer: string;
  isLoggedIn: boolean;
  threadCount: number;
}) {
  return (
    <div className="bg-[#011224] rounded-xl p-5 mb-6">
      <div className="flex items-center gap-2 mb-3">
        <span className="text-xs font-medium bg-[#c4921a] text-white px-2 py-0.5 rounded-full">
          AI Summary
        </span>
        <span className="text-xs text-gray-400">
          from {threadCount} relevant {threadCount === 1 ? 'thread' : 'threads'}
          {!isLoggedIn && ' · anonymized'}
        </span>
      </div>
      <div className="text-sm text-gray-200 leading-relaxed whitespace-pre-wrap">{answer}</div>
      {!isLoggedIn && (
        <div className="mt-4 pt-4 border-t border-white/10">
          <a
            href="/members/login?from=/search"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#c4921a] hover:text-amber-400 transition-colors"
          >
            Sign in for detailed answers with member names and thread links →
          </a>
        </div>
      )}
    </div>
  );
}

function ThreadCard({
  thread,
  isLoggedIn,
}: {
  thread: ThreadResult | ThreadPreview;
  isLoggedIn: boolean;
}) {
  const full = isFullThread(thread);
  const preview = full ? thread.messages[0]?.text_clean || '' : '';
  const previewText = preview.length > 110 ? preview.slice(0, 110) + '…' : preview;

  return (
    <div className="border border-gray-200 rounded-lg p-4">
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
          {!isLoggedIn ? (
            <a
              href="/members/login?from=/search"
              className="text-xs font-medium text-gray-400 hover:text-[#c4921a] transition-colors whitespace-nowrap"
            >
              Log in to view ↗
            </a>
          ) : !thread.can_view_in_slack ? (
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
}

function TopMembersSection({
  members,
  isLoggedIn,
}: {
  members: (TopMember | AnonMember)[];
  isLoggedIn: boolean;
}) {
  if (!members.length) return null;

  return (
    <div className="mt-8">
      <div className="flex items-baseline justify-between mb-3">
        <h2 className="text-sm font-semibold text-[#011224]">Top Contributors on This Topic</h2>
        {!isLoggedIn && (
          <a
            href="/members/login?from=/search"
            className="text-xs text-[#c4921a] hover:underline"
          >
            Sign in to see names
          </a>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        {members.map((m, i) => {
          const label = isNamedMember(m) ? m.name : `Member ${m.rank}`;
          const initial = isNamedMember(m) ? m.name.charAt(0).toUpperCase() : String(m.rank);
          return (
            <div
              key={i}
              className="flex items-center gap-1.5 bg-gray-50 border border-gray-200 rounded-full px-3 py-1.5"
            >
              <div className="w-5 h-5 rounded-full bg-[#011224] text-white text-xs flex items-center justify-center font-medium shrink-0">
                {initial}
              </div>
              <span className="text-sm text-gray-700">{label}</span>
              <span className="text-xs text-gray-400">{m.post_count}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function SearchClient({ isLoggedIn }: { isLoggedIn: boolean }) {
  const [query, setQuery] = useState('');
  const [data, setData] = useState<SearchData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const search = useCallback(async (q: string) => {
    if (!q.trim()) return;
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;

    setLoading(true);
    setError(null);
    setData(null);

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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    search(query);
  };

  const hasResults = data && (data.answer || data.threads.length > 0);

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
        <>
          {!hasResults ? (
            <div className="text-sm text-gray-400 text-center py-10">
              No matching discussions found. Try rephrasing your question.
            </div>
          ) : (
            <div>
              {/* Synthesized answer */}
              {data.answer && (
                <AnswerCard
                  answer={data.answer}
                  isLoggedIn={isLoggedIn}
                  threadCount={data.threads.length}
                />
              )}

              {/* Thread cards */}
              {data.threads.length > 0 && (
                <div>
                  <h2 className="text-sm font-semibold text-[#011224] mb-3">
                    Relevant Threads ({data.threads.length})
                  </h2>
                  <div className="space-y-3">
                    {data.threads.map((thread, i) => (
                      <ThreadCard key={i} thread={thread} isLoggedIn={isLoggedIn} />
                    ))}
                  </div>
                </div>
              )}

              {/* Top contributors */}
              {data.topMembers.length > 0 && (
                <TopMembersSection members={data.topMembers} isLoggedIn={isLoggedIn} />
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
