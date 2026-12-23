import { FormEvent, useMemo, useState } from 'react';
import {
  Check,
  Lock,
  Pin,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  ThumbsUp,
  Trash2,
  X,
} from 'lucide-react';
import {
  BoardConfig,
  QuestionCategory,
  QuestionItem,
  SortMode,
  StatusFilter,
} from '../types';

interface LivePreviewProps {
  config: BoardConfig;
  questions: QuestionItem[];
  likedIds: string[];
  onAddQuestion: (category: QuestionCategory, content: string) => void;
  onToggleLike: (id: string) => void;
  onTogglePin: (id: string) => void;
  onToggleAnswered: (id: string) => void;
  onDeleteQuestion: (id: string) => void;
  onToast: (text: string, tone?: 'default' | 'success' | 'error') => void;
  onGoToCode: () => void;
}

const CATEGORIES: Array<'전체' | QuestionCategory> = ['전체', '개념', '과제', '기타'];
const ASK_CATEGORIES: QuestionCategory[] = ['개념', '과제', '기타'];

function formatRelativeTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSec < 60) return '방금 전';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}분 전`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}시간 전`;
  return `${date.getMonth() + 1}월 ${date.getDate()}일`;
}

export function LivePreview({
  config,
  questions,
  likedIds,
  onAddQuestion,
  onToggleLike,
  onTogglePin,
  onToggleAnswered,
  onDeleteQuestion,
  onToast,
  onGoToCode,
}: LivePreviewProps) {
  const [entered, setEntered] = useState(true);
  const [codeInput, setCodeInput] = useState('');
  const [gateError, setGateError] = useState('');

  const [isAdmin, setIsAdmin] = useState(false);
  const [showAdminModal, setShowAdminModal] = useState(false);
  const [adminInput, setAdminInput] = useState('');
  const [adminError, setAdminError] = useState('');

  const [showAskModal, setShowAskModal] = useState(false);
  const [askCategory, setAskCategory] = useState<QuestionCategory>('개념');
  const [askContent, setAskContent] = useState('');
  const [askError, setAskError] = useState('');

  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'전체' | QuestionCategory>('전체');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [sortMode, setSortMode] = useState<SortMode>('popular');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [refreshSpin, setRefreshSpin] = useState(false);

  const likedSet = useMemo(() => new Set(likedIds), [likedIds]);

  const answeredCount = useMemo(
    () => questions.filter((item) => item.isAnswered).length,
    [questions]
  );

  const totalLikes = useMemo(
    () => questions.reduce((sum, item) => sum + item.likesCount, 0),
    [questions]
  );

  const filteredQuestions = useMemo(() => {
    const keyword = searchQuery.trim().toLowerCase();
    return [...questions]
      .filter((item) => {
        if (categoryFilter !== '전체' && item.category !== categoryFilter) return false;
        if (statusFilter === 'pending' && item.isAnswered) return false;
        if (statusFilter === 'answered' && !item.isAnswered) return false;
        if (
          keyword &&
          !item.content.toLowerCase().includes(keyword) &&
          !item.category.toLowerCase().includes(keyword)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
        if (sortMode === 'popular' && b.likesCount !== a.likesCount) {
          return b.likesCount - a.likesCount;
        }
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });
  }, [questions, searchQuery, categoryFilter, statusFilter, sortMode]);

  const handleEntrySubmit = (e: FormEvent) => {
    e.preventDefault();
    const expected = config.previewEntryCode.trim();
    if (codeInput.trim() !== expected) {
      setGateError('수업 입장 코드가 일치하지 않습니다.');
      return;
    }
    setGateError('');
    setCodeInput('');
    setEntered(true);
    onToast('게시판에 입장했습니다.', 'success');
  };

  const handleAskSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = askContent.trim();
    if (trimmed.length < 2) {
      setAskError('질문을 2자 이상 입력해 주세요.');
      return;
    }
    if (trimmed.length > config.maxQuestionLength) {
      setAskError(`질문은 최대 ${config.maxQuestionLength}자까지 입력할 수 있습니다.`);
      return;
    }
    onAddQuestion(askCategory, trimmed);
    setAskContent('');
    setAskError('');
    setShowAskModal(false);
    onToast('익명 질문이 등록되었습니다.', 'success');
  };

  const handleAdminSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (adminInput.trim() !== config.previewAdminPass.trim()) {
      setAdminError('교수자 비밀번호가 일치하지 않습니다.');
      return;
    }
    setIsAdmin(true);
    setAdminInput('');
    setAdminError('');
    setShowAdminModal(false);
    onToast('교수자 모드가 활성화되었습니다.', 'success');
  };

  const handleRefresh = () => {
    setRefreshSpin(true);
    window.setTimeout(() => setRefreshSpin(false), 380);
    onToast('목록을 새로고침했습니다.');
  };

  if (!entered) {
    return (
      <section className="mx-auto flex min-h-[calc(100vh-140px)] max-w-5xl items-center justify-center px-4 py-12">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm sm:p-9">
          <p className="mb-2 text-sm font-semibold text-indigo-600">수업용 익명 질문 게시판</p>
          <h1 className="text-balance text-2xl font-bold tracking-tight text-slate-900">
            {config.classTitle}
          </h1>
          <p className="mt-2.5 text-sm leading-relaxed text-slate-500">
            {config.classSubtitle}
          </p>

          <form onSubmit={handleEntrySubmit} className="mt-7 space-y-4">
            <div>
              <label htmlFor="preview-entry-code" className="mb-1.5 block text-sm font-semibold text-slate-900">
                수업 입장 코드
              </label>
              <input
                id="preview-entry-code"
                type="text"
                value={codeInput}
                onChange={(e) => {
                  setCodeInput(e.target.value);
                  if (gateError) setGateError('');
                }}
                placeholder="선생님이 안내한 코드를 입력하세요"
                autoComplete="off"
                className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-base text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-100"
              />
              {gateError && <p className="mt-2 text-xs font-medium text-rose-600">{gateError}</p>}
            </div>

            <button
              type="submit"
              className="w-full rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-indigo-700"
            >
              게시판 입장하기
            </button>
          </form>

          <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4 text-xs text-slate-500">
            <span>
              미리보기 코드{' '}
              <span className="font-mono font-medium text-slate-700">{config.previewEntryCode}</span>
            </span>
            <button
              type="button"
              onClick={() => {
                setCodeInput(config.previewEntryCode);
                setGateError('');
              }}
              className="font-medium text-indigo-600 hover:text-indigo-700"
            >
              자동 입력
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-10">
      {/* Board Hero / Header Summary */}
      <div className="flex flex-col gap-6 border-b border-slate-200 pb-7 md:flex-row md:items-end md:justify-between">
        <div className="max-w-2xl">
          <div className="mb-2 flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span className="font-medium text-indigo-600">라이브 미리보기</span>
            <span aria-hidden="true">·</span>
            <span>완전 익명</span>
            <span aria-hidden="true">·</span>
            <span>1인 1회 공감 토글</span>
          </div>
          <h1 className="text-balance text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            {config.classTitle}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600 sm:text-base">
            {config.classSubtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              setEntered(false);
              setCodeInput('');
              setGateError('');
            }}
            className="inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50"
          >
            <Lock className="h-4 w-4 text-slate-500" />
            입장 화면 보기
          </button>

          <button
            type="button"
            onClick={() => {
              if (isAdmin) {
                setIsAdmin(false);
                setConfirmDeleteId(null);
                onToast('교수자 모드를 종료했습니다.');
              } else {
                setAdminError('');
                setAdminInput('');
                setShowAdminModal(true);
              }
            }}
            className={`inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-lg border px-3.5 text-sm font-medium transition-colors ${
              isAdmin
                ? 'border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100'
                : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
            }`}
          >
            <ShieldCheck className="h-4 w-4" />
            {isAdmin ? '교수자 모드 종료' : '교수자 모드'}
          </button>

          <button
            type="button"
            onClick={() => {
              setAskError('');
              setShowAskModal(true);
            }}
            className="inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-lg bg-indigo-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" />
            질문 올리기
          </button>
        </div>
      </div>

      {/* Quiet Stats & Quick Link to Code */}
      <div className="flex flex-wrap items-center justify-between gap-4 py-4 text-sm">
        <div className="flex flex-wrap items-center gap-3 text-slate-600 tabular-nums">
          <span>
            전체 질문 <strong className="font-semibold text-slate-900">{questions.length}</strong>
          </span>
          <span aria-hidden="true" className="text-slate-300">
            ·
          </span>
          <span>
            답변 완료 <strong className="font-semibold text-emerald-700">{answeredCount}</strong>
          </span>
          <span aria-hidden="true" className="text-slate-300">
            ·
          </span>
          <span>
            누적 공감 <strong className="font-semibold text-slate-900">{totalLikes}</strong>
          </span>
          {isAdmin && (
            <>
              <span aria-hidden="true" className="text-slate-300">
                ·
              </span>
              <span className="font-medium text-indigo-600">고정·답변·삭제 활성</span>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={onGoToCode}
          className="text-sm font-medium text-indigo-600 transition-colors hover:text-indigo-700 hover:underline"
        >
          구글 시트 배포용 코드 보기
        </button>
      </div>

      {/* Search & Filter Toolbar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="질문 내용이나 분류 키워드 검색..."
              aria-label="질문 검색"
              className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 text-sm text-slate-900 transition-colors placeholder:text-slate-400 focus:border-indigo-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-100"
            />
          </div>

          <div className="flex items-center gap-2">
            <div
              role="group"
              aria-label="정렬 방식"
              className="inline-flex rounded-lg bg-slate-100 p-1"
            >
              <button
                type="button"
                onClick={() => setSortMode('popular')}
                className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  sortMode === 'popular'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                인기순
              </button>
              <button
                type="button"
                onClick={() => setSortMode('latest')}
                className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  sortMode === 'latest'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                최신순
              </button>
            </div>

            <button
              type="button"
              onClick={handleRefresh}
              aria-label="목록 새로고침"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:border-slate-300 hover:text-slate-900"
            >
              <RefreshCw className={`h-4 w-4 ${refreshSpin ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
          <div className="flex flex-wrap items-center gap-2">
            <div
              role="group"
              aria-label="질문 분류 필터"
              className="inline-flex rounded-lg bg-slate-100 p-1"
            >
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`whitespace-nowrap rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                    categoryFilter === cat
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div
              role="group"
              aria-label="답변 상태 필터"
              className="inline-flex rounded-lg bg-slate-100 p-1"
            >
              {(
                [
                  { id: 'all', label: '전체 상태' },
                  { id: 'pending', label: '답변 대기' },
                  { id: 'answered', label: '답변 완료' },
                ] as const
              ).map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setStatusFilter(st.id)}
                  className={`whitespace-nowrap rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                    statusFilter === st.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>
          </div>

          <span className="text-xs text-slate-500 tabular-nums">
            표시 중 {filteredQuestions.length}건
          </span>
        </div>
      </div>

      {/* Question List */}
      <div className="mt-5 space-y-3">
        {filteredQuestions.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
            <p className="text-base font-semibold text-slate-900">
              {questions.length === 0
                ? '아직 등록된 질문이 없습니다'
                : '조건에 맞는 질문이 없습니다'}
            </p>
            <p className="mt-1.5 text-sm text-slate-500">
              {questions.length === 0
                ? '첫 번째 익명 질문을 작성해 수업 게시판을 시작해 보세요.'
                : '검색어나 필터 조건을 변경해 다시 확인해 보세요.'}
            </p>
            {questions.length === 0 ? (
              <button
                type="button"
                onClick={() => setShowAskModal(true)}
                className="mt-5 inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                <Plus className="h-4 w-4" />
                첫 질문 올리기
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setCategoryFilter('전체');
                  setStatusFilter('all');
                }}
                className="mt-5 inline-flex items-center rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                필터 초기화
              </button>
            )}
          </div>
        ) : (
          filteredQuestions.map((item) => {
            const liked = likedSet.has(item.id);
            const confirmingDelete = confirmDeleteId === item.id;

            return (
              <article
                key={item.id}
                className={`flex items-start justify-between gap-4 rounded-2xl border p-5 transition-colors sm:gap-6 sm:p-6 ${
                  item.isPinned
                    ? 'border-indigo-200 bg-indigo-50/35'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="min-w-0 flex-1">
                  {/* Zero-pill quiet inline metadata */}
                  <div className="mb-2 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    {item.isPinned && (
                      <>
                        <span className="inline-flex items-center gap-1 font-semibold text-indigo-600">
                          <Pin className="h-3 w-3" />
                          상단 고정
                        </span>
                        <span aria-hidden="true">·</span>
                      </>
                    )}
                    <span className="font-medium text-slate-700">{item.category}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{formatRelativeTime(item.createdAt)}</span>
                    {item.isAnswered && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                          <Check className="h-3 w-3" />
                          답변 완료
                        </span>
                      </>
                    )}
                  </div>

                  <p className="whitespace-pre-wrap break-words text-[15px] leading-relaxed text-slate-900 sm:text-base">
                    {item.content}
                  </p>

                  {isAdmin && (
                    <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                      <button
                        type="button"
                        onClick={() => onTogglePin(item.id)}
                        className={`inline-flex items-center gap-1 whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                          item.isPinned
                            ? 'border-indigo-200 bg-indigo-50 text-indigo-700'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                        }`}
                      >
                        <Pin className="h-3.5 w-3.5" />
                        {item.isPinned ? '고정 해제' : '상단 고정'}
                      </button>

                      <button
                        type="button"
                        onClick={() => onToggleAnswered(item.id)}
                        className={`inline-flex items-center gap-1 whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                          item.isAnswered
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                        }`}
                      >
                        <Check className="h-3.5 w-3.5" />
                        {item.isAnswered ? '대기로 변경' : '답변 완료'}
                      </button>

                      {confirmingDelete ? (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteQuestion(item.id);
                              setConfirmDeleteId(null);
                            }}
                            className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                          >
                            삭제 확인
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="inline-flex items-center whitespace-nowrap rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
                          >
                            취소
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(item.id)}
                          className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-rose-600 transition-colors hover:border-rose-200 hover:bg-rose-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          삭제
                        </button>
                      )}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => onToggleLike(item.id)}
                  aria-pressed={liked}
                  aria-label={`공감 ${item.likesCount}개`}
                  className={`flex min-h-[64px] min-w-[64px] shrink-0 flex-col items-center justify-center gap-1 rounded-xl border px-2 py-2 transition-all active:scale-95 ${
                    liked
                      ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-indigo-200 hover:bg-indigo-50/40 hover:text-indigo-600'
                  }`}
                >
                  <ThumbsUp className={`h-4 w-4 ${liked ? 'fill-indigo-600 text-indigo-600' : ''}`} />
                  <span className="font-mono text-sm font-semibold leading-none tabular-nums">
                    {item.likesCount}
                  </span>
                </button>
              </article>
            );
          })
        )}
      </div>

      {/* Ask Question Modal */}
      {showAskModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ask-modal-title"
        >
          <div className="animate-fade-in w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="mb-5 flex items-center justify-between">
              <h2 id="ask-modal-title" className="text-lg font-bold text-slate-900">
                익명 질문 남기기
              </h2>
              <button
                type="button"
                onClick={() => setShowAskModal(false)}
                aria-label="닫기"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleAskSubmit}>
              <span className="mb-2 block text-sm font-semibold text-slate-900">질문 분류</span>
              <div className="mb-5 grid grid-cols-3 gap-2">
                {ASK_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setAskCategory(cat)}
                    className={`h-10 rounded-lg border text-sm font-semibold transition-colors ${
                      askCategory === cat
                        ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                        : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              <label htmlFor="ask-content" className="mb-2 block text-sm font-semibold text-slate-900">
                질문 내용 (완전 익명)
              </label>
              <textarea
                id="ask-content"
                rows={4}
                maxLength={config.maxQuestionLength}
                value={askContent}
                onChange={(e) => {
                  setAskContent(e.target.value);
                  if (askError) setAskError('');
                }}
                placeholder={config.placeholderText}
                className="w-full resize-none rounded-xl border border-slate-300 px-3.5 py-3 text-sm leading-relaxed text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-100"
                autoFocus
              />
              <div className="mt-1.5 flex items-center justify-between text-xs">
                <span className="text-rose-600">{askError}</span>
                <span className="font-mono text-slate-500 tabular-nums">
                  {askContent.length} / {config.maxQuestionLength}
                </span>
              </div>

              <div className="mt-6 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAskModal(false)}
                  className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  취소
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
                >
                  등록하기
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Instructor Password Modal */}
      {showAdminModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-modal-title"
        >
          <div className="animate-fade-in w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 id="admin-modal-title" className="text-lg font-bold text-slate-900">
                교수자 모드 인증
              </h2>
              <button
                type="button"
                onClick={() => setShowAdminModal(false)}
                aria-label="닫기"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleAdminSubmit}>
              <label htmlFor="admin-pass" className="mb-1.5 block text-sm font-semibold text-slate-900">
                교수자 비밀번호
              </label>
              <input
                id="admin-pass"
                type="password"
                value={adminInput}
                onChange={(e) => {
                  setAdminInput(e.target.value);
                  if (adminError) setAdminError('');
                }}
                placeholder="비밀번호를 입력하세요"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-100"
                autoFocus
              />
              {adminError && <p className="mt-2 text-xs font-medium text-rose-600">{adminError}</p>}

              <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
                <span>
                  미리보기 비밀번호{' '}
                  <span className="font-mono font-medium text-slate-700">{config.previewAdminPass}</span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setAdminInput(config.previewAdminPass);
                    setAdminError('');
                  }}
                  className="font-medium text-indigo-600 hover:text-indigo-700"
                >
                  자동 입력
                </button>
              </div>

              <div className="mt-5 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAdminModal(false)}
                  className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  취소
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
                >
                  인증하기
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
