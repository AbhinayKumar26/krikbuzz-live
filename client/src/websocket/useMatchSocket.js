import { useEffect, useRef, useState, useCallback } from 'react';
import api from '../services/api';

const WS_BASE = import.meta.env.VITE_WS_URL || 'ws://localhost:5000/ws';

export function useMatchSocket(matchId, handlers) {
  const [status, setStatus] = useState(navigator.onLine ? 'connecting' : 'offline');
  const lastSeqRef = useRef(0);
  const wsRef = useRef(null);
  const retryCountRef = useRef(0);
  const reconnectTimerRef = useRef(null);
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;

  const setLastSeq = useCallback((seq) => {
    if (typeof seq === 'number' && seq > lastSeqRef.current) {
      lastSeqRef.current = seq;
    }
  }, []);

  const fetchMissedBallsViaRest = useCallback(
    async (sinceSeq) => {
      try {
        const { data } = await api.get(`/matches/${matchId}/balls?since=${sinceSeq}`);
        if (Array.isArray(data.balls)) {
          for (const ball of data.balls) {
            if (ball.seq > lastSeqRef.current) {
              lastSeqRef.current = ball.seq;
              handlersRef.current?.onBall?.({ ...ball, type: 'ball' });
            }
          }
        }
      } catch (err) {
        console.warn('[REST-RECOVERY] Failed:', err.message);
      }
    },
    [matchId]
  );

  const connect = useCallback(() => {
    if (!navigator.onLine) {
      setStatus('offline');
      return;
    }

    if (wsRef.current && wsRef.current.readyState <= 1) {
      wsRef.current.close();
    }

    setStatus(retryCountRef.current > 0 ? 'reconnecting' : 'connecting');

    const since = lastSeqRef.current;
    const wsUrl = `${WS_BASE}?matchId=${encodeURIComponent(matchId)}&since=${since}`;
    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => {
      setStatus('live');
      retryCountRef.current = 0;
    };

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);

        if (data.type === 'ball') {
          // Ignore duplicates
          if (data.seq <= lastSeqRef.current) return;

          // Detect sequence gap (if not first ball) and recover via REST
          if (lastSeqRef.current > 0 && data.seq > lastSeqRef.current + 1) {
            fetchMissedBallsViaRest(lastSeqRef.current);
          }

          lastSeqRef.current = data.seq;
          handlersRef.current?.onBall?.(data);
        } else if (data.type === 'commentary') {
          handlersRef.current?.onCommentary?.(data);
        } else if (data.type === 'chat') {
          handlersRef.current?.onChat?.(data.message);
        } else if (data.type === 'prediction_scored') {
          handlersRef.current?.onPredictionScored?.(data);
        } else if (data.type === 'innings_summary') {
          handlersRef.current?.onInningsSummary?.(data.summary);
        }
      } catch (err) {
        console.error('[WS] Parse error:', err);
      }
    };

    ws.onclose = () => {
      if (!navigator.onLine) {
        setStatus('offline');
        return;
      }
      setStatus('reconnecting');
      const delay = Math.min(1000 * 2 ** retryCountRef.current, 10000);
      retryCountRef.current += 1;
      reconnectTimerRef.current = setTimeout(connect, delay);
    };

    ws.onerror = () => {
      ws.close();
    };
  }, [matchId, fetchMissedBallsViaRest]);

  useEffect(() => {
    connect();

    const handleOnline = () => {
      retryCountRef.current = 0;
      connect();
    };
    const handleOffline = () => {
      setStatus('offline');
      if (wsRef.current) wsRef.current.close();
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
      if (wsRef.current) wsRef.current.close();
    };
  }, [connect]);

  return { status, setLastSeq };
}
