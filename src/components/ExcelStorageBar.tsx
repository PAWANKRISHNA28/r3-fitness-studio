import React, { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Download,
  FileSpreadsheet,
  FolderOpen,
  HelpCircle,
  Plus,
  RefreshCw,
  Sparkles,
  Unlink,
  Upload,
  X,
} from 'lucide-react';
import { isFileSystemAccessSupported } from '../utils/excelEngine';

interface ExcelStorageBarProps {
  isLinked: boolean;
  fileName: string | null;
  isSyncing: boolean;
  lastSyncedText: string | null;
  onLinkCreateNew: () => void;
  onLinkOpenExisting: () => void;
  onUnlink: () => void;
  onManualSync: () => void;
  onDownloadExcel: () => void;
  onImportExcelFile: (file: File) => void;
}

export const ExcelStorageBar: React.FC<ExcelStorageBarProps> = ({
  isLinked,
  fileName,
  isSyncing,
  lastSyncedText,
  onLinkCreateNew,
  onLinkOpenExisting,
  onUnlink,
  onManualSync,
  onDownloadExcel,
  onImportExcelFile,
}) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const hasFSA = isFileSystemAccessSupported();

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onImportExcelFile(file);
      e.target.value = '';
    }
  };

  return (
    <>
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-white/10 bg-[#0D0D0D]/90 p-1.5 backdrop-blur-xl">
        {/* Hidden File Input for fallback Import */}
        <input
          ref={fileInputRef}
          type="file"
          accept=".xlsx, .xls"
          onChange={handleFileChange}
          className="hidden"
          aria-hidden="true"
        />

        {/* Live Sync Indicator Badge */}
        {isLinked ? (
          <div
            title={`Active live-sync to ${fileName || 'R3_Fitness_Studio_Database.xlsx'}${
              lastSyncedText ? ` · ${lastSyncedText}` : ''
            }`}
            className="flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-950/25 px-2.5 py-1.5 text-xs text-emerald-200"
          >
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
            </span>
            <span className="font-medium">
              Excel Linked: <strong className="font-semibold text-white">{fileName || 'R3_Fitness_Studio_Database.xlsx'}</strong>
            </span>
            {lastSyncedText && (
              <span className="hidden font-mono-tabular text-[10px] text-emerald-300/70 sm:inline">
                ({lastSyncedText})
              </span>
            )}
          </div>
        ) : (
          <div
            title="Data is cached in browser. Link a local Excel (.xlsx) file on your PC for permanent offline auto-sync."
            className="flex items-center gap-2 rounded-lg border border-amber-500/25 bg-amber-950/20 px-2.5 py-1.5 text-xs text-amber-200"
          >
            <span className="h-2 w-2 rounded-full bg-amber-400 shadow-[0_0_6px_#fbbf24]" />
            <span className="font-medium">Browser Cache (Link Excel)</span>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex items-center gap-1.5">
          {isLinked ? (
            <>
              {/* Sync Now Button */}
              <button
                type="button"
                onClick={onManualSync}
                disabled={isSyncing}
                title="Force write updated 3-sheet workbook to linked Excel file on disk"
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#141414] px-2.5 py-1.5 text-xs font-semibold text-white transition-colors hover:border-white/25 hover:bg-[#202020] disabled:opacity-50"
              >
                <RefreshCw className={`h-3 w-3 ${isSyncing ? 'animate-spin text-emerald-400' : 'text-[#A3A3A3]'}`} />
                <span className="hidden sm:inline">{isSyncing ? 'Saving...' : 'Sync Now'}</span>
              </button>

              {/* Unlink / Options */}
              <button
                type="button"
                onClick={() => setIsModalOpen(true)}
                title="Manage Excel file link"
                className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#141414] px-2 py-1.5 text-xs text-[#A3A3A3] hover:border-white/20 hover:text-white"
              >
                <FileSpreadsheet className="h-3.5 w-3.5" />
                <span className="hidden md:inline">Options</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setIsModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#6D001A] bg-[#6D001A]/60 px-3 py-1.5 text-xs font-semibold text-white shadow-[0_0_16px_rgba(109,0,26,0.35)] transition-all hover:border-[#8A0021] hover:bg-[#8A0021]"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-[#FF99AC]" />
              <span>Link / Create Excel File</span>
            </button>
          )}

          {/* Fallback Download Excel */}
          <button
            type="button"
            onClick={onDownloadExcel}
            title="Download full 3-sheet Excel workbook (Members, Reminder_Logs, Settings)"
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#141414] px-2.5 py-1.5 text-xs font-medium text-white transition-colors hover:border-white/25 hover:bg-[#202020]"
          >
            <Download className="h-3 w-3 text-[#A3A3A3]" />
            <span className="hidden lg:inline">Download .xlsx</span>
          </button>

          {/* Fallback Import Excel */}
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            title="Import an existing .xlsx file from your PC"
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#141414] px-2.5 py-1.5 text-xs font-medium text-white transition-colors hover:border-white/25 hover:bg-[#202020]"
          >
            <Upload className="h-3 w-3 text-[#A3A3A3]" />
            <span className="hidden lg:inline">Import .xlsx</span>
          </button>
        </div>
      </div>

      {/* Link / Create Excel Modal */}
      {isModalOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] bg-black/80 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto"
            onClick={() => setIsModalOpen(false)}
            role="dialog"
            aria-modal="true"
          >
            <div
              className="relative z-10 w-[95vw] sm:max-w-xl my-auto max-h-[88dvh] overflow-y-auto rounded-2xl border border-white/15 bg-[#0D0D0D]/95 p-4 sm:p-6 shadow-[0_24px_80px_rgba(0,0,0,0.95)] backdrop-blur-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-white/10 pb-4">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-emerald-500/30 bg-emerald-950/40 text-emerald-300 shadow-[0_0_16px_rgba(16,185,129,0.25)]">
                    <FileSpreadsheet className="h-5 w-5" />
                  </span>
                  <div>
                    <h3 className="font-display text-base font-bold text-white">
                      Excel Database Control
                    </h3>
                    <p className="text-xs text-[#A3A3A3]">
                      100% Local PC Storage &middot; Zero Cloud Database Required
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="rounded-lg p-1.5 text-[#A3A3A3] hover:bg-[#141414] hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="my-5 space-y-3.5 text-xs text-[#A3A3A3]">
                <div className="rounded-xl border border-white/10 bg-[#141414] p-3.5">
                  <div className="flex items-center gap-2 font-semibold text-white">
                    <Sparkles className="h-3.5 w-3.5 text-[#FF99AC]" />
                    <span>How Local Excel Sync Works:</span>
                  </div>
                  <p className="mt-1 leading-relaxed">
                    Your gym data is stored directly inside a real Excel workbook (
                    <strong className="text-white">R3_Fitness_Studio_Database.xlsx</strong>) on your computer with 4 dedicated sheets:
                  </p>
                  <ul className="mt-2 space-y-1 list-disc pl-4 text-white/90">
                    <li><strong className="text-emerald-300">Sheet 1 (Members):</strong> Name, Phone, Email, Date of Birth, Plan, Fee, Start, Expiry, Days Left &amp; Status</li>
                    <li><strong className="text-emerald-300">Sheet 2 (Reminder_Logs):</strong> Log ID, Member details, Template Type &amp; Dispatch Timestamp</li>
                    <li><strong className="text-emerald-300">Sheet 3 (Settings):</strong> Studio Name, UPI ID, 6-Digit PIN &amp; Customizable WhatsApp Templates</li>
                    <li><strong className="text-emerald-300">Sheet 4 (Receipts):</strong> Receipt No., Plan, Sub Total, Discount, Net Paid, Method, Status &amp; Notes</li>
                  </ul>
                </div>

                {isLinked && (
                  <div className="flex items-center justify-between rounded-xl border border-emerald-500/30 bg-emerald-950/20 p-3">
                    <div className="flex items-center gap-2 text-emerald-200">
                      <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_6px_#34d399]" />
                      <span>Currently linked to: <strong className="text-white">{fileName}</strong></span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onUnlink();
                        setIsModalOpen(false);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-red-500/30 bg-red-950/30 px-2.5 py-1 text-xs font-semibold text-red-300 transition-colors hover:bg-red-900/40"
                    >
                      <Unlink className="h-3 w-3" />
                      <span>Unlink File</span>
                    </button>
                  </div>
                )}

                {hasFSA ? (
                  <div className="grid grid-cols-1 gap-2.5 pt-1 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => {
                        setIsModalOpen(false);
                        onLinkCreateNew();
                      }}
                      className="flex flex-col items-start rounded-xl border border-[#6D001A] bg-[#6D001A]/30 p-3.5 text-left transition-all hover:border-[#8A0021] hover:bg-[#6D001A]/50"
                    >
                      <span className="flex items-center gap-1.5 font-semibold text-white">
                        <Plus className="h-4 w-4 text-[#FF99AC]" />
                        Create New Excel File
                      </span>
                      <span className="mt-1 text-[11px] text-[#A3A3A3]">
                        Creates a fresh <span className="text-white">R3_Fitness_Studio_Database.xlsx</span> on your PC and starts auto-saving.
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setIsModalOpen(false);
                        onLinkOpenExisting();
                      }}
                      className="flex flex-col items-start rounded-xl border border-white/10 bg-[#141414] p-3.5 text-left transition-all hover:border-white/25 hover:bg-[#202020]"
                    >
                      <span className="flex items-center gap-1.5 font-semibold text-white">
                        <FolderOpen className="h-4 w-4 text-emerald-300" />
                        Link Existing Excel File
                      </span>
                      <span className="mt-1 text-[11px] text-[#A3A3A3]">
                        Select an existing spreadsheet from your drive to sync roster and reminder logs.
                      </span>
                    </button>
                  </div>
                ) : (
                  <div className="rounded-xl border border-amber-500/25 bg-amber-950/20 p-3 text-amber-200">
                    <div className="flex items-center gap-1.5 font-semibold">
                      <HelpCircle className="h-3.5 w-3.5" />
                      <span>Manual Mode (Browser without File System API)</span>
                    </div>
                    <p className="mt-1 text-[11px] text-[#A3A3A3]">
                      Your browser does not support direct background file writing. Use the Download and Import buttons below to save or load your 3-sheet Excel database anytime.
                    </p>
                  </div>
                )}

                {/* Download / Import fallbacks inside modal */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-4">
                  <button
                    type="button"
                    onClick={() => {
                      setIsModalOpen(false);
                      onDownloadExcel();
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#141414] px-3 py-2 text-xs font-semibold text-white hover:bg-[#222]"
                  >
                    <Download className="h-3.5 w-3.5 text-[#A3A3A3]" />
                    <span>Download Backup (.xlsx)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setIsModalOpen(false);
                      fileInputRef.current?.click();
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#141414] px-3 py-2 text-xs font-semibold text-white hover:bg-[#222]"
                  >
                    <Upload className="h-3.5 w-3.5 text-[#A3A3A3]" />
                    <span>Import from Excel File</span>
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
};
