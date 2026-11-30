import React, { useState } from 'react';
import { MessageSquare, Send, ShieldAlert } from 'lucide-react';
import { api } from '../lib/api';
import { UI_TRANSLATIONS } from '../shared/i18n';
import type { AssistantResponse, LanguageCode } from '../shared/types';

interface MultilingualAssistantProps {
  token: string;
  language: LanguageCode;
  patientId?: number;
}

const SAMPLE_PROMPTS: Record<LanguageCode, string[]> = {
  en: [
    'How do I measure blood pressure accurately?',
    'When is my next appointment?',
    'Why do regular follow-ups matter?',
  ],
  hi: [
    'ब्लड प्रेशर सही तरीके से कैसे मापें?',
    'मेरी अगली अपॉइंटमेंट कब है?',
    'नियमित फॉलो-अप क्यों ज़रूरी हैं?',
  ],
  te: [
    'రక్తపోటు (BP) సరిగ్గా ఎలా కొలవాలి?',
    'నా తదుపరి అపాయింట్‌మెంట్ ఎప్పుడు ఉంది?',
    'క్రమమైన ఫాలో-అప్ ఎందుకు అవసరం?',
  ],
};

export const MultilingualAssistant: React.FC<MultilingualAssistantProps> = ({
  token,
  language,
  patientId,
}) => {
  const t = UI_TRANSLATIONS[language];
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [response, setResponse] = useState<AssistantResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const askQuestion = async (text: string) => {
    if (!text.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.askAssistant(token, {
        query: text.trim(),
        language,
        patientId,
      });
      setResponse(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach assistant.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    askQuestion(query);
  };

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
      <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
        <div>
          <div className="flex items-center gap-2">
            <MessageSquare className="h-4 w-4 text-teal-700" aria-hidden="true" />
            <h3 className="text-base font-semibold text-slate-900">{t.healthAssistantTitle}</h3>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Reviewed preventive care education in English, हिन्दी, and తెలుగు. No prescriptions or diagnosis.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {SAMPLE_PROMPTS[language].map((prompt) => (
          <button
            key={prompt}
            type="button"
            onClick={() => {
              setQuery(prompt);
              askQuestion(prompt);
            }}
            className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-left text-xs font-medium text-slate-700 transition-colors hover:border-teal-300 hover:bg-teal-50 hover:text-teal-900"
          >
            {prompt}
          </button>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="flex gap-2">
        <label htmlFor="assistant-query-input" className="sr-only">
          {t.assistantPlaceholder}
        </label>
        <input
          id="assistant-query-input"
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t.assistantPlaceholder}
          className="flex-1 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
        />
        <button
          type="submit"
          disabled={loading || !query.trim()}
          className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-teal-800 disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          <Send className="h-3.5 w-3.5" aria-hidden="true" />
          {loading ? 'Sending...' : t.askAssistant}
        </button>
      </form>

      {error && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
          {error}
        </div>
      )}

      {response && (
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-2.5">
          <p className="text-sm leading-relaxed text-slate-800">{response.answer}</p>
          <div
            className={`flex items-start gap-2 rounded-md border px-3 py-2 text-xs ${
              response.guardrailTriggered
                ? 'border-amber-200 bg-amber-50 text-amber-900'
                : 'border-slate-200 bg-white text-slate-600'
            }`}
          >
            <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{response.safetyNotice}</span>
          </div>
        </div>
      )}
    </section>
  );
};
