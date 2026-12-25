import { useState, useRef } from 'react';
import { Bot, Send, Mic, MicOff, Volume2, Square } from 'lucide-react';
import api from '../services/api';

const QUICK_QUESTIONS = [
  'Who is the top scorer?',
  'What is the current run rate?',
  'How many sixes have been hit?',
  'Who is the current bowler?',
];

export default function AskMatchAI({ matchId }) {
  const [question, setQuestion] = useState('');
  const [history, setHistory] = useState([
    {
      role: 'ai',
      text: 'Ask me anything grounded in live match stats — top scorer, run rate, wickets, boundaries, or current bowler.',
    },
  ]);
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const recognitionRef = useRef(null);

  const speakText = (text) => {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.onstart = () => setSpeaking(true);
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    window.speechSynthesis.speak(utterance);
  };

  const stopSpeaking = () => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeaking(false);
  };

  const askQuestion = async (qText) => {
    const trimmed = qText.trim();
    if (!trimmed || loading) return;

    setHistory((prev) => [...prev, { role: 'user', text: trimmed }]);
    setQuestion('');
    setLoading(true);

    try {
      const { data } = await api.post(`/matches/${matchId}/ask`, { question: trimmed });
      setHistory((prev) => [...prev, { role: 'ai', text: data.answer }]);
      speakText(data.answer);
    } catch (err) {
      const errText = err.response?.data?.error || 'Could not reach Match AI.';
      setHistory((prev) => [...prev, { role: 'ai', text: errText }]);
    } finally {
      setLoading(false);
    }
  };

  const toggleVoiceInput = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert('Voice recognition is not supported in this browser. Please type your question.');
      return;
    }

    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = 'en-IN';
    recognition.interimResults = false;
    recognitionRef.current = recognition;

    recognition.onstart = () => setListening(true);
    recognition.onend = () => setListening(false);
    recognition.onerror = () => setListening(false);
    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript;
      if (transcript) {
        setQuestion(transcript);
        askQuestion(transcript);
      }
    };

    recognition.start();
  };

  return (
    <div className="rounded-2xl bg-slate-900 border border-slate-800 flex flex-col h-[420px]">
      <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Bot className="w-4 h-4 text-indigo-400" />
          <h2 className="text-sm font-bold text-white">Ask the Match AI</h2>
        </div>
        {speaking && (
          <button
            onClick={stopSpeaking}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-rose-500/20 text-rose-300 text-[11px] font-bold cursor-pointer"
          >
            <Square className="w-3 h-3 fill-current" />
            Stop Voice
          </button>
        )}
      </div>

      {/* Quick Prompts */}
      <div className="px-3 py-2 border-b border-slate-800/80 flex gap-1.5 overflow-x-auto">
        {QUICK_QUESTIONS.map((q) => (
          <button
            key={q}
            onClick={() => askQuestion(q)}
            className="px-2.5 py-1 rounded-full bg-slate-950 hover:bg-slate-800 border border-slate-800 text-[11px] text-slate-300 whitespace-nowrap transition cursor-pointer"
          >
            {q}
          </button>
        ))}
      </div>

      {/* Conversation */}
      <div className="flex-1 overflow-y-auto p-4 space-y-2.5 text-xs">
        {history.map((item, idx) => (
          <div
            key={idx}
            className={`rounded-xl px-3.5 py-2.5 ${
              item.role === 'user'
                ? 'bg-indigo-600/20 border border-indigo-500/30 text-indigo-100 ml-8'
                : 'bg-slate-950 border border-slate-800 text-slate-200 mr-6'
            }`}
          >
            <div className="flex items-center justify-between mb-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                {item.role === 'user' ? 'You' : 'Match AI (Verified DB)'}
              </span>
              {item.role === 'ai' && (
                <button
                  onClick={() => speakText(item.text)}
                  aria-label="Read answer aloud"
                  className="text-slate-400 hover:text-emerald-400 cursor-pointer"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <p className="leading-relaxed">{item.text}</p>
          </div>
        ))}
        {loading && (
          <div className="text-xs text-slate-400 italic px-2">Checking live database stats...</div>
        )}
      </div>

      {/* Input + Voice Mic */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          askQuestion(question);
        }}
        className="p-3 border-t border-slate-800 flex gap-2"
      >
        <button
          type="button"
          onClick={toggleVoiceInput}
          aria-label={listening ? 'Stop listening' : 'Ask by voice'}
          className={`px-3 py-2 rounded-xl border transition cursor-pointer ${
            listening
              ? 'bg-rose-500/20 border-rose-500 text-rose-400 animate-pulse'
              : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
          }`}
        >
          {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
        </button>

        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Ask about score, top scorer, sixes..."
          aria-label="Ask the match question"
          className="flex-1 bg-slate-950 border border-slate-800 focus:border-indigo-500 rounded-xl px-3 py-2 text-xs text-white focus:outline-none"
        />

        <button
          type="submit"
          disabled={loading || !question.trim()}
          aria-label="Submit question"
          className="px-3.5 py-2 rounded-xl bg-indigo-500 hover:bg-indigo-400 disabled:opacity-50 text-white font-bold transition cursor-pointer"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
}
