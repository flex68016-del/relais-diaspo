import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck } from 'lucide-react';
import { fetchNotifications, markAllNotificationsRead, markNotificationRead } from '../lib/api/notifications';
import { errorMessage, formatDateTime } from '../lib/utils';
import { Alert, Button, EmptyState, Spinner } from '../components/ui';

export default function NotificationsPage() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const query = useQuery({ queryKey: ['notifications'], queryFn: fetchNotifications });

  const markAll = useMutation({
    mutationFn: markAllNotificationsRead,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  });

  const open = async (id: number, link: string | null, read: boolean) => {
    if (!read) {
      try {
        await markNotificationRead(id);
        queryClient.invalidateQueries({ queryKey: ['notifications'] });
      } catch {
        // La navigation reste prioritaire même si le marquage échoue.
      }
    }
    if (link) navigate(link);
  };

  const items = query.data ?? [];
  const hasUnread = items.some((n) => !n.read);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-brand-700">Mon compte</p>
          <h1 className="font-display text-2xl font-extrabold text-ink-900">Notifications</h1>
          <p className="text-sm text-muted">
            Retrouvez vos mises à jour de demandes, de missions et de paiements.
          </p>
        </div>
        {hasUnread ? (
          <Button
            variant="secondary"
            className="min-h-10 px-3 text-xs"
            onClick={() => markAll.mutate()}
            disabled={markAll.isPending}
          >
            <CheckCheck className="h-4 w-4" aria-hidden />
            Tout marquer lu
          </Button>
        ) : null}
      </div>

      {query.isPending ? <Spinner /> : null}
      {query.isError ? <Alert>{errorMessage(query.error, 'Impossible de charger les notifications.')}</Alert> : null}

      {!query.isPending && items.length === 0 ? (
        <EmptyState
          title="Aucune notification"
          hint="Les nouvelles mises à jour apparaîtront ici."
        />
      ) : null}

      <ul className="flex flex-col gap-2" aria-label="Notifications">
        {items.map((n) => (
          <li key={n.id}>
            <button
              type="button"
              onClick={() => void open(n.id, n.link, n.read)}
              className={`flex w-full items-start gap-3 rounded-2xl border p-4 text-left transition-colors ${
                n.read ? 'border-line bg-white' : 'border-brand-300 bg-brand-50'
              }`}
            >
              <span
                className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${n.read ? 'bg-line' : 'bg-brand-700'}`}
                aria-hidden
              />
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2">
                  <Bell className="h-4 w-4 shrink-0 text-brand-700" aria-hidden />
                  <span className={`text-sm ${n.read ? 'font-medium text-ink-800' : 'font-bold text-ink-900'}`}>
                    {n.title}
                  </span>
                </span>
                {n.body ? <span className="mt-1 block text-sm text-muted">{n.body}</span> : null}
                <span className="mt-1 block text-xs text-muted">{formatDateTime(n.created_at)}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
