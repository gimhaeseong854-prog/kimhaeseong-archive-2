export type QuestionCategory = '개념' | '과제' | '기타';

export type SortMode = 'popular' | 'latest';

export type StatusFilter = 'all' | 'pending' | 'answered';

export type ActiveTab = 'preview' | 'code' | 'html' | 'guide';

export interface QuestionItem {
  id: string;
  category: QuestionCategory;
  content: string;
  createdAt: string; // ISO string
  likesCount: number;
  isPinned: boolean;
  isAnswered: boolean;
}

export interface BoardConfig {
  classTitle: string;
  classSubtitle: string;
  placeholderText: string;
  maxQuestionLength: number;
  previewEntryCode: string;
  previewAdminPass: string;
}

export interface ToastMessage {
  id: number;
  text: string;
  tone: 'default' | 'success' | 'error';
}
