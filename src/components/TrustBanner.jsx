import { ShieldCheck } from "lucide-react";

export default function TrustBanner() {
  return (
    <div className="bg-emerald-50 dark:bg-emerald-950 border border-emerald-200/70 dark:border-emerald-800/60 text-emerald-900 dark:text-emerald-200 px-4 sm:px-6 py-3 rounded-2xl mb-6 flex flex-col sm:flex-row items-center justify-between gap-2 shadow-2xs transition-colors duration-150">
      <div className="flex items-center space-x-2 text-xs font-semibold">
        <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
        <span>100% Free for Candidates — Direct links to verified employers. No spam, no hidden fees.</span>
      </div>
      <div className="hidden md:flex items-center space-x-1.5 text-xs font-bold text-emerald-800 dark:text-emerald-200 bg-white dark:bg-slate-900 px-3 py-1 rounded-lg border border-emerald-200 dark:border-emerald-800">
        <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
        <span>Verified Employer Feeds</span>
      </div>
    </div>
  );
}
