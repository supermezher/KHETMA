import React from 'react';
import {
  AlertCircle,
  BookOpen,
  Check,
  Heart,
  Plus,
  RotateCcw,
  ShieldCheck,
  X,
} from 'lucide-react';
import { SURAHS_LIST, SurahMeta, getSurahDisplayName } from '../../data/quranMetadata';
import { formatLocalizedDigits, useLanguage } from '../../utils/i18n';

interface RuqyahModalsProps {
  isAddModalOpen: boolean;
  setIsAddModalOpen: (open: boolean) => void;
  addModalRef: React.RefObject<HTMLDivElement | null>;
  formError: string | null;
  newItemCategory: 'quranic' | 'prophetic' | 'sakina';
  setNewItemCategory: (cat: 'quranic' | 'prophetic' | 'sakina') => void;
  newItemTitle: string;
  setNewItemTitle: (val: string) => void;
  newItemSource: string;
  setNewItemSource: (val: string) => void;
  newItemArabicText: string;
  setNewItemArabicText: (val: string) => void;
  newItemRepeatTarget: number;
  setNewItemRepeatTarget: (val: number) => void;
  newItemVirtue: string;
  setNewItemVirtue: (val: string) => void;
  newItemInstruction: string;
  setNewItemInstruction: (val: string) => void;
  selectedSurahNumber: number;
  currentSelectedSurah?: SurahMeta;
  fromAyah: number;
  toAyah: number;
  onSurahChange: (surahNum: number) => void;
  onAyahRangeChange: (from: number, to: number) => void;
  onSubmitNewItem: (e: React.FormEvent) => void;
  isRestoreConfirmOpen: boolean;
  setIsRestoreConfirmOpen: (open: boolean) => void;
  restoreModalRef: React.RefObject<HTMLDivElement | null>;
  customItemsCount: number;
  onConfirmRestoreDefaults: () => void;
  statusToast: string | null;
}

