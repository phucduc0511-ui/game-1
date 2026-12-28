import { describe, expect, it } from 'vitest';
import type { ContentDraftInput, RunState } from '@game-types/index';
import { CARD_IDS } from '../../data/cardsAndEvents';
import {
  createInitialMetaState,
  createNewRun,
  dispatchAction,
  getCatalog,
} from '../../index';

const SIMPLE_DRAFT: ContentDraftInput = {
  platform: 'youtube',
  primaryNiche: 'gaming',
  talentId: 'comedy',
  supplyTier: 'budget',
  scope: 'standard',
};

function clearBlockers(state: RunState): RunState {
  let cur = state;
  if (cur.pendingDevelopmentDraft) {
    const firstCard = cur.pendingDevelopmentDraft.choices[0]!;
    const res = dispatchAction(cur, {
      type: 'PICK_DEVELOPMENT_CARD',
      payload: { cardId: firstCard.id },
    });
    if (res.ok) cur = res.state;
  }
  if (cur.pendingEvent) {
    const firstChoice = cur.pendingEvent.choices[0]!;
    const res = dispatchAction(cur, {
      type: 'RESOLVE_EVENT',
      payload: { choiceId: firstChoice.id },
    });
    if (res.ok) cur = res.state;
  }
  return cur;
}

