"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { apiClient } from "@/services/api";
import type { DriverConversation, DriverInbox, DriverPeer, DriverText, SendDriverText } from "@/types/driverText";

const INBOX_PAGE_SIZE = 30;
const REFRESH_MS = 3000;
const inputClass = "w-full rounded-lg border border-border bg-background px-3 py-2 text-sm";

// Refresh on return to the page and avoid overlapping requests on a slow connection.
function useVisibleRefresh(refresh: (signal: AbortSignal) => Promise<void>, revision: number) {
  const currentRefresh = useRef(refresh);
  useEffect(() => { currentRefresh.current = refresh; }, [refresh]);
  useEffect(() => {
    const controller = new AbortController();
    let timer: number | undefined;
    let running = false;
    async function poll() {
      if (running || controller.signal.aborted || document.visibilityState !== "visible") return;
      window.clearTimeout(timer);
      running = true;
      try {
        await currentRefresh.current(controller.signal);
      } finally {
        running = false;
        if (!controller.signal.aborted) timer = window.setTimeout(poll, REFRESH_MS);
      }
    }
    void poll();
    document.addEventListener("visibilitychange", poll);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", poll);
    };
  }, [revision]);
}

export function DriverTextInbox() {
  const [inbox, setInbox] = useState<DriverInbox>();
  const [failed, setFailed] = useState(false);
  const [pages, setPages] = useState(1);
  const [peer, setPeer] = useState<DriverPeer>();
  const [revision, setRevision] = useState(0);
  const refresh = () => setRevision((value) => value + 1);

  useVisibleRefresh(async (signal) => {
    try {
      const results = await Promise.all(
        Array.from({ length: pages }, (_, index) => apiClient.getDriverInbox(index * INBOX_PAGE_SIZE, signal)),
      );
      if (signal.aborted) return;
      const first = results[0];
      const unique = new Map(results.flatMap(({ conversations }) => conversations.map((row) => [row.peer.id, row])));
      setInbox({ ...first, conversations: [...unique.values()], has_more: results[results.length - 1].has_more });
      setFailed(false);
      if (document.visibilityState === "visible" && first.pending_delivery_ids.length) {
        await apiClient.acknowledgeDriverText(first.pending_delivery_ids, "delivered");
      }
    } catch {
      if (!signal.aborted) setFailed(true);
    }
  }, revision);

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(15rem,1fr)_minmax(0,2fr)]">
      <section className="space-y-4 rounded-xl border border-border bg-background-card p-4" aria-label="Text inbox">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-semibold">Inbox</h2>
            <p className="text-sm text-text-secondary" aria-live="polite">{inbox ? `${inbox.unread_total} unread` : "Loading inbox…"}</p>
          </div>
          <Button type="button" size="sm" variant="secondary" onClick={() => setPeer(undefined)}>New message</Button>
        </div>
        {failed && <p role="alert" className="text-sm text-danger-light">The inbox could not sync. Retrying automatically.</p>}
        {inbox?.conversations.length === 0 && <p className="text-sm text-text-secondary">No conversations yet.</p>}
        <ul className="space-y-1">
          {inbox?.conversations.map(({ peer: contact, latest, unread_count }) => (
            <li key={contact.id}>
              <button type="button" onClick={() => setPeer(contact)} aria-pressed={peer?.id === contact.id}
                className="flex w-full items-center gap-3 rounded-lg p-2 text-left text-sm hover:bg-background-elevated aria-pressed:bg-background-elevated">
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{contact.full_name || contact.email}</span>
                  <span className="block truncate text-text-secondary">{latest.body}</span>
                </span>
                {unread_count > 0 && <span className="rounded-full bg-primary/15 px-2 py-1 text-xs text-primary-light">{unread_count} unread</span>}
              </button>
            </li>
          ))}
        </ul>
        {inbox?.has_more && <Button type="button" variant="secondary" size="sm" onClick={() => {
          setPages((count) => count + 1);
          refresh();
        }}>More conversations</Button>}
      </section>
      <section className="min-w-0 space-y-4 rounded-xl border border-border bg-background-card p-4" aria-label="Driver conversation">
        {peer ? (
          <Conversation key={peer.id} peer={peer} onRead={refresh} onSend={refresh} />
        ) : (
          <>
            <h2 className="font-semibold">New message</h2>
            <TextComposer onSent={(contact) => { setPeer(contact); refresh(); }} />
          </>
        )}
      </section>
    </div>
  );
}

