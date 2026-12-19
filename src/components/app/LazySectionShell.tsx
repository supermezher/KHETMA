import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { useLanguage } from '../../utils/i18n';
import { recordClientError } from '../../utils/errorTelemetry';

export const SectionLoadingFallback: React.FC = () => {
  const { t } = useLanguage();
  return (
    <div className="p-16 text-center rounded-2xl bg-[#FBF7EE] dark:bg-[#10161f]/60 border border-[#D9B45A]/25 dark:border-slate-800 flex flex-col items-center justify-center space-y-3">
      <div className="w-10 h-10 rounded-full border-2 border-[#D9B45A] border-t-transparent animate-spin" />
      <p className="text-xs text-[#5C5549] dark:text-slate-300 font-medium">
        {t('جارٍ تجهيز القسم…', 'Loading section…')}
      </p>
    </div>
  );
};

export const LazySectionErrorCard: React.FC<{ onRetry: () => void }> = ({ onRetry }) => {
  const { t } = useLanguage();
  return (
    <div className="p-10 text-center rounded-2xl bg-rose-50 dark:bg-rose-950/20 border border-rose-500/30 flex flex-col items-center justify-center space-y-4 max-w-lg mx-auto my-8 shadow-2xl">
      <div className="w-12 h-12 rounded-2xl bg-rose-500/15 dark:bg-rose-500/20 text-rose-600 dark:text-rose-400 flex items-center justify-center">
        <AlertCircle className="w-6 h-6" />
      </div>
      <div className="space-y-1">
        <h3 className="text-base font-bold text-[#1B1A17] dark:text-[#F6EFDD]">
          {t('تعذر فتح هذا القسم', 'Unable to open this section')}
        </h3>
        <p className="text-xs text-[#5C5549] dark:text-slate-300 leading-relaxed">
          {t(
            'قد يكون السبب انقطاع الاتصال أثناء تحميل ملفات القسم لأول مرة.',
            'This may be due to a network interruption while loading section files.'
          )}
        </p>
      </div>
      <button
        type="button"
        onClick={onRetry}
        className="min-h-[42px] py-2.5 px-6 rounded-xl bg-[#1F3A6E] hover:bg-[#2E5499] border border-[#648CD4]/45 text-[#F6EFDD] font-bold text-xs flex items-center gap-2 shadow-lg transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
      >
        <RefreshCw className="w-4 h-4" />
        <span>{t('إعادة المحاولة', 'Try Again')}</span>
      </button>
    </div>
  );
};

interface LazySectionBoundaryProps {
  resetKey: string;
  children: ReactNode;
}

interface LazySectionBoundaryState {
  hasError: boolean;
}

export class LazySectionBoundary extends Component<
  LazySectionBoundaryProps,
  LazySectionBoundaryState
> {
  state: LazySectionBoundaryState = { hasError: false };

  static getDerivedStateFromError(): LazySectionBoundaryState {
    return { hasError: true };
  }

  componentDidUpdate(prevProps: LazySectionBoundaryProps) {
    if (prevProps.resetKey !== this.props.resetKey && this.state.hasError) {
      this.setState({ hasError: false });
    }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    recordClientError('boundary', error);
    console.warn('Section chunk load error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return <LazySectionErrorCard onRetry={() => this.setState({ hasError: false })} />;
    }
    return this.props.children;
  }
}
