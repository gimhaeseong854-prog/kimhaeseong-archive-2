import { useState } from 'react';
import { Check, Copy, ExternalLink } from 'lucide-react';
import { BoardConfig } from '../types';

interface DeployGuideProps {
  config: BoardConfig;
  completedSteps: number[];
  onToggleStep: (stepNumber: number) => void;
  onGoToTab: (tab: 'code' | 'html') => void;
  onToast: (text: string, tone?: 'default' | 'success' | 'error') => void;
}

export function DeployGuide({
  config,
  completedSteps,
  onToggleStep,
  onGoToTab,
  onToast,
}: DeployGuideProps) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const copyText = async (key: string, value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      onToast(`${label} 값을 복사했습니다.`, 'success');
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      onToast('클립보드 복사에 실패했습니다.', 'error');
    }
  };

  const progress = Math.round((completedSteps.length / 6) * 100);

  const steps = [
    {
      num: 1,
      title: '새 구글 스프레드시트 만들기',
      summary: 'Google 스프레드시트에서 새 문서를 만들고, 알아보기 쉽게 "수업 익명 질문 게시판"처럼 제목을 지정합니다.',
      details: [
        '시트 탭이나 열 제목은 직접 만들지 않아도 됩니다. 첫 실행 시 Questions와 Likes 시트가 자동 생성됩니다.',
      ],
    },
    {
      num: 2,
      title: 'Apps Script 편집기 열기',
      summary: '상단 메뉴에서 [확장 프로그램] → [Apps Script]를 클릭해 스크립트 프로젝트 편집기를 엽니다.',
      details: [
        '편집기가 열리면 프로젝트 이름도 수업에 맞게 변경해 두면 관리하기 편합니다.',
      ],
    },
    {
      num: 3,
      title: 'Code.gs와 index.html 파일 2개 붙여넣기',
      summary: '기본으로 있는 Code.gs 내용을 지우고 본 웹앱의 Code.gs 탭 코드를 붙여넣은 뒤, 좌측 [파일] 옆 + 버튼 → [HTML]을 눌러 파일 이름을 정확히 index로 만들고 index.html 코드를 붙여넣습니다.',
      details: [
        '파일 이름은 대소문자를 지켜 정확히 index (자동으로 index.html 표시)로 만들어 주세요.',
        '붙여넣은 뒤 Ctrl + S (Mac은 Cmd + S)로 두 파일을 모두 저장합니다.',
      ],
      actions: true,
    },
    {
      num: 4,
      title: '스크립트 속성으로 입장 코드와 교수자 비밀번호 설정하기',
      summary: '좌측 메뉴 [프로젝트 설정(톱니바퀴)] 맨 아래 [스크립트 속성]에 아래 항목을 추가하고 저장합니다.',
      details: [
        '비밀번호가 코드 본문에 노출되지 않으므로, 매 학기/주차마다 여기서 값만 바꾸면 됩니다.',
      ],
      showPropsTable: true,
    },
    {
      num: 5,
      title: '초기 권한 승인 및 웹 앱으로 배포하기',
      summary: '상단 편집기에서 initializeSheets 함수를 선택해 한 번 실행해 권한을 승인한 뒤, 우측 상단 [배포] → [새 배포]를 클릭합니다.',
      details: [
        '유형 선택: 웹 앱 (톱니바퀴 아이콘)',
        '실행 사용자: 나 (내 Google 계정)',
        '액세스 권한이 있는 사용자: 모든 사용자 (학생이 Google 로그인 없이 바로 입장 가능)',
        '처음 실행 시 "Google에서 확인하지 않은 앱" 경고가 뜨면 [고급] → [프로젝트로 이동(안전하지 않음)]을 눌러 본인이 만든 스크립트 실행을 허용합니다.',
      ],
      showDeployTable: true,
    },
    {
      num: 6,
      title: '배포 URL과 입장 코드를 학생에게 공유하기',
      summary: '생성이 끝나면 표시되는 웹 앱 URL(https://script.google.com/macros/s/.../exec)을 복사해 QR 코드나 LMS 공지로 공유하고, 수업 입장 코드를 칠판에 안내합니다.',
      details: [
        '코드를 수정한 뒤 다시 올릴 때는 [배포] → [배포 관리] → 연필 아이콘 → 버전을 [새 버전]으로 변경해야 반영됩니다.',
      ],
    },
  ];

  const scriptProps = [
    {
      key: 'CLASS_CODE',
      required: '필수',
      example: config.previewEntryCode || 'CLASS2026',
      note: '학생이 입장할 때 입력하는 코드',
    },
    {
      key: 'ADMIN_PASSWORD',
      required: '필수',
      example: config.previewAdminPass || '원하는 비밀번호',
      note: '교수자 모드(고정·답변·삭제) 비밀번호',
    },
    {
      key: 'CLASS_TITLE',
      required: '선택',
      example: config.classTitle,
      note: '미설정 시 Code.gs 기본 제목 사용',
    },
    {
      key: 'CLASS_SUBTITLE',
      required: '선택',
      example: config.classSubtitle,
      note: '미설정 시 Code.gs 기본 안내 문구 사용',
    },
  ];

  return (
    <section className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-10">
      <div className="flex flex-col gap-5 border-b border-slate-200 pb-7 md:flex-row md:items-end md:justify-between">
        <div className="max-w-2xl">
          <p className="mb-2 text-xs font-semibold text-indigo-600">Google Sheets · Apps Script</p>
          <h1 className="text-balance text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            5분 배포 가이드
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600 sm:text-base">
            아래 6단계를 순서대로 체크하며 따라 하면 별도 서버 비용 없이 바로 수업에서 쓸 수 있는 익명 질문 게시판이 완성됩니다.
          </p>
        </div>

        <div className="w-full md:w-56">
          <div className="mb-1.5 flex items-center justify-between text-xs font-medium text-slate-600 tabular-nums">
            <span>배포 진행률</span>
            <span className="text-indigo-700">{completedSteps.length} / 6 단계</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
            <div
              className="h-full rounded-full bg-indigo-600 transition-all duration-200"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      </div>

      {/* Checklist Steps */}
      <div className="mt-7 space-y-4">
        {steps.map((step) => {
          const done = completedSteps.includes(step.num);
          return (
            <article
              key={step.num}
              className={`rounded-2xl border p-5 transition-colors sm:p-6 ${
                done ? 'border-emerald-200 bg-emerald-50/25' : 'border-slate-200 bg-white'
              }`}
            >
              <div className="flex items-start gap-4">
                <button
                  type="button"
                  onClick={() => onToggleStep(step.num)}
                  aria-pressed={done}
                  aria-label={`${step.num}단계 완료 체크`}
                  className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border font-mono text-xs font-semibold transition-colors ${
                    done
                      ? 'border-emerald-600 bg-emerald-600 text-white'
                      : 'border-slate-300 bg-white text-slate-600 hover:border-indigo-400 hover:text-indigo-600'
                  }`}
                >
                  {done ? <Check className="h-4 w-4" /> : step.num}
                </button>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2
                      className={`text-base font-bold ${
                        done ? 'text-slate-600 line-through' : 'text-slate-900'
                      }`}
                    >
                      0{step.num}. {step.title}
                    </h2>
                  </div>

                  <p className="mt-2 text-sm leading-relaxed text-slate-600">{step.summary}</p>

                  <ul className="mt-3 space-y-1.5 text-sm text-slate-600">
                    {step.details.map((line, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <span aria-hidden="true" className="mt-2 h-1 w-1 shrink-0 rounded-full bg-slate-400" />
                        <span className="leading-relaxed">{line}</span>
                      </li>
                    ))}
                  </ul>

                  {step.actions && (
                    <div className="mt-4 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => onGoToTab('code')}
                        className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-indigo-600 hover:border-indigo-200 hover:bg-indigo-50"
                      >
                        Code.gs 코드 열기
                        <ExternalLink className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onGoToTab('html')}
                        className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-indigo-600 hover:border-indigo-200 hover:bg-indigo-50"
                      >
                        index.html 코드 열기
                        <ExternalLink className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}

                  {step.showPropsTable && (
                    <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200">
                      <table className="w-full min-w-[540px] border-collapse text-left text-xs">
                        <thead className="bg-slate-50 text-slate-600">
                          <tr>
                            <th className="px-3.5 py-2.5 font-semibold">속성 이름</th>
                            <th className="px-3.5 py-2.5 font-semibold">구분</th>
                            <th className="px-3.5 py-2.5 font-semibold">예시 값</th>
                            <th className="px-3.5 py-2.5 font-semibold">설명</th>
                            <th className="px-3.5 py-2.5 text-right font-semibold">복사</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 bg-white">
                          {scriptProps.map((prop) => (
                            <tr key={prop.key}>
                              <td className="px-3.5 py-2.5 font-mono font-medium text-slate-900">
                                {prop.key}
                              </td>
                              <td className="px-3.5 py-2.5 text-slate-600">{prop.required}</td>
                              <td className="max-w-[180px] truncate px-3.5 py-2.5 font-mono text-slate-700">
                                {prop.example}
                              </td>
                              <td className="px-3.5 py-2.5 text-slate-500">{prop.note}</td>
                              <td className="px-3.5 py-2.5 text-right">
                                <button
                                  type="button"
                                  onClick={() => copyText(prop.key, prop.key, prop.key)}
                                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                                >
                                  {copiedKey === prop.key ? (
                                    <Check className="h-3 w-3 text-emerald-600" />
                                  ) : (
                                    <Copy className="h-3 w-3" />
                                  )}
                                  이름 복사
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {step.showDeployTable && (
                    <div className="mt-4 overflow-hidden rounded-xl border border-slate-200">
                      <table className="w-full border-collapse text-left text-xs">
                        <tbody className="divide-y divide-slate-100 bg-white">
                          <tr>
                            <th className="w-48 bg-slate-50 px-4 py-2.5 font-semibold text-slate-700">
                              배포 유형
                            </th>
                            <td className="px-4 py-2.5 text-slate-900">웹 앱</td>
                          </tr>
                          <tr>
                            <th className="bg-slate-50 px-4 py-2.5 font-semibold text-slate-700">
                              다음 사용자로 실행
                            </th>
                            <td className="px-4 py-2.5 font-medium text-slate-900">
                              나 (스프레드시트 소유자 계정)
                            </td>
                          </tr>
                          <tr>
                            <th className="bg-slate-50 px-4 py-2.5 font-semibold text-slate-700">
                              액세스 권한이 있는 사용자
                            </th>
                            <td className="px-4 py-2.5 font-medium text-indigo-700">
                              모든 사용자 (Google 로그인 없이 입장 코드로만 참여)
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {/* Sheet Structure Reference */}
      <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="text-base font-bold text-slate-900">자동 생성되는 구글 시트 구조</h2>
        <p className="mt-1.5 text-sm text-slate-600">
          첫 실행 시 스프레드시트에 아래 2개의 시트가 자동으로 생성되며 질문과 공감 기록을 분리해 관리합니다.
        </p>

        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
            <h3 className="font-mono text-sm font-semibold text-slate-900">Questions</h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              id · category · content · createdAt · likesCount · isPinned · isAnswered · isDeleted
            </p>
            <p className="mt-2 text-xs text-slate-500">
              삭제한 질문도 시트에서는 isDeleted = TRUE로 표시되어 수업 기록을 안전하게 복구할 수 있습니다.
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
            <h3 className="font-mono text-sm font-semibold text-slate-900">Likes</h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              questionId · voterHash · likedAt
            </p>
            <p className="mt-2 text-xs text-slate-500">
              브라우저 익명 토큰의 해시값만 저장해 1인당 1회 공감 토글과 중복 방지를 처리합니다.
            </p>
          </div>
        </div>
      </div>

      {/* Troubleshooting */}
      <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="text-base font-bold text-slate-900">자주 묻는 문제 해결</h2>
        <dl className="mt-4 space-y-4 text-sm">
          <div>
            <dt className="font-semibold text-slate-900">
              &ldquo;CLASS_CODE가 아직 설정되지 않았습니다&rdquo; 문구가 떠요.
            </dt>
            <dd className="mt-1 text-slate-600">
              Apps Script 좌측 톱니바퀴([프로젝트 설정]) 맨 아래 [스크립트 속성]에 CLASS_CODE와 ADMIN_PASSWORD를 저장했는지 확인해 주세요. 저장 후 새로고침하면 바로 적용됩니다.
            </dd>
          </div>
          <div className="border-t border-slate-100 pt-4">
            <dt className="font-semibold text-slate-900">
              코드를 수정했는데 학생 화면이 바뀌지 않아요.
            </dt>
            <dd className="mt-1 text-slate-600">
              저장만으로는 기존 웹 앱 URL이 갱신되지 않습니다. [배포] → [배포 관리] → 우측 연필 아이콘 → 버전을 [새 버전]으로 선택해 다시 배포해 주세요.
            </dd>
          </div>
          <div className="border-t border-slate-100 pt-4">
            <dt className="font-semibold text-slate-900">
              수업이 끝난 뒤 다음 주 새 질문만 받고 싶어요.
            </dt>
            <dd className="mt-1 text-slate-600">
              Questions와 Likes 시트의 2행부터 내용만 지우면 됩니다. 1행 헤더와 스크립트 속성은 그대로 유지하면 동일한 주소로 다음 수업을 이어갈 수 있습니다.
            </dd>
          </div>
        </dl>
      </div>
    </section>
  );
}
