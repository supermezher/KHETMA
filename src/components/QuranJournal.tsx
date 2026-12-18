import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  PenLine,
  Search,
  Trash2,
  Download,
  ShieldCheck,
  Calendar,
  BookOpen,
  Bookmark,
  Check,
  X,
  Edit3,
  Volume2,
  Pause,
  Copy,
  FileText,
  Share2,
} from 'lucide-react';
import { SURAHS_LIST, getSurahFullTitle } from '../data/quranMetadata';
import { buildUserBackupPayload } from '../utils/userBackup';
import { formatLocalizedDigits, useLanguage } from '../utils/i18n';
import { copyTextToClipboard } from '../utils/phase2Helpers';
import { formatJournalStudyMarkdown } from '../utils/phase7Helpers';
import { handleTabListKeyNavigation } from '../utils/phase9Helpers';
import { JOURNAL_TABS } from '../utils/phase11Helpers';
import {
  BOOKMARKS_UPDATED_EVENT,
  BOOKMARK_LABELS,
  BookmarkCategoryLabel,
  getBookmarkDisplayLabel,
  loadAllBookmarks,
  removeSurahBookmark,
  SavedBookmarkEntry,
  updateBookmarkLabel,
} from '../utils/bookmarksStore';

export interface JournalNote {
  ayahId: number;
  surahNumber?: number;
  surahName?: string;
  ayahNumber?: number;
  text: string;
  date: string;
}

interface QuranJournalProps {
  notes: JournalNote[];
  onDeleteNote: (ayahId: number) => void;
  onUpdateNote?: (ayahId: number, newText: string) => void;
  onNavigateToAyah?: (surahNumber: number, ayahNumber: number) => void;
  onPlayAyahAudio?: (surahNumber: number, ayahNumber: number) => void;
  onPauseAudio?: () => void;
  activeAudioSurahNumber?: number;
  activeAudioAyahNumber?: number;
  isPlayingAudio?: boolean;
  onOpenMushaf?: () => void;
  onShareVerse?: (payload: {
    surahNumber: number;
    surahName: string;
    ayahNumber: number;
    arabicText?: string;
    reflectionText: string;
  }) => void;
}

