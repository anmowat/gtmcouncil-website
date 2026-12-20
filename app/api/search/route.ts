import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { getSupabase } from '@/lib/supabase';
import OpenAI from 'openai';

export const runtime = 'nodejs';

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

export interface ThreadMessage {
  user_id: string | null;
  user_name: string;
  text_clean: string;
  posted_at: string;
  is_parent: boolean;
}

// Full thread result for authenticated users
export interface ThreadResult {
  slack_ts: string;
  channel_id: string;
  channel_name: string;
  posted_at: string;
  reply_count: number;
  reaction_count: number;
  similarity: number;
  messages: ThreadMessage[];
  slack_url: string;
  can_view_in_slack: boolean;
}

// Thread preview for anonymous users (no content, no link)
export interface ThreadPreview {
  channel_name: string;
  posted_at: string;
  reply_count: number;
  reaction_count: number;
  can_view_in_slack: boolean;
}

export interface TopMember {
  slack_user_id: string;
  name: string;
  post_count: number;
}

// Anonymous member: no name or ID exposed
export interface AnonMember {
  rank: number;
  post_count: number;
}

function slackUrl(channelId: string, slackTs: string) {
  const ts = slackTs.replace('.', '');
  return `https://gtmcouncil.slack.com/archives/${channelId}/p${ts}`;
}

function truncate(text: string, max: number) {
  return text.length <= max ? text : text.slice(0, max) + '…';
}

function notifySlack(identity: string, query: string) {
  const webhook = process.env.SLACK_ALERTS_WEBHOOK;
  if (!webhook) return;
  const text = `🔍 *Search*\n*Who:* ${identity}\n*Query:* ${query}`;
  fetch(webhook, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text }),
  }).catch(() => {});
}

