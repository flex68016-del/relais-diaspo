import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Mic, MicOff, Phone, PhoneOff } from 'lucide-react';
import { Room, RoomEvent } from 'livekit-client';
import { fetchCallToken } from '../lib/api/missions';
import { errorMessage } from '../lib/utils';
import { Alert, Button, Card, Spinner } from '../components/ui';

type CallState = 'idle' | 'joining' | 'connected' | 'error';

export default function CallPage() {
  const { id } = useParams();
  const missionId = Number(id);
  const roomRef = useRef<Room | null>(null);

  const [state, setState] = useState<CallState>('idle');
  const [error, setError] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);
  const [participants, setParticipants] = useState<string[]>([]);

  const cleanup = () => {
    const room = roomRef.current;
    roomRef.current = null;
    if (room) {
      room.removeAllListeners();
      void room.disconnect();
    }
  };

  useEffect(() => cleanup, []);

  const join = async () => {
    setError(null);
    setState('joining');
    try {
      const call = await fetchCallToken(missionId);
      const room = new Room({ adaptiveStream: true, dynacast: true });
      roomRef.current = room;

      room
        .on(RoomEvent.ParticipantConnected, () => refreshParticipants(room))
        .on(RoomEvent.ParticipantDisconnected, () => refreshParticipants(room))
        .on(RoomEvent.Disconnected, () => {
          setState('idle');
          setParticipants([]);
        });

      await room.connect(call.livekit_url, call.token);
      await room.localParticipant.setMicrophoneEnabled(true);
      refreshParticipants(room);
      setMuted(false);
      setState('connected');
    } catch (err) {
      cleanup();
      setState('error');
      setError(errorMessage(err, 'Impossible de rejoindre l\'appel. Le service d\'appel est peut-être indisponible.'));
    }
  };

  const refreshParticipants = (room: Room) => {
    setParticipants(
      [room.localParticipant, ...Array.from(room.remoteParticipants.values()).map((p) => p)]
        .filter(Boolean)
        .map((p) => p!.name || p!.identity),
    );
  };

  const toggleMute = async () => {
    const room = roomRef.current;
    if (!room) return;
    const next = !muted;
    await room.localParticipant.setMicrophoneEnabled(!next);
    setMuted(next);
  };

  const leave = () => {
    cleanup();
    setState('idle');
    setParticipants([]);
    setMuted(false);
  };

  return (
    <div className="flex min-h-[70dvh] flex-col gap-4">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Appel audio</h1>
        <p className="text-sm text-slate-600">
          Appel vocal sécurisé entre vous et votre interlocuteur, sous pseudonyme.
        </p>
      </div>

      <Card className="flex flex-1 flex-col items-center justify-center gap-4 py-10 text-center">
        {state === 'joining' ? <Spinner label="Connexion à l'appel…" /> : null}

        {state === 'idle' || state === 'error' ? (
          <>
            <Phone className="h-12 w-12 text-teal-700" aria-hidden />
            <p className="text-sm text-slate-600">
              L'appel est un appel vocal temps réel. Votre identité reste pseudonymisée.
            </p>
            {state === 'error' && error ? <Alert>{error}</Alert> : null}
            <Button onClick={() => void join()} className="min-h-12 px-6">
              <Phone className="h-5 w-5" aria-hidden /> Démarrer l'appel
            </Button>
          </>
        ) : null}

        {state === 'connected' ? (
          <>
            <div className="flex h-20 w-20 items-center justify-center rounded-full bg-teal-100">
              <Phone className="h-10 w-10 animate-pulse text-teal-700" aria-hidden />
            </div>
            <p className="font-semibold text-slate-900">Appel en cours</p>
            <ul className="text-sm text-slate-600" aria-label="Participants">
              {participants.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
            <div className="flex gap-3">
              <Button variant="secondary" onClick={() => void toggleMute()} aria-pressed={muted}>
                {muted ? <MicOff className="h-5 w-5" aria-hidden /> : <Mic className="h-5 w-5" aria-hidden />}
                {muted ? 'Réactiver le micro' : 'Couper le micro'}
              </Button>
              <Button variant="danger" onClick={leave}>
                <PhoneOff className="h-5 w-5" aria-hidden /> Raccrocher
              </Button>
            </div>
          </>
        ) : null}
      </Card>

      <Link to={`/missions/${missionId}`}>
        <Button variant="ghost" className="w-full">Retour à la mission</Button>
      </Link>
    </div>
  );
}