export const RuqyahModals: React.FC<RuqyahModalsProps> = ({
  isAddModalOpen,
  setIsAddModalOpen,
  addModalRef,
  formError,
  newItemCategory,
  setNewItemCategory,
  newItemTitle,
  setNewItemTitle,
  newItemSource,
  setNewItemSource,
  newItemArabicText,
  setNewItemArabicText,
  newItemRepeatTarget,
  setNewItemRepeatTarget,
  newItemVirtue,
  setNewItemVirtue,
  newItemInstruction,
  setNewItemInstruction,
  selectedSurahNumber,
  currentSelectedSurah,
  fromAyah,
  toAyah,
  onSurahChange,
  onAyahRangeChange,
  onSubmitNewItem,
  isRestoreConfirmOpen,
  setIsRestoreConfirmOpen,
  restoreModalRef,
  customItemsCount,
  onConfirmRestoreDefaults,
  statusToast,
}) => {
  const { lang, isEnglish } = useLanguage();

  return (
    <>
      {/* MODAL: ADD CUSTOM RUQYAH ITEM */}
      {isAddModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-ruqyah-title"
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto animate-in fade-in"
        >
          <div
            ref={addModalRef}
            className="bg-[#FBF7EE] dark:bg-slate-900 border border-[#8A6418]/30 dark:border-slate-800 rounded-3xl max-w-xl w-full p-6 shadow-2xl relative space-y-4 my-8"
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-3 border-b border-[#8A6418]/15 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#D9B45A]/15 border border-[#8A6418]/30 dark:border-[#D9B45A]/30 flex items-center justify-center text-[#8A6418] dark:text-[#D9B45A]">
                  <Plus className="w-5 h-5" />
                </div>
                <div>
                  <h3 id="add-ruqyah-title" className="font-bold text-[#1B1A17] dark:text-white text-base font-kufi">
                    {isEnglish ? 'Add Custom Ruqyah Entry' : 'إضافة ورد أو آية جديدة للرقية'}
                  </h3>
                  <p className="text-[11px] text-[#5C5549] dark:text-slate-400">
                    {isEnglish
                      ? 'Saved locally with full audio playback, repeat counter, and Mushaf navigation'
                      : 'ستُحفظ في التطبيق وتعمل بكامل خصائص الصوت والعداد والتنقل'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                aria-label={isEnglish ? 'Close modal' : 'إغلاق'}
                className="min-w-[40px] min-h-[40px] p-2 rounded-xl text-[#5C5549] dark:text-slate-400 hover:text-[#1B1A17] dark:hover:text-white hover:bg-[#EFE6D1] dark:hover:bg-slate-800 flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {formError && (
              <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-500 dark:text-rose-400" />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={onSubmitNewItem} className="space-y-4">
              {/* Category selector */}
              <div>
                <label className="block text-xs font-bold text-[#1B1A17] dark:text-slate-300 mb-1.5">
                  {isEnglish ? 'Entry Type:' : 'نوع الورد:'}
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'quranic', label: isEnglish ? 'Quranic Verses' : 'آية قرآنية', icon: BookOpen },
                    { id: 'prophetic', label: isEnglish ? 'Prophetic Dua' : 'دعاء نبوي', icon: ShieldCheck },
                    { id: 'sakina', label: isEnglish ? 'Serenity Dua' : 'دعاء سكينة وكرب', icon: Heart },
                  ].map((cat) => {
                    const Icon = cat.icon;
                    const isSelected = newItemCategory === cat.id;
                    return (
                      <button
                        type="button"
                        key={cat.id}
                        aria-pressed={isSelected}
                        onClick={() => {
                          setNewItemCategory(cat.id as 'quranic' | 'prophetic' | 'sakina');
                          if (cat.id !== 'quranic' && newItemSource.includes('سورة')) {
                            setNewItemSource('');
                          }
                        }}
                        className={`min-h-[40px] py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-2 border transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                          isSelected
                            ? 'bg-[#1F3A6E] text-[#F6EFDD] border-[#D9B45A] shadow-md'
                            : 'bg-[#EFE6D1] dark:bg-slate-950 border-[#8A6418]/20 dark:border-slate-800 text-[#5C5549] dark:text-slate-400 hover:text-[#1B1A17] dark:hover:text-slate-200'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        <span>{cat.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Title Input */}
              <div>
                <label className="block text-xs font-bold text-[#1B1A17] dark:text-slate-300 mb-1">
                  {isEnglish ? 'Title' : 'عنوان الورد'} <span className="text-rose-500 dark:text-rose-400">*</span>:
                </label>
                <input
                  type="text"
                  required
                  placeholder={isEnglish ? 'e.g., Verses of Healing or Protection Dua' : 'مثال: آيات إحياء العظام والشفاء، أو دعاء الحفظ'}
                  value={newItemTitle}
                  onChange={(e) => setNewItemTitle(e.target.value)}
                  className="w-full min-h-[40px] bg-white dark:bg-slate-950 border border-[#8A6418]/25 dark:border-slate-800 rounded-xl px-3.5 py-2 text-xs text-[#1B1A17] dark:text-white placeholder-[#5C5549]/60 dark:placeholder-slate-600 focus:border-[#8A6418] dark:focus:border-[#D9B45A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                />
              </div>

              {/* Quranic Specific: Surah Picker & Ayah Range */}
              {newItemCategory === 'quranic' && (
                <div className="p-3.5 rounded-2xl bg-[#EFE6D1] dark:bg-slate-950 border border-[#8A6418]/25 dark:border-slate-800 space-y-3">
                  <div className="flex items-center justify-between text-xs font-bold text-[#8A6418] dark:text-[#D9B45A]">
                    <span>{isEnglish ? 'Select Surah & Ayah range for audio & jump:' : 'تحديد السورة والآيات لتشغيل الصوت والتنقل:'}</span>
                    <span className="tabular-nums">
                      {isEnglish
                        ? `${currentSelectedSurah?.numberOfAyahs} Ayahs`
                        : `${formatLocalizedDigits(currentSelectedSurah?.numberOfAyahs || 0, lang)} آية`}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {/* Surah Dropdown */}
                    <div className="sm:col-span-1">
                      <label className="block text-[11px] text-[#5C5549] dark:text-slate-400 mb-1">
                        {isEnglish ? 'Surah:' : 'السورة:'}
                      </label>
                      <select
                        value={selectedSurahNumber}
                        onChange={(e) => onSurahChange(Number(e.target.value))}
                        className="w-full min-h-[40px] bg-white dark:bg-slate-900 border border-[#8A6418]/25 dark:border-slate-700 rounded-xl px-2.5 py-2 text-xs text-[#1B1A17] dark:text-white focus:border-[#8A6418] dark:focus:border-[#D9B45A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                      >
                        {SURAHS_LIST.map((s) => (
                          <option key={s.number} value={s.number} className="bg-white text-[#1B1A17] dark:bg-slate-900 dark:text-[#F6EFDD]">
                            {formatLocalizedDigits(s.number, lang)}. {getSurahDisplayName(s, lang)}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* From Ayah */}
                    <div>
                      <label className="block text-[11px] text-[#5C5549] dark:text-slate-400 mb-1">
                        {isEnglish ? 'From Ayah:' : 'من آية:'}
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={currentSelectedSurah?.numberOfAyahs || 1}
                        value={fromAyah}
                        onChange={(e) => onAyahRangeChange(Number(e.target.value), toAyah)}
                        className="w-full min-h-[40px] bg-white dark:bg-slate-900 border border-[#8A6418]/25 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-[#1B1A17] dark:text-white text-center focus:border-[#8A6418] dark:focus:border-[#D9B45A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                      />
                    </div>

                    {/* To Ayah */}
                    <div>
                      <label className="block text-[11px] text-[#5C5549] dark:text-slate-400 mb-1">
                        {isEnglish ? 'To Ayah:' : 'إلى آية:'}
                      </label>
                      <input
                        type="number"
                        min={fromAyah}
                        max={currentSelectedSurah?.numberOfAyahs || 1}
                        value={toAyah}
                        onChange={(e) => onAyahRangeChange(fromAyah, Number(e.target.value))}
                        className="w-full min-h-[40px] bg-white dark:bg-slate-900 border border-[#8A6418]/25 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-[#1B1A17] dark:text-white text-center focus:border-[#8A6418] dark:focus:border-[#D9B45A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                      />
                    </div>
                  </div>

                  <div className="text-[11px] text-[#5C5549] dark:text-slate-400 flex items-center justify-between">
                    <span>{isEnglish ? 'Suggested Source:' : 'المصدر المقترح:'}</span>
                    <strong className="text-[#8A6418] dark:text-[#D9B45A] font-mono">{newItemSource}</strong>
                  </div>
                </div>
              )}

              {/* Source Input for Prophetic / Sakina */}
              {newItemCategory !== 'quranic' && (
                <div>
                  <label className="block text-xs font-bold text-[#1B1A17] dark:text-slate-300 mb-1">
                    {isEnglish ? 'Source / Hadith Reference:' : 'المصدر / التخريج:'}
                  </label>
                  <input
                    type="text"
                    placeholder={isEnglish ? 'e.g., Sahih Muslim' : 'مثال: صحيح مسلم عن عثمان بن أبي العاص'}
                    value={newItemSource}
                    onChange={(e) => setNewItemSource(e.target.value)}
                    className="w-full min-h-[40px] bg-white dark:bg-slate-950 border border-[#8A6418]/25 dark:border-slate-800 rounded-xl px-3.5 py-2 text-xs text-[#1B1A17] dark:text-white placeholder-[#5C5549]/60 dark:placeholder-slate-600 focus:border-[#8A6418] dark:focus:border-[#D9B45A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                  />
                </div>
              )}

              {/* Arabic Text Area */}
              <div>
                <label className="block text-xs font-bold text-[#1B1A17] dark:text-slate-300 mb-1">
                  {isEnglish ? 'Arabic Verse or Dua Text' : 'نص الآية أو الدعاء باللغة العربية'}{' '}
                  <span className="text-rose-500 dark:text-rose-400">*</span>:
                </label>
                <textarea
                  rows={4}
                  dir="rtl"
                  lang="ar"
                  required
                  placeholder={isEnglish ? 'Enter or paste the Arabic Quranic/Dua text…' : 'اكتب أو الصق نص الآيات المباركة بالرسم العثماني أو المشكول...'}
                  value={newItemArabicText}
                  onChange={(e) => setNewItemArabicText(e.target.value)}
                  className="w-full bg-white dark:bg-slate-950 border border-[#8A6418]/25 dark:border-slate-800 rounded-xl p-3 text-sm font-quran text-[#1B1A17] dark:text-[#F6EFDD] placeholder-[#5C5549]/60 dark:placeholder-slate-600 focus:border-[#8A6418] dark:focus:border-[#D9B45A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] leading-relaxed text-right"
                />
              </div>

              {/* Repeat Target & Quick selector */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-bold text-[#1B1A17] dark:text-slate-300">
                    {isEnglish ? 'Sunnah Repeat Target:' : 'التكرار المسنون للورد:'}
                  </label>
                  <span className="text-xs text-[#8A6418] dark:text-[#D9B45A] font-mono font-bold tabular-nums">
                    {isEnglish
                      ? `${newItemRepeatTarget} ${newItemRepeatTarget === 1 ? 'time' : 'times'}`
                      : `${formatLocalizedDigits(newItemRepeatTarget, lang)} ${newItemRepeatTarget === 1 ? 'مرة' : 'مرات'}`}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  {[1, 3, 7, 10].map((num) => (
                    <button
                      type="button"
                      key={num}
                      aria-pressed={newItemRepeatTarget === num}
                      onClick={() => setNewItemRepeatTarget(num)}
                      className={`flex-1 min-h-[40px] py-2 rounded-xl text-xs font-bold transition-all cursor-pointer tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                        newItemRepeatTarget === num
                          ? 'bg-[#1F3A6E] text-[#F6EFDD] font-mono'
                          : 'bg-[#EFE6D1] dark:bg-slate-950 border border-[#8A6418]/20 dark:border-slate-800 text-[#5C5549] dark:text-slate-400 hover:text-[#1B1A17] dark:hover:text-white'
                      }`}
                    >
                      {isEnglish
                        ? `${num} ${num === 1 ? 'time' : 'times'}`
                        : `${formatLocalizedDigits(num, lang)} ${num === 1 ? 'مرة' : 'مرات'}`}
                    </button>
                  ))}
                </div>
              </div>

              {/* Virtue and Fadl */}
              <div>
                <label className="block text-xs font-bold text-[#1B1A17] dark:text-slate-300 mb-1">
                  {isEnglish ? 'Virtue & Healing Benefit:' : 'فضله وأثره في الشفاء:'}
                </label>
                <input
                  type="text"
                  placeholder={isEnglish ? 'e.g., Recited morning & evening for protection' : 'مثال: من قرأها صباحاً ومساءً كفاه الله كل سوء'}
                  value={newItemVirtue}
                  onChange={(e) => setNewItemVirtue(e.target.value)}
                  className="w-full min-h-[40px] bg-white dark:bg-slate-950 border border-[#8A6418]/25 dark:border-slate-800 rounded-xl px-3.5 py-2 text-xs text-[#1B1A17] dark:text-white placeholder-[#5C5549]/60 dark:placeholder-slate-600 focus:border-[#8A6418] dark:focus:border-[#D9B45A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                />
              </div>

              {/* Instruction */}
              <div>
                <label className="block text-xs font-bold text-[#1B1A17] dark:text-slate-300 mb-1">
                  {isEnglish ? 'How to Practice (optional):' : 'طريقة التطبيق والنفث (اختياري):'}
                </label>
                <input
                  type="text"
                  placeholder={isEnglish ? 'e.g., Blow gently into palms and wipe gently' : 'مثال: ينفث في يديه ويمسح بهما موضع الألم'}
                  value={newItemInstruction}
                  onChange={(e) => setNewItemInstruction(e.target.value)}
                  className="w-full min-h-[40px] bg-white dark:bg-slate-950 border border-[#8A6418]/25 dark:border-slate-800 rounded-xl px-3.5 py-2 text-xs text-[#1B1A17] dark:text-white placeholder-[#5C5549]/60 dark:placeholder-slate-600 focus:border-[#8A6418] dark:focus:border-[#D9B45A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                />
              </div>

              {/* Modal Actions */}
              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#8A6418]/15 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="min-h-[42px] py-2 px-4 rounded-xl text-xs font-bold text-[#5C5549] dark:text-slate-400 hover:text-[#1B1A17] dark:hover:text-white hover:bg-[#EFE6D1] dark:hover:bg-slate-800 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                >
                  {isEnglish ? 'Cancel' : 'إلغاء'}
                </button>
                <button
                  type="submit"
                  className="min-h-[42px] py-2 px-5 rounded-xl bg-[#1F3A6E] hover:bg-[#2E5499] text-[#F6EFDD] text-xs font-bold flex items-center gap-1.5 shadow-lg transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                >
                  <Check className="w-4 h-4 text-[#D9B45A]" />
                  <span>{isEnglish ? 'Save to Ruqyah List' : 'حفظ الورد وإضافته للرقية'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* IN-APP RESTORE DEFAULTS CONFIRMATION MODAL */}
      {isRestoreConfirmOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={isEnglish ? 'Confirm restoring default Ruqyah entries' : 'تأكيد استعادة الأوراد الافتراضية'}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in"
        >
          <div
            ref={restoreModalRef}
            className="bg-[#FBF7EE] dark:bg-slate-900 border border-[#8A6418]/40 dark:border-amber-500/40 rounded-2xl max-w-md w-full p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#8A6418]/15 dark:border-slate-800">
              <div className="flex items-center gap-2 text-[#8A6418] dark:text-amber-400 font-bold">
                <RotateCcw className="w-4 h-4" />
                <h3 className="text-base text-[#1B1A17] dark:text-white">
                  {isEnglish ? 'Restore Default Entries' : 'استعادة الأوراد الافتراضية'}
                </h3>
              </div>
              <button
                type="button"
                aria-label={isEnglish ? 'Close modal' : 'إغلاق'}
                onClick={() => setIsRestoreConfirmOpen(false)}
                className="min-w-[40px] min-h-[40px] p-2 rounded-xl text-[#5C5549] dark:text-slate-400 hover:text-[#1B1A17] dark:hover:text-white hover:bg-[#EFE6D1] dark:hover:bg-slate-800 flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[#5C5549] dark:text-slate-300 leading-relaxed">
              {isEnglish
                ? `Remove all custom entries you added (${customItemsCount}) and restore the default Ruqyah list only?`
                : `هل تريد حذف جميع الأوراد التي أضفتها يدوياً (${formatLocalizedDigits(customItemsCount, lang)} ورد) واستعادة القائمة الافتراضية فقط؟`}
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsRestoreConfirmOpen(false)}
                className="min-h-[40px] py-2 px-4 rounded-xl text-xs text-[#5C5549] dark:text-slate-400 hover:text-[#1B1A17] dark:hover:text-white cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                {isEnglish ? 'Cancel' : 'إلغاء'}
              </button>
              <button
                type="button"
                onClick={onConfirmRestoreDefaults}
                className="min-h-[40px] py-2 px-4 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                {isEnglish ? 'Yes, Restore Defaults' : 'نعم، استعادة الأصل'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* IN-APP STATUS TOAST */}
      {statusToast && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-50 bg-[#FBF7EE] dark:bg-slate-900 border border-[#8A6418]/40 dark:border-amber-500/40 text-[#1B1A17] dark:text-amber-100 px-4 py-2.5 rounded-2xl shadow-2xl flex items-center gap-2 text-xs animate-in fade-in slide-in-from-bottom-3">
          <AlertCircle className="w-4 h-4 text-[#8A6418] dark:text-amber-400 shrink-0" />
          <span>{statusToast}</span>
        </div>
      )}
    </>
  );
};
