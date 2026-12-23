import React, { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Send, Volume2, X, CheckCircle2, Loader2, RefreshCw } from 'lucide-react';
import type { CustomerChatMessage, CustomerOrder, PhoneModelSpec } from '../game/types';

interface CustomerDialogProps {
  order: CustomerOrder;
  phoneSpec: PhoneModelSpec;
  messages: CustomerChatMessage[];
  aiBusy: boolean;
  isSpeaking: boolean;
  awaitingHandover: boolean;
  onClose: () => void;
  onSendMessage: (text: string) => void;
  onAcceptPhone: () => void;
  onSpeakText: (text: string) => void;
  onSwitchCustomer?: () => void;
}

const QUICK_REPLIES = [
  'Assalomu alaykum! Qanday muammo bo‘ldi?',
  'Suvga tushmaganmi yoki yiqilmadimi?',
  'Qachondan beri shunday ishlayapti?',
  'Tushunarli, hozir diagnostika qilib ko‘raman.',
];

export const CustomerDialog: React.FC<CustomerDialogProps> = ({
  order,
  phoneSpec,
  messages,
  aiBusy,
  isSpeaking,
  awaitingHandover,
  onClose,
  onSendMessage,
  onAcceptPhone,
  onSpeakText,
  onSwitchCustomer,
}) => {
  const [input, setInput] = useState('');
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const mediaRecRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, aiBusy]);

  const blobToBase64 = (blob: Blob): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const res = String(reader.result || '');
        const b64 = res.includes(',') ? res.split(',')[1] : res;
        resolve(b64);
      };
      reader.onerror = () => reject(new Error('Audio o‘qib bo‘lmadi'));
      reader.readAsDataURL(blob);
    });

  const startRecording = async () => {
    setMicError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      chunksRef.current = [];
      rec.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      rec.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: rec.mimeType || 'audio/webm' });
        if (blob.size < 400) return;
        setTranscribing(true);
        try {
          const audioBase64 = await blobToBase64(blob);
          const resp = await fetch('/api/customer/transcribe', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ audioBase64, mimeType: blob.type || 'audio/webm' }),
          });
          const data = await resp.json();
          if (!resp.ok) {
            setMicError(data.error || 'Ovozni matnga aylantirib bo‘lmadi.');
          } else if (data.text && data.text.trim()) {
            onSendMessage(data.text.trim());
          } else {
            setMicError('Ovoz eshitilmadi, yana urinib ko‘ring.');
          }
        } catch {
          setMicError('Server bilan bog‘lanishda xatolik.');
        } finally {
          setTranscribing(false);
        }
      };
      rec.start();
      mediaRecRef.current = rec;
      setRecording(true);
    } catch {
      setMicError('Mikrofonga ruxsat berilmadi. Brauzer sozlamalaridan ruxsat bering yoki yozib yuboring.');
    }
  };

  const stopRecording = () => {
    if (mediaRecRef.current && recording) {
      mediaRecRef.current.stop();
      setRecording(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || aiBusy) return;
    onSendMessage(input.trim());
    setInput('');
  };

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-20 z-30 flex justify-center px-3">
      <div className="pointer-events-auto w-full max-w-2xl bg-[#11161f]/96 border border-slate-600/90 rounded-lg shadow-2xl overflow-hidden flex flex-col max-h-[58vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-700/80 bg-[#171d29]">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
              <span>{order.customerName}</span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span className="text-amber-400 text-xs font-medium">{phoneSpec.name}</span>
              {isSpeaking && (
                <span className="inline-flex items-center gap-1 text-[11px] text-sky-300 font-normal">
                  <Volume2 className="w-3.5 h-3.5" /> Gapirmoqda...
                </span>
              )}
            </div>
            <div className="text-[11px] text-slate-400">
              Mikrofon orqali o‘zbekcha gapiring — mijoz AI bilan eshitib javob beradi
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {awaitingHandover && onSwitchCustomer && (
              <button
                onClick={onSwitchCustomer}
                title="Boshqa mijozni chaqirish"
                className="flex items-center gap-1 px-2.5 py-1.5 bg-[#212938] hover:bg-[#2b3548] border border-slate-600 text-slate-200 text-xs font-medium rounded whitespace-nowrap"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Boshqa mijoz</span>
              </button>
            )}
            {awaitingHandover && (
              <button
                onClick={onAcceptPhone}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-[#11151b] text-xs font-semibold rounded whitespace-nowrap"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                {phoneSpec.deviceType === 'laptop' ? 'Noutbukni qabul qilish' : 'Telefonni qabul qilish'}
              </button>
            )}
            <button
              onClick={onClose}
              className="w-8 h-8 flex items-center justify-center rounded bg-[#212938] hover:bg-[#2b3548] text-slate-300"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Messages */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto workshop-scroll p-3 space-y-2.5">
          {messages.map((m) => (
            <div
              key={m.id}
              className={`flex ${m.role === 'player' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[85%] px-3 py-2 rounded-md text-xs leading-relaxed ${
                  m.role === 'player'
                    ? 'bg-amber-500/20 border border-amber-500/40 text-amber-100'
                    : 'bg-[#1a2230] border border-slate-700 text-slate-100'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-0.5 text-[10px] font-mono text-slate-400">
                  <span>{m.role === 'player' ? 'Siz (Usta)' : order.customerName}</span>
                  {m.role === 'customer' && (
                    <button
                      onClick={() => onSpeakText(m.text)}
                      title="Ovozli eshitish"
                      className="text-sky-400 hover:text-sky-300"
                    >
                      <Volume2 className="w-3 h-3" />
                    </button>
                  )}
                </div>
                {m.text}
              </div>
            </div>
          ))}
          {(aiBusy || transcribing) && (
            <div className="flex items-center gap-2 text-xs text-slate-400 px-1">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-400" />
              <span>{transcribing ? 'Ovoz tinglanmoqda...' : 'Mijoz javob bermoqda...'}</span>
            </div>
          )}
          {micError && (
            <div className="text-[11px] text-rose-300 bg-rose-950/50 border border-rose-700/50 rounded px-2.5 py-1.5">
              {micError}
            </div>
          )}
        </div>

        {/* Quick replies */}
        <div className="px-3 pb-2 flex items-center gap-1.5 overflow-x-auto workshop-scroll">
          {QUICK_REPLIES.map((qr) => (
            <button
              key={qr}
              disabled={aiBusy}
              onClick={() => onSendMessage(qr)}
              className="px-2.5 py-1 bg-[#18202c] hover:bg-[#222c3c] border border-slate-700 text-[11px] text-slate-300 rounded whitespace-nowrap shrink-0"
            >
              {qr}
            </button>
          ))}
        </div>

        {/* Input & Microphone Controls */}
        <form onSubmit={handleSubmit} className="flex items-center gap-2 p-2.5 border-t border-slate-700/80 bg-[#141a24]">
          <button
            type="button"
            disabled={transcribing || aiBusy}
            onClick={recording ? stopRecording : startRecording}
            title={recording ? 'Yozishni to‘xtatish' : 'Mikrofon bilan o‘zbekcha gapiring'}
            className={`flex items-center gap-1.5 px-3 py-2 min-h-[42px] rounded text-xs font-semibold transition-colors shrink-0 ${
              recording
                ? 'bg-rose-600 hover:bg-rose-500 text-white'
                : 'bg-sky-600 hover:bg-sky-500 text-white disabled:opacity-45'
            }`}
          >
            {recording ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            <span>{recording ? 'To‘xtatish' : 'Gapirish'}</span>
          </button>

          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Yoki o‘zbekcha yozing..."
            className="flex-1 min-w-0 px-3 py-2 min-h-[42px] bg-[#0e1218] border border-slate-700 rounded text-xs text-slate-100 placeholder:text-slate-500"
          />

          <button
            type="submit"
            disabled={!input.trim() || aiBusy}
            className="flex items-center justify-center w-10 h-10 bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-[#11151b] rounded shrink-0"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
};
