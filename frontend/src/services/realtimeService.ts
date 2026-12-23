import { useEffect, useRef } from 'react';
import { API_BASE_URL, getAccessToken } from './apiClient';

export type LiveTopic = 'products' | 'users' | 'logs' | 'requests' | 'notifications';

export interface SessionRevokedPayload {
  reason?: string;
  message?: string;
}

type TopicListener = (topic: LiveTopic) => void;
type SessionRevokedListener = (payload: SessionRevokedPayload) => void;
type RealtimeAuthChecker = (token: string) => Promise<boolean>;

const listeners = new Set<TopicListener>();
let sessionRevokedListener: SessionRevokedListener | null = null;
let realtimeAuthChecker: RealtimeAuthChecker | null = null;
let source: EventSource | null = null;
let reconnectTimer: number | null = null;
let activeToken = '';

export function registerSessionRevokedHandler(listener: SessionRevokedListener | null): void {
  sessionRevokedListener = listener;
}

export function registerRealtimeAuthCheck(checker: RealtimeAuthChecker | null): void {
  realtimeAuthChecker = checker;
}

function clearReconnectTimer(): void {
  if (reconnectTimer !== null) {
    window.clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
}

function scheduleReconnect(expectedToken: string): void {
  clearReconnectTimer();
  reconnectTimer = window.setTimeout(() => {
    reconnectTimer = null;
    if (getAccessToken() === expectedToken && !source) {
      connectRealtime();
    }
  }, 3000);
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
    if (source !== es) return;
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

  es.addEventListener('session_revoked', (event) => {
    if (source !== es) return;
    let payload: SessionRevokedPayload = {};
    try {
      const parsed = JSON.parse(event.data) as SessionRevokedPayload;
      if (parsed && typeof parsed === 'object') {
        payload = parsed;
      }
    } catch {
      // Fall back to default notice
    }
    disconnectRealtime();
    sessionRevokedListener?.(payload);
  });

  es.onerror = () => {
    if (source !== es) return;
    const failedToken = activeToken;
    es.close();
    source = null;
    clearReconnectTimer();
    const currentToken = getAccessToken();
    if (!currentToken || currentToken !== failedToken) return;

    if (!realtimeAuthChecker) {
      scheduleReconnect(failedToken);
      return;
    }

    void realtimeAuthChecker(failedToken).then((shouldRetry) => {
      if (!shouldRetry) return;
      if (getAccessToken() === failedToken && !source) {
        scheduleReconnect(failedToken);
      }
    });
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
