import { useCallback, useEffect, useRef, useState } from 'react';
import { ChatChannel, ChatMessage } from '../types';
import { WS_BASE, getToken } from '../services/vinaApi';
import { ApiChatMessage, fetchChatHistory, mapChatMessage } from '../services/chat';

export type ChatStatus = 'connecting' | 'open' | 'reconnecting' | 'denied';

/**
 * Chat temps réel d'un projet : historique (GET /chat/history) + WebSocket /chat/ws/{projet}?token=JWT.
 * Reconnexion automatique (1 s, 2 s, 4 s... jusqu'à 15 s) ; à chaque reconnexion l'historique est
 * rechargé pour récupérer les messages manqués. Un refus d'accès (code 1008) arrête les tentatives.
 */
export function useProjectChat(projectId: string) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [status, setStatus] = useState<ChatStatus>('connecting');
  const [error, setError] = useState<string | null>(null);
  const socketRef = useRef<WebSocket | null>(null);

  // Fusionne sans doublon (même id) et garde l'ordre chronologique
  const merge = useCallback((incoming: ChatMessage[]) => {
    setMessages((previous) => {
      const byId = new Map<string, ChatMessage>(previous.map((m) => [m.id, m]));
      incoming.forEach((m) => byId.set(m.id, m));
      return Array.from(byId.values()).sort((a, b) => Number(a.id) - Number(b.id));
    });
  }, []);

  useEffect(() => {
    let cancelled = false;
    let retry = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;

    setMessages([]);
    setStatus('connecting');
    setError(null);

    const loadHistory = () =>
      fetchChatHistory(projectId)
        .then((history) => {
          if (!cancelled) merge(history);
        })
        .catch((err) => {
          if (!cancelled) setError(err instanceof Error ? err.message : 'Historique indisponible.');
        });

    const connect = () => {
      if (cancelled) return;
      const token = getToken();
      if (!token) {
        setStatus('denied');
        setError('Session expirée : reconnectez-vous.');
        return;
      }

      const socket = new WebSocket(`${WS_BASE}/chat/ws/${projectId}?token=${encodeURIComponent(token)}`);
      socketRef.current = socket;

      socket.onopen = () => {
        if (cancelled) return;
        retry = 0;
        setStatus('open');
        setError(null);
        loadHistory(); // rattrape les messages envoyés pendant une éventuelle coupure
      };

      socket.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data) as ApiChatMessage & { type?: string; detail?: string };
          if (data.type === 'error') {
            setError(data.detail ?? 'Erreur du chat.');
          } else if (data.id_chat !== undefined) {
            merge([mapChatMessage(data)]);
          }
        } catch {
          /* message illisible : ignoré */
        }
      };

      socket.onclose = (event) => {
        if (cancelled) return;
        socketRef.current = null;
        if (event.code === 1008) {
          setStatus('denied'); // accès refusé : inutile de réessayer
          return;
        }
        setStatus('reconnecting');
        const delay = Math.min(15000, 1000 * 2 ** retry);
        retry += 1;
        timer = setTimeout(connect, delay);
      };

      socket.onerror = () => socket.close();
    };

    loadHistory();
    connect();

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
      socketRef.current?.close();
      socketRef.current = null;
    };
  }, [projectId, merge]);

  /** Envoie un message ; renvoie false si la connexion n'est pas ouverte. */
  const send = useCallback((text: string, channel: ChatChannel): boolean => {
    const socket = socketRef.current;
    if (!socket || socket.readyState !== WebSocket.OPEN) return false;
    socket.send(JSON.stringify({ message: text, channel }));
    return true;
  }, []);

  return { messages, status, error, send };
}