export const QuranJournal: React.FC<QuranJournalProps> = ({
  notes,
  onDeleteNote,
  onUpdateNote,
  onNavigateToAyah,
  onPlayAyahAudio,
  onPauseAudio,
  activeAudioSurahNumber,
  activeAudioAyahNumber,
  isPlayingAudio = false,
  onOpenMushaf,
  onShareVerse,
}) => {
  const { lang, isEnglish, t } = useLanguage();
  const [activeTab, setActiveTab] = useState<'notes' | 'bookmarks'>('notes');
  const tabRefs = useRef<Record<'notes' | 'bookmarks', HTMLButtonElement | null>>({
    notes: null,
    bookmarks: null,
  });
  const [searchTerm, setSearchTerm] = useState('');
  const [editingAyahId, setEditingAyahId] = useState<number | null>(null);
  const [editingDraft, setEditingDraft] = useState<string>('');
  const [copiedNoteId, setCopiedNoteId] = useState<number | null>(null);
  const [copiedBookmarkSurah, setCopiedBookmarkSurah] = useState<number | null>(null);

  const [bookmarks, setBookmarks] = useState<SavedBookmarkEntry[]>(() => loadAllBookmarks());
  const [bookmarkFilter, setBookmarkFilter] = useState<BookmarkCategoryLabel | 'all'>('all');

  useEffect(() => {
    const syncBookmarks = () => setBookmarks(loadAllBookmarks());
    syncBookmarks();
    window.addEventListener(BOOKMARKS_UPDATED_EVENT, syncBookmarks);
    window.addEventListener('storage', syncBookmarks);
    return () => {
      window.removeEventListener(BOOKMARKS_UPDATED_EVENT, syncBookmarks);
      window.removeEventListener('storage', syncBookmarks);
    };
  }, []);

  const filteredNotes = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return notes;
    return notes.filter((n) => {
      const meta = SURAHS_LIST.find(
        (s) => s.number === n.surahNumber || s.name === n.surahName
      );
      return (
        n.text.toLowerCase().includes(q) ||
        (n.surahName && n.surahName.includes(searchTerm.trim())) ||
        (meta && meta.englishName.toLowerCase().includes(q))
      );
    });
  }, [notes, searchTerm]);

  const filteredBookmarks = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return bookmarks.filter((b) => {
      if (bookmarkFilter !== 'all' && b.label !== bookmarkFilter) return false;
      if (!q) return true;
      const meta = SURAHS_LIST.find((s) => s.number === b.surahNumber);
      return (
        b.surahName.includes(searchTerm.trim()) ||
        (meta && meta.englishName.toLowerCase().includes(q)) ||
        (b.ayahSnippet && b.ayahSnippet.includes(searchTerm.trim())) ||
        b.label.includes(searchTerm.trim()) ||
        getBookmarkDisplayLabel(b.label, 'en').toLowerCase().includes(q) ||
        String(b.surahNumber) === q
      );
    });
  }, [bookmarks, bookmarkFilter, searchTerm]);

  const handleExportJournal = () => {
    const payload = buildUserBackupPayload(notes);
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const downloadAnchor = document.createElement('a');
    downloadAnchor.href = url;
    downloadAnchor.download = `bayan-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
    URL.revokeObjectURL(url);
  };

  const handleExportMarkdownNotes = () => {
    const markdown = formatJournalStudyMarkdown({
      notes,
      bookmarks,
      lang,
    });
    const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const downloadAnchor = document.createElement('a');
    downloadAnchor.href = url;
    downloadAnchor.download = `bayan-study-notes-${new Date().toISOString().slice(0, 10)}.md`;
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
    URL.revokeObjectURL(url);
  };

  const handleStartEdit = (note: JournalNote) => {
    setEditingAyahId(note.ayahId);
    setEditingDraft(note.text);
  };

  const handleConfirmEdit = (ayahId: number) => {
    const trimmed = editingDraft.trim();
    if (!trimmed || !onUpdateNote) {
      setEditingAyahId(null);
      return;
    }
    onUpdateNote(ayahId, trimmed);
    setEditingAyahId(null);
  };

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="p-5 sm:p-6 rounded-2xl bg-gradient-to-l from-[#FBF7EE] via-[#F6EFDD] to-[#EFE6D1] dark:from-[#142038] dark:via-[#10161f] dark:to-[#10161f] border border-[#8A6418]/30 dark:border-[#D9B45A]/25 shadow-xl space-y-4">
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-[#8A6418] dark:text-[#D9B45A] text-xs font-bold">
              <PenLine className="w-4 h-4 shrink-0" />
              <span>{t('مفكرة التدبر والعلامات المرجعية الشخصية', 'Personal Tadabbur Journal & Bookmarks')}</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-[#1B1A17] dark:text-[#F6EFDD] font-kufi">
              {t('خواطرك ومواضع وقوفك في كتاب الله', 'Your Reflections & Reading Bookmarks')}
            </h2>
            <div className="flex items-start sm:items-center gap-2 text-xs text-[#5C5549] dark:text-slate-300 mt-1">
              <ShieldCheck className="w-4 h-4 text-[#8A6418] dark:text-[#D9B45A] shrink-0 mt-0.5 sm:mt-0" />
              <span>
                {t(
                  'محفوظة محلياً في جهازك فقط دون إرسال لأي خادم — نوصي بتصدير نسخة احتياطية دورياً.',
                  'Stored locally on your device only without uploading to any server — we recommend exporting a backup regularly.'
                )}
              </span>
            </div>
          </div>

          {(notes.length > 0 || bookmarks.length > 0) && (
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleExportMarkdownNotes}
                className="min-h-[42px] py-2.5 px-3.5 bg-[#FBF7EE] dark:bg-slate-900 hover:bg-[#EFE6D1] dark:hover:bg-slate-800 text-[#1B1A17] dark:text-[#F6EFDD] rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 border border-[#8A6418]/30 dark:border-slate-700 transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                <FileText className="w-4 h-4 text-[#8A6418] dark:text-[#D9B45A]" />
                <span>{t('تصدير كملف نصي (.md)', 'Study Notes (.md)')}</span>
              </button>
              <button
                type="button"
                onClick={handleExportJournal}
                className="min-h-[42px] py-2.5 px-4 bg-[#1F3A6E] hover:bg-[#2E5499] text-[#F6EFDD] rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 border border-[#648CD4]/40 transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                <Download className="w-4 h-4" />
                <span>{t('نسخة احتياطية (.json)', 'Backup (.json)')}</span>
              </button>
            </div>
          )}
        </div>

        {/* Segmented Workspace Switcher */}
        <div
          role="tablist"
          aria-label={t('أقسام المفكرة', 'Journal sections')}
          className="flex flex-wrap items-center gap-1.5 bg-[#EFE6D1] dark:bg-slate-950/80 p-1.5 rounded-xl border border-[#8A6418]/20 dark:border-slate-800 max-w-fit"
        >
          <button
            id="journal-tab-notes"
            ref={(el) => {
              tabRefs.current.notes = el;
            }}
            type="button"
            role="tab"
            aria-selected={activeTab === 'notes'}
            aria-controls="journal-panel-notes"
            tabIndex={activeTab === 'notes' ? 0 : -1}
            onClick={() => setActiveTab('notes')}
            onKeyDown={(e) => {
              if (
                handleTabListKeyNavigation(
                  0,
                  e.key,
                  JOURNAL_TABS,
                  !isEnglish,
                  setActiveTab,
                  tabRefs.current
                )
              ) {
                e.preventDefault();
              }
            }}
            className={`min-h-[40px] py-1.5 px-4 rounded-lg text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
              activeTab === 'notes'
                ? 'bg-[#1F3A6E] text-[#F6EFDD] border border-[#648CD4]/50 shadow-sm'
                : 'text-[#5C5549] hover:text-[#1B1A17] dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            <PenLine className="w-3.5 h-3.5 text-[#D9B45A]" />
            <span>
              {t(
                `الخواطر والتدبر (${formatLocalizedDigits(notes.length, lang)})`,
                `Reflections (${notes.length})`
              )}
            </span>
          </button>

          <button
            id="journal-tab-bookmarks"
            ref={(el) => {
              tabRefs.current.bookmarks = el;
            }}
            type="button"
            role="tab"
            aria-selected={activeTab === 'bookmarks'}
            aria-controls="journal-panel-bookmarks"
            tabIndex={activeTab === 'bookmarks' ? 0 : -1}
            onClick={() => setActiveTab('bookmarks')}
            onKeyDown={(e) => {
              if (
                handleTabListKeyNavigation(
                  1,
                  e.key,
                  JOURNAL_TABS,
                  !isEnglish,
                  setActiveTab,
                  tabRefs.current
                )
              ) {
                e.preventDefault();
              }
            }}
            className={`min-h-[40px] py-1.5 px-4 rounded-lg text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
              activeTab === 'bookmarks'
                ? 'bg-[#1F3A6E] text-[#F6EFDD] border border-[#648CD4]/50 shadow-sm'
                : 'text-[#5C5549] hover:text-[#1B1A17] dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            <Bookmark className="w-3.5 h-3.5 text-[#D9B45A]" />
            <span>
              {t(
                `العلامات المرجعية (${formatLocalizedDigits(bookmarks.length, lang)})`,
                `Bookmarks (${bookmarks.length})`
              )}
            </span>
          </button>
        </div>
      </div>

      {/* Search & Label Filter Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1">
          <Search
            className={`absolute top-3.5 w-4 h-4 text-[#5C5549] dark:text-slate-400 ${
              isEnglish ? 'left-3.5' : 'right-3.5'
            }`}
          />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder={
              activeTab === 'notes'
                ? t('ابحث في خواطرك أو باسم السورة...', 'Search notes or Surah name...')
                : t('ابحث في العلامات المرجعية باسم السورة أو نص الآية...', 'Search bookmarks by Surah or Ayah text...')
            }
            aria-label={t('بحث في المفكرة والعلامات المرجعية', 'Search journal and bookmarks')}
            className={`w-full min-h-[44px] py-3 rounded-xl bg-white dark:bg-[#10161f] border border-[#8A6418]/25 dark:border-slate-700/80 focus:border-[#8A6418] dark:focus:border-[#D9B45A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] text-sm text-[#1B1A17] dark:text-[#F6EFDD] placeholder:text-[#5C5549]/70 dark:placeholder:text-slate-400 ${
              isEnglish ? 'pl-10 pr-11' : 'pr-10 pl-11'
            }`}
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => setSearchTerm('')}
              aria-label={t('مسح البحث', 'Clear search')}
              className={`absolute top-1/2 -translate-y-1/2 min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-[#5C5549] dark:text-slate-400 hover:text-[#1B1A17] dark:hover:text-white hover:bg-[#EFE6D1] dark:hover:bg-slate-800 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                isEnglish ? 'right-1' : 'left-1'
              }`}
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {activeTab === 'bookmarks' && bookmarks.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setBookmarkFilter('all')}
              aria-pressed={bookmarkFilter === 'all'}
              className={`min-h-[40px] py-1.5 px-3 rounded-lg border text-xs font-bold transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                bookmarkFilter === 'all'
                  ? 'bg-[#1F3A6E] border-[#648CD4] text-[#F6EFDD]'
                  : 'bg-[#FBF7EE] dark:bg-[#10161f] border-[#8A6418]/25 dark:border-slate-800 text-[#5C5549] dark:text-slate-300 hover:text-[#1B1A17] dark:hover:text-white'
              }`}
            >
              {t('الكل', 'All')}
            </button>
            {BOOKMARK_LABELS.map((lbl) => (
              <button
                key={lbl}
                type="button"
                onClick={() => setBookmarkFilter(lbl)}
                aria-pressed={bookmarkFilter === lbl}
                className={`min-h-[40px] py-1.5 px-3 rounded-lg border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                  bookmarkFilter === lbl
                    ? 'bg-[#D9B45A]/20 border-[#8A6418] dark:border-[#D9B45A] text-[#8A6418] dark:text-[#D9B45A]'
                    : 'bg-[#FBF7EE] dark:bg-[#10161f] border-[#8A6418]/25 dark:border-slate-800 text-[#5C5549] dark:text-slate-400 hover:text-[#1B1A17] dark:hover:text-white'
                }`}
              >
                {getBookmarkDisplayLabel(lbl, lang)}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* TAB 1: JOURNAL NOTES */}
      {activeTab === 'notes' && (
        <div id="journal-panel-notes" role="tabpanel" aria-labelledby="journal-tab-notes">
        {filteredNotes.length === 0 ? (
          <div className="p-10 sm:p-12 text-center rounded-2xl bg-[#FBF7EE] dark:bg-[#10161f]/70 border border-[#8A6418]/25 dark:border-slate-800 space-y-3">
            <div className="w-12 h-12 rounded-full bg-[#EFE6D1] dark:bg-slate-800/80 border border-[#8A6418]/30 dark:border-slate-700 flex items-center justify-center mx-auto text-[#8A6418] dark:text-[#D9B45A]">
              <PenLine className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-[#1B1A17] dark:text-[#F6EFDD]">
              {searchTerm.trim()
                ? t('لا توجد خواطر مطابقة لبحثك', 'No matching notes found')
                : t('لا توجد خواطر مسجلة بعد', 'No reflections recorded yet')}
            </h3>
            <p className="text-xs text-[#5C5549] dark:text-slate-400 max-w-sm mx-auto leading-relaxed">
              {t(
                'أثناء قراءتك في المصحف، انقر على أي آية واختر «مفكرتي الخاصة» لتسجيل ما يفتح الله به عليك من تدبر.',
                "While reading in the Mus'haf, tap any Ayah and choose “My Journal” to write down your reflections."
              )}
            </p>
            {searchTerm.trim() ? (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                className="min-h-[40px] py-2 px-4 rounded-xl bg-[#1F3A6E] hover:bg-[#2E5499] text-[#F6EFDD] text-xs font-bold cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                {t('مسح البحث', 'Clear Search')}
              </button>
            ) : (
              onOpenMushaf && (
                <button
                  type="button"
                  onClick={onOpenMushaf}
                  className="min-h-[42px] py-2 px-4 rounded-xl bg-[#1F3A6E] hover:bg-[#2E5499] text-[#F6EFDD] text-xs font-bold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                >
                  <BookOpen className="w-4 h-4 text-[#D9B45A]" />
                  <span>{t('فتح المصحف للبدء', "Open Mus'haf")}</span>
                </button>
              )
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredNotes.map((note) => {
              const isEditing = editingAyahId === note.ayahId;
              const surahMeta = SURAHS_LIST.find(
                (s) => s.number === note.surahNumber || s.name === note.surahName
              );
              const noteSurahTitle = surahMeta
                ? getSurahFullTitle(surahMeta, lang)
                : note.surahName
                ? t(`سورة ${note.surahName}`, `Surah ${note.surahName}`)
                : null;
              const resolvedSurah =
                note.surahNumber ||
                SURAHS_LIST.find((s) => s.name === note.surahName)?.number;
              const resolvedAyah = note.ayahNumber || 1;
              return (
                <div
                  key={note.ayahId}
                  className="p-5 rounded-2xl bg-[#FBF7EE] dark:bg-[#10161f] border border-[#8A6418]/25 dark:border-slate-800 shadow-lg flex flex-col justify-between space-y-3"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-3 pb-2 border-b border-[#8A6418]/15 dark:border-slate-800/80">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="text-[#8A6418] dark:text-[#D9B45A] font-bold tabular-nums">
                          {noteSurahTitle
                            ? `${noteSurahTitle}${
                                note.ayahNumber
                                  ? ` · ${t('آية', 'Ayah')} ${formatLocalizedDigits(note.ayahNumber, lang)}`
                                  : ''
                              }`
                            : `${t('الآية', 'Ayah')} ${formatLocalizedDigits(note.ayahId, lang)}`}
                        </span>
                        <span aria-hidden="true" className="text-[#5C5549]/50 dark:text-slate-600">·</span>
                        <span className="text-[11px] text-[#5C5549] dark:text-slate-400 flex items-center gap-1 tabular-nums">
                          <Calendar className="w-3 h-3" />
                          {note.date}
                        </span>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={async () => {
                            const header = noteSurahTitle
                              ? `${noteSurahTitle}${note.ayahNumber ? ` · ${t('آية', 'Ayah')} ${note.ayahNumber}` : ''}`
                              : `${t('الآية', 'Ayah')} ${note.ayahId}`;
                            const ok = await copyTextToClipboard(`${header}\n${note.text}`);
                            if (ok) {
                              setCopiedNoteId(note.ayahId);
                              setTimeout(() => {
                                setCopiedNoteId((prev) => (prev === note.ayahId ? null : prev));
                              }, 2000);
                            }
                          }}
                          aria-label={t('نسخ الخاطرة', 'Copy note')}
                          title={t('نسخ الخاطرة', 'Copy note')}
                          className={`min-w-[40px] min-h-[40px] p-1.5 rounded-lg flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                            copiedNoteId === note.ayahId
                              ? 'text-emerald-700 dark:text-emerald-300 bg-emerald-500/15'
                              : 'text-[#5C5549] dark:text-slate-400 hover:text-[#8A6418] dark:hover:text-[#D9B45A] hover:bg-[#EFE6D1] dark:hover:bg-slate-800'
                          }`}
                        >
                          {copiedNoteId === note.ayahId ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                        </button>
                        {onShareVerse && resolvedSurah && (
                          <button
                            type="button"
                            onClick={() =>
                              onShareVerse({
                                surahNumber: resolvedSurah,
                                surahName: surahMeta?.name || note.surahName || String(resolvedSurah),
                                ayahNumber: resolvedAyah,
                                reflectionText: note.text,
                              })
                            }
                            aria-label={t('مشاركة الخاطرة كبطاقة', 'Share note as card')}
                            title={t('مشاركة كبطاقة', 'Share as card')}
                            className="min-w-[40px] min-h-[40px] p-1.5 rounded-lg text-[#5C5549] dark:text-slate-400 hover:text-[#8A6418] dark:hover:text-[#D9B45A] hover:bg-[#EFE6D1] dark:hover:bg-slate-800 flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                          >
                            <Share2 className="w-4 h-4" />
                          </button>
                        )}
                        {onUpdateNote && !isEditing && (
                          <button
                            type="button"
                            onClick={() => handleStartEdit(note)}
                            aria-label={t('تعديل الخاطرة', 'Edit note')}
                            title={t('تعديل الخاطرة', 'Edit note')}
                            className="min-w-[40px] min-h-[40px] p-1.5 rounded-lg text-[#5C5549] dark:text-slate-400 hover:text-[#8A6418] dark:hover:text-[#D9B45A] hover:bg-[#EFE6D1] dark:hover:bg-slate-800 flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onDeleteNote(note.ayahId)}
                          aria-label={t('حذف الخاطرة', 'Delete note')}
                          title={t('حذف الخاطرة', 'Delete note')}
                          className="min-w-[40px] min-h-[40px] p-1.5 rounded-lg text-[#5C5549] dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-[#EFE6D1] dark:hover:bg-slate-800 flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {isEditing ? (
                      <div className="space-y-2.5">
                        <textarea
                          rows={4}
                          value={editingDraft}
                          onChange={(e) => setEditingDraft(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Escape') {
                              e.preventDefault();
                              setEditingAyahId(null);
                            } else if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                              e.preventDefault();
                              handleConfirmEdit(note.ayahId);
                            }
                          }}
                          aria-label={t('تعديل نص الخاطرة', 'Edit reflection text')}
                          className="font-naskh w-full p-3 rounded-xl bg-white dark:bg-slate-950 border border-[#8A6418]/50 dark:border-[#D9B45A]/50 text-[#1B1A17] dark:text-[#F6EFDD] text-base leading-[1.8] resize-none focus:border-[#8A6418] dark:focus:border-[#D9B45A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                        />
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[11px] text-[#5C5549] dark:text-slate-400">
                            {t('Esc للإلغاء · Ctrl+Enter للحفظ', 'Esc to cancel · Ctrl+Enter to save')}
                          </span>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingAyahId(null)}
                              className="min-h-[40px] py-1.5 px-3 rounded-lg bg-[#EFE6D1] dark:bg-slate-800 hover:bg-[#E4D7BA] dark:hover:bg-slate-700 text-xs text-[#1B1A17] dark:text-slate-300 flex items-center gap-1 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                            >
                              <X className="w-3.5 h-3.5" />
                              <span>{t('إلغاء', 'Cancel')}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleConfirmEdit(note.ayahId)}
                              className="min-h-[40px] py-1.5 px-3.5 rounded-lg bg-[#1F3A6E] hover:bg-[#2E5499] text-xs font-bold text-[#F6EFDD] flex items-center gap-1 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                            >
                              <Check className="w-3.5 h-3.5 text-[#D9B45A]" />
                              <span>{t('حفظ التعديل', 'Save Changes')}</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <p className="font-naskh text-[#1B1A17] dark:text-[#F6EFDD]/95 text-base sm:text-[17px] leading-[1.85] whitespace-pre-wrap">
                        {note.text}
                      </p>
                    )}
                  </div>

                  {(() => {
                    if (!resolvedSurah || (!onNavigateToAyah && !onPlayAyahAudio)) return null;
                    const isPlayingThis =
                      isPlayingAudio &&
                      activeAudioSurahNumber === resolvedSurah &&
                      activeAudioAyahNumber === resolvedAyah;
                    return (
                      <div className="pt-2.5 border-t border-[#8A6418]/15 dark:border-slate-800/80 flex flex-wrap items-center justify-end gap-2">
                        {onPlayAyahAudio && (
                          <button
                            type="button"
                            onClick={() => {
                              if (isPlayingThis && onPauseAudio) {
                                onPauseAudio();
                              } else {
                                onPlayAyahAudio(resolvedSurah, resolvedAyah);
                              }
                            }}
                            className={`min-h-[40px] px-3 rounded-lg border text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                              isPlayingThis
                                ? 'bg-[#D9B45A] border-[#8A6418] text-[#1B1A17]'
                                : 'bg-[#EFE6D1]/70 dark:bg-slate-900 border-[#8A6418]/25 dark:border-slate-700 text-[#1B1A17] dark:text-slate-200 hover:border-[#D9B45A]'
                            }`}
                          >
                            {isPlayingThis ? (
                              <>
                                <Pause className="w-3.5 h-3.5 fill-current" />
                                <span>{t('إيقاف', 'Pause')}</span>
                              </>
                            ) : (
                              <>
                                <Volume2 className="w-3.5 h-3.5 text-[#8A6418] dark:text-[#D9B45A]" />
                                <span>{t('استماع للآية', 'Listen')}</span>
                              </>
                            )}
                          </button>
                        )}
                        {onNavigateToAyah && (
                          <button
                            type="button"
                            onClick={() => onNavigateToAyah(resolvedSurah, resolvedAyah)}
                            className="min-h-[40px] px-3 rounded-lg text-xs text-[#1F3A6E] dark:text-[#648CD4] hover:text-[#8A6418] dark:hover:text-[#D9B45A] font-bold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                          >
                            <BookOpen className="w-3.5 h-3.5" />
                            <span>{t('مراجعة الآية في المصحف', "Open Ayah in Mus'haf")}</span>
                          </button>
                        )}
                      </div>
                    );
                  })()}
                </div>
              );
            })}
          </div>
        )}
        </div>
      )}

      {/* TAB 2: UNIFIED BOOKMARKS ACROSS ALL 114 SURAHS */}
      {activeTab === 'bookmarks' && (
        <div id="journal-panel-bookmarks" role="tabpanel" aria-labelledby="journal-tab-bookmarks">
        {filteredBookmarks.length === 0 ? (
          <div className="p-10 sm:p-12 text-center rounded-2xl bg-[#FBF7EE] dark:bg-[#10161f]/70 border border-[#8A6418]/25 dark:border-slate-800 space-y-3">
            <div className="w-12 h-12 rounded-full bg-[#EFE6D1] dark:bg-slate-800/80 border border-[#8A6418]/30 dark:border-slate-700 flex items-center justify-center mx-auto text-[#8A6418] dark:text-[#D9B45A]">
              <Bookmark className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-[#1B1A17] dark:text-[#F6EFDD]">
              {bookmarks.length === 0
                ? t('لا توجد علامات مرجعية محفوظة بعد', 'No saved bookmarks yet')
                : t('لا توجد علامات مطابقة للفلتر', 'No bookmarks match this filter')}
            </h3>
            <p className="text-xs text-[#5C5549] dark:text-slate-400 max-w-md mx-auto leading-relaxed">
              {t(
                'من صفحة المصحف، انقر على أيقونة العلامة المرجعية بجانب أي آية لحفظ موضع توقفك والوصول إليه هنا في أي وقت.',
                "From the Mus'haf reader, tap the bookmark icon next to any Ayah to save your place and access it anytime."
              )}
            </p>
            {bookmarks.length === 0 && onOpenMushaf ? (
              <button
                type="button"
                onClick={onOpenMushaf}
                className="min-h-[42px] py-2 px-4 rounded-xl bg-[#1F3A6E] hover:bg-[#2E5499] text-[#F6EFDD] text-xs font-bold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                <BookOpen className="w-4 h-4 text-[#D9B45A]" />
                <span>{t('فتح المصحف لحفظ موضع', "Open Mus'haf")}</span>
              </button>
            ) : (
              bookmarks.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchTerm('');
                    setBookmarkFilter('all');
                  }}
                  className="min-h-[40px] py-2 px-4 rounded-xl bg-[#1F3A6E] hover:bg-[#2E5499] text-[#F6EFDD] text-xs font-bold cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                >
                  {t('عرض كل العلامات', 'Show All Bookmarks')}
                </button>
              )
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredBookmarks.map((b) => {
              const surahMeta = SURAHS_LIST.find((s) => s.number === b.surahNumber);
              const surahTitle = surahMeta
                ? getSurahFullTitle(surahMeta, lang)
                : t(`سورة ${b.surahName}`, `Surah ${b.surahName}`);
              return (
              <div
                key={b.surahNumber}
                className="p-5 rounded-2xl bg-[#FBF7EE] dark:bg-[#10161f] border border-[#8A6418]/25 dark:border-slate-800 shadow-lg flex flex-col justify-between space-y-3.5"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#8A6418]/15 dark:border-slate-800/80">
                    <div className="flex flex-wrap items-center gap-2 text-xs tabular-nums">
                      <span className="text-[#8A6418] dark:text-[#D9B45A] font-bold">
                        {surahTitle} · {t('آية', 'Ayah')} {formatLocalizedDigits(b.ayahNumber, lang)}
                      </span>
                      {b.page && (
                        <>
                          <span aria-hidden="true" className="text-[#5C5549]/50 dark:text-slate-600">·</span>
                          <span className="text-[#5C5549] dark:text-slate-400">
                            {t('ص', 'p.')} {formatLocalizedDigits(b.page, lang)}
                          </span>
                        </>
                      )}
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={async () => {
                          const labelStr = getBookmarkDisplayLabel(b.label, lang);
                          const text = b.ayahSnippet
                            ? `${surahTitle} · ${t('آية', 'Ayah')} ${b.ayahNumber} (${labelStr})\n﴿ ${b.ayahSnippet} ﴾`
                            : `${surahTitle} · ${t('آية', 'Ayah')} ${b.ayahNumber} (${labelStr})`;
                          const ok = await copyTextToClipboard(text);
                          if (ok) {
                            setCopiedBookmarkSurah(b.surahNumber);
                            setTimeout(() => {
                              setCopiedBookmarkSurah((prev) => (prev === b.surahNumber ? null : prev));
                            }, 2000);
                          }
                        }}
                        aria-label={t('نسخ تفاصيل العلامة', 'Copy bookmark')}
                        title={t('نسخ تفاصيل العلامة', 'Copy bookmark')}
                        className={`min-w-[40px] min-h-[40px] p-1.5 rounded-lg flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                          copiedBookmarkSurah === b.surahNumber
                            ? 'text-emerald-700 dark:text-emerald-300 bg-emerald-500/15'
                            : 'text-[#5C5549] dark:text-slate-400 hover:text-[#8A6418] dark:hover:text-[#D9B45A] hover:bg-[#EFE6D1] dark:hover:bg-slate-800'
                        }`}
                      >
                        {copiedBookmarkSurah === b.surahNumber ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                      </button>

                      {onShareVerse && b.ayahSnippet && (
                        <button
                          type="button"
                          onClick={() =>
                            onShareVerse({
                              surahNumber: b.surahNumber,
                              surahName: surahMeta?.name || b.surahName,
                              ayahNumber: b.ayahNumber,
                              arabicText: b.ayahSnippet,
                              reflectionText: getBookmarkDisplayLabel(b.label, lang),
                            })
                          }
                          aria-label={t('مشاركة الآية كبطاقة', 'Share bookmark as card')}
                          title={t('مشاركة كبطاقة', 'Share as card')}
                          className="min-w-[40px] min-h-[40px] p-1.5 rounded-lg text-[#5C5549] dark:text-slate-400 hover:text-[#8A6418] dark:hover:text-[#D9B45A] hover:bg-[#EFE6D1] dark:hover:bg-slate-800 flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                        >
                          <Share2 className="w-4 h-4" />
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          const next = removeSurahBookmark(b.surahNumber);
                          setBookmarks(next);
                        }}
                        aria-label={t(`إزالة العلامة المرجعية من سورة ${b.surahName}`, `Remove bookmark from ${surahTitle}`)}
                        title={t('حذف العلامة المرجعية', 'Delete Bookmark')}
                        className="min-w-[40px] min-h-[40px] p-1.5 rounded-lg text-[#5C5549] dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-[#EFE6D1] dark:hover:bg-slate-800 flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {b.ayahSnippet && (
                    <p dir="rtl" lang="ar" className="font-quran text-[#1B1A17] dark:text-[#F6EFDD]/95 text-lg sm:text-xl leading-loose line-clamp-2 text-right">
                      ﴿ {b.ayahSnippet} ﴾
                    </p>
                  )}

                  {/* Quick Category Label Selector */}
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    {BOOKMARK_LABELS.map((lbl) => (
                      <button
                        key={lbl}
                        type="button"
                        onClick={() => {
                          const updated = updateBookmarkLabel(b.surahNumber, lbl);
                          setBookmarks(updated);
                        }}
                        aria-pressed={b.label === lbl}
                        className={`min-h-[40px] py-1.5 px-3 rounded-lg border text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                          b.label === lbl
                            ? 'bg-[#D9B45A]/20 border-[#8A6418] dark:border-[#D9B45A]/60 text-[#8A6418] dark:text-[#D9B45A]'
                            : 'bg-[#EFE6D1] dark:bg-slate-950 border-[#8A6418]/20 dark:border-slate-800 text-[#5C5549] dark:text-slate-400 hover:text-[#1B1A17] dark:hover:text-slate-200'
                        }`}
                      >
                        {getBookmarkDisplayLabel(lbl, lang)}
                      </button>
                    ))}
                  </div>
                </div>

                {(onNavigateToAyah || onPlayAyahAudio) && (() => {
                  const isPlayingThisBookmark =
                    isPlayingAudio &&
                    activeAudioSurahNumber === b.surahNumber &&
                    activeAudioAyahNumber === b.ayahNumber;
                  return (
                    <div className="pt-2.5 border-t border-[#8A6418]/15 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="text-[11px] text-[#5C5549] dark:text-slate-500 tabular-nums">
                        {t(`حُفظت في ${b.savedAt.slice(0, 10)}`, `Saved ${b.savedAt.slice(0, 10)}`)}
                      </span>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {onPlayAyahAudio && (
                          <button
                            type="button"
                            onClick={() => {
                              if (isPlayingThisBookmark && onPauseAudio) {
                                onPauseAudio();
                              } else {
                                onPlayAyahAudio(b.surahNumber, b.ayahNumber);
                              }
                            }}
                            className={`min-h-[40px] px-3 rounded-lg border font-bold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                              isPlayingThisBookmark
                                ? 'bg-[#D9B45A] border-[#8A6418] text-[#1B1A17]'
                                : 'bg-[#EFE6D1]/70 dark:bg-slate-900 border-[#8A6418]/25 dark:border-slate-700 text-[#1B1A17] dark:text-slate-200 hover:border-[#D9B45A]'
                            }`}
                          >
                            {isPlayingThisBookmark ? (
                              <>
                                <Pause className="w-3.5 h-3.5 fill-current" />
                                <span>{t('إيقاف', 'Pause')}</span>
                              </>
                            ) : (
                              <>
                                <Volume2 className="w-3.5 h-3.5 text-[#8A6418] dark:text-[#D9B45A]" />
                                <span>{t('استماع', 'Listen')}</span>
                              </>
                            )}
                          </button>
                        )}
                        {onNavigateToAyah && (
                          <button
                            type="button"
                            onClick={() => onNavigateToAyah(b.surahNumber, b.ayahNumber)}
                            className="min-h-[40px] px-3 rounded-lg bg-[#1F3A6E] hover:bg-[#2E5499] border border-[#648CD4]/40 text-[#F6EFDD] font-bold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                          >
                            <BookOpen className="w-3.5 h-3.5 text-[#D9B45A]" />
                            <span>{t('متابعة من هذه الآية', 'Resume from Ayah')}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })()}
              </div>
              );
            })}
          </div>
        )}
        </div>
      )}
    </div>
  );
};