export async function GET(req: NextRequest) {
  const session = await getSession();
  const isAuthenticated = !!session;

  const q = req.nextUrl.searchParams.get('q')?.trim();
  if (!q) return NextResponse.json({ answer: '', threads: [], topMembers: [] });

  notifySlack(session?.email ?? 'Guest', q);

  const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  const db = getSupabase();

  let embedding: number[];
  try {
    const res = await openai.embeddings.create({ model: 'text-embedding-3-small', input: q });
    embedding = res.data[0].embedding;
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : String(e);
    return NextResponse.json({ error: `Embedding failed: ${msg}` }, { status: 500 });
  }

  const { data: matches, error: searchErr } = await db.rpc('search_threads', {
    query_embedding: embedding,
    match_count: 10,
    match_threshold: 0.45,
  });
  if (searchErr) return NextResponse.json({ error: searchErr.message }, { status: 500 });
  if (!matches?.length) return NextResponse.json({ answer: '', threads: [], topMembers: [] });

  type Match = {
    slack_ts: string;
    channel_id: string;
    user_id: string | null;
    text_clean: string;
    posted_at: string;
    reply_count: number;
    reaction_count: number;
    similarity: number;
  };

  // Fetch channel names and replies in parallel
  const channelIds = [...new Set((matches as Match[]).map((m) => m.channel_id))];
  const [channelsResult, threadReplies] = await Promise.all([
    db.from('channels').select('slack_channel_id, name').in('slack_channel_id', channelIds),
    Promise.all(
      (matches as Match[]).map(async (match) => {
        const { data: replies } = await db
          .from('messages')
          .select('user_id, text_clean, posted_at')
          .eq('thread_ts', match.slack_ts)
          .eq('channel_id', match.channel_id)
          .is('deleted_at', null)
          .order('posted_at', { ascending: true })
          .limit(50);
        return replies || [];
      })
    ),
  ]);

  const channelNames: Record<string, string> = {};
  for (const c of channelsResult.data || []) channelNames[c.slack_channel_id] = c.name;

  // Collect all user IDs and batch-fetch member names
  const allUserIds = new Set<string>();
  for (const match of matches as Match[]) if (match.user_id) allUserIds.add(match.user_id);
  for (const replies of threadReplies) for (const r of replies) if (r.user_id) allUserIds.add(r.user_id);

  const { data: members } = await db
    .from('members')
    .select('slack_user_id, display_name, real_name')
    .in('slack_user_id', [...allUserIds]);

  const memberNames: Record<string, string> = {};
  for (const m of members || []) {
    memberNames[m.slack_user_id] = m.display_name || m.real_name || m.slack_user_id;
  }

  // Build synthesis context from top 6 threads
  const contextThreads = (matches as Match[]).slice(0, 6).map((match, i) => {
    const replies = threadReplies[i];
    const channel = channelNames[match.channel_id] || match.channel_id;
    const parentName = match.user_id ? (memberNames[match.user_id] || 'Unknown') : 'Unknown';
    const lines = [`${parentName}: ${truncate(match.text_clean, 400)}`];
    for (const r of replies.slice(0, 8)) {
      const name = r.user_id ? (memberNames[r.user_id] || 'Unknown') : 'Unknown';
      lines.push(`  ${name}: ${truncate(r.text_clean, 200)}`);
    }
    return `[#${channel}]\n${lines.join('\n')}`;
  });
  const threadContext = contextThreads.join('\n\n---\n\n');

  // Generate synthesized answer
  let answer = '';
  try {
    if (isAuthenticated) {
      const completion = await openai.chat.completions.create({
        model: 'gpt-4o',
        messages: [
          {
            role: 'system',
            content: `You are summarizing Slack discussions from a GTM Council community of senior go-to-market professionals. Synthesize the key insights from the provided threads to directly answer the user's question. Be specific: mention member names when attributing insights, and include any specific company names mentioned in the discussions. Use short paragraphs or bullet points. Be concise but comprehensive (200–400 words).`,
          },
          {
            role: 'user',
            content: `Question: ${q}\n\nDiscussions:\n${threadContext}`,
          },
        ],
        max_tokens: 600,
        temperature: 0.3,
      });
      answer = completion.choices[0]?.message?.content || '';
    } else {
      const completion = await openai.chat.completions.create({
        model: 'gpt-4o-mini',
        messages: [
          {
            role: 'system',
            content: `You are summarizing Slack discussions from a GTM Council community. Synthesize the key insights to answer the user's question. CRITICAL: Replace ALL real person names with generic labels like "one member", "a GTM leader", "another contributor". Replace ALL specific company names with generic terms like "one company", "a SaaS startup", "an enterprise vendor", "Company X". Do not reveal any identifying information. Focus on patterns, strategies, and insights. Be concise (150–250 words).`,
          },
          {
            role: 'user',
            content: `Question: ${q}\n\nDiscussions:\n${threadContext}`,
          },
        ],
        max_tokens: 400,
        temperature: 0.3,
      });
      answer = completion.choices[0]?.message?.content || '';
    }
  } catch (e) {
    console.error('Synthesis failed:', e);
  }

  // Calculate top member contributions (used for both auth and anon views)
  const memberCounts: Record<string, number> = {};
  for (const match of matches as Match[]) {
    if (match.user_id) memberCounts[match.user_id] = (memberCounts[match.user_id] || 0) + 1;
  }
  for (const replies of threadReplies) {
    for (const r of replies) {
      if (r.user_id) memberCounts[r.user_id] = (memberCounts[r.user_id] || 0) + 1;
    }
  }
  const sortedMemberEntries = Object.entries(memberCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 7);

  // Anonymous users: thread previews (no content/links) + anonymous member counts
  if (!isAuthenticated) {
    const threadPreviews: ThreadPreview[] = (matches as Match[]).map((match) => ({
      channel_name: channelNames[match.channel_id] || match.channel_id,
      posted_at: match.posted_at,
      reply_count: match.reply_count,
      reaction_count: match.reaction_count,
      can_view_in_slack: Date.now() - new Date(match.posted_at).getTime() < THIRTY_DAYS_MS,
    }));

    const anonMembers: AnonMember[] = sortedMemberEntries.map(([, count], i) => ({
      rank: i + 1,
      post_count: count,
    }));

    return NextResponse.json({ answer, threads: threadPreviews, topMembers: anonMembers });
  }

  // Authenticated users: full thread results with messages + real member names
  const threads: ThreadResult[] = (matches as Match[]).map((match, i) => {
    const replies = threadReplies[i];
    const messages: ThreadMessage[] = [
      {
        user_id: match.user_id,
        user_name: match.user_id ? (memberNames[match.user_id] || match.user_id) : 'Unknown',
        text_clean: match.text_clean,
        posted_at: match.posted_at,
        is_parent: true,
      },
      ...replies.map((r) => ({
        user_id: r.user_id,
        user_name: r.user_id ? (memberNames[r.user_id] || r.user_id) : 'Unknown',
        text_clean: r.text_clean,
        posted_at: r.posted_at,
        is_parent: false,
      })),
    ];

    return {
      slack_ts: match.slack_ts,
      channel_id: match.channel_id,
      channel_name: channelNames[match.channel_id] || match.channel_id,
      posted_at: match.posted_at,
      reply_count: match.reply_count,
      reaction_count: match.reaction_count,
      similarity: match.similarity,
      messages,
      slack_url: slackUrl(match.channel_id, match.slack_ts),
      can_view_in_slack: Date.now() - new Date(match.posted_at).getTime() < THIRTY_DAYS_MS,
    };
  });

  const topMembers: TopMember[] = sortedMemberEntries.map(([userId, count]) => ({
    slack_user_id: userId,
    name: memberNames[userId] || userId,
    post_count: count,
  }));

  return NextResponse.json({ answer, threads, topMembers });
}