function Conversation({ peer, onRead, onSend }: { peer: DriverPeer; onRead: () => void; onSend: () => void }) {
  const [latest, setLatest] = useState<DriverConversation>();
  const [older, setOlder] = useState<DriverConversation>();
  const [earlierMessages, setEarlierMessages] = useState<DriverText[]>([]);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [failed, setFailed] = useState(false);
  const [historyFailed, setHistoryFailed] = useState(false);
  const [revision, setRevision] = useState(0);
  const before = older ? older.next_before : latest?.next_before;

  useVisibleRefresh(async (signal) => {
    try {
      const result = await apiClient.getDriverConversation(peer.id, undefined, signal);
      if (signal.aborted) return;
      setLatest(result);
      setFailed(false);
    } catch {
      if (!signal.aborted) setFailed(true);
    }
  }, revision);

  // Each page comes newest-first. Keep older loaded rows, preferring fresh versions.
  const messages = [...new Map([
    ...earlierMessages.map((row) => [row.id, row] as const),
    ...[...(latest?.messages ?? [])].reverse().map((row) => [row.id, row] as const),
  ]).values()];
  const acknowledged = useRef(new Set<string>());
  const unseenIds = messages.filter((row) => row.sender_id === peer.id && !row.read_at && !acknowledged.current.has(row.id));
  const readKey = unseenIds.map(({ id }) => id).join(",");
  const readCallback = useRef(onRead);
  useEffect(() => { readCallback.current = onRead; }, [onRead]);
  useEffect(() => {
    if (!readKey) return;
    let active = true;
    let running = false;
    async function markRead() {
      if (!active || running || document.visibilityState !== "visible") return;
      running = true;
      const ids = readKey.split(",");
      try {
        for (let start = 0; active && start < ids.length; start += 100) {
          const batch = ids.slice(start, start + 100);
          await apiClient.acknowledgeDriverText(batch, "read");
          if (active) batch.forEach((id) => acknowledged.current.add(id));
        }
        if (active) readCallback.current();
      } catch {
        // The next scheduled attempt can recover after a temporary network failure.
      } finally {
        running = false;
      }
    }
    void markRead();
    const timer = window.setInterval(markRead, REFRESH_MS);
    document.addEventListener("visibilitychange", markRead);
    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", markRead);
    };
  }, [readKey]);

  async function loadOlder() {
    if (!before) return;
    setLoadingOlder(true);
    setHistoryFailed(false);
    try {
      const page = await apiClient.getDriverConversation(peer.id, before);
      setEarlierMessages((rows) => [...page.messages].reverse().concat(rows));
      setOlder(page);
    } catch {
      setHistoryFailed(true);
    } finally {
      setLoadingOlder(false);
    }
  }

  return (
    <>
      <div className="break-words">
        <h2 className="font-semibold">{peer.full_name || peer.email}</h2>
        {peer.full_name && <p className="text-sm text-text-secondary">{peer.email}</p>}
      </div>
      {failed && <p role="alert" className="text-sm text-danger-light">The conversation could not sync. Retrying automatically.</p>}
      {!latest && !failed && <p className="text-sm text-text-secondary">Loading conversation…</p>}
      {before && <Button type="button" variant="secondary" size="sm" disabled={loadingOlder} onClick={() => void loadOlder()}>Load older messages</Button>}
      {historyFailed && <p role="alert" className="text-sm text-danger-light">Could not load older messages.</p>}
      <ol className="space-y-2" aria-label="Message history" aria-live="polite">
        {messages.map((row) => {
          const outgoing = row.sender_id !== peer.id;
          const status = row.read_at ? "Read" : row.delivered_at ? "Delivered" : "Sent";
          return (
            <li key={row.id} className={`w-fit max-w-[88%] rounded-lg border border-border p-3 text-sm ${outgoing ? "ml-auto bg-primary/10" : "bg-background-elevated"}`}>
              <p className="whitespace-pre-wrap break-words [overflow-wrap:anywhere]">{row.body}</p>
              <p className="mt-1 text-xs text-text-secondary">
                {outgoing ? `You · ${status} · ` : ""}<time dateTime={row.created_at}>{new Date(row.created_at).toLocaleString()}</time>
              </p>
            </li>
          );
        })}
      </ol>
      <TextComposer recipient={peer} onSent={() => { setRevision((value) => value + 1); onSend(); }} />
    </>
  );
}

function TextComposer({ recipient, onSent }: {
  recipient?: DriverPeer;
  onSent: (peer: DriverPeer) => void;
}) {
  const [email, setEmail] = useState("");
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const request = useRef<SendDriverText>();

  async function send(event: FormEvent) {
    event.preventDefault();
    const recipientEmail = recipient?.email ?? email.trim();
    const text = body.trim();
    if (sending || !text || !recipientEmail) return;
    if (request.current?.body !== text || request.current.recipient_email !== recipientEmail) {
      request.current = { recipient_email: recipientEmail, body: text, client_message_id: crypto.randomUUID() };
    }
    setSending(true);
    setError("");
    try {
      const result = await apiClient.sendDriverText(request.current);
      setBody("");
      request.current = undefined;
      onSent(result.peer);
    } catch (err) {
      setError((err as { message?: string }).message || "Could not send the message. Try again.");
    } finally {
      setSending(false);
    }
  }

  return (
    <form className="space-y-3" onSubmit={send}>
      {!recipient && <label className="block space-y-1 text-sm font-medium">
        <span>Driver email</span>
        <input className={inputClass} type="email" value={email} onChange={(event) => setEmail(event.target.value)} required maxLength={255} disabled={sending} />
      </label>}
      <label className="block space-y-1 text-sm font-medium">
        <span>{recipient ? "Reply" : "Message"}</span>
        <textarea className={inputClass} rows={3} value={body} onChange={(event) => setBody(event.target.value)} required maxLength={2000} disabled={sending} />
      </label>
      {error && <p role="alert" className="text-sm text-danger-light">{error}</p>}
      <Button type="submit" size="sm" disabled={sending || !body.trim()}>{sending ? "Sending…" : "Send message"}</Button>
    </form>
  );
}
