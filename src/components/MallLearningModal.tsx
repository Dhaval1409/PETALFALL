import { useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Flame,
  GraduationCap,
  HelpCircle,
  History,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import {
  computeOptimalChange,
  createEmptyDenomTray,
  formatDenomBreakdown,
  formatRupees,
  MALL_MONEY_QUESTS,
  PRACTICE_CURRENCY_TOKENS,
  sumDenomTray,
  type DenomTrayMap,
  type MallItem,
  type MallPlayerProfileState,
  type QuestDifficulty,
} from '../types/mall';
import type { MallQuestSubmitResponse } from '../hooks/useMallSession';
import { MallCurrencyTray } from './MallCurrencyTray';

interface MallLearningModalProps {
  open: boolean;
  onClose: () => void;
  profile: MallPlayerProfileState | null;
  catalog: MallItem[];
  busy: boolean;
  onSubmitQuest: (
    questId: string,
    payload: { answer?: string; tray?: DenomTrayMap },
  ) => Promise<MallQuestSubmitResponse>;
}

const TUTORIAL_TARGETS = [175, 88, 263, 415, 540, 129];

export function MallLearningModal({
  open,
  onClose,
  profile,
  catalog,
  busy,
  onSubmitQuest,
}: MallLearningModalProps) {
  const [tab, setTab] = useState<'tutorial' | 'quests' | 'ledger'>('tutorial');
  const [levelFilter, setLevelFilter] = useState<QuestDifficulty>('easy');
  const [selectedQuestId, setSelectedQuestId] = useState<string>(MALL_MONEY_QUESTS[0].id);

  // Tutorial interactive sandbox
  const [tutorialIdx, setTutorialIdx] = useState(0);
  const [tutorialTray, setTutorialTray] = useState<DenomTrayMap>(createEmptyDenomTray);

  // Quest inputs
  const [questNumberAns, setQuestNumberAns] = useState('');
  const [questChoiceAns, setQuestChoiceAns] = useState('');
  const [questTrayAns, setQuestTrayAns] = useState<DenomTrayMap>(createEmptyDenomTray);
  const [questFeedback, setQuestFeedback] = useState<MallQuestSubmitResponse | null>(null);

  const levelQuests = useMemo(
    () => MALL_MONEY_QUESTS.filter((q) => q.level === levelFilter),
    [levelFilter],
  );

  const activeQuest = useMemo(
    () => MALL_MONEY_QUESTS.find((q) => q.id === selectedQuestId) || levelQuests[0],
    [selectedQuestId, levelQuests],
  );

  if (!open) return null;

  const tutorialTarget = TUTORIAL_TARGETS[tutorialIdx % TUTORIAL_TARGETS.length];
  const tutorialTotal = sumDenomTray(tutorialTray);
  const tutorialOptimal = formatDenomBreakdown(computeOptimalChange(tutorialTarget).tray);

  const completedSet = new Set(profile?.completedQuestIds || []);

  const handleSelectLevel = (lvl: QuestDifficulty) => {
    setLevelFilter(lvl);
    const first = MALL_MONEY_QUESTS.find((q) => q.level === lvl);
    if (first) {
      setSelectedQuestId(first.id);
      setQuestNumberAns('');
      setQuestChoiceAns('');
      setQuestTrayAns(createEmptyDenomTray());
      setQuestFeedback(null);
    }
  };

  const handleSelectQuest = (id: string) => {
    setSelectedQuestId(id);
    setQuestNumberAns('');
    setQuestChoiceAns('');
    setQuestTrayAns(createEmptyDenomTray());
    setQuestFeedback(null);
  };

  const handleVerifyQuest = async () => {
    if (!activeQuest) return;
    const payload =
      activeQuest.mode === 'tray'
        ? { tray: questTrayAns }
        : activeQuest.mode === 'choice'
          ? { answer: questChoiceAns }
          : { answer: questNumberAns };

    const res = await onSubmitQuest(activeQuest.id, payload);
    setQuestFeedback(res);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-2 sm:p-4">
      <div className="w-full max-w-5xl max-h-[92vh] overflow-hidden rounded-2xl border border-indigo-400/40 bg-slate-950 text-white shadow-2xl flex flex-col">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-white/15 bg-gradient-to-r from-indigo-950/85 via-slate-900 to-purple-950/75">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-500/20 border border-indigo-400/50 flex items-center justify-center text-indigo-300">
              <GraduationCap className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-sm sm:text-base font-black tracking-wide">
                MONEY ACADEMY · पैसे गिनना व क्वेस्ट सीखो (₹)
              </h2>
              <p className="text-[11px] text-white/70 flex items-center gap-2">
                <span>
                  Solved: <strong className="text-emerald-300">{completedSet.size}/{MALL_MONEY_QUESTS.length}</strong>
                </span>
                <span className="inline-flex items-center gap-0.5 text-amber-300 font-bold">
                  <Flame className="w-3 h-3" /> Streak: {profile?.questStreak ?? 0}
                </span>
                <span>Best: {profile?.bestStreak ?? 0}</span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-1.5 px-4 py-2 border-b border-white/10 bg-slate-900/80">
          <button
            type="button"
            onClick={() => setTab('tutorial')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 ${
              tab === 'tutorial' ? 'bg-indigo-500 text-white' : 'bg-white/10 text-white/75 hover:bg-white/15'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" /> Tutorial · नोट-सिक्के पहचानो
          </button>
          <button
            type="button"
            onClick={() => setTab('quests')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 ${
              tab === 'quests' ? 'bg-indigo-500 text-white' : 'bg-white/10 text-white/75 hover:bg-white/15'
            }`}
          >
            <Trophy className="w-3.5 h-3.5" /> Money Quests (Easy→Hard) · क्वेस्ट
          </button>
          <button
            type="button"
            onClick={() => setTab('ledger')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 ${
              tab === 'ledger' ? 'bg-indigo-500 text-white' : 'bg-white/10 text-white/75 hover:bg-white/15'
            }`}
          >
            <History className="w-3.5 h-3.5" /> Ledger &amp; Bag · खाता-बही
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4">
          {tab === 'tutorial' ? (
            <div className="space-y-4">
              {/* Visual Currency Guide */}
              <div className="rounded-xl border border-white/15 bg-slate-900/70 p-3.5">
                <h3 className="text-xs font-black uppercase tracking-wider text-amber-300 mb-2">
                  Whole Indian Rupees Guide · पूरे रुपये पहचानें (कोई दशमलव नहीं)
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {PRACTICE_CURRENCY_TOKENS.map((t) => (
                    <div
                      key={t.id}
                      style={{ borderColor: `${t.secondaryColor}88` }}
                      className="rounded-xl border bg-slate-950/80 p-2 flex items-center gap-2"
                    >
                      <div
                        style={{ backgroundColor: t.primaryColor }}
                        className={`w-9 h-9 shrink-0 flex items-center justify-center text-xs font-black text-white shadow ${
                          t.kind === 'coin' ? 'rounded-full' : 'rounded-lg'
                        }`}
                      >
                        ₹{t.value}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-white truncate">{t.labelEn}</div>
                        <div className="text-[10px] text-white/65 truncate">{t.labelHi}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Interactive Counting Sandbox */}
              <div className="rounded-xl border border-indigo-400/35 bg-indigo-950/25 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-black text-white">
                      Practice Counting Sandbox · गिनती अभ्यास: Make{' '}
                      <span className="text-amber-300 font-mono text-base">
                        {formatRupees(tutorialTarget)}
                      </span>
                    </h3>
                    <p className="text-xs text-white/70">
                      Example combo: <strong className="text-emerald-300 font-mono">{tutorialOptimal}</strong>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setTutorialIdx((i) => i + 1);
                      setTutorialTray(createEmptyDenomTray());
                    }}
                    className="px-3 py-1.5 rounded-lg bg-indigo-500 hover:bg-indigo-400 text-xs font-bold"
                  >
                    Next Target Number →
                  </button>
                </div>

                {tutorialTotal === tutorialTarget && (
                  <div className="rounded-xl border border-emerald-400/60 bg-emerald-950/50 px-3 py-2 text-xs text-emerald-200 font-bold flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-300" />
                    Great job! You built exact {formatRupees(tutorialTarget)} ({formatDenomBreakdown(tutorialTray)})!
                  </div>
                )}

                <MallCurrencyTray
                  tray={tutorialTray}
                  onChange={setTutorialTray}
                  targetAmount={tutorialTarget}
                  targetLabelEn={`Build ${formatRupees(tutorialTarget)}`}
                  targetLabelHi={`ठीक ${formatRupees(tutorialTarget)} बनाओ`}
                />
              </div>
            </div>
          ) : tab === 'quests' ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              {/* Left: Difficulty Tabs & Quest List */}
              <div className="lg:col-span-4 space-y-2.5">
                <div className="grid grid-cols-3 gap-1.5">
                  {(['easy', 'medium', 'hard'] as const).map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => handleSelectLevel(lvl)}
                      className={`py-1.5 rounded-lg text-xs font-black uppercase border transition ${
                        levelFilter === lvl
                          ? lvl === 'easy'
                            ? 'bg-emerald-500 text-slate-950 border-emerald-300'
                            : lvl === 'medium'
                              ? 'bg-amber-400 text-slate-950 border-amber-200'
                              : 'bg-rose-500 text-white border-rose-300'
                          : 'bg-white/5 text-white/75 border-white/15'
                      }`}
                    >
                      {lvl}
                    </button>
                  ))}
                </div>

                <div className="space-y-1.5">
                  {levelQuests.map((q) => {
                    const done = completedSet.has(q.id);
                    const active = activeQuest?.id === q.id;
                    return (
                      <button
                        key={q.id}
                        type="button"
                        onClick={() => handleSelectQuest(q.id)}
                        className={`w-full rounded-xl border p-2.5 text-left transition ${
                          active
                            ? 'border-indigo-400 bg-indigo-500/20'
                            : 'border-white/10 bg-slate-900/70 hover:bg-white/5'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-white truncate">{q.titleEn}</span>
                          {done && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
                        </div>
                        <div className="text-[11px] text-white/65 truncate">{q.titleHi}</div>
                        <div className="text-[10px] font-mono text-amber-300 mt-1">
                          +{formatRupees(q.rewardRupees)} · +{q.rewardGold} Gold
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Right: Active Quest Workspace */}
              <div className="lg:col-span-8 space-y-3">
                {activeQuest && (
                  <div className="rounded-2xl border border-white/15 bg-slate-900/80 p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded bg-indigo-500/30 text-indigo-200">
                          {activeQuest.level} QUEST
                        </span>
                        <h3 className="text-base font-black text-white mt-1">
                          {activeQuest.titleEn} · {activeQuest.titleHi}
                        </h3>
                      </div>
                      <div className="text-right text-[11px] font-mono text-amber-300">
                        Reward: +{formatRupees(activeQuest.rewardRupees)}
                        <div className="text-emerald-300">
                          +{activeQuest.rewardGold} Gold · +{activeQuest.rewardTokens} Tokens
                        </div>
                      </div>
                    </div>

                    <div className="rounded-xl bg-slate-950/90 border border-white/10 p-3 space-y-1">
                      <p className="text-sm text-white font-medium">{activeQuest.promptEn}</p>
                      <p className="text-xs text-amber-200/90">{activeQuest.promptHi}</p>
                    </div>

                    {/* Answer Input Mode */}
                    {activeQuest.mode === 'tray' ? (
                      <MallCurrencyTray
                        tray={questTrayAns}
                        onChange={setQuestTrayAns}
                        compact
                        targetLabelEn="Your Answer Tray"
                        targetLabelHi="अपना जवाब नोट/सिक्कों से बनाएं"
                      />
                    ) : activeQuest.mode === 'choice' && activeQuest.choices ? (
                      <div className="space-y-2">
                        {activeQuest.choices.map((ch) => (
                          <button
                            key={ch.id}
                            type="button"
                            onClick={() => setQuestChoiceAns(ch.id)}
                            className={`w-full rounded-xl border p-3 text-left transition ${
                              questChoiceAns === ch.id
                                ? 'border-emerald-400 bg-emerald-500/20 text-white'
                                : 'border-white/15 bg-slate-950/70 hover:bg-white/10 text-white/80'
                            }`}
                          >
                            <div className="text-sm font-bold">{ch.labelEn}</div>
                            <div className="text-xs text-white/70">{ch.labelHi}</div>
                          </button>
                        ))}
                      </div>
                    ) : (
                      <div>
                        <label className="block text-xs font-bold text-white/75 mb-1">
                          Enter Whole Rupee Answer (₹) · पूरे रुपये में उत्तर लिखें:
                        </label>
                        <input
                          type="number"
                          inputMode="numeric"
                          value={questNumberAns}
                          onChange={(e) => setQuestNumberAns(e.target.value.replace(/[^0-9]/g, ''))}
                          placeholder="e.g. 175"
                          className="w-full rounded-xl bg-slate-950 border border-indigo-400/50 px-3.5 py-2.5 text-lg font-mono font-black text-white"
                        />
                      </div>
                    )}

                    {/* Feedback: Hint + Explanation on wrong, Reward + Streak on right */}
                    {questFeedback && (
                      <div
                        className={`rounded-xl border p-3 text-xs space-y-1 ${
                          questFeedback.correct
                            ? 'border-emerald-400/60 bg-emerald-950/45 text-emerald-100'
                            : 'border-amber-400/60 bg-amber-950/45 text-amber-100'
                        }`}
                      >
                        {questFeedback.correct ? (
                          <>
                            <div className="font-black text-emerald-300 flex items-center gap-1.5">
                              <Sparkles className="w-4 h-4" />
                              Correct! · बिलकुल सही! (+{formatRupees(questFeedback.rewardRupees || 0)} Practice ₹
                              {questFeedback.walletRewards
                                ? `, +${questFeedback.walletRewards.gold} Gold, +${questFeedback.walletRewards.eventTokens} Tokens`
                                : ''}
                              )
                            </div>
                            <div>{questFeedback.explanationEn}</div>
                            <div className="text-emerald-200/90">{questFeedback.explanationHi}</div>
                          </>
                        ) : (
                          <>
                            <div className="font-black text-amber-300 flex items-center gap-1.5">
                              <HelpCircle className="w-4 h-4" />
                              Not quite! Try again with this Hint · फिर कोशिश करें:
                            </div>
                            <div>
                              <strong>Hint:</strong> {questFeedback.hintEn}
                            </div>
                            <div className="text-amber-200/90">
                              <strong>संकेत:</strong> {questFeedback.hintHi}
                            </div>
                          </>
                        )}
                      </div>
                    )}

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleVerifyQuest()}
                      className="w-full py-2.5 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 hover:brightness-110 disabled:opacity-45 text-white font-black text-sm shadow-lg"
                    >
                      {busy ? 'Checking Answer...' : 'CHECK ANSWER · उत्तर जाँचें'}
                    </button>
                  </div>
                )}
              </div>
            </div>
          ) : (
            /* Ledger & Owned Shopping Bag Tab */
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="rounded-xl border border-white/15 bg-slate-900/75 p-3.5 space-y-2">
                <h3 className="text-xs font-black uppercase tracking-wider text-emerald-300">
                  Recent Rupee Transactions · लेन-देन का खाता
                </h3>
                <div className="space-y-1.5 max-h-80 overflow-y-auto pr-1">
                  {(profile?.recentTransactions || []).length === 0 ? (
                    <p className="text-xs text-white/55 py-6 text-center">
                      No transactions yet. Buy an item, solve a quest, or complete a cashier shift!
                    </p>
                  ) : (
                    profile!.recentTransactions.map((tx) => (
                      <div
                        key={tx.txId}
                        className="rounded-lg bg-white/5 border border-white/10 px-2.5 py-2 flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-bold text-white truncate">{tx.summary}</div>
                          <div className="text-[10px] text-white/50">
                            {new Date(tx.createdAt).toLocaleTimeString()} · {tx.paymentMethod.toUpperCase()}
                          </div>
                        </div>
                        <span
                          className={`font-mono font-black shrink-0 ${
                            tx.amountRupees >= 0 ? 'text-emerald-300' : 'text-rose-300'
                          }`}
                        >
                          {tx.amountRupees >= 0 ? '+' : ''}
                          {formatRupees(tx.amountRupees)}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="rounded-xl border border-white/15 bg-slate-900/75 p-3.5 space-y-2">
                <h3 className="text-xs font-black uppercase tracking-wider text-pink-300">
                  My Purchased Mall Items · खरीदा हुआ सामान
                </h3>
                <div className="grid grid-cols-2 gap-2 max-h-80 overflow-y-auto pr-1">
                  {Object.entries(profile?.purchasedInventory || {}).filter(([, c]) => c > 0).length === 0 ? (
                    <p className="col-span-2 text-xs text-white/55 py-6 text-center">
                      No mall items purchased yet!
                    </p>
                  ) : (
                    Object.entries(profile!.purchasedInventory)
                      .filter(([, c]) => c > 0)
                      .map(([itemId, count]) => {
                        const meta = catalog.find((i) => i.id === itemId);
                        return (
                          <div
                            key={itemId}
                            className="rounded-lg bg-white/5 border border-white/10 p-2 text-xs flex items-center justify-between gap-1"
                          >
                            <span className="truncate font-bold">
                              {meta ? `${meta.emoji} ${meta.nameEn}` : itemId}
                            </span>
                            <span className="font-mono font-black text-amber-300">×{count}</span>
                          </div>
                        );
                      })
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
