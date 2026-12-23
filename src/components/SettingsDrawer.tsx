import { RotateCcw, X } from 'lucide-react';
import { BoardConfig } from '../types';

interface SettingsDrawerProps {
  open: boolean;
  config: BoardConfig;
  onChange: (next: BoardConfig) => void;
  onClose: () => void;
  onResetSamples: () => void;
  onResetConfig: () => void;
}

export function SettingsDrawer({
  open,
  config,
  onChange,
  onClose,
  onResetSamples,
  onResetConfig,
}: SettingsDrawerProps) {
  if (!open) return null;

  const update = <K extends keyof BoardConfig>(key: K, value: BoardConfig[K]) => {
    onChange({ ...config, [key]: value });
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40" role="dialog" aria-modal="true" aria-labelledby="settings-title">
      <div className="flex h-full w-full max-w-md flex-col border-l border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h2 id="settings-title" className="text-base font-bold text-slate-900">
            수업 기본 설정
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="설정 닫기"
            className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto px-6 py-6">
          <p className="text-sm leading-relaxed text-slate-600">
            수업 제목과 안내 문구를 수정하면 미리보기 화면과 복사할{' '}
            <span className="font-mono text-xs text-slate-800">Code.gs</span> ·{' '}
            <span className="font-mono text-xs text-slate-800">index.html</span> 코드에 즉시 반영됩니다.
          </p>

          <div className="space-y-4">
            <div>
              <label htmlFor="cfg-title" className="mb-1.5 block text-sm font-semibold text-slate-900">
                수업 제목
              </label>
              <input
                id="cfg-title"
                type="text"
                value={config.classTitle}
                onChange={(e) => update('classTitle', e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-100"
              />
            </div>

            <div>
              <label htmlFor="cfg-subtitle" className="mb-1.5 block text-sm font-semibold text-slate-900">
                안내 문구
              </label>
              <textarea
                id="cfg-subtitle"
                rows={3}
                value={config.classSubtitle}
                onChange={(e) => update('classSubtitle', e.target.value)}
                className="w-full resize-none rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm leading-relaxed text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-100"
              />
            </div>

            <div>
              <label htmlFor="cfg-placeholder" className="mb-1.5 block text-sm font-semibold text-slate-900">
                질문 입력 예시 문구
              </label>
              <input
                id="cfg-placeholder"
                type="text"
                value={config.placeholderText}
                onChange={(e) => update('placeholderText', e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-100"
              />
            </div>

            <div>
              <label htmlFor="cfg-max" className="mb-1.5 flex items-center justify-between text-sm font-semibold text-slate-900">
                <span>질문 최대 글자 수</span>
                <span className="font-mono text-xs font-medium text-indigo-600 tabular-nums">
                  {config.maxQuestionLength}자
                </span>
              </label>
              <input
                id="cfg-max"
                type="range"
                min={100}
                max={800}
                step={50}
                value={config.maxQuestionLength}
                onChange={(e) => update('maxQuestionLength', Number(e.target.value))}
                className="w-full accent-indigo-600"
              />
            </div>
          </div>

          <div className="border-t border-slate-200 pt-6">
            <h3 className="mb-1 text-sm font-bold text-slate-900">미리보기 전용 체험 코드</h3>
            <p className="mb-4 text-xs leading-relaxed text-slate-500">
              실제 배포 시에는 보안상 코드에 포함되지 않으며, Apps Script 프로젝트 설정의 스크립트 속성으로 직접 입력합니다.
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="cfg-code" className="mb-1.5 block text-xs font-semibold text-slate-700">
                  체험용 입장 코드
                </label>
                <input
                  id="cfg-code"
                  type="text"
                  value={config.previewEntryCode}
                  onChange={(e) => update('previewEntryCode', e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-100"
                />
              </div>
              <div>
                <label htmlFor="cfg-pin" className="mb-1.5 block text-xs font-semibold text-slate-700">
                  체험용 교수자 비밀번호
                </label>
                <input
                  id="cfg-pin"
                  type="text"
                  value={config.previewAdminPass}
                  onChange={(e) => update('previewAdminPass', e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-100"
                />
              </div>
            </div>
          </div>

          <div className="border-t border-slate-200 pt-6">
            <h3 className="mb-3 text-sm font-bold text-slate-900">데이터 관리</h3>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={onResetSamples}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                예시 질문 초기화
              </button>
              <button
                type="button"
                onClick={onResetConfig}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50"
              >
                기본 설정 복원
              </button>
            </div>
          </div>
        </div>

        <div className="flex justify-end border-t border-slate-200 px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="whitespace-nowrap rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-indigo-700"
          >
            적용하고 닫기
          </button>
        </div>
      </div>
    </div>
  );
}
