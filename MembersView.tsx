import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  ChevronRight,
  Minus,
  Phone,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { InBodyRecord, MemberProfile } from '../types/member';

interface MembersViewProps {
  members: MemberProfile[];
  onUpdateMember: (
    memberId: string,
    updater: (prev: MemberProfile) => MemberProfile,
  ) => void;
  onShowToast: (message: string) => void;
}

function getTodayDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function MembersView({
  members,
  onUpdateMember,
  onShowToast,
}: MembersViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null);

  // Modal local form states
  const [editRemaining, setEditRemaining] = useState(0);
  const [editTotal, setEditTotal] = useState(0);
  const [sessionError, setSessionError] = useState<string | null>(null);

  const [inBodyDate, setInBodyDate] = useState(getTodayDateString());
  const [inBodyWeight, setInBodyWeight] = useState('');
  const [inBodyMuscle, setInBodyMuscle] = useState('');
  const [inBodyFat, setInBodyFat] = useState('');
  const [inBodyError, setInBodyError] = useState<string | null>(null);

  const [editMemo, setEditMemo] = useState('');

  // Auto-sort members ascending by remainingSessions (fewest left first)
  const sortedAndFilteredMembers = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return [...members]
      .filter((m) => (!query ? true : m.name.toLowerCase().includes(query)))
      .sort((a, b) => {
        if (a.remainingSessions !== b.remainingSessions) {
          return a.remainingSessions - b.remainingSessions;
        }
        return a.name.localeCompare(b.name, 'ko');
      });
  }, [members, searchQuery]);

  const urgentRenewalCount = useMemo(
    () => members.filter((m) => m.remainingSessions <= 3).length,
    [members],
  );

  const selectedMember = useMemo(
    () => members.find((m) => m.id === selectedMemberId) ?? null,
    [members, selectedMemberId],
  );

  // Sync modal draft fields whenever a member is opened or their counts update
  useEffect(() => {
    if (!selectedMember) return;
    setEditRemaining(selectedMember.remainingSessions);
    setEditTotal(selectedMember.totalSessions);
    setEditMemo(selectedMember.trainerMemo);
    setSessionError(null);
    setInBodyError(null);
    setInBodyDate(getTodayDateString());
    setInBodyWeight('');
    setInBodyMuscle('');
    setInBodyFat('');
  }, [selectedMemberId]);

  const handleOpenMemberModal = (member: MemberProfile) => {
    setSelectedMemberId(member.id);
    setEditRemaining(member.remainingSessions);
    setEditTotal(member.totalSessions);
    setEditMemo(member.trainerMemo);
    setSessionError(null);
    setInBodyError(null);
  };

  const handleSaveSessions = () => {
    if (!selectedMember) return;
    if (editRemaining < 0 || editTotal < 0) {
      setSessionError('회차는 0 이상의 숫자로 입력해 주세요.');
      return;
    }
    if (editRemaining > editTotal) {
      setSessionError('잔여 횟수는 총 등록 횟수보다 클 수 없습니다.');
      return;
    }

    setSessionError(null);
    onUpdateMember(selectedMember.id, (prev) => ({
      ...prev,
      remainingSessions: editRemaining,
      totalSessions: editTotal,
    }));
    onShowToast(
      `${selectedMember.name} 회원님 회차가 저장되었습니다 (잔여 ${editRemaining}회 / 총 ${editTotal}회).`,
    );
  };

  const handleQuickAddTenSessions = () => {
    if (!selectedMember) return;
    const nextRemaining = editRemaining + 10;
    const nextTotal = editTotal + 10;
    setEditRemaining(nextRemaining);
    setEditTotal(nextTotal);
    setSessionError(null);

    onUpdateMember(selectedMember.id, (prev) => ({
      ...prev,
      remainingSessions: prev.remainingSessions + 10,
      totalSessions: prev.totalSessions + 10,
    }));
    onShowToast(`${selectedMember.name} 회원님 PT 10회가 추가 등록되었습니다.`);
  };

  const handleSaveInBody = (e: FormEvent) => {
    e.preventDefault();
    if (!selectedMember) return;

    const weight = Number(inBodyWeight);
    const muscleMass = Number(inBodyMuscle);
    const bodyFat = Number(inBodyFat);

    if (!inBodyDate) {
      setInBodyError('측정일을 선택해 주세요.');
      return;
    }
    if (!weight || weight <= 0 || !muscleMass || muscleMass <= 0 || bodyFat < 0 || inBodyFat === '') {
      setInBodyError('체중, 골격근량, 체지방률을 올바르게 입력해 주세요.');
      return;
    }

    const newRecord: InBodyRecord = {
      id: `ib-${Date.now()}`,
      date: inBodyDate,
      weight: Number(weight.toFixed(1)),
      muscleMass: Number(muscleMass.toFixed(1)),
      bodyFat: Number(bodyFat.toFixed(1)),
    };

    onUpdateMember(selectedMember.id, (prev) => ({
      ...prev,
      inBodyHistory: [newRecord, ...prev.inBodyHistory].sort((a, b) =>
        b.date.localeCompare(a.date),
      ),
    }));

    setInBodyWeight('');
    setInBodyMuscle('');
    setInBodyFat('');
    setInBodyError(null);
    onShowToast(`${selectedMember.name} 회원님 인바디 기록이 저장되었습니다.`);
  };

  const handleDeleteInBody = (recordId: string) => {
    if (!selectedMember) return;
    onUpdateMember(selectedMember.id, (prev) => ({
      ...prev,
      inBodyHistory: prev.inBodyHistory.filter((item) => item.id !== recordId),
    }));
    onShowToast('선택한 인바디 기록이 삭제되었습니다.');
  };

  const handleSaveMemo = () => {
    if (!selectedMember) return;
    onUpdateMember(selectedMember.id, (prev) => ({
      ...prev,
      trainerMemo: editMemo.trim(),
    }));
    onShowToast(`${selectedMember.name} 회원님 트레이너 메모가 저장되었습니다.`);
  };

  return (
    <div className="space-y-5">
      {/* Header & Search Bar */}
      <section
        aria-label="회원 목록 검색"
        className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#1B1D22] p-4 sm:p-6 space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="space-y-0.5">
            <h1 className="font-display text-lg sm:text-xl font-bold text-zinc-900 dark:text-zinc-50">
              회원관리
            </h1>
            <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400">
              재등록 관리를 위해 잔여 횟수가 적게 남은 순서로 자동 정렬됩니다.
            </p>
          </div>
          <div className="text-xs sm:text-sm font-medium text-zinc-600 dark:text-zinc-300 tabular-nums shrink-0">
            <span>전체 {members.length}명</span>
            <span className="mx-1.5" aria-hidden="true">
              ·
            </span>
            <span className="text-amber-700 dark:text-amber-400 font-semibold">
              재등록 임박 {urgentRenewalCount}명
            </span>
          </div>
        </div>

        <div className="relative">
          <Search
            className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="회원 이름으로 검색..."
            aria-label="회원 이름 검색"
            className="w-full min-h-[44px] pl-10 pr-10 rounded-xl border border-zinc-200 dark:border-zinc-700/80 bg-zinc-50/70 dark:bg-[#141518] text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 text-sm focus:outline-none focus:border-[#84CC16] dark:focus:border-[#B8FF2A] focus:ring-2 focus:ring-[#B8FF2A]/25"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="검색어 지우기"
              className="absolute right-2 top-1/2 -translate-y-1/2 min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </section>

      {/* Vertical Scrollable Member Card List */}
      <section aria-label="등록 회원 목록" className="space-y-3">
        {sortedAndFilteredMembers.length === 0 ? (
          <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#1B1D22] p-10 text-center space-y-2">
            <p className="text-sm font-medium text-zinc-600 dark:text-zinc-400">
              검색 조건과 일치하는 회원이 없습니다.
            </p>
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="text-xs font-semibold text-[#4D7C0F] dark:text-[#B8FF2A] hover:underline"
            >
              전체 회원 보기
            </button>
          </div>
        ) : (
          sortedAndFilteredMembers.map((member) => {
            const isUrgent = member.remainingSessions <= 3;
            const latestInBody = member.inBodyHistory[0];

            return (
              <button
                key={member.id}
                type="button"
                onClick={() => handleOpenMemberModal(member)}
                className={`group w-full text-left rounded-2xl border p-4 sm:p-5 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#84CC16] ${
                  isUrgent
                    ? 'border-amber-300/90 dark:border-amber-700/70 bg-white dark:bg-[#1B1D22] hover:border-amber-400 dark:hover:border-amber-600'
                    : 'border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#1B1D22] hover:border-[#84CC16] dark:hover:border-[#B8FF2A]'
                }`}
              >
                <div className="space-y-2.5">
                  {/* Top Row: Name + Urgent Badge | Remaining / Total Sessions */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      <h2 className="text-base sm:text-lg font-bold text-zinc-900 dark:text-zinc-50">
                        {member.name} 회원
                      </h2>
                      <span className="text-xs text-zinc-500 dark:text-zinc-400">
                        {member.gender}
                      </span>
                      {isUrgent && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-700/80 text-[11px] font-bold text-amber-800 dark:text-amber-300 whitespace-nowrap">
                          <AlertTriangle className="w-3 h-3 shrink-0" aria-hidden="true" />
                          재등록 임박
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono text-sm sm:text-base tabular-nums">
                        <strong
                          className={
                            isUrgent
                              ? 'text-amber-700 dark:text-amber-400 font-extrabold'
                              : 'text-[#4D7C0F] dark:text-[#B8FF2A] font-extrabold'
                          }
                        >
                          잔여 {member.remainingSessions}회
                        </strong>{' '}
                        <span className="text-xs sm:text-sm font-medium text-zinc-500 dark:text-zinc-400">
                          / 총 {member.totalSessions}회
                        </span>
                      </span>
                      <ChevronRight
                        className="w-4 h-4 text-zinc-400 group-hover:text-zinc-700 dark:group-hover:text-zinc-200 group-hover:translate-x-0.5 transition-all"
                        aria-hidden="true"
                      />
                    </div>
                  </div>

                  {/* Middle Row: Latest InBody Summary */}
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs sm:text-[13px] text-zinc-600 dark:text-zinc-300 tabular-nums">
                    <span className="inline-flex items-center gap-1 font-medium text-zinc-500 dark:text-zinc-400">
                      <Activity className="w-3.5 h-3.5" aria-hidden="true" />
                      인바디
                    </span>
                    {latestInBody ? (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>체중 {latestInBody.weight}kg</span>
                        <span aria-hidden="true">·</span>
                        <span>골격근량 {latestInBody.muscleMass}kg</span>
                        <span aria-hidden="true">·</span>
                        <span>체지방률 {latestInBody.bodyFat}%</span>
                      </>
                    ) : (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-zinc-400 dark:text-zinc-500">
                          측정 기록 없음
                        </span>
                      </>
                    )}
                  </div>

                  {/* Bottom Row: 1-Line Trainer Memo Preview */}
                  <p className="text-xs sm:text-[13px] text-zinc-500 dark:text-zinc-400 truncate">
                    메모: {member.trainerMemo || '작성된 메모가 없습니다.'}
                  </p>
                </div>
              </button>
            );
          })
        )}
      </section>

      {/* Member Detail Management Modal (Center Rectangular Dialog) */}
      {selectedMember && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="member-detail-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/60 backdrop-blur-xs"
        >
          <div className="w-full max-w-2xl max-h-[90vh] rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#1B1D22] shadow-2xl flex flex-col overflow-hidden">
            {/* 1. Modal Header: Member Basic Info */}
            <div className="px-5 sm:px-6 py-4 sm:py-5 border-b border-zinc-200 dark:border-zinc-800 flex items-start justify-between gap-4 shrink-0">
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2
                    id="member-detail-modal-title"
                    className="font-display text-xl sm:text-2xl font-bold text-zinc-900 dark:text-zinc-50"
                  >
                    {selectedMember.name} 회원
                  </h2>
                  {selectedMember.remainingSessions <= 3 && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-700/80 text-[11px] font-bold text-amber-800 dark:text-amber-300">
                      <AlertTriangle className="w-3 h-3 shrink-0" aria-hidden="true" />
                      재등록 임박
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 tabular-nums">
                  <span>{selectedMember.gender}</span>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 font-mono">
                    <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                    {selectedMember.phone}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSelectedMemberId(null)}
                aria-label="회원 상세 모달 닫기"
                className="min-h-[40px] min-w-[40px] rounded-xl inline-flex items-center justify-center text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 shrink-0"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6">
              {/* 2. PT Session Count Management */}
              <section
                aria-label="PT 회차 관리"
                className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-[#141518] p-4 sm:p-5 space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <h3 className="text-sm sm:text-base font-bold text-zinc-900 dark:text-zinc-50">
                    PT 회차 관리
                  </h3>
                  <button
                    type="button"
                    onClick={handleQuickAddTenSessions}
                    className="self-start sm:self-auto min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#B8FF2A] hover:bg-[#AAFA12] active:scale-[0.98] text-[#111315] text-xs sm:text-sm font-semibold border border-[#96E00E] inline-flex items-center gap-1.5 whitespace-nowrap transition-all"
                  >
                    <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>10회 추가 등록</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {/* Remaining Sessions */}
                  <div className="space-y-1.5">
                    <label
                      htmlFor="edit-remaining-sessions"
                      className="block text-xs font-medium text-zinc-600 dark:text-zinc-300"
                    >
                      잔여 횟수 (회)
                    </label>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditRemaining((v) => Math.max(0, v - 1));
                          if (sessionError) setSessionError(null);
                        }}
                        aria-label="잔여 횟수 1 감소"
                        className="min-h-[42px] min-w-[42px] rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-[#1B1D22] hover:bg-zinc-100 dark:hover:bg-zinc-800 inline-flex items-center justify-center text-zinc-700 dark:text-zinc-200"
                      >
                        <Minus className="w-4 h-4" aria-hidden="true" />
                      </button>
                      <input
                        id="edit-remaining-sessions"
                        type="number"
                        min={0}
                        value={editRemaining}
                        onChange={(e) => {
                          setEditRemaining(Math.max(0, Number(e.target.value) || 0));
                          if (sessionError) setSessionError(null);
                        }}
                        className="w-full min-h-[42px] px-3 text-center rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-[#1B1D22] text-zinc-900 dark:text-zinc-50 font-mono font-bold tabular-nums focus:outline-none focus:border-[#84CC16] dark:focus:border-[#B8FF2A]"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setEditRemaining((v) => v + 1);
                          if (sessionError) setSessionError(null);
                        }}
                        aria-label="잔여 횟수 1 증가"
                        className="min-h-[42px] min-w-[42px] rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-[#1B1D22] hover:bg-zinc-100 dark:hover:bg-zinc-800 inline-flex items-center justify-center text-zinc-700 dark:text-zinc-200"
                      >
                        <Plus className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  {/* Total Sessions */}
                  <div className="space-y-1.5">
                    <label
                      htmlFor="edit-total-sessions"
                      className="block text-xs font-medium text-zinc-600 dark:text-zinc-300"
                    >
                      총 등록 횟수 (회)
                    </label>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditTotal((v) => Math.max(0, v - 1));
                          if (sessionError) setSessionError(null);
                        }}
                        aria-label="총 등록 횟수 1 감소"
                        className="min-h-[42px] min-w-[42px] rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-[#1B1D22] hover:bg-zinc-100 dark:hover:bg-zinc-800 inline-flex items-center justify-center text-zinc-700 dark:text-zinc-200"
                      >
                        <Minus className="w-4 h-4" aria-hidden="true" />
                      </button>
                      <input
                        id="edit-total-sessions"
                        type="number"
                        min={0}
                        value={editTotal}
                        onChange={(e) => {
                          setEditTotal(Math.max(0, Number(e.target.value) || 0));
                          if (sessionError) setSessionError(null);
                        }}
                        className="w-full min-h-[42px] px-3 text-center rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-[#1B1D22] text-zinc-900 dark:text-zinc-50 font-mono font-bold tabular-nums focus:outline-none focus:border-[#84CC16] dark:focus:border-[#B8FF2A]"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setEditTotal((v) => v + 1);
                          if (sessionError) setSessionError(null);
                        }}
                        aria-label="총 등록 횟수 1 증가"
                        className="min-h-[42px] min-w-[42px] rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-[#1B1D22] hover:bg-zinc-100 dark:hover:bg-zinc-800 inline-flex items-center justify-center text-zinc-700 dark:text-zinc-200"
                      >
                        <Plus className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>

                {sessionError && (
                  <div
                    role="alert"
                    className="flex items-center gap-2 text-xs sm:text-sm text-red-600 dark:text-red-400"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{sessionError}</span>
                  </div>
                )}

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={handleSaveSessions}
                    className="min-h-[40px] px-4 py-2 rounded-xl bg-zinc-900 dark:bg-zinc-100 hover:bg-zinc-800 dark:hover:bg-white text-white dark:text-zinc-900 text-xs sm:text-sm font-semibold transition-colors"
                  >
                    회차 변경 저장
                  </button>
                </div>
              </section>

              {/* 3. InBody Record Form & Accumulated History */}
              <section
                aria-label="인바디 기록 입력 및 이력"
                className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-[#141518] p-4 sm:p-5 space-y-4"
              >
                <div className="space-y-0.5">
                  <h3 className="text-sm sm:text-base font-bold text-zinc-900 dark:text-zinc-50">
                    인바디(InBody) 기록
                  </h3>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    저장 시 회원 요약 카드와 일반 회원 마이페이지에 최신 수치가 반영됩니다.
                  </p>
                </div>

                <form onSubmit={handleSaveInBody} noValidate className="space-y-3">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="space-y-1 col-span-2 sm:col-span-1">
                      <label
                        htmlFor="inbody-date"
                        className="block text-xs font-medium text-zinc-600 dark:text-zinc-300"
                      >
                        측정일
                      </label>
                      <input
                        id="inbody-date"
                        type="date"
                        value={inBodyDate}
                        onChange={(e) => {
                          setInBodyDate(e.target.value);
                          if (inBodyError) setInBodyError(null);
                        }}
                        className="w-full min-h-[42px] px-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-[#1B1D22] text-zinc-900 dark:text-zinc-100 text-xs sm:text-sm font-mono tabular-nums focus:outline-none focus:border-[#84CC16] dark:focus:border-[#B8FF2A]"
                      />
                    </div>

                    <div className="space-y-1">
                      <label
                        htmlFor="inbody-weight"
                        className="block text-xs font-medium text-zinc-600 dark:text-zinc-300"
                      >
                        체중 (kg)
                      </label>
                      <input
                        id="inbody-weight"
                        type="number"
                        step="0.1"
                        min="0"
                        value={inBodyWeight}
                        onChange={(e) => {
                          setInBodyWeight(e.target.value);
                          if (inBodyError) setInBodyError(null);
                        }}
                        placeholder="74.5"
                        className="w-full min-h-[42px] px-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-[#1B1D22] text-zinc-900 dark:text-zinc-100 text-sm font-mono tabular-nums focus:outline-none focus:border-[#84CC16] dark:focus:border-[#B8FF2A]"
                      />
                    </div>

                    <div className="space-y-1">
                      <label
                        htmlFor="inbody-muscle"
                        className="block text-xs font-medium text-zinc-600 dark:text-zinc-300"
                      >
                        골격근량 (kg)
                      </label>
                      <input
                        id="inbody-muscle"
                        type="number"
                        step="0.1"
                        min="0"
                        value={inBodyMuscle}
                        onChange={(e) => {
                          setInBodyMuscle(e.target.value);
                          if (inBodyError) setInBodyError(null);
                        }}
                        placeholder="34.2"
                        className="w-full min-h-[42px] px-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-[#1B1D22] text-zinc-900 dark:text-zinc-100 text-sm font-mono tabular-nums focus:outline-none focus:border-[#84CC16] dark:focus:border-[#B8FF2A]"
                      />
                    </div>

                    <div className="space-y-1 col-span-2 sm:col-span-1">
                      <label
                        htmlFor="inbody-fat"
                        className="block text-xs font-medium text-zinc-600 dark:text-zinc-300"
                      >
                        체지방률 (%)
                      </label>
                      <input
                        id="inbody-fat"
                        type="number"
                        step="0.1"
                        min="0"
                        value={inBodyFat}
                        onChange={(e) => {
                          setInBodyFat(e.target.value);
                          if (inBodyError) setInBodyError(null);
                        }}
                        placeholder="16.5"
                        className="w-full min-h-[42px] px-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-[#1B1D22] text-zinc-900 dark:text-zinc-100 text-sm font-mono tabular-nums focus:outline-none focus:border-[#84CC16] dark:focus:border-[#B8FF2A]"
                      />
                    </div>
                  </div>

                  {inBodyError && (
                    <div
                      role="alert"
                      className="flex items-center gap-2 text-xs sm:text-sm text-red-600 dark:text-red-400"
                    >
                      <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>{inBodyError}</span>
                    </div>
                  )}

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      className="min-h-[42px] px-4 py-2 rounded-xl bg-[#B8FF2A] hover:bg-[#AAFA12] text-[#111315] text-xs sm:text-sm font-semibold border border-[#96E00E] transition-colors"
                    >
                      인바디 기록 저장
                    </button>
                  </div>
                </form>

                {/* Accumulated History List */}
                <div className="pt-2 border-t border-zinc-200/80 dark:border-zinc-800 space-y-2">
                  <p className="text-xs font-semibold text-zinc-600 dark:text-zinc-300">
                    누적 인바디 이력 ({selectedMember.inBodyHistory.length}건)
                  </p>
                  {selectedMember.inBodyHistory.length === 0 ? (
                    <p className="text-xs text-zinc-400 dark:text-zinc-500 py-2">
                      아직 기록된 인바디 수치가 없습니다.
                    </p>
                  ) : (
                    <div className="divide-y divide-zinc-200/70 dark:divide-zinc-800 rounded-xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-[#1B1D22]">
                      {selectedMember.inBodyHistory.map((rec, idx) => (
                        <div
                          key={rec.id}
                          className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs sm:text-[13px]"
                        >
                          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 tabular-nums min-w-0">
                            <span className="font-mono font-semibold text-zinc-800 dark:text-zinc-200">
                              {rec.date}
                            </span>
                            {idx === 0 && (
                              <span className="text-[11px] font-bold text-[#4D7C0F] dark:text-[#B8FF2A]">
                                최신
                              </span>
                            )}
                            <span aria-hidden="true" className="text-zinc-300 dark:text-zinc-700">
                              ·
                            </span>
                            <span className="text-zinc-700 dark:text-zinc-300">
                              체중 <strong>{rec.weight}kg</strong>
                            </span>
                            <span aria-hidden="true" className="text-zinc-300 dark:text-zinc-700">
                              ·
                            </span>
                            <span className="text-zinc-700 dark:text-zinc-300">
                              골격근 <strong>{rec.muscleMass}kg</strong>
                            </span>
                            <span aria-hidden="true" className="text-zinc-300 dark:text-zinc-700">
                              ·
                            </span>
                            <span className="text-zinc-700 dark:text-zinc-300">
                              체지방 <strong>{rec.bodyFat}%</strong>
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleDeleteInBody(rec.id)}
                            aria-label={`${rec.date} 인바디 기록 삭제`}
                            className="min-h-[32px] min-w-[32px] rounded-lg inline-flex items-center justify-center text-zinc-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </section>

              {/* 4. Trainer Memo */}
              <section
                aria-label="트레이너 메모"
                className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-[#141518] p-4 sm:p-5 space-y-3"
              >
                <div className="space-y-0.5">
                  <label
                    htmlFor="member-trainer-memo"
                    className="block text-sm sm:text-base font-bold text-zinc-900 dark:text-zinc-50"
                  >
                    트레이너 전용 · 공유 메모
                  </label>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    체형 특징, 부상 이력, 식단 피드백 등을 자유롭게 기록하세요.
                  </p>
                </div>

                <textarea
                  id="member-trainer-memo"
                  rows={3}
                  value={editMemo}
                  onChange={(e) => setEditMemo(e.target.value)}
                  placeholder="예: 우측 어깨 가동성 제한 주의, 식단 단백질 보충 권장"
                  className="w-full p-3.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-[#1B1D22] text-zinc-900 dark:text-zinc-100 text-sm resize-none focus:outline-none focus:border-[#84CC16] dark:focus:border-[#B8FF2A] focus:ring-2 focus:ring-[#B8FF2A]/25"
                />

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={handleSaveMemo}
                    className="min-h-[42px] px-5 py-2 rounded-xl bg-zinc-900 dark:bg-[#B8FF2A] hover:bg-zinc-800 dark:hover:bg-[#AAFA12] text-white dark:text-[#111315] text-xs sm:text-sm font-semibold border border-transparent dark:border-[#96E00E] transition-colors"
                  >
                    저장
                  </button>
                </div>
              </section>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
