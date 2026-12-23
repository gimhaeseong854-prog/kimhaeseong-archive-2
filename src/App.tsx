import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CodeViewer } from './components/CodeViewer';
import { DeployGuide } from './components/DeployGuide';
import { Header } from './components/Header';
import { LivePreview } from './components/LivePreview';
import { SettingsDrawer } from './components/SettingsDrawer';
import { Toast } from './components/Toast';
import { DEFAULT_BOARD_CONFIG, INITIAL_SAMPLE_QUESTIONS } from './data/sampleQuestions';
import { generateCodeGs, generateIndexHtml } from './generators/appsScriptGenerator';
import { ActiveTab, BoardConfig, QuestionCategory, QuestionItem, ToastMessage } from './types';

const STORAGE_KEYS = {
  questions: 'class_qna_preview_questions_v1',
  likedIds: 'class_qna_preview_likes_v1',
  config: 'class_qna_preview_config_v1',
  steps: 'class_qna_deploy_steps_v1',
};

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('preview');
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [config, setConfig] = useState<BoardConfig>(() =>
    readStorage<BoardConfig>(STORAGE_KEYS.config, DEFAULT_BOARD_CONFIG)
  );
  const [questions, setQuestions] = useState<QuestionItem[]>(() =>
    readStorage<QuestionItem[]>(STORAGE_KEYS.questions, INITIAL_SAMPLE_QUESTIONS)
  );
  const [likedIds, setLikedIds] = useState<string[]>(() =>
    readStorage<string[]>(STORAGE_KEYS.likedIds, ['q-102'])
  );
  const [completedSteps, setCompletedSteps] = useState<number[]>(() =>
    readStorage<number[]>(STORAGE_KEYS.steps, [])
  );

  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.config, JSON.stringify(config));
    } catch {
      // Ignore quota errors
    }
  }, [config]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.questions, JSON.stringify(questions));
    } catch {
      // Ignore quota errors
    }
  }, [questions]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.likedIds, JSON.stringify(likedIds));
    } catch {
      // Ignore quota errors
    }
  }, [likedIds]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.steps, JSON.stringify(completedSteps));
    } catch {
      // Ignore quota errors
    }
  }, [completedSteps]);

  const showToast = useCallback(
    (text: string, tone: 'default' | 'success' | 'error' = 'default') => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
      setToast({ id: Date.now(), text, tone });
      toastTimerRef.current = window.setTimeout(() => {
        setToast(null);
      }, 2600);
    },
    []
  );

  const codeGs = useMemo(() => generateCodeGs(config), [config]);
  const indexHtml = useMemo(() => generateIndexHtml(config), [config]);

  const handleAddQuestion = (category: QuestionCategory, content: string) => {
    const newItem: QuestionItem = {
      id: `q-${Date.now().toString(36)}`,
      category,
      content,
      createdAt: new Date().toISOString(),
      likesCount: 0,
      isPinned: false,
      isAnswered: false,
    };
    setQuestions((prev) => [newItem, ...prev]);
  };

  const handleToggleLike = (id: string) => {
    const alreadyLiked = likedIds.includes(id);
    setLikedIds((prev) => (alreadyLiked ? prev.filter((item) => item !== id) : [...prev, id]));
    setQuestions((prev) =>
      prev.map((q) =>
        q.id === id
          ? { ...q, likesCount: Math.max(0, q.likesCount + (alreadyLiked ? -1 : 1)) }
          : q
      )
    );
  };

  const handleTogglePin = (id: string) => {
    const target = questions.find((q) => q.id === id);
    if (!target) return;
    setQuestions((prev) =>
      prev.map((q) => (q.id === id ? { ...q, isPinned: !q.isPinned } : q))
    );
    showToast(target.isPinned ? '질문 고정을 해제했습니다.' : '질문을 상단에 고정했습니다.');
  };

  const handleToggleAnswered = (id: string) => {
    const target = questions.find((q) => q.id === id);
    if (!target) return;
    setQuestions((prev) =>
      prev.map((q) => (q.id === id ? { ...q, isAnswered: !q.isAnswered } : q))
    );
    showToast(target.isAnswered ? '답변 대기로 변경했습니다.' : '답변 완료로 표시했습니다.');
  };

  const handleDeleteQuestion = (id: string) => {
    setQuestions((prev) => prev.filter((q) => q.id !== id));
    setLikedIds((prev) => prev.filter((item) => item !== id));
    showToast('질문을 삭제했습니다.');
  };

  const handleToggleStep = (stepNumber: number) => {
    setCompletedSteps((prev) =>
      prev.includes(stepNumber)
        ? prev.filter((n) => n !== stepNumber)
        : [...prev, stepNumber].sort((a, b) => a - b)
    );
  };

  const handleResetSamples = () => {
    setQuestions(INITIAL_SAMPLE_QUESTIONS);
    setLikedIds(['q-102']);
    showToast('예시 질문을 초기 상태로 복원했습니다.', 'success');
  };

  const handleResetConfig = () => {
    setConfig(DEFAULT_BOARD_CONFIG);
    showToast('수업 기본 설정을 복원했습니다.', 'success');
  };

  const handleSelectTab = (tab: ActiveTab) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <Header
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      <main className="flex-1">
        {activeTab === 'preview' && (
          <LivePreview
            config={config}
            questions={questions}
            likedIds={likedIds}
            onAddQuestion={handleAddQuestion}
            onToggleLike={handleToggleLike}
            onTogglePin={handleTogglePin}
            onToggleAnswered={handleToggleAnswered}
            onDeleteQuestion={handleDeleteQuestion}
            onToast={showToast}
            onGoToCode={() => handleSelectTab('code')}
          />
        )}

        {activeTab === 'code' && (
          <CodeViewer
            filename="Code.gs"
            title="Apps Script 서버 코드 (Code.gs)"
            description="구글 시트 연동, 자동 시트 초기화, 수업 입장 코드·교수자 비밀번호 검증, 동시 요청 잠금, 1인 1회 공감 토글 로직이 모두 담긴 서버 코드입니다."
            code={codeGs}
            highlights={[
              {
                label: '자동 시트 초기화',
                detail: 'Questions · Likes 시트와 헤더 행이 없으면 자동으로 만들어 수동 편집이 필요 없습니다.',
              },
              {
                label: '동시성 보호',
                detail: 'LockService로 여러 학생이 동시에 질문·공감을 눌러도 데이터 누락을 막습니다.',
              },
              {
                label: '안전한 보안 설계',
                detail: '입장 코드·비밀번호는 스크립트 속성에서 검증하고 수식 주입을 차단합니다.',
              },
            ]}
            nextActionLabel="다음 단계: index.html 코드 보기"
            onNextAction={() => handleSelectTab('html')}
            onToast={showToast}
          />
        )}

        {activeTab === 'html' && (
          <CodeViewer
            filename="index.html"
            title="화면 코드 (index.html)"
            description="Apps Script 웹 앱에서 그대로 렌더링되는 단일 HTML 파일입니다. 모던 화이트·인디고 디자인으로 PC와 학생 스마트폰 모두에서 즉시 사용할 수 있습니다."
            code={indexHtml}
            highlights={[
              {
                label: '별도 빌드 불필요',
                detail: 'HTML·CSS·JS가 한 파일에 포함되어 Apps Script 편집기에 바로 붙여넣으면 끝납니다.',
              },
              {
                label: '모바일 · 프로젝터 최적화',
                detail: '학생 스마트폰 터치 크기와 강의실 화면 가독성, 30초 자동 새로고침을 지원합니다.',
              },
              {
                label: '안전한 텍스트 출력',
                detail: '질문 내용은 textContent로만 렌더링해 악성 스크립트 삽입을 원천 차단합니다.',
              },
            ]}
            nextActionLabel="다음 단계: 5분 배포 가이드 보기"
            onNextAction={() => handleSelectTab('guide')}
            onToast={showToast}
          />
        )}

        {activeTab === 'guide' && (
          <DeployGuide
            config={config}
            completedSteps={completedSteps}
            onToggleStep={handleToggleStep}
            onGoToTab={(tab) => handleSelectTab(tab)}
            onToast={showToast}
          />
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 py-5 text-xs text-slate-500 sm:flex-row sm:px-6">
          <span>클래스 큐엔에이 · Google Sheets 연동 익명 질문 게시판 패키지</span>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => handleSelectTab('code')}
              className="hover:text-slate-900"
            >
              Code.gs
            </button>
            <button
              type="button"
              onClick={() => handleSelectTab('html')}
              className="hover:text-slate-900"
            >
              index.html
            </button>
            <button
              type="button"
              onClick={() => handleSelectTab('guide')}
              className="hover:text-slate-900"
            >
              배포 가이드
            </button>
          </div>
        </div>
      </footer>

      <SettingsDrawer
        open={settingsOpen}
        config={config}
        onChange={setConfig}
        onClose={() => setSettingsOpen(false)}
        onResetSamples={handleResetSamples}
        onResetConfig={handleResetConfig}
      />

      <Toast toast={toast} />
    </div>
  );
}
