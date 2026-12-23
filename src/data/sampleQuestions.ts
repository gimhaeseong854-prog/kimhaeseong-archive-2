import { BoardConfig, QuestionItem } from '../types';

export const DEFAULT_BOARD_CONFIG: BoardConfig = {
  classTitle: '데이터 분석 입문 — 4주차 Q&A',
  classSubtitle: '수업 중 궁금한 개념이나 실습 질문을 편하게 남겨주세요. 모든 질문은 완전 익명으로 기록됩니다.',
  placeholderText: '예: 결측치를 평균으로 대체하는 경우와 중앙값으로 대체하는 경우의 기준이 궁금합니다.',
  maxQuestionLength: 400,
  previewEntryCode: 'CLASS2026',
  previewAdminPass: '202604',
};

const now = Date.now();
const min = 60 * 1000;

export const INITIAL_SAMPLE_QUESTIONS: QuestionItem[] = [
  {
    id: 'q-101',
    category: '과제',
    content: '이번 주 실습 과제 3번 그래프는 PDF 보고서에 캡처 이미지로 넣어야 하나요, 아니면 노트북 파일(.ipynb)도 함께 제출해야 하나요?',
    createdAt: new Date(now - 38 * min).toISOString(),
    likesCount: 14,
    isPinned: true,
    isAnswered: true,
  },
  {
    id: 'q-102',
    category: '개념',
    content: '평균과 중앙값 차이가 클 때 무조건 중앙값을 대표값으로 써야 하나요? 이상치를 제거하고 평균을 쓰는 기준도 알고 싶습니다.',
    createdAt: new Date(now - 19 * min).toISOString(),
    likesCount: 19,
    isPinned: false,
    isAnswered: false,
  },
  {
    id: 'q-103',
    category: '개념',
    content: '상관계수가 0에 가까운데도 산점도에서 U자 모양 패턴이 보이는 사례가 있다고 하셨는데, 이때는 어떤 지표를 확인해야 하나요?',
    createdAt: new Date(now - 12 * min).toISOString(),
    likesCount: 11,
    isPinned: false,
    isAnswered: false,
  },
  {
    id: 'q-104',
    category: '과제',
    content: 'CSV 파일을 불러올 때 한글 컬럼명이 깨지는데, encoding 옵션을 utf-8-sig 말고 cp949로 바꿔서 제출해도 감점이 없나요?',
    createdAt: new Date(now - 9 * min).toISOString(),
    likesCount: 8,
    isPinned: false,
    isAnswered: true,
  },
  {
    id: 'q-105',
    category: '기타',
    content: '중간고사 전에 오늘 다룬 예제 데이터를 활용한 추가 연습 문제를 받아볼 수 있을까요?',
    createdAt: new Date(now - 4 * min).toISOString(),
    likesCount: 6,
    isPinned: false,
    isAnswered: false,
  },
  {
    id: 'q-106',
    category: '개념',
    content: '표본 표준편차를 구할 때 n 대신 n-1로 나누는 이유를 직관적으로 한 번만 더 설명해 주실 수 있나요?',
    createdAt: new Date(now - 2 * min).toISOString(),
    likesCount: 15,
    isPinned: false,
    isAnswered: false,
  },
];
