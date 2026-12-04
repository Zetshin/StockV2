import { useEffect, useRef } from 'react';
import { API_BASE_URL, getAccessToken } from './apiClient';

export type LiveTopic = 'products' | 'users' | 'logs' | 'requests' | 'notifications';

type TopicListener = (topic: LiveTopic) => void;

const listeners = new Set<TopicListener>();
let source: EventSource | null = null;
let reconnectTimer: number | null = null;
let activeToken = '';

function clearReconnectTimer(): void {
  if (reconnectTimer !== null) {
    window.clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
}

export function disconnectRealtime(): void {
  clearReconnectTimer();
  activeToken = '';
  if (source) {
    source.close();
    source = null;
  }
}

export function connectRealtime(): void {
  if (typeof EventSource === 'undefined') return;
  const token = getAccessToken();
  if (!token) {
    disconnectRealtime();
    return;
  }

  if (source && activeToken === token && source.readyState !== EventSource.CLOSED) {
    return;
  }

  disconnectRealtime();
  activeToken = token;

  const url = `${API_BASE_URL}/events?token=${encodeURIComponent(token)}`;
  const es = new EventSource(url);
  source = es;

  es.addEventListener('change', (event) => {
    try {
      const parsed = JSON.parse(event.data) as { topic?: LiveTopic };
      if (!parsed?.topic) return;
      for (const listener of listeners) {
        listener(parsed.topic);
      }
    } catch {
      // Ignore malformed events
    }
  });

  es.onerror = () => {
    if (source !== es) return;
    es.close();
    source = null;
    clearReconnectTimer();
    const currentToken = getAccessToken();
    if (!currentToken) return;
    reconnectTimer = window.setTimeout(() => {
      reconnectTimer = null;
      if (getAccessToken()) {
        connectRealtime();
      }
    }, 3000);
  };
}

export function subscribeRealtime(listener: TopicListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useRealtimeSync(topics: readonly LiveTopic[], onRefresh: () => void): void {
  const refreshRef = useRef(onRefresh);
  refreshRef.current = onRefresh;

  const topicsKey = topics.join(',');

  useEffect(() => {
    const topicSet = new Set(topicsKey.split(',').filter(Boolean));
    let debounceTimer: number | null = null;

    const unsubscribe = subscribeRealtime((topic) => {
      if (!topicSet.has(topic)) return;
      if (debounceTimer !== null) {
        window.clearTimeout(debounceTimer);
      }
      debounceTimer = window.setTimeout(() => {
        debounceTimer = null;
        refreshRef.current();
      }, 150);
    });

    return () => {
      unsubscribe();
      if (debounceTimer !== null) {
        window.clearTimeout(debounceTimer);
      }
    };
  }, [topicsKey]);
}
