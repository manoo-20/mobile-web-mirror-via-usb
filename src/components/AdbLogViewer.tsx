import React from 'react';
import { AdbLogEntry } from '../types';
import { Terminal, Trash2, Copy, Check } from 'lucide-react';

interface AdbLogViewerProps {
  logs: AdbLogEntry[];
  onClearLogs: () => void;
}

export const AdbLogViewer: React.FC<AdbLogViewerProps> = ({ logs, onClearLogs }) => {
  const [copied, setCopied] = React.useState(false);

  const handleCopy = () => {
    const text = logs.map(l => `[${l.timestamp}] ${l.command}`).join('\n');
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-col h-[280px]">
      <div className="flex items-center justify-between pb-3 border-b border-slate-800 mb-2">
        <div className="flex items-center gap-2">
          <Terminal className="w-4 h-4 text-blue-400" />
          <h3 className="text-xs font-bold text-slate-200">Live ADB Command Telemetry</h3>
          <span className="text-[10px] px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-400 font-mono">
            {logs.length} events
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            onClick={handleCopy}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition-all text-xs flex items-center gap-1"
            title="Copy command history"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
          </button>
          <button
            onClick={onClearLogs}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-rose-400 transition-all text-xs"
            title="Clear logs"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto font-mono text-[11px] space-y-1.5 pr-1 text-slate-300">
        {logs.length === 0 ? (
          <div className="h-full flex items-center justify-center text-slate-500 italic text-xs">
            Awaiting ADB inputs (Click, swipe, or type on phone screen)
          </div>
        ) : (
          logs.map((log) => (
            <div
              key={log.id}
              className="flex items-start gap-2 p-1.5 rounded bg-slate-950/60 border border-slate-800/60 hover:border-slate-700 transition-colors"
            >
              <span className="text-[10px] text-slate-500 shrink-0">{log.timestamp}</span>
              <span
                className={`text-[10px] font-bold px-1.5 py-0.2 rounded shrink-0 uppercase ${
                  log.type === 'tap'
                    ? 'bg-blue-500/20 text-blue-400'
                    : log.type === 'swipe'
                    ? 'bg-purple-500/20 text-purple-400'
                    : log.type === 'keyevent'
                    ? 'bg-amber-500/20 text-amber-400'
                    : log.type === 'text'
                    ? 'bg-emerald-500/20 text-emerald-400'
                    : 'bg-slate-700 text-slate-300'
                }`}
              >
                {log.type}
              </span>
              <code className="text-slate-300 break-all">{log.command}</code>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
