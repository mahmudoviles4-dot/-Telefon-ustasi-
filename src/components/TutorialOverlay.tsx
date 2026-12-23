import React, { useState } from 'react';
import { X, ChevronLeft, ChevronRight, CheckCircle2 } from 'lucide-react';

interface TutorialOverlayProps {
  onClose: () => void;
  onStartFirstRepair: () => void;
}

const STEPS = [
  {
    title: '1. Mijoz bilan muloqot (AI va Mikrofon)',
    body: 'Yangi buyurtmada mijoz do‘konga kirib, qo‘lida telefon bilan stoldagi ustaga salom beradi. "Gapirish" tugmasini bosib mikrofonda o‘zbekcha savol bering — mijoz eshitib AI yordamida javob beradi. Keyin "Telefonni qabul qilish" tugmasini bosing.',
    tip: 'Maslahat: "Suvga tushmaganmi?" yoki "Qachon yiqildi?" deb so‘rash nosozlikni tezroq topishga yordam beradi.',
  },
  {
    title: '2. Diagnostika va telefonni o‘chirish',
    body: 'Yuqori paneldagi "Diagnostika" tugmasi orqali quvvat, displey, batareya, zaryad oqimi, dinamik, mikrofon, kamera, tugmalar va sensor oynasini sinang. Topgan nosozliklarni "Tashxis varaqasi"da belgilang — buning uchun qo‘shimcha bonus pul olasiz!',
    tip: 'Telefonni ochishdan oldin yon tugma yoki yuqori "ON/OFF" tugmasi bilan o‘chirib qo‘ying.',
  },
  {
    title: '3. SIM lotok va tashqi vintlarni yechish',
    body: 'Pinset (2) bilan chap chetdagi SIM karta lotogini chiqaring. So‘ng Otvyortka (3) bilan telefonning pastki qismidagi 2 ta P2 vintni bosing — ular aylanib ESD gilamchadagi magnit uyachalarga (S1–S8) tushadi.',
    tip: 'Klaviatura tezkor tugmalari: 1 dan 0 gacha va A — asboblarni darhol almashtirish uchun.',
  },
  {
    title: '4. Issiq havo (Fen) bilan yelimni yumshatish',
    body: 'Fen (4) asbobini tanlang va ekran chetiga bosib turing (yoki "Isitish" tugmasini bosing). Yelim harorati 70–95°C oralig‘iga yetganda u yumshaydi. 135°C dan oshirib yubormaslikka harakat qiling!',
    tip: 'Yelim qiziganda ramka atrofida iliq sarg‘ish yorug‘lik paydo bo‘ladi.',
  },
  {
    title: '5. So‘rg‘ich va Mediator bilan ochish',
    body: 'So‘rg‘ich (5) ni bosib oynani biroz ko‘taring. Keyin Mediator (6) bilan ekran chetini bosib yelimni kesing — displey kitob kabi o‘ng tarafga ochiladi.',
    tip: 'Telefonni aylantirish uchun sichqoncha bilan sudrang (telefonda barmoq bilan) va yaqinlashtiring.',
  },
  {
    title: '6. EMI qopqoq va shleyflarni uzish',
    body: 'Otvyortka (3) bilan ichki EMI qopqoqdagi 4 ta vintni yeching. Pinset (2) bilan qopqoqni oling. Avval Batareya shleyfini, keyin Ekran shleyfini Mediator (6) yoki Pinset bilan ehtiyotkorlik bilan uzing.',
    tip: 'Shleyflarni uzib bo‘lgach, Qo‘l (1) bilan ekranni olib o‘ngdagi "EKRAN VA QISMLAR" joyiga qo‘ying.',
  },
  {
    title: '7. Qism almashtirish, tozalash va payka',
    body: 'Suv korroziyasi yoki eski yelim bo‘lsa Cho‘tka va Spirt (7) bilan tozalang. Singan yoki sovuq payka nuqtalarini Mikroskop (0) da tekshirib, Payalnik (8) bilan qayta payka qiling. Multimetr (9) bilan kuchlanishni o‘lchang.',
    tip: 'Buzilgan qismni (batareya, kamera, port, dinamik) olib, "Qismlar" bo‘limidan yangisini o‘rnating.',
  },
  {
    title: '8. Yangi yelim, yig‘ish va topshirish',
    body: 'Yelim Lentasi (A) bilan ramkaga yangi suv o‘tkazmaydigan yelim torting. Shleyflarni ulang, EMI qopqoq va barcha 8 vintni joyiga qaytaring, displey va SIM lotokni joylashtiring. Telefonni yoqib test qiling va "Topshirish" tugmasini bosing!',
    tip: 'Toza va to‘liq yig‘ilgan telefon uchun maksimal pul va 5 yulduzli mijoz bahosini olasiz!',
  },
];

export const TutorialOverlay: React.FC<TutorialOverlayProps> = ({ onClose, onStartFirstRepair }) => {
  const [step, setStep] = useState(0);
  const current = STEPS[step];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-xl bg-[#121720] border border-slate-700 rounded-lg shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-slate-100">O‘quv qo‘llanma (Tutorial)</h2>
            <p className="text-xs font-mono text-amber-400 tabular-nums mt-0.5">
              Qadam {step + 1} / {STEPS.length}
            </p>
          </div>
          <button
            onClick={onClose}
            className="w-9 h-9 flex items-center justify-center rounded bg-[#1b2230] hover:bg-[#263042] text-slate-300"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="h-1.5 w-full bg-slate-800 rounded overflow-hidden">
            <div
              className="h-full bg-amber-500 transition-all duration-200"
              style={{ width: `${((step + 1) / STEPS.length) * 100}%` }}
            />
          </div>

          <h3 className="text-lg font-semibold text-slate-100">{current.title}</h3>
          <p className="text-sm text-slate-300 leading-relaxed">{current.body}</p>
          <div className="p-3 bg-[#182130] border border-sky-700/40 rounded text-xs text-sky-200">
            {current.tip}
          </div>
        </div>

        <div className="flex items-center justify-between px-5 py-3.5 border-t border-slate-800 bg-[#0f131b]">
          <button
            disabled={step === 0}
            onClick={() => setStep((s) => Math.max(0, s - 1))}
            className="flex items-center gap-1 px-3 py-2 text-xs font-medium text-slate-300 hover:text-white disabled:opacity-35"
          >
            <ChevronLeft className="w-4 h-4" />
            Oldingi
          </button>

          {step < STEPS.length - 1 ? (
            <button
              onClick={() => setStep((s) => s + 1)}
              className="flex items-center gap-1 px-4 py-2 bg-amber-500 hover:bg-amber-400 text-[#11151b] text-xs font-semibold rounded"
            >
              Keyingi
              <ChevronRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              onClick={onStartFirstRepair}
              className="flex items-center gap-1.5 px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-[#0c1410] text-xs font-semibold rounded"
            >
              <CheckCircle2 className="w-4 h-4" />
              Ta’mirlashni boshlash!
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
