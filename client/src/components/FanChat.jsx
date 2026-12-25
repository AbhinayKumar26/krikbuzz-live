import { useState, useEffect, useRef } from 'react';
import { Send, MessageSquare, AlertTriangle } from 'lucide-react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import { useAuthStore } from '../store/useAuthStore';

export default function FanChat({ matchId, incomingMessage }) {
  const { user } = useAuthStore();
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);
  const bottomRef = useRef(null);

  useEffect(() => {
    api
      .get(`/matches/${matchId}/chat`)
      .then((res) => setMessages(res.data.messages || []))
      .catch(() => {});
  }, [matchId]);

  useEffect(() => {
    if (!incomingMessage) return;
    setMessages((prev) => {
      if (prev.some((m) => m._id === incomingMessage._id)) return prev;
      return [...prev, incomingMessage];
    });
  }, [incomingMessage]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = async (e) => {
    e.preventDefault();
    if (!text.trim() || !user) return;
    setSending(true);
    setErrorMsg(null);

    try {
      const { data } = await api.post(`/matches/${matchId}/chat`, { text: text.trim() });
      setText('');
      if (data.message) {
        setMessages((prev) =>
          prev.some((m) => m._id === data.message._id) ? prev : [...prev, data.message]
        );
      }
    } catch (err) {
      const status = err.response?.status;
      if (status === 422) {
        setErrorMsg(err.response?.data?.reason || 'Blocked by AI moderation.');
      } else if (status === 429) {
        setErrorMsg('Rate limit reached (max 5 messages per 10 seconds).');
      } else {
        setErrorMsg(err.response?.data?.error || 'Failed to send message');
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="rounded-2xl bg-slate-900 border border-slate-800 flex flex-col h-[420px]">
      <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <MessageSquare className="w-4 h-4 text-emerald-400" />
          <h2 className="text-sm font-bold text-white">Live Fan Chat</h2>
        </div>
        <span className="text-[11px] text-slate-400">AI Moderated</span>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-2.5 text-xs">
        {messages.length === 0 ? (
          <div className="h-full flex items-center justify-center text-slate-500">
            No messages yet. Start cheering for your team!
          </div>
        ) : (
          messages.map((m) => {
            const isMine = m.userId === user?.id;
            return (
              <div
                key={m._id}
                className={`rounded-xl px-3 py-2 border ${
                  isMine
                    ? 'bg-emerald-500/10 border-emerald-500/30 ml-6'
                    : 'bg-slate-950/70 border-slate-800 mr-6'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-0.5">
                  <span className="font-bold text-emerald-400">{m.username}</span>
                  <span className="text-[10px] text-slate-500">
                    {new Date(m.timestamp).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
                <p className="text-slate-200 break-words">{m.text}</p>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {/* Moderation / Rate Limit Alert */}
      {errorMsg && (
        <div
          role="alert"
          className="mx-3 mb-2 px-3 py-2 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-1.5"
        >
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Input */}
      <div className="p-3 border-t border-slate-800">
        {!user ? (
          <p className="text-center text-xs text-slate-400">
            <Link to="/login" className="text-emerald-400 font-bold hover:underline">
              Log in
            </Link>{' '}
            to join the live fan chat.
          </p>
        ) : (
          <form onSubmit={handleSend} className="flex gap-2">
            <input
              type="text"
              maxLength={300}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Say something about the match..."
              aria-label="Chat message"
              className="flex-1 bg-slate-950 border border-slate-800 focus:border-emerald-500 rounded-xl px-3 py-2 text-xs text-white focus:outline-none"
            />
            <button
              type="submit"
              disabled={sending || !text.trim()}
              aria-label="Send message"
              className="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-bold transition cursor-pointer"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
