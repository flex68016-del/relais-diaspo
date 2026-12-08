import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Lock, ShieldAlert } from 'lucide-react';
import { fetchMessages, sendMessage } from '../lib/api/missions';
import { useAuth } from '../lib/auth';
import { getEcho, MESSAGE_SENT_EVENT } from '../lib/echo';
import { errorMessage, formatDateTime } from '../lib/utils';
import type { ChatMessage } from '../types';
import { Alert, Button, Card, Spinner } from '../components/ui';

function MessageBubble({ msg, meId }: { msg: ChatMessage; meId?: number }) {
  const mine = msg.sender.id === meId;
  return (
    <li className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
      <div
        className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm ${
          mine ? 'bg-brand-700 text-white' : 'bg-white text-ink-900 ring-1 ring-line'
        }`}
      >
        {!mine ? <p className="mb-0.5 text-xs font-semibold text-brand-800">{msg.sender.pseudonym}</p> : null}
        <p className={msg.is_blocked ? 'italic opacity-80' : ''}>{msg.body_filtered}</p>
        {msg.is_blocked ? (
          <p className="mt-1 flex items-center gap-1 text-xs text-amber-700">
            <ShieldAlert className="h-3 w-3" aria-hidden /> Message bloqué par la modération
          </p>
        ) : null}
        <p className={`mt-1 text-[10px] ${mine ? 'text-brand-100' : 'text-muted/60'}`}>
          {formatDateTime(msg.created_at)}
        </p>
      </div>
    </li>
  );
}

export default function ChatPage() {
  const { id } = useParams();
  const missionId = Number(id);
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const [body, setBody] = useState('');
  const [sendError, setSendError] = useState<string | null>(null);
  const [sendWarning, setSendWarning] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [echoReady, setEchoReady] = useState(false);
  const listRef = useRef<HTMLUListElement>(null);

  // Temps réel via Reverb (canal privé mission.{id}) ; si Echo est indisponible
  // ou si la souscription échoue, on conserve le polling de secours.
  useEffect(() => {
    if (!Number.isFinite(missionId)) return;
    const echo = getEcho();
    if (!echo) return;

    const channel = echo.private(`mission.${missionId}`);

    channel.listen(MESSAGE_SENT_EVENT, () => {
      void queryClient.invalidateQueries({ queryKey: ['messages', missionId] });
    });
    channel.subscribed(() => setEchoReady(true));
    channel.error(() => setEchoReady(false));

    return () => {
      setEchoReady(false);
      echo.leave(`mission.${missionId}`);
    };
  }, [missionId, queryClient]);

  const query = useQuery({
    queryKey: ['messages', missionId],
    queryFn: () => fetchMessages(missionId),
    enabled: Number.isFinite(missionId),
    refetchInterval: echoReady ? false : 5_000,
  });

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [query.data?.length]);

  const send = async () => {
    const text = body.trim();
    if (!text) return;
    setSending(true);
    setSendError(null);
    setSendWarning(null);
    try {
      const res = await sendMessage(missionId, text);
      setBody('');
      setSendWarning(res.warning ?? null);
      void queryClient.invalidateQueries({ queryKey: ['messages', missionId] });
    } catch (err) {
      setSendError(errorMessage(err, 'Envoi impossible.'));
    } finally {
      setSending(false);
    }
  };

  const handleSend = (e: FormEvent) => {
    e.preventDefault();
    void send();
  };

  const messages = query.data ?? [];

  return (
    <div className="flex min-h-[70dvh] flex-col gap-4">
      <Link
        to="/messages"
        className="inline-flex w-fit items-center gap-1 text-sm font-bold text-brand-700 hover:underline"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden />
        Conversations
      </Link>
      <div>
        <p className="text-xs font-bold uppercase tracking-widest text-brand-700">Messagerie / Conversation</p>
        <h1 className="font-display text-2xl font-extrabold text-ink-900">Conversation liée à une mission</h1>
        <p className="text-sm text-muted">
          Les échanges se font uniquement dans la plateforme.
        </p>
      </div>

      {sendWarning ? <Alert tone="warning">{sendWarning}</Alert> : null}
      {query.isError ? <Alert>{errorMessage(query.error, 'Chargement de la conversation impossible.')}</Alert> : null}

      <Card className="flex-1 p-0">
        {query.isPending ? (
          <Spinner label="Chargement de la conversation…" />
        ) : (
          <ul
            ref={listRef}
            aria-label="Messages de la mission"
            className="flex max-h-[55dvh] min-h-48 flex-col gap-2 overflow-y-auto p-4"
          >
            {messages.length === 0 ? (
              <li className="py-8 text-center text-sm text-muted">
                Aucun message. Dites bonjour de façon courtoise !
              </li>
            ) : (
              messages.map((m) => <MessageBubble key={m.id} msg={m} meId={user?.id} />)
            )}
          </ul>
        )}
      </Card>

      {sendError ? <Alert>{sendError}</Alert> : null}

      <form onSubmit={handleSend} className="flex items-end gap-2">
        <div className="flex-1">
          <label htmlFor="chat-input" className="sr-only">
            Votre message
          </label>
          <textarea
            id="chat-input"
            value={body}
            onChange={(e) => setBody(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void send();
              }
            }}
            placeholder="Votre message…"
            maxLength={2000}
            rows={2}
            className="w-full rounded-xl border border-line bg-white px-3 py-2.5 text-base focus:border-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-700/30"
          />
        </div>
        <Button type="submit" disabled={sending || body.trim().length === 0} aria-label="Envoyer le message">
          {sending ? '…' : 'Envoyer'}
        </Button>
      </form>

      <div className="flex items-start gap-3 rounded-2xl border border-line bg-white p-4">
        <Lock className="mt-0.5 h-5 w-5 shrink-0 text-brand-700" aria-hidden />
        <p className="text-sm text-muted">
          <strong className="text-ink-900">Coordonnées protégées.</strong> Les adresses, numéros et
          e-mails personnels ne sont pas partagés. Une adresse de maison vide reste réservée à
          l’intervenant retenu.
        </p>
      </div>
    </div>
  );
}
