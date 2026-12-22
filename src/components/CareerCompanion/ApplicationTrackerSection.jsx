import { useState, useMemo } from "react";
import {
  Plus,
  Search,
  ExternalLink,
  Trash2,
  Calendar,
  LayoutGrid,
  List,
  AlertCircle,
} from "lucide-react";
import {
  APPLICATION_STAGES,
  filterTrackerEntries,
  summarizeTrackerByStage,
} from "../../utils/careerCompanionEngine";

const STAGE_BADGE_STYLES = {
  Saved: "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700",
  Applied: "bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800",
  Assessment: "bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800",
  Interview: "bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-800",
  Offer: "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800",
  Rejected: "bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800",
};

export default function ApplicationTrackerSection({
  entries = [],
  onAddCustom,
  onUpdateEntry,
  onDeleteEntry,
}) {
  const [viewMode, setViewMode] = useState("list"); // "list" | "board"
  const [stageFilter, setStageFilter] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [showAddForm, setShowAddForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [editingNotesId, setEditingNotesId] = useState(null);
  const [draftNotes, setDraftNotes] = useState("");

  const [newEntry, setNewEntry] = useState({
    companyName: "",
    jobTitle: "",
    jobUrl: "",
    status: "Applied",
    applicationDate: new Date().toISOString().split("T")[0],
    followUpDate: "",
    notes: "",
  });

  const summary = useMemo(() => summarizeTrackerByStage(entries), [entries]);
  const filtered = useMemo(
    () => filterTrackerEntries(entries, { stage: stageFilter, search: searchQuery }),
    [entries, stageFilter, searchQuery]
  );

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!newEntry.companyName.trim() || !newEntry.jobTitle.trim()) return;
    setSubmitting(true);
    try {
      await onAddCustom?.(newEntry);
      setNewEntry({
        companyName: "",
        jobTitle: "",
        jobUrl: "",
        status: "Applied",
        applicationDate: new Date().toISOString().split("T")[0],
        followUpDate: "",
        notes: "",
      });
      setShowAddForm(false);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header & View Controls */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
              Self-Managed Pipeline
            </span>
            <h2 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white mt-0.5">
              Application Tracker ({entries.length})
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Track stages manually from Saved through Offer. Status updates are controlled solely by you — GetJobLink cannot view external company ATS decisions.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-xl text-xs font-bold">
              <button
                type="button"
                onClick={() => setViewMode("list")}
                className={`inline-flex items-center space-x-1 px-2.5 py-1.5 rounded-lg ${
                  viewMode === "list"
                    ? "bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-xs"
                    : "text-slate-500"
                }`}
              >
                <List className="w-3.5 h-3.5" />
                <span>Timeline</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode("board")}
                className={`inline-flex items-center space-x-1 px-2.5 py-1.5 rounded-lg ${
                  viewMode === "board"
                    ? "bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-xs"
                    : "text-slate-500"
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>Board</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setShowAddForm((v) => !v)}
              className="inline-flex items-center space-x-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl shadow-xs transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{showAddForm ? "Cancel" : "Add Application"}</span>
            </button>
          </div>
        </div>

        {/* Stage Summary Strip */}
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 text-xs">
          {APPLICATION_STAGES.map((stage) => (
            <button
              key={stage}
              type="button"
              onClick={() => setStageFilter((prev) => (prev === stage ? "All" : stage))}
              className={`rounded-2xl p-3 text-left border transition-all ${
                stageFilter === stage
                  ? "border-blue-500 ring-1 ring-blue-500 bg-blue-50/40 dark:bg-blue-950/30"
                  : "border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 hover:border-slate-300"
              }`}
            >
              <span className="text-[10px] font-bold uppercase text-slate-400 block">{stage}</span>
              <span className="text-lg font-black text-slate-900 dark:text-white mt-0.5 block">
                {summary[stage] || 0}
              </span>
            </button>
          ))}
        </div>

        {/* Add Custom Application Form */}
        {showAddForm && (
          <form
            onSubmit={handleCreate}
            className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-2xl p-4 space-y-3 text-xs"
          >
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                required
                value={newEntry.companyName}
                onChange={(e) => setNewEntry((p) => ({ ...p, companyName: e.target.value }))}
                placeholder="Company Name *"
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
              />
              <input
                type="text"
                required
                value={newEntry.jobTitle}
                onChange={(e) => setNewEntry((p) => ({ ...p, jobTitle: e.target.value }))}
                placeholder="Job Title *"
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
              />
              <input
                type="url"
                value={newEntry.jobUrl}
                onChange={(e) => setNewEntry((p) => ({ ...p, jobUrl: e.target.value }))}
                placeholder="Job URL (https://...)"
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <select
                value={newEntry.status}
                onChange={(e) => setNewEntry((p) => ({ ...p, status: e.target.value }))}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-semibold"
              >
                {APPLICATION_STAGES.map((s) => (
                  <option key={s} value={s}>
                    Stage: {s}
                  </option>
                ))}
              </select>
              <div>
                <label className="text-[10px] text-slate-400 block mb-0.5">Application Date</label>
                <input
                  type="date"
                  value={newEntry.applicationDate}
                  onChange={(e) => setNewEntry((p) => ({ ...p, applicationDate: e.target.value }))}
                  className="w-full px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="text-[10px] text-slate-400 block mb-0.5">Next Follow-Up Date</label>
                <input
                  type="date"
                  value={newEntry.followUpDate}
                  onChange={(e) => setNewEntry((p) => ({ ...p, followUpDate: e.target.value }))}
                  className="w-full px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                />
              </div>
            </div>

            <textarea
              rows={2}
              value={newEntry.notes}
              onChange={(e) => setNewEntry((p) => ({ ...p, notes: e.target.value }))}
              placeholder="Personal notes (referral contact, interview feedback, prep focus...)"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
            />

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl"
              >
                {submitting ? "Saving..." : "Save to Tracker"}
              </button>
            </div>
          </form>
        )}

        {/* Filter & Search Row */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap gap-1.5">
            {["All", ...APPLICATION_STAGES].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStageFilter(st)}
                className={`px-3 py-1.5 rounded-xl font-bold transition-colors ${
                  stageFilter === st
                    ? "bg-blue-600 text-white"
                    : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search company, role, notes..."
              className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
            />
          </div>
        </div>
      </div>

      {/* Empty State */}
      {filtered.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-8 text-center text-xs text-slate-500 dark:text-slate-400 space-y-2">
          <AlertCircle className="w-7 h-7 text-slate-300 dark:text-slate-600 mx-auto" />
          <p className="font-semibold text-slate-700 dark:text-slate-300">
            No tracked applications match this filter.
          </p>
          <p>
            Click <strong>Add to Tracker</strong> on any job detail page or add an external application above.
          </p>
        </div>
      ) : viewMode === "board" ? (
        /* Stage Board View */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
          {APPLICATION_STAGES.filter((s) => stageFilter === "All" || s === stageFilter).map((stage) => {
            const stageItems = filtered.filter((e) => e.status === stage);
            return (
              <div
                key={stage}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-4 space-y-3"
              >
                <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
                  <span className="font-black text-slate-900 dark:text-white">{stage}</span>
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                    {stageItems.length}
                  </span>
                </div>
                {stageItems.length === 0 ? (
                  <p className="text-[11px] text-slate-400 py-4 text-center">No applications</p>
                ) : (
                  <div className="space-y-2.5">
                    {stageItems.map((entry) => (
                      <div
                        key={entry.id}
                        className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700 space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <span className="font-bold text-slate-900 dark:text-white block truncate">
                              {entry.jobTitle}
                            </span>
                            <span className="text-[11px] text-slate-500 dark:text-slate-400 block truncate">
                              {entry.companyName}
                            </span>
                          </div>
                          {entry.jobUrl && (
                            <a
                              href={entry.jobUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-blue-600 dark:text-blue-400 shrink-0"
                              aria-label="Open Job Link"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          )}
                        </div>
                        <select
                          aria-label={`Change status for ${entry.jobTitle}`}
                          value={entry.status}
                          onChange={(e) => onUpdateEntry?.(entry.id, { status: e.target.value })}
                          className="w-full px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-semibold"
                        >
                          {APPLICATION_STAGES.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        /* Timeline / List View */
        <div className="space-y-3 text-xs">
          {filtered.map((entry) => (
            <div
              key={entry.id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-4 sm:p-5 shadow-xs space-y-3"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
                      {entry.jobTitle}
                    </h3>
                    <span
                      className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${
                        STAGE_BADGE_STYLES[entry.status] || STAGE_BADGE_STYLES.Saved
                      }`}
                    >
                      {entry.status}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-slate-500 dark:text-slate-400">
                    <span className="font-semibold text-slate-700 dark:text-slate-300">
                      {entry.companyName}
                    </span>
                    {entry.applicationDate && (
                      <span className="inline-flex items-center space-x-1">
                        <Calendar className="w-3 h-3" />
                        <span>Applied: {entry.applicationDate}</span>
                      </span>
                    )}
                    {entry.followUpDate && (
                      <span className="inline-flex items-center space-x-1 text-amber-700 dark:text-amber-300 font-semibold">
                        <Calendar className="w-3 h-3" />
                        <span>Follow-up: {entry.followUpDate}</span>
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <select
                    aria-label={`Application status for ${entry.jobTitle}`}
                    value={entry.status}
                    onChange={(e) => {
                      const nextStatus = e.target.value;
                      const patch = { status: nextStatus };
                      if (nextStatus === "Applied" && !entry.applicationDate) {
                        patch.applicationDate = new Date().toISOString().split("T")[0];
                      }
                      onUpdateEntry?.(entry.id, patch);
                    }}
                    className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-bold"
                  >
                    {APPLICATION_STAGES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>

                  {entry.jobUrl && (
                    <a
                      href={entry.jobUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-blue-600 dark:text-blue-400 font-bold hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      <span>Posting</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}

                  <button
                    type="button"
                    onClick={() => onDeleteEntry?.(entry.id)}
                    className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400"
                    title="Delete from tracker"
                    aria-label="Delete application"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Follow-up Date & Notes Editor */}
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                {editingNotesId === entry.id ? (
                  <div className="flex flex-1 flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={draftNotes}
                      onChange={(e) => setDraftNotes(e.target.value)}
                      placeholder="Add personal interview notes..."
                      className="flex-1 min-w-[200px] px-3 py-1.5 rounded-xl border border-blue-300 dark:border-blue-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        onUpdateEntry?.(entry.id, { notes: draftNotes });
                        setEditingNotesId(null);
                      }}
                      className="px-3 py-1.5 bg-blue-600 text-white font-bold rounded-xl"
                    >
                      Save Note
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingNotesId(null)}
                      className="px-2.5 py-1.5 text-slate-500 font-semibold"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center space-x-2 text-slate-600 dark:text-slate-300">
                    <span className="italic">
                      {entry.notes ? entry.notes : "No personal notes added."}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingNotesId(entry.id);
                        setDraftNotes(entry.notes || "");
                      }}
                      className="text-blue-600 dark:text-blue-400 font-bold hover:underline shrink-0"
                    >
                      {entry.notes ? "Edit note" : "+ Add note"}
                    </button>
                  </div>
                )}

                <div className="flex items-center space-x-2 shrink-0">
                  <span className="text-[11px] text-slate-400">Follow-up:</span>
                  <input
                    type="date"
                    aria-label={`Follow-up date for ${entry.jobTitle}`}
                    value={entry.followUpDate || ""}
                    onChange={(e) => onUpdateEntry?.(entry.id, { followUpDate: e.target.value })}
                    className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[11px]"
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
