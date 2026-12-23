import { useState } from 'react';
import { ArrowRight, Check, Copy, Download } from 'lucide-react';

interface CodeViewerProps {
  filename: 'Code.gs' | 'index.html';
  title: string;
  description: string;
  code: string;
  highlights: { label: string; detail: string }[];
  nextActionLabel: string;
  onNextAction: () => void;
  onToast: (text: string, tone?: 'default' | 'success' | 'error') => void;
}

export function CodeViewer({
  filename,
  title,
  description,
  code,
  highlights,
  nextActionLabel,
  onNextAction,
  onToast,
}: CodeViewerProps) {
  const [copied, setCopied] = useState(false);

  const lines = code.split('\n');
  const byteSizeKb = (new Blob([code]).size / 1024).toFixed(1);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      onToast(`${filename} 코드를 클립보드에 복사했습니다.`, 'success');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      onToast('복사 권한이 필요합니다. 코드를 직접 선택해 복사해 주세요.', 'error');
    }
  };

  const handleDownload = () => {
    const mimeType = filename.endsWith('.html')
      ? 'text/html;charset=utf-8'
      : 'text/plain;charset=utf-8';
    const blob = new Blob([code], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    onToast(`${filename} 파일을 다운로드했습니다.`, 'success');
  };

  return (
    <section className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-10">
      <div className="flex flex-col gap-5 border-b border-slate-200 pb-7 md:flex-row md:items-end md:justify-between">
        <div className="max-w-2xl">
          <div className="mb-2 flex items-center gap-2 text-xs text-slate-500">
            <span className="font-mono font-medium text-indigo-600">{filename}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{lines.length}줄</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{byteSizeKb} KB</span>
          </div>
          <h1 className="text-balance text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            {title}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600 sm:text-base">{description}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50"
          >
            <Download className="h-4 w-4" />
            파일 저장
          </button>

          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-lg bg-indigo-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-indigo-700"
          >
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            {copied ? '복사 완료' : '전체 코드 복사'}
          </button>
        </div>
      </div>

      {/* Highlights row */}
      <div className="grid grid-cols-1 gap-4 py-6 sm:grid-cols-3">
        {highlights.map((item) => (
          <div key={item.label} className="rounded-xl border border-slate-200 bg-white p-4">
            <h2 className="text-sm font-semibold text-slate-900">{item.label}</h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">{item.detail}</p>
          </div>
        ))}
      </div>

      {/* Code Block */}
      <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-950">
        <div className="flex items-center justify-between border-b border-slate-800 bg-slate-900 px-4 py-2.5">
          <span className="font-mono text-xs font-medium text-slate-200">{filename}</span>
          <span className="text-xs text-slate-400">
            수업 설정에서 제목·안내 문구를 바꾸면 자동 갱신됩니다
          </span>
        </div>

        <div className="code-scroll max-h-[620px] overflow-auto">
          <table className="w-full border-collapse font-mono text-[13px] leading-6">
            <tbody>
              {lines.map((line, idx) => (
                <tr key={idx} className="hover:bg-slate-900/70">
                  <td className="w-12 select-none px-4 text-right align-top text-slate-600 tabular-nums">
                    {idx + 1}
                  </td>
                  <td className="whitespace-pre pr-6 text-slate-100">{line || ' '}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="mt-6 flex justify-end">
        <button
          type="button"
          onClick={onNextAction}
          className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-semibold text-indigo-600 transition-colors hover:bg-indigo-50"
        >
          {nextActionLabel}
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </section>
  );
}