describe('Life Sim, Upgrades & Monthly Turn Resolver (GAMEPLAY-04)', () => {
  it('supports office_worker salary, quitting day job to reclaim 3 AP, and student graduation after Month 36', () => {
    const meta = createInitialMetaState();

    // Office worker: 2 AP, salary 600, can quit immediately
    const officeRun = createNewRun(meta, {
      creatorName: 'Văn Phòng',
      background: 'office_worker',
      startingNiche: 'gaming',
      startingTalent: 'comedy',
      seed: 1,
    });
    expect(officeRun.actionPointsRemaining).toBe(2);

    const endM1 = dispatchAction(officeRun, { type: 'END_MONTH' });
    expect(endM1.ok).toBe(true);
    if (!endM1.ok) return;
    expect(endM1.report.salaryEarned).toBe(600);
    expect(endM1.report.upkeepPaid).toBe(300);

    const cleared = clearBlockers(endM1.state);
    const quit = dispatchAction(cleared, { type: 'QUIT_DAY_JOB' });
    expect(quit.ok).toBe(true);
    if (!quit.ok) return;
    expect(quit.state.creator.employmentStatus).toBe('full_time_creator');
    expect(quit.state.creator.finances.monthlySalary).toBe(0);
    expect(quit.state.actionPointsRemaining).toBe(3);

    const quitAgain = dispatchAction(quit.state, { type: 'QUIT_DAY_JOB' });
    expect(quitAgain.ok).toBe(false);
    if (!quitAgain.ok) expect(quitAgain.errorCode).toBe('ALREADY_FULL_TIME');

    // Student: discounted courses (0.75x), blocked from quitting before Month 12, auto-graduates entering Month 37
    let studentRun = createNewRun(meta, {
      creatorName: 'Sinh Viên',
      background: 'student',
      startingNiche: 'gaming',
      startingTalent: 'comedy',
      seed: 2,
    });
    expect(studentRun.actionPointsRemaining).toBe(2);
    expect(studentRun.creator.passiveModifiers.courseCostMultiplier).toBe(0.75);

    const earlyQuit = dispatchAction(studentRun, { type: 'QUIT_DAY_JOB' });
    expect(earlyQuit.ok).toBe(false);

    // Jump to Month 36 with plenty of cash and advance into Month 37 -> auto-graduation!
    studentRun = {
      ...studentRun,
      currentMonth: 36,
      creator: {
        ...studentRun.creator,
        finances: { ...studentRun.creator.finances, cash: 5_000 },
      },
    };
    const grad = dispatchAction(studentRun, { type: 'END_MONTH' });
    expect(grad.ok).toBe(true);
    if (!grad.ok) return;
    expect(grad.state.currentMonth).toBe(37);
    expect(grad.state.creator.employmentStatus).toBe('full_time_creator');
    expect(grad.state.actionPointsRemaining).toBe(3);
  });

  it('handles socializing, relationship neglect decay, Family Anchor protection, and family emergency loans (>= 70)', () => {
    const meta = createInitialMetaState();
    let run = createNewRun(meta, {
      creatorName: 'Social',
      background: 'freelancer',
      startingNiche: 'gaming',
      startingTalent: 'comedy',
      seed: 10,
    });

    // Family starts at 65 -> cannot borrow yet
    const deniedLoan = dispatchAction(run, { type: 'BORROW_FROM_FAMILY' });
    expect(deniedLoan.ok).toBe(false);
    if (!deniedLoan.ok) expect(deniedLoan.errorCode).toBe('FAMILY_RELATIONSHIP_TOO_LOW');

    // Socialize with family -> rises above 70 -> borrow succeeds
    const visit = dispatchAction(run, {
      type: 'SOCIALIZE',
      payload: { relationship: 'family' },
    });
    expect(visit.ok).toBe(true);
    if (!visit.ok) return;
    expect(visit.state.creator.relationships.family).toBeGreaterThanOrEqual(70);

    const loan = dispatchAction(visit.state, { type: 'BORROW_FROM_FAMILY' });
    expect(loan.ok).toBe(true);
    if (!loan.ok) return;
    expect(loan.state.creator.finances.cash).toBeGreaterThan(visit.state.creator.finances.cash);
    expect(loan.state.creator.finances.familyLoansUsed).toBe(1);

    // Neglect friends for 4 months -> friends decays; Family Anchor protects family from decay
    run = {
      ...loan.state,
      currentMonth: 5,
      creator: {
        ...loan.state.creator,
        finances: { ...loan.state.creator.finances, cash: 5_000 },
        activeDevelopmentCardIds: [CARD_IDS.familyAnchor],
      },
    };
    const beforeFamily = run.creator.relationships.family;
    const beforeFriends = run.creator.relationships.friends;
    const afterEnd = dispatchAction(run, { type: 'END_MONTH' });
    expect(afterEnd.ok).toBe(true);
    if (!afterEnd.ok) return;
    expect(afterEnd.state.creator.relationships.family).toBe(beforeFamily);
    expect(afterEnd.state.creator.relationships.friends).toBeLessThan(beforeFriends);
  });

  it('validates course prerequisites and step-by-step equipment & environment upgrades', () => {
    const meta = createInitialMetaState();
    let run = createNewRun(meta, {
      creatorName: 'Upgrader',
      background: 'freelancer',
      startingNiche: 'gaming',
      startingTalent: 'comedy',
      seed: 15,
    });
    run = {
      ...run,
      creator: {
        ...run.creator,
        finances: { ...run.creator.finances, cash: 10_000 },
      },
    };

    // Pro course requires editing >= 30
    const blockedPro = dispatchAction(run, {
      type: 'TAKE_COURSE',
      payload: { courseId: 'editing_pro' },
    });
    expect(blockedPro.ok).toBe(false);
    if (!blockedPro.ok) expect(blockedPro.errorCode).toBe('SKILL_REQUIREMENT_NOT_MET');

    const basicCourse = dispatchAction(run, {
      type: 'TAKE_COURSE',
      payload: { courseId: 'editing_basic' },
    });
    expect(basicCourse.ok).toBe(true);
    if (!basicCourse.ok) return;
    expect(basicCourse.state.creator.skills.editing).toBeGreaterThan(run.creator.skills.editing);

    // Skipping directly to Tier 2 equipment fails
    const skipGear = dispatchAction(basicCourse.state, {
      type: 'BUY_EQUIPMENT',
      payload: { slot: 'computer', targetTier: 2 },
    });
    expect(skipGear.ok).toBe(false);
    if (!skipGear.ok) expect(skipGear.errorCode).toBe('INVALID_UPGRADE_STEP');

    const tier1Gear = dispatchAction(basicCourse.state, {
      type: 'BUY_EQUIPMENT',
      payload: { slot: 'computer', targetTier: 1 },
    });
    expect(tier1Gear.ok).toBe(true);
    if (!tier1Gear.ok) return;
    expect(tier1Gear.state.creator.equipment.computer).toBe(1);

    const tier1Env = dispatchAction(tier1Gear.state, {
      type: 'UPGRADE_ENVIRONMENT',
      payload: { targetTier: 1 },
    });
    expect(tier1Env.ok).toBe(true);
    if (!tier1Env.ok) return;
    expect(tier1Env.state.creator.environmentTier).toBe(1);
    expect(tier1Env.state.creator.finances.monthlyUpkeep).toBeGreaterThan(
      run.creator.finances.monthlyUpkeep,
    );
  });

  it('completes the full interactive 2-step production flow through dispatchAction', () => {
    const meta = createInitialMetaState();
    let run = createNewRun(meta, {
      creatorName: 'Interactive',
      background: 'freelancer',
      startingNiche: 'gaming',
      startingTalent: 'comedy',
      seed: 77,
    });

    const started = dispatchAction(run, {
      type: 'START_PRODUCTION',
      payload: SIMPLE_DRAFT,
    });
    expect(started.ok).toBe(true);
    if (!started.ok) return;
    run = started.state;
    expect(run.activeProduction?.phase).toBe('filming');

    // Other actions blocked while production is active
    const blocked = dispatchAction(run, { type: 'SIDE_GIG' });
    expect(blocked.ok).toBe(false);
    if (!blocked.ok) expect(blocked.errorCode).toBe('PRODUCTION_IN_PROGRESS');

    const challenge = run.activeProduction!.filmingChallenge;
    const filmingInput =
      challenge.kind === 'timing_bar'
        ? ({
            kind: 'timing_bar',
            hitPosition: (challenge.goldSpotStart + challenge.goldSpotEnd) / 2,
          } as const)
        : ({
            kind: 'studio_incident',
            optionId: challenge.options[0]!.id,
          } as const);

    const filmed = dispatchAction(run, { type: 'SUBMIT_FILMING', payload: filmingInput });
    expect(filmed.ok).toBe(true);
    if (!filmed.ok) return;
    run = filmed.state;
    expect(run.activeProduction?.phase).toBe('editing');

    const firstTrayBlock = run.activeProduction!.editGrid!.tray[0]!;
    const rotated = dispatchAction(run, {
      type: 'ROTATE_TRAY_BLOCK',
      payload: { blockId: firstTrayBlock.id },
    });
    expect(rotated.ok).toBe(true);
    if (!rotated.ok) return;

    const packed = dispatchAction(rotated.state, { type: 'AUTO_PACK_EDIT_GRID' });
    expect(packed.ok).toBe(true);
    if (!packed.ok) return;

    const finished = dispatchAction(packed.state, { type: 'FINISH_PRODUCTION' });
    expect(finished.ok).toBe(true);
    if (!finished.ok) return;
    expect(finished.state.activeProduction).toBeNull();
    expect(finished.report.contentResult?.views).toBeGreaterThan(0);
    expect(finished.state.recentContent).toHaveLength(1);
  });

  it('triggers New Year Development Card drafts, enforces guards, and verifies all 5 run end conditions', () => {
    const meta = createInitialMetaState();
    const base = createNewRun(meta, {
      creatorName: 'Endings',
      background: 'freelancer',
      startingNiche: 'gaming',
      startingTalent: 'comedy',
      seed: 123,
    });

    // 1. Month 12 -> Month 13 triggers New Year 3-card draft and blocks normal actions until picked
    const m12 = {
      ...base,
      currentMonth: 12,
      creator: {
        ...base.creator,
        finances: { ...base.creator.finances, cash: 5_000 },
      },
    };
    const m13Res = dispatchAction(m12, { type: 'END_MONTH' });
    expect(m13Res.ok).toBe(true);
    if (!m13Res.ok) return;
    expect(m13Res.state.pendingDevelopmentDraft?.choices).toHaveLength(3);

    const guardRes = dispatchAction(m13Res.state, { type: 'SIDE_GIG' });
    expect(guardRes.ok).toBe(false);
    if (!guardRes.ok) expect(guardRes.errorCode).toBe('PENDING_DRAFT_REQUIRED');

    const pickedCardId = m13Res.state.pendingDevelopmentDraft!.choices[0]!.id;
    const pickedRes = dispatchAction(m13Res.state, {
      type: 'PICK_DEVELOPMENT_CARD',
      payload: { cardId: pickedCardId },
    });
    expect(pickedRes.ok).toBe(true);
    if (!pickedRes.ok) return;
    expect(pickedRes.state.creator.activeDevelopmentCardIds).toContain(pickedCardId);

    // 2. Ending #1: bankruptcy (cash < -debtLimit after upkeep)
    const brokeState: RunState = {
      ...base,
      creator: {
        ...base.creator,
        finances: { ...base.creator.finances, cash: -400, debtLimit: 500, monthlyUpkeep: 300 },
      },
    };
    const bankrupt = dispatchAction(brokeState, { type: 'END_MONTH' });
    expect(bankrupt.ok && bankrupt.state.summary?.endReason).toBe('bankruptcy');

    // 3. Ending #2: burnout (stress >= 100)
    const stressedState: RunState = {
      ...base,
      creator: {
        ...base.creator,
        vitals: { energy: 80, health: 80, stress: 97 },
        employmentStatus: 'office_worker',
      },
    };
    const burnout = dispatchAction(stressedState, { type: 'END_MONTH' });
    expect(burnout.ok && burnout.state.summary?.endReason).toBe('burnout');

    // 4. Ending #3: health_collapse (health <= 0)
    const sickState: RunState = {
      ...base,
      creator: {
        ...base.creator,
        vitals: { energy: 0, health: 1, stress: 20 },
      },
    };
    const collapsed = dispatchAction(sickState, { type: 'END_MONTH' });
    expect(collapsed.ok && collapsed.state.summary?.endReason).toBe('health_collapse');

    // 5. Ending #4: retired_early (blocked before Month 12, allowed from Month 12+)
    const tooEarlyRetire = dispatchAction(base, { type: 'RETIRE_RUN' });
    expect(tooEarlyRetire.ok).toBe(false);
    if (!tooEarlyRetire.ok) expect(tooEarlyRetire.errorCode).toBe('RETIREMENT_TOO_EARLY');

    const retired = dispatchAction({ ...base, currentMonth: 60 }, { type: 'RETIRE_RUN' });
    expect(retired.ok && retired.state.summary?.endReason).toBe('retired_early');

    // 6. Ending #5: career_completed (surviving end of Month 96)
    const month96: RunState = {
      ...base,
      currentMonth: 96,
      creator: {
        ...base.creator,
        finances: { ...base.creator.finances, cash: 5_000 },
      },
    };
    const completed = dispatchAction(month96, { type: 'END_MONTH' });
    expect(completed.ok && completed.state.summary?.endReason).toBe('career_completed');
  });

  it('replays deterministically for identical seed and action sequence', () => {
    expect(getCatalog().niches).toHaveLength(8);
    const playFiveMonths = (seed: number): RunState => {
      let state = createNewRun(createInitialMetaState(), {
        creatorName: 'Replay',
        background: 'freelancer',
        startingNiche: 'gaming',
        startingTalent: 'comedy',
        seed,
      });
      for (let m = 0; m < 5; m += 1) {
        state = clearBlockers(state);
        const prod = dispatchAction(state, {
          type: 'PRODUCE_CONTENT_AUTO',
          payload: SIMPLE_DRAFT,
        });
        if (prod.ok) state = clearBlockers(prod.state);
        const gig = dispatchAction(state, { type: 'SIDE_GIG' });
        if (gig.ok) state = gig.state;
        const end = dispatchAction(state, { type: 'END_MONTH' });
        if (end.ok) state = end.state;
      }
      return state;
    };

    expect(playFiveMonths(2026)).toEqual(playFiveMonths(2026));
  });
});
