import { ChatChannel, ChatMessage } from '../types';
import { apiFetch, makeUser } from './vinaApi';

export const CHAT_CHANNELS: { id: ChatChannel; label: string }[] = [
  { id: 'general', label: 'Général' },
  { id: 'sprint', label: 'Sprint' },
  { id: 'tech', label: 'Tech' },
  { id: 'direction', label: 'Direction' },
];

/** Message renvoyé par GET /chat/history et diffusé par la WebSocket. */
export interface ApiChatMessage {
  id_chat: number;
  id_utilisateur: number;
  id_projet: number;
  message: string;
  channel: string;
  sender_name: string | null;
  sender_avatar: string | null;
  created_at: string | null;
}

export const mapChatMessage = (m: ApiChatMessage): ChatMessage => ({
  id: String(m.id_chat),
  sender: makeUser(m.id_utilisateur, m.sender_name ?? 'Inconnu', m.sender_avatar),
  text: m.message,
  timestamp: m.created_at ?? new Date().toISOString(),
  channel: CHAT_CHANNELS.some((c) => c.id === m.channel) ? (m.channel as ChatChannel) : 'general',
});

/** GET /chat/history/{project_id} : les 200 derniers messages, tous canaux confondus. */
export async function fetchChatHistory(projectId: string, limit = 200): Promise<ChatMessage[]> {
  const data = await apiFetch<ApiChatMessage[]>(`/chat/history/${projectId}?limit=${limit}`);
  return data.map(mapChatMessage);
}
