import React from 'react';
import { Compass, Info } from 'lucide-react';
import {
  RUQYAH_ETIQUETTES,
  getRuqyahEtiquetteDesc,
  getRuqyahEtiquetteTitle,
} from '../../data/ruqyahData';
import { formatLocalizedDigits, useLanguage } from '../../utils/i18n';

export const RuqyahEtiquetteView: React.FC = () => {
  const { lang, isEnglish } = useLanguage();

  return (
    <div
      id="ruqyah-panel-etiquette"
      role="tabpanel"
      aria-labelledby="ruqyah-tab-etiquette"
      className="space-y-4"
    >
      <div className="p-4 rounded-2xl bg-[#FBF7EE] dark:bg-slate-900 border border-[#8A6418]/25 dark:border-slate-800">
        <h3 className="font-bold text-[#1B1A17] dark:text-white text-sm mb-1 flex items-center gap-2">
          <Compass className="w-4 h-4 text-[#8A6418] dark:text-[#D9B45A]" />
          <span>{isEnglish ? 'Conditions & Etiquette of Authentic Ruqyah' : 'شروط وآداب الرقية الشرعية الصحيحة'}</span>
        </h3>
        <p className="text-xs text-[#5C5549] dark:text-slate-400">
          {isEnglish
            ? 'Scholars agree that Ruqyah is sound and beneficial when it fulfills the following prophetic conditions:'
            : 'أجمع أهل العلم على أن الرقية تكون مشروعة ونافعة إذا تحققت فيها الشروط النبوية التالية:'}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {RUQYAH_ETIQUETTES.map((eti) => (
          <div
            key={eti.id}
            className="p-5 rounded-2xl bg-[#FBF7EE] dark:bg-slate-900/90 border border-[#8A6418]/25 dark:border-slate-800 flex items-start gap-3.5 hover:border-[#8A6418]/45 dark:hover:border-slate-700 transition-colors shadow-md"
          >
            <div className="w-9 h-9 rounded-xl bg-[#D9B45A]/15 border border-[#8A6418]/30 dark:border-[#D9B45A]/30 flex items-center justify-center text-[#8A6418] dark:text-[#D9B45A] shrink-0 font-bold text-sm tabular-nums">
              {formatLocalizedDigits(eti.id, lang)}
            </div>
            <div className="space-y-1">
              <h4 className="font-bold text-[#1B1A17] dark:text-white text-sm">
                {getRuqyahEtiquetteTitle(eti, lang)}
              </h4>
              <p className="text-xs text-[#5C5549] dark:text-slate-300 leading-relaxed">
                {getRuqyahEtiquetteDesc(eti, lang)}
              </p>
            </div>
          </div>
        ))}
      </div>

      {/* Golden Reminder Card */}
      <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-500/10 border border-[#8A6418]/30 dark:border-amber-500/30 text-[#4A3B12] dark:text-amber-200 text-xs leading-relaxed flex items-center gap-3">
        <Info className="w-5 h-5 text-[#8A6418] dark:text-amber-400 shrink-0" />
        <span>
          <strong>{isEnglish ? 'Prophetic Reminder:' : 'تذكير نبوي:'}</strong>{' '}
          {isEnglish
            ? 'The best Ruqyah is when a Muslim recites for themselves with sincere reliance on Allah (Tawakkul), following the practice of the Prophet ﷺ.'
            : 'أفضل ما يرقي به المسلم نفسه هو أن يرقي نفسه بنفسه دون الذهاب لأحد؛ اقتداءً برسول الله ﷺ وأخذاً بمسلك التوكل التام وصدق الالتجاء.'}
        </span>
      </div>
    </div>
  );
};
