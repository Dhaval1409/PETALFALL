import {
  BASE_MANA_REGEN_PER_SEC,
  COMBO_WINDOW_SEC,
  GLOBAL_CAST_COOLDOWN_SEC,
  MAGIC_CLASSES,
  MAX_HP,
  MAX_MANA,
  ROUND_DURATION_SEC,
  SPELLS,
  evaluateElementalCounter,
  findSpellCombo,
  type ActiveProjectileState,
  type AiDifficulty,
  type CombatCallout,
  type ComboSpellSpec,
  type DuelistRuntimeState,
  type MagicClassId,
  type SpellElement,
  type SpellId,
  type SpellboundArenaId,
  type SpellboundMatchSnapshot,
  type TimingRating,
} from '../types/spellbound';

export type DuelistSide = 'left' | 'right';

export type SpellboundEngineEvent =
  | {
      type: 'cast';
      side: DuelistSide;
      word: string;
      element: SpellElement;
      colorHex: string;
      isUltimate: boolean;
      isCombo: boolean;
      category: string;
    }
  | {
      type: 'impact';
      targetSide: DuelistSide;
      element: SpellElement;
      colorHex: string;
      damage: number;
      blocked: boolean;
      evaded: boolean;
      heavy: boolean;
    }
  | {
      type: 'counter';
      side: DuelistSide;
      timing: TimingRating;
      label: string;
    }
  | {
      type: 'clash_start';
      leftWord: string;
      rightWord: string;
    }
  | {
      type: 'clash_end';
      winnerSide: DuelistSide;
      damage: number;
    }
  | {
      type: 'round_end';
      winnerSide: DuelistSide;
      roundNumber: number;
    }
  | {
      type: 'match_end';
      winnerSide: DuelistSide;
    };

export interface CastResult {
  ok: boolean;
  reason?: string;
  timing?: TimingRating;
  comboTriggered?: ComboSpellSpec | null;
}

export interface SpellboundEngineOptions {
  mode: 'ai' | 'pvp_online' | 'pvp_private';
  arenaId: SpellboundArenaId;
  leftName: string;
  leftClass: MagicClassId;
  rightName: string;
  rightClass: MagicClassId;
  aiDifficulty?: AiDifficulty;
  onEvent?: (event: SpellboundEngineEvent) => void;
}

const AI_PROFILE: Record<
  AiDifficulty,
  {
    reactionDelayMin: number;
    reactionDelayMax: number;
    counterAccuracy: number;
    attackIntervalMin: number;
    attackIntervalMax: number;
    clashPowerPerSec: number;
    comboChance: number;
  }
> = {
  apprentice: {
    reactionDelayMin: 0.48,
    reactionDelayMax: 0.78,
    counterAccuracy: 0.42,
    attackIntervalMin: 2.35,
    attackIntervalMax: 3.6,
    clashPowerPerSec: 0.34,
    comboChance: 0.14,
  },
  archmage: {
    reactionDelayMin: 0.28,
    reactionDelayMax: 0.56,
    counterAccuracy: 0.68,
    attackIntervalMin: 1.7,
    attackIntervalMax: 2.8,
    clashPowerPerSec: 0.48,
    comboChance: 0.3,
  },
  grandmaster: {
    reactionDelayMin: 0.16,
    reactionDelayMax: 0.38,
    counterAccuracy: 0.85,
    attackIntervalMin: 1.3,
    attackIntervalMax: 2.25,
    clashPowerPerSec: 0.62,
    comboChance: 0.48,
  },
};

function createDuelist(
  side: DuelistSide,
  displayName: string,
  classId: MagicClassId,
): DuelistRuntimeState {
  return {
    side,
    displayName,
    classId,
    hp: MAX_HP,
    maxHp: MAX_HP,
    mana: MAX_MANA,
    maxMana: MAX_MANA,
    ultCharge: 0,
    roundsWon: 0,
    shieldSpell: null,
    shieldElement: null,
    shieldStrength: 0,
    shieldTimer: 0,
    dodgeSpell: null,
    dodgeTimer: 0,
    silencedTimer: 0,
    fizzleTimer: 0,
    globalCooldown: 0,
    cooldowns: {},
    lastSpellId: null,
    lastSpellAtSec: -99,
    repeatSpellId: null,
    repeatCount: 0,
    lastCastWord: null,
    lastCastTime: -99,
    lastHitTime: -99,
    offsetX: 0,
    offsetY: 0,
    offsetZ: 0,
    moveX: 0,
    moveZ: 0,
  };
}

export class SpellboundMatchEngine {
  private snapshot: SpellboundMatchSnapshot;
  private aiDifficulty: AiDifficulty;
  private onEvent?: (event: SpellboundEngineEvent) => void;
  private elapsedSec = 0;
  private nextCalloutId = 1;
  private nextProjId = 1;
  private roundEndPauseSec = 0;

  // AI brain timers
  private aiAttackTimer = 1.6;
  private aiPendingReaction: { executeAtSec: number; spellId: SpellId } | null = null;
  private aiReactedProjIds = new Set<string>();
  private aiFollowupSpell: SpellId | null = null;
  private aiFollowupAtSec = -1;
  private aiStrafeTargetX = 0;
  private aiStrafeTimer = 1.8;

  constructor(options: SpellboundEngineOptions) {
    this.aiDifficulty = options.aiDifficulty ?? 'archmage';
    this.onEvent = options.onEvent;
    this.snapshot = {
      phase: 'countdown',
      mode: options.mode,
      arenaId: options.arenaId,
      roundNumber: 1,
      roundTimerSec: ROUND_DURATION_SEC,
      countdownSec: 3.0,
      winnerSide: null,
      roundWinnerSide: null,
      left: createDuelist('left', options.leftName, options.leftClass),
      right: createDuelist('right', options.rightName, options.rightClass),
      projectiles: [],
      clash: null,
      callouts: [],
      lastTimingRating: 'none',
      stats: {
        leftSpellsCast: 0,
        leftPerfectCounters: 0,
        leftCombos: 0,
        leftClashesWon: 0,
        leftMaxDamageSpell: 0,
      },
    };
    this.pushCallout('ROUND 1', 'Speak your incantations to duel!', 'clash', 'center');
  }

  public getSnapshot(): SpellboundMatchSnapshot {
    return {
      ...this.snapshot,
      left: { ...this.snapshot.left, cooldowns: { ...this.snapshot.left.cooldowns } },
      right: { ...this.snapshot.right, cooldowns: { ...this.snapshot.right.cooldowns } },
      projectiles: this.snapshot.projectiles.map((p) => ({ ...p })),
      clash: this.snapshot.clash ? { ...this.snapshot.clash } : null,
      callouts: this.snapshot.callouts.map((c) => ({ ...c })),
      stats: { ...this.snapshot.stats },
    };
  }

  public getPhase(): SpellboundMatchSnapshot['phase'] {
    return this.snapshot.phase;
  }

  public getWinnerSide(): DuelistSide | null {
    return this.snapshot.winnerSide;
  }

  private getDuelist(side: DuelistSide): DuelistRuntimeState {
    return side === 'left' ? this.snapshot.left : this.snapshot.right;
  }

  private getOpponent(side: DuelistSide): DuelistRuntimeState {
    return side === 'left' ? this.snapshot.right : this.snapshot.left;
  }

  private emit(ev: SpellboundEngineEvent): void {
    this.onEvent?.(ev);
  }

  private pushCallout(
    text: string,
    subtext: string | undefined,
    tone: CombatCallout['tone'],
    side: CombatCallout['side'] = 'center',
  ): void {
    this.snapshot.callouts.push({
      id: this.nextCalloutId++,
      text,
      subtext,
      tone,
      side,
      createdAt: this.elapsedSec,
    });
    if (this.snapshot.callouts.length > 5) {
      this.snapshot.callouts.shift();
    }
  }

  public resetForRematch(): void {
    const leftName = this.snapshot.left.displayName;
    const leftClass = this.snapshot.left.classId;
    const rightName = this.snapshot.right.displayName;
    const rightClass = this.snapshot.right.classId;
    this.snapshot.left = createDuelist('left', leftName, leftClass);
    this.snapshot.right = createDuelist('right', rightName, rightClass);
    this.snapshot.roundNumber = 1;
    this.snapshot.winnerSide = null;
    this.snapshot.roundWinnerSide = null;
    this.snapshot.stats = {
      leftSpellsCast: 0,
      leftPerfectCounters: 0,
      leftCombos: 0,
      leftClashesWon: 0,
      leftMaxDamageSpell: 0,
    };
    this.startRound(1);
  }

  private startRound(roundNum: number): void {
    this.snapshot.roundNumber = roundNum;
    this.snapshot.phase = 'countdown';
    this.snapshot.countdownSec = 3.0;
    this.snapshot.roundTimerSec = ROUND_DURATION_SEC;
    this.snapshot.roundWinnerSide = null;
    this.snapshot.projectiles = [];
    this.snapshot.clash = null;
    this.aiPendingReaction = null;
    this.aiFollowupSpell = null;
    this.aiReactedProjIds.clear();
    this.aiAttackTimer = 1.4;

    for (const d of [this.snapshot.left, this.snapshot.right]) {
      d.hp = MAX_HP;
      d.mana = MAX_MANA;
      // Preserve a small fraction of ult charge between rounds for hype
      d.ultCharge = Math.min(35, Math.round(d.ultCharge * 0.35));
      d.shieldSpell = null;
      d.shieldElement = null;
      d.shieldStrength = 0;
      d.shieldTimer = 0;
      d.dodgeSpell = null;
      d.dodgeTimer = 0;
      d.silencedTimer = 0;
      d.fizzleTimer = 0;
      d.globalCooldown = 0;
      d.cooldowns = {};
      d.lastSpellId = null;
      d.lastSpellAtSec = -99;
      d.repeatSpellId = null;
      d.repeatCount = 0;
      d.offsetX = 0;
      d.offsetY = 0;
      d.offsetZ = 0;
      d.moveX = 0;
      d.moveZ = 0;
    }
    this.aiStrafeTargetX = 0;
    this.aiStrafeTimer = 1.6;

    this.pushCallout(`ROUND ${roundNum}`, 'Prepare your voice!', 'clash', 'center');
  }

  /**
   * Updates player's free walking offset across the wide ancient meadow.
   * Allows physically sidestepping incoming basic attack spells!
   */
  public setMoveOffset(side: DuelistSide, moveX: number, moveZ: number): void {
    const d = this.getDuelist(side);
    d.moveX = Math.max(-11.5, Math.min(11.5, Number.isFinite(moveX) ? moveX : 0));
    d.moveZ = Math.max(-7.5, Math.min(7.5, Number.isFinite(moveZ) ? moveZ : 0));
  }

  /**
   * Boosts energy during an active SPELL CLASH.
   * Called when a player keeps chanting/shouting their spell or pumps voice volume.
   */
  public boostClash(side: DuelistSide, power: number, spokenWord?: string): void {
    const clash = this.snapshot.clash;
    if (!clash || !clash.active || this.snapshot.phase !== 'fighting') return;
    const clamped = Math.max(0.02, Math.min(0.28, power));
    if (side === 'left') {
      clash.leftPower += clamped * 100;
      clash.balance = Math.min(1, clash.balance + clamped);
      if (spokenWord) {
        this.snapshot.left.lastCastWord = spokenWord;
        this.snapshot.left.lastCastTime = this.elapsedSec;
      }
    } else {
      clash.rightPower += clamped * 100;
      clash.balance = Math.max(-1, clash.balance - clamped);
      if (spokenWord) {
        this.snapshot.right.lastCastWord = spokenWord;
        this.snapshot.right.lastCastTime = this.elapsedSec;
      }
    }
  }

  /**
   * Authoritative spell cast validation & execution.
   * Enforces: anti-spam global cooldown, per-spell cooldown, mana, silence,
   * repeat spell decay, timing recognition, spell combinations, and clash boosting.
   */
  public castSpell(side: DuelistSide, spellId: SpellId): CastResult {
    const caster = this.getDuelist(side);
    const opponent = this.getOpponent(side);
    const spec = SPELLS[spellId];
    if (!spec) return { ok: false, reason: 'Unknown incantation' };

    if (this.snapshot.phase !== 'fighting') {
      return { ok: false, reason: 'Wait for the duel bell!' };
    }

    // If a SPELL CLASH is active, speaking ANY spell channels surge energy into the clash!
    if (this.snapshot.clash?.active) {
      const bonus =
        spec.word === this.snapshot.clash.leftWord || spec.word === this.snapshot.clash.rightWord
          ? 0.22
          : 0.14;
      this.boostClash(side, bonus, spec.word);
      this.emit({
        type: 'cast',
        side,
        word: spec.word,
        element: spec.element,
        colorHex: spec.colorHex,
        isUltimate: false,
        isCombo: false,
        category: 'clash_boost',
      });
      return { ok: true };
    }

    // Check Silence
    if (caster.silencedTimer > 0) {
      if (side === 'left') {
        this.pushCallout('SILENCED!', `Casting disrupted (${caster.silencedTimer.toFixed(1)}s)`, 'warning', side);
      }
      return { ok: false, reason: 'Silenced!' };
    }

    // Check Fizzle penalty
    if (caster.fizzleTimer > 0) {
      return { ok: false, reason: 'Recovering from fizzled spell' };
    }

    // Anti-spam: global 0.5s cast cooldown
    if (caster.globalCooldown > 0) {
      return { ok: false, reason: 'Channeling... (0.5s cast cadence)' };
    }

    // Anti-spam: per-spell cooldown
    const cd = caster.cooldowns[spellId] ?? 0;
    if (cd > 0) {
      if (side === 'left') {
        this.pushCallout(`${spec.word} ON COOLDOWN`, `${cd.toFixed(1)}s remaining`, 'warning', side);
      }
      return { ok: false, reason: `${spec.word} cooling down (${cd.toFixed(1)}s)` };
    }

    // Ultimate requires 100% Ultimate Meter
    if (spec.category === 'ultimate' && caster.ultCharge < 100) {
      caster.fizzleTimer = 0.45;
      if (side === 'left') {
        this.pushCallout('ULTIMATE NOT READY', `Charge at ${Math.floor(caster.ultCharge)}% / 100%`, 'warning', side);
      }
      return { ok: false, reason: 'Ultimate meter must reach 100%' };
    }

    // Check Mana
    if (caster.mana < spec.manaCost) {
      caster.fizzleTimer = 0.45;
      if (side === 'left') {
        this.pushCallout('LOW MANA!', `${spec.word} requires ${spec.manaCost} Mana`, 'warning', side);
      }
      return { ok: false, reason: `Not enough mana (${spec.manaCost} needed)` };
    }

    const classSpec = MAGIC_CLASSES[caster.classId];

    // Repeat spell anti-spam decay: 1st = 1.0, 2nd consecutive = 0.72, 3rd+ = 0.50
    if (caster.repeatSpellId === spellId) {
      caster.repeatCount += 1;
    } else {
      caster.repeatSpellId = spellId;
      caster.repeatCount = 1;
    }
    const repeatEffectiveness =
      caster.repeatCount === 1 ? 1.0 : caster.repeatCount === 2 ? 0.72 : 0.5;

    // Deduct mana & apply cooldowns
    caster.mana = Math.max(0, caster.mana - spec.manaCost);
    caster.globalCooldown = GLOBAL_CAST_COOLDOWN_SEC;
    let appliedCooldown = spec.cooldownSec;
    if (spec.category === 'dodge' && classSpec.bonuses.dodgeCooldownMult) {
      appliedCooldown *= classSpec.bonuses.dodgeCooldownMult;
    }
    caster.cooldowns[spellId] = appliedCooldown;
    if (spec.category === 'ultimate') {
      caster.ultCharge = 0;
    } else {
      caster.ultCharge = Math.min(100, caster.ultCharge + spec.ultGain * repeatEffectiveness);
    }

    if (side === 'left') {
      this.snapshot.stats.leftSpellsCast += 1;
    }

    // === CHECK SPELL COMBINATION (two paired spells spoken within combo window) ===
    const comboWindow = COMBO_WINDOW_SEC + (classSpec.bonuses.comboWindowBonusSec ?? 0);
    const combo =
      this.elapsedSec - caster.lastSpellAtSec <= comboWindow
        ? findSpellCombo(caster.lastSpellId, spellId)
        : null;

    caster.lastSpellId = combo ? null : spellId;
    caster.lastSpellAtSec = this.elapsedSec;

    if (combo) {
      caster.lastCastWord = combo.name;
      caster.lastCastTime = this.elapsedSec;
      const comboDmg = Math.round(combo.damage * this.getClassDamageMult(caster.classId, combo.element));

      // Nightfall combo also teleports the caster stylishly
      if (combo.id === 'nightfall') {
        caster.dodgeSpell = 'blink';
        caster.dodgeTimer = 0.55;
        caster.offsetZ = (Math.random() > 0.5 ? 1 : -1) * 2.2;
      }

      this.snapshot.projectiles.push({
        id: `p_${this.nextProjId++}`,
        casterSide: side,
        castId: combo.id,
        word: combo.name,
        element: combo.element,
        colorHex: combo.colorHex,
        secondaryHex: combo.secondaryHex,
        damage: comboDmg,
        isUltimate: false,
        isCombo: true,
        progress: 0,
        durationSec: combo.travelTimeSec * 1.24,
        clashable: true,
        targetX: opponent.moveX,
      });

      if (side === 'left') {
        this.snapshot.stats.leftCombos += 1;
      }
      this.pushCallout(`SPELL COMBO: ${combo.name}!`, combo.shortEffect, 'combo', side);
      this.emit({
        type: 'cast',
        side,
        word: combo.name,
        element: combo.element,
        colorHex: combo.colorHex,
        isUltimate: false,
        isCombo: true,
        category: 'combo',
      });
      return { ok: true, comboTriggered: combo };
    }

    // Standard single spell cast
    caster.lastCastWord = spec.word;
    caster.lastCastTime = this.elapsedSec;

    // Evaluate Timing Recognition against the closest incoming enemy projectile
    const incoming = this.findClosestIncomingProjectile(side);
    const counterBonus = classSpec.bonuses.counterWindowBonusSec ?? 0;
    const timing = this.evaluateTiming(incoming, counterBonus);

    if (side === 'left' && (spec.category === 'defense' || spec.category === 'dodge' || spec.category === 'counter')) {
      this.snapshot.lastTimingRating = timing;
    }

    // === 1. ATTACK & ULTIMATE SPELLS ===
    if (spec.category === 'attack' || spec.category === 'ultimate') {
      let dmg = spec.damage * repeatEffectiveness * this.getClassDamageMult(caster.classId, spec.element);
      let duration = spec.travelTimeSec;
      if (spec.element === 'lightning' && classSpec.bonuses.lightningSpeedMult) {
        duration /= classSpec.bonuses.lightningSpeedMult;
      }

      // Check direct offensive elemental counter against an incoming projectile!
      if (incoming && timing !== 'none' && !incoming.isUltimate && spec.category === 'attack') {
        const counterEval = evaluateElementalCounter(incoming.element, spec.element);
        if (counterEval.mult < 0.7 && counterEval.note) {
          // Elemental counter weakens or shatters the incoming spell on the spot
          incoming.damage = Math.max(3, Math.round(incoming.damage * counterEval.mult));
          this.pushCallout(counterEval.note, `${spec.word} countered ${incoming.word}`, 'counter', side);
          this.emit({ type: 'counter', side, timing: 'perfect', label: counterEval.note });
        }
      }

      const finalDmg = Math.max(4, Math.round(dmg));
      this.snapshot.projectiles.push({
        id: `p_${this.nextProjId++}`,
        casterSide: side,
        castId: spec.id,
        word: spec.word,
        element: spec.element,
        colorHex: spec.colorHex,
        secondaryHex: spec.secondaryHex,
        damage: finalDmg,
        isUltimate: spec.category === 'ultimate',
        isCombo: false,
        progress: 0,
        durationSec: duration * 1.32,
        clashable: true,
        targetX: opponent.moveX,
      });

      if (spec.category === 'ultimate') {
        this.pushCallout(`ULTIMATE: ${spec.word}!`, spec.shortEffect, 'fire', side);
      } else if (repeatEffectiveness < 1 && side === 'left') {
        this.pushCallout(
          `${spec.word} (${Math.round(repeatEffectiveness * 100)}% POWER)`,
          'Vary your incantations to avoid decay!',
          'warning',
          side,
        );
      }

      this.emit({
        type: 'cast',
        side,
        word: spec.word,
        element: spec.element,
        colorHex: spec.colorHex,
        isUltimate: spec.category === 'ultimate',
        isCombo: false,
        category: spec.category,
      });
      return { ok: true, timing };
    }

    // === 2. DEFENSE SPELLS ===
    if (spec.category === 'defense') {
      const bonusShield = classSpec.bonuses.shieldBonus ?? 0;
      const strength = Math.min(1.0, (spec.shieldStrength ?? 0.85) * repeatEffectiveness + bonusShield);
      caster.shieldSpell = spec.id;
      caster.shieldElement = spec.element;
      caster.shieldStrength = strength;
      caster.shieldTimer = spec.shieldDurationSec ?? 1.4;

      // Instant Perfect Reflecto / Ventus redirect if timed crisply!
      if (incoming && timing === 'perfect') {
        if (spec.id === 'reflecto') {
          this.reflectProjectile(incoming, side, 'PERFECT REFLECTO!');
        } else if (spec.id === 'ventus' && incoming.element === 'fire') {
          this.reflectProjectile(incoming, side, 'VENTUS REDIRECTED FIRE!');
        } else {
          caster.ultCharge = Math.min(100, caster.ultCharge + 10);
          if (side === 'left') this.snapshot.stats.leftPerfectCounters += 1;
          this.pushCallout(`PERFECT ${spec.word}!`, 'Full ward timing bonus +10% Ult', 'counter', side);
          this.emit({ type: 'counter', side, timing: 'perfect', label: `PERFECT ${spec.word}` });
        }
      } else if (incoming && timing === 'late') {
        caster.shieldStrength *= 0.45;
        if (side === 'left') {
          this.pushCallout('LATE WARD!', 'Partial mitigation only', 'warning', side);
        }
      }

      this.emit({
        type: 'cast',
        side,
        word: spec.word,
        element: spec.element,
        colorHex: spec.colorHex,
        isUltimate: false,
        isCombo: false,
        category: 'defense',
      });
      return { ok: true, timing };
    }

    // === 3. DODGE SPELLS ===
    if (spec.category === 'dodge') {
      caster.dodgeSpell = spec.id;
      caster.dodgeTimer = (spec.dodgeDurationSec ?? 0.75) * (timing === 'late' ? 0.45 : 1.0);

      // Visual 3D spatial dodge choreography
      if (spec.id === 'blink') {
        caster.offsetZ = (caster.offsetZ >= 0 ? -1 : 1) * 2.5;
        caster.offsetY = 0.25;
      } else if (spec.id === 'phase') {
        caster.offsetY = 0.15;
      } else if (spec.id === 'rapidus') {
        caster.offsetZ = (caster.offsetZ >= 0 ? -1 : 1) * 3.1;
      } else if (spec.id === 'shadow_step') {
        caster.offsetX = side === 'left' ? 2.4 : -2.4;
        caster.offsetZ = (caster.offsetZ >= 0 ? -1 : 1) * 2.2;
      } else if (spec.id === 'levita') {
        caster.offsetY = 3.1;
      }

      if (incoming && timing === 'perfect') {
        caster.ultCharge = Math.min(100, caster.ultCharge + 11);
        if (side === 'left') this.snapshot.stats.leftPerfectCounters += 1;
        this.pushCallout(`PERFECT ${spec.word}!`, 'Clean voice evade +11% Ult', 'counter', side);
        this.emit({ type: 'counter', side, timing: 'perfect', label: `PERFECT ${spec.word}` });
      }

      this.emit({
        type: 'cast',
        side,
        word: spec.word,
        element: spec.element,
        colorHex: spec.colorHex,
        isUltimate: false,
        isCombo: false,
        category: 'dodge',
      });
      return { ok: true, timing };
    }

    // === 4. COUNTER SPELLS ===
    if (spec.category === 'counter') {
      if (spec.id === 'silencia') {
        // Fires fast silence disruptor bolt
        this.snapshot.projectiles.push({
          id: `p_${this.nextProjId++}`,
          casterSide: side,
          castId: 'silencia',
          word: 'SILENCIA',
          element: 'shadow',
          colorHex: spec.colorHex,
          secondaryHex: spec.secondaryHex,
          damage: spec.damage,
          isUltimate: false,
          isCombo: false,
          isSilence: true,
          progress: 0,
          durationSec: spec.travelTimeSec * 1.25,
          clashable: false,
          targetX: opponent.moveX,
        });
      } else if (spec.id === 'dispel') {
        // Cancels enemy shield AND cancels nearest non-ultimate enemy projectile if timed
        let cancelledSomething = false;
        if (opponent.shieldTimer > 0) {
          opponent.shieldTimer = 0;
          opponent.shieldSpell = null;
          cancelledSomething = true;
        }
        if (incoming && (!incoming.isUltimate || timing === 'perfect')) {
          this.snapshot.projectiles = this.snapshot.projectiles.filter((p) => p.id !== incoming.id);
          cancelledSomething = true;
        }
        if (cancelledSomething) {
          if (side === 'left') this.snapshot.stats.leftPerfectCounters += 1;
          this.pushCallout('DISPELLED!', 'Enemy magic dissolved into mist', 'counter', side);
          this.emit({ type: 'counter', side, timing: 'perfect', label: 'DISPELLED!' });
        } else {
          caster.fizzleTimer = 0.45;
          if (side === 'left') {
            this.pushCallout('DISPEL MISSED', 'No active enemy magic to cancel', 'warning', side);
          }
        }
      } else if (spec.id === 'reverse') {
        if (incoming && (timing === 'perfect' || timing === 'good')) {
          this.reflectProjectile(
            incoming,
            side,
            timing === 'perfect' ? 'PERFECT REVERSE!' : 'REVERSED!',
          );
        } else {
          // Brief reverse stance window
          caster.shieldSpell = 'reverse';
          caster.shieldElement = 'arcane';
          caster.shieldStrength = 0.9;
          caster.shieldTimer = spec.shieldDurationSec ?? 0.72;
        }
      } else if (spec.id === 'absorba') {
        if (incoming && (timing === 'perfect' || timing === 'good')) {
          this.snapshot.projectiles = this.snapshot.projectiles.filter((p) => p.id !== incoming.id);
          const manaGain = timing === 'perfect' ? 28 : 18;
          const ultGain = timing === 'perfect' ? 22 : 12;
          caster.mana = Math.min(MAX_MANA, caster.mana + manaGain);
          caster.ultCharge = Math.min(100, caster.ultCharge + ultGain);
          if (side === 'left' && timing === 'perfect') {
            this.snapshot.stats.leftPerfectCounters += 1;
          }
          this.pushCallout(
            timing === 'perfect' ? 'PERFECT ABSORBA!' : 'SPELL ABSORBED!',
            `+${manaGain} Mana · +${ultGain}% Ult`,
            'counter',
            side,
          );
          this.emit({ type: 'counter', side, timing, label: 'ABSORBA!' });
        } else {
          caster.shieldSpell = 'absorba';
          caster.shieldElement = 'arcane';
          caster.shieldStrength = 0.85;
          caster.shieldTimer = spec.shieldDurationSec ?? 0.78;
        }
      }

      this.emit({
        type: 'cast',
        side,
        word: spec.word,
        element: spec.element,
        colorHex: spec.colorHex,
        isUltimate: false,
        isCombo: false,
        category: 'counter',
      });
      return { ok: true, timing };
    }

    return { ok: true };
  }

  private getClassDamageMult(classId: MagicClassId, element: SpellElement): number {
    const b = MAGIC_CLASSES[classId].bonuses;
    if (element === 'fire' && b.fireDamageMult) return b.fireDamageMult;
    if (element === 'ice' && b.iceDamageMult) return b.iceDamageMult;
    if (element === 'lightning' && b.lightningDamageMult) return b.lightningDamageMult;
    if (element === 'shadow' && b.shadowDamageMult) return b.shadowDamageMult;
    return 1.0;
  }

  private findClosestIncomingProjectile(defenderSide: DuelistSide): ActiveProjectileState | null {
    let best: ActiveProjectileState | null = null;
    let bestRemaining = Infinity;
    for (const p of this.snapshot.projectiles) {
      if (p.casterSide === defenderSide) continue;
      const rem = (1 - p.progress) * p.durationSec;
      if (rem < bestRemaining) {
        bestRemaining = rem;
        best = p;
      }
    }
    return best;
  }

  private evaluateTiming(
    incoming: ActiveProjectileState | null,
    bonusWindowSec: number,
  ): TimingRating {
    if (!incoming) return 'none';
    const remainingSec = (1 - incoming.progress) * incoming.durationSec;
    if (remainingSec < 0.06) return 'late';
    if (remainingSec <= 0.44 + bonusWindowSec) return 'perfect';
    if (remainingSec <= 0.92 + bonusWindowSec) return 'good';
    return 'none';
  }

  private reflectProjectile(
    proj: ActiveProjectileState,
    defenderSide: DuelistSide,
    headline: string,
  ): void {
    proj.casterSide = defenderSide;
    proj.progress = Math.max(0.08, 1 - proj.progress);
    proj.reflected = true;
    proj.damage = Math.round(proj.damage * 1.15);
    proj.targetX = this.getOpponent(defenderSide).moveX;
    const defender = this.getDuelist(defenderSide);
    defender.ultCharge = Math.min(100, defender.ultCharge + 14);
    if (defenderSide === 'left') {
      this.snapshot.stats.leftPerfectCounters += 1;
    }
    this.pushCallout(headline, `${proj.word} sent hurtling back!`, 'counter', defenderSide);
    this.emit({ type: 'counter', side: defenderSide, timing: 'perfect', label: headline });
  }

  /**
   * Advances simulation by `dt` seconds.
   */
  public tick(dtRaw: number): void {
    const dt = Math.min(0.1, Math.max(0.001, dtRaw));
    this.elapsedSec += dt;

    // Expire old callouts
    this.snapshot.callouts = this.snapshot.callouts.filter((c) => this.elapsedSec - c.createdAt < 3.4);

    if (this.snapshot.phase === 'countdown') {
      this.snapshot.countdownSec = Math.max(0, this.snapshot.countdownSec - dt);
      if (this.snapshot.countdownSec <= 0) {
        this.snapshot.phase = 'fighting';
        this.pushCallout('DUEL!', 'Speak your spells!', 'fire', 'center');
      }
      return;
    }

    if (this.snapshot.phase === 'round_over') {
      this.roundEndPauseSec -= dt;
      if (this.roundEndPauseSec <= 0) {
        this.startRound(this.snapshot.roundNumber + 1);
      }
      return;
    }

    if (this.snapshot.phase !== 'fighting') {
      return;
    }

    // Round timer (120s)
    this.snapshot.roundTimerSec = Math.max(0, this.snapshot.roundTimerSec - dt);
    if (this.snapshot.roundTimerSec <= 0) {
      const winner: DuelistSide = this.snapshot.left.hp >= this.snapshot.right.hp ? 'left' : 'right';
      this.finishRound(winner, 'TIME UP — Higher HP wins!');
      return;
    }

    // Update duelist cooldowns, mana regen, status timers, and dodge offsets
    for (const d of [this.snapshot.left, this.snapshot.right]) {
      const classSpec = MAGIC_CLASSES[d.classId];
      const regen = BASE_MANA_REGEN_PER_SEC * (classSpec.bonuses.manaRegenMult ?? 1.0);
      d.mana = Math.min(d.maxMana, d.mana + regen * dt);

      // Slow passive ult trickle so matches stay exciting
      d.ultCharge = Math.min(100, d.ultCharge + 1.4 * dt);

      if (d.globalCooldown > 0) d.globalCooldown = Math.max(0, d.globalCooldown - dt);
      if (d.silencedTimer > 0) d.silencedTimer = Math.max(0, d.silencedTimer - dt);
      if (d.fizzleTimer > 0) d.fizzleTimer = Math.max(0, d.fizzleTimer - dt);

      if (d.shieldTimer > 0) {
        d.shieldTimer = Math.max(0, d.shieldTimer - dt);
        if (d.shieldTimer <= 0) {
          d.shieldSpell = null;
          d.shieldElement = null;
          d.shieldStrength = 0;
        }
      }

      if (d.dodgeTimer > 0) {
        d.dodgeTimer = Math.max(0, d.dodgeTimer - dt);
        if (d.dodgeTimer <= 0) {
          d.dodgeSpell = null;
        }
      } else {
        // Smoothly settle back to dueling stance origin
        const settle = Math.min(1, dt * 6.5);
        d.offsetX += (0 - d.offsetX) * settle;
        d.offsetY += (0 - d.offsetY) * settle;
        d.offsetZ += (0 - d.offsetZ) * settle;
      }

      for (const key of Object.keys(d.cooldowns) as SpellId[]) {
        const val = d.cooldowns[key];
        if (val !== undefined) {
          const next = val - dt;
          if (next <= 0) delete d.cooldowns[key];
          else d.cooldowns[key] = next;
        }
      }
    }

    // === HANDLE ACTIVE SPELL CLASH ===
    if (this.snapshot.clash?.active) {
      this.tickSpellClash(dt);
      return;
    }

    // === ADVANCE PROJECTILES & DETECT MID-ARENA SPELL CLASH ===
    for (const proj of this.snapshot.projectiles) {
      proj.progress += dt / Math.max(0.25, proj.durationSec);
    }

    // Detect opposing clashable spells meeting near arena center
    const leftClashCandidate = this.snapshot.projectiles.find(
      (p) => p.casterSide === 'left' && p.clashable && p.progress >= 0.25 && p.progress <= 0.78,
    );
    const rightClashCandidate = this.snapshot.projectiles.find(
      (p) => p.casterSide === 'right' && p.clashable && p.progress >= 0.25 && p.progress <= 0.78,
    );

    if (leftClashCandidate && rightClashCandidate) {
      const sum = leftClashCandidate.progress + rightClashCandidate.progress;
      if (sum >= 0.82 && sum <= 1.28) {
        this.beginSpellClash(leftClashCandidate, rightClashCandidate);
        return;
      }
    }

    // Resolve projectiles that reached target
    const surviving: ActiveProjectileState[] = [];
    for (const proj of this.snapshot.projectiles) {
      if (proj.progress >= 1.0) {
        this.resolveProjectileImpact(proj);
        if (this.snapshot.phase !== 'fighting') return;
      } else {
        surviving.push(proj);
      }
    }
    this.snapshot.projectiles = surviving;

    // Step AI Archmage in single-player AI mode
    if (this.snapshot.mode === 'ai') {
      this.tickAiOpponent(dt);
    }
  }

  private beginSpellClash(leftProj: ActiveProjectileState, rightProj: ActiveProjectileState): void {
    // Remove the colliding projectiles
    this.snapshot.projectiles = this.snapshot.projectiles.filter(
      (p) => p.id !== leftProj.id && p.id !== rightProj.id,
    );

    // Initial edge based on spell damage + elemental matchup
    const leftVsRight = evaluateElementalCounter(rightProj.element, leftProj.element);
    const rightVsLeft = evaluateElementalCounter(leftProj.element, rightProj.element);
    const initialEdge =
      ((leftProj.damage * rightVsLeft.mult - rightProj.damage * leftVsRight.mult) / 90) * 0.5;

    this.snapshot.clash = {
      active: true,
      leftWord: leftProj.word,
      rightWord: rightProj.word,
      leftElement: leftProj.element,
      rightElement: rightProj.element,
      leftColorHex: leftProj.colorHex,
      rightColorHex: rightProj.colorHex,
      balance: Math.max(-0.25, Math.min(0.25, initialEdge)),
      leftPower: leftProj.damage,
      rightPower: rightProj.damage,
      timeRemainingSec: 4.2,
      maxDurationSec: 4.2,
    };

    this.pushCallout(
      'SPELL CLASH!',
      `${leftProj.word} vs ${rightProj.word} — CHANT LOUDLY TO OVERPOWER!`,
      'clash',
      'center',
    );
    this.emit({
      type: 'clash_start',
      leftWord: leftProj.word,
      rightWord: rightProj.word,
    });
  }

  private tickSpellClash(dt: number): void {
    const clash = this.snapshot.clash;
    if (!clash) return;
    clash.timeRemainingSec = Math.max(0, clash.timeRemainingSec - dt);

    // In AI mode, the opponent continuously chants to push the beam back
    if (this.snapshot.mode === 'ai') {
      const profile = AI_PROFILE[this.aiDifficulty];
      const push = profile.clashPowerPerSec * dt * (0.85 + Math.random() * 0.35);
      clash.rightPower += push * 100;
      clash.balance = Math.max(-1, clash.balance - push);
    }

    if (clash.balance >= 1 || clash.balance <= -1 || clash.timeRemainingSec <= 0) {
      const winnerSide: DuelistSide = clash.balance >= 0 ? 'left' : 'right';
      const loserSide: DuelistSide = winnerSide === 'left' ? 'right' : 'left';
      const loser = this.getDuelist(loserSide);
      const winner = this.getDuelist(winnerSide);

      const clashDamage = Math.round(24 + Math.abs(clash.balance) * 14);
      loser.hp = Math.max(0, loser.hp - clashDamage);
      loser.lastHitTime = this.elapsedSec;
      winner.ultCharge = Math.min(100, winner.ultCharge + 24);

      if (winnerSide === 'left') {
        this.snapshot.stats.leftClashesWon += 1;
        this.snapshot.stats.leftMaxDamageSpell = Math.max(
          this.snapshot.stats.leftMaxDamageSpell,
          clashDamage,
        );
      }

      const winningWord = winnerSide === 'left' ? clash.leftWord : clash.rightWord;
      const winningElement = winnerSide === 'left' ? clash.leftElement : clash.rightElement;
      const winningColor = winnerSide === 'left' ? clash.leftColorHex : clash.rightColorHex;

      this.snapshot.clash = null;
      this.pushCallout(
        `${winner.displayName.toUpperCase()} WON THE CLASH!`,
        `${winningWord} exploded for ${clashDamage} DMG!`,
        'victory',
        winnerSide,
      );
      this.emit({ type: 'clash_end', winnerSide, damage: clashDamage });
      this.emit({
        type: 'impact',
        targetSide: loserSide,
        element: winningElement,
        colorHex: winningColor,
        damage: clashDamage,
        blocked: false,
        evaded: false,
        heavy: true,
      });

      if (loser.hp <= 0) {
        this.finishRound(winnerSide, 'Spell Clash Detonation!');
      }
    }
  }

  private resolveProjectileImpact(proj: ActiveProjectileState): void {
    const targetSide: DuelistSide = proj.casterSide === 'left' ? 'right' : 'left';
    const target = this.getDuelist(targetSide);
    const attacker = this.getDuelist(proj.casterSide);

    // 0. Physical Footwork Sidestep Dodge! Basic attacks fly down their aimed lane (targetX).
    // Moving left/right via Joystick or WASD lets players physically skip basic attacks!
    if (!proj.isUltimate && !proj.isCombo) {
      const targetCurrentX = target.moveX + target.offsetZ;
      if (Math.abs(targetCurrentX - proj.targetX) > 2.35) {
        this.pushCallout(
          'SIDESTEPPED!',
          `Dodged ${proj.word} on foot`,
          'counter',
          targetSide,
        );
        this.emit({
          type: 'impact',
          targetSide,
          element: proj.element,
          colorHex: proj.colorHex,
          damage: 0,
          blocked: false,
          evaded: true,
          heavy: false,
        });
        return;
      }
    }

    // 1. Check active Dodge evade
    if (target.dodgeTimer > 0 && target.dodgeSpell) {
      // Ultimates are harder to evade cleanly unless Phase or Blink
      const fullEvade =
        !proj.isUltimate || target.dodgeSpell === 'phase' || target.dodgeSpell === 'blink';
      if (fullEvade) {
        this.pushCallout(`EVADED ${proj.word}!`, `${SPELLS[target.dodgeSpell].word} dodged clean`, 'counter', targetSide);
        this.emit({
          type: 'impact',
          targetSide,
          element: proj.element,
          colorHex: proj.colorHex,
          damage: 0,
          blocked: false,
          evaded: true,
          heavy: false,
        });
        return;
      }
    }

    // 2. Check active Shield / Counter Stance
    if (target.shieldTimer > 0 && target.shieldSpell) {
      // Active Reflecto or Reverse stance bounces back!
      if (
        (target.shieldSpell === 'reflecto' || target.shieldSpell === 'reverse') &&
        !proj.reflected
      ) {
        this.reflectProjectile(proj, targetSide, `${SPELLS[target.shieldSpell].word} REFLECTED!`);
        // Re-enqueue reflected projectile
        this.snapshot.projectiles.push(proj);
        return;
      }

      // Active Absorba stance converts into Mana + Ult!
      if (target.shieldSpell === 'absorba') {
        target.mana = Math.min(MAX_MANA, target.mana + 24);
        target.ultCharge = Math.min(100, target.ultCharge + 20);
        target.shieldTimer = 0;
        target.shieldSpell = null;
        this.pushCallout('ABSORBED!', '+24 Mana · +20% Ult', 'counter', targetSide);
        this.emit({ type: 'counter', side: targetSide, timing: 'perfect', label: 'ABSORBA!' });
        this.emit({
          type: 'impact',
          targetSide,
          element: proj.element,
          colorHex: proj.colorHex,
          damage: 0,
          blocked: true,
          evaded: false,
          heavy: false,
        });
        return;
      }

      // Ventus redirects Fireballs automatically
      if (target.shieldSpell === 'ventus' && proj.element === 'fire' && !proj.reflected) {
        this.reflectProjectile(proj, targetSide, 'VENTUS REDIRECTED IGNIS!');
        this.snapshot.projectiles.push(proj);
        return;
      }

      // Elemental shield interaction (e.g. Lightning shatters Wind barrier!)
      const activeShieldId = target.shieldSpell;
      let dmgMult = 1 - target.shieldStrength;
      if (target.shieldElement) {
        const elemCheck = evaluateElementalCounter(proj.element, target.shieldElement);
        if (elemCheck.mult > 1.0) {
          // Lightning broke through Wind shield!
          dmgMult = 0.72;
          target.shieldTimer = 0;
          target.shieldSpell = null;
          if (elemCheck.note) {
            this.pushCallout(elemCheck.note, 'Wind shield shattered!', 'fire', proj.casterSide);
          }
        } else if (elemCheck.mult < 1.0) {
          dmgMult *= elemCheck.mult;
          if (elemCheck.note) {
            this.pushCallout(elemCheck.note, `${proj.word} mitigated`, 'counter', targetSide);
          }
        }
      }

      const mitigatedDmg = Math.max(0, Math.round(proj.damage * dmgMult));
      target.hp = Math.max(0, target.hp - mitigatedDmg);
      if (mitigatedDmg > 0) target.lastHitTime = this.elapsedSec;
      this.pushCallout(
        mitigatedDmg === 0 ? 'BLOCKED!' : `WARDED (-${mitigatedDmg} HP)`,
        `${SPELLS[activeShieldId].word} absorbed ${proj.word}`,
        'counter',
        targetSide,
      );
      this.emit({
        type: 'impact',
        targetSide,
        element: proj.element,
        colorHex: proj.colorHex,
        damage: mitigatedDmg,
        blocked: true,
        evaded: false,
        heavy: proj.isUltimate,
      });

      if (target.hp <= 0) {
        this.finishRound(proj.casterSide, `${proj.word} broke the ward!`);
      }
      return;
    }

    // 3. Direct Hit!
    const dmg = proj.damage;
    target.hp = Math.max(0, target.hp - dmg);
    target.lastHitTime = this.elapsedSec;
    target.ultCharge = Math.min(100, target.ultCharge + Math.round(dmg * 0.45));

    if (proj.isSilence) {
      target.silencedTimer = 2.5;
      this.pushCallout('SILENCED!', `${target.displayName} cannot cast for 2.5s`, 'warning', targetSide);
    }

    if (proj.casterSide === 'left') {
      this.snapshot.stats.leftMaxDamageSpell = Math.max(
        this.snapshot.stats.leftMaxDamageSpell,
        dmg,
      );
    }

    this.emit({
      type: 'impact',
      targetSide,
      element: proj.element,
      colorHex: proj.colorHex,
      damage: dmg,
      blocked: false,
      evaded: false,
      heavy: proj.isUltimate || proj.isCombo || dmg >= 24,
    });

    if (target.hp <= 0) {
      this.finishRound(proj.casterSide, `${attacker.displayName} finished with ${proj.word}!`);
    }
  }

  private finishRound(winnerSide: DuelistSide, reason: string): void {
    const winner = this.getDuelist(winnerSide);
    winner.roundsWon += 1;
    this.snapshot.roundWinnerSide = winnerSide;
    this.snapshot.projectiles = [];
    this.snapshot.clash = null;

    if (winner.roundsWon >= 2) {
      this.snapshot.phase = 'match_over';
      this.snapshot.winnerSide = winnerSide;
      this.pushCallout(
        `${winner.displayName.toUpperCase()} WINS THE DUEL!`,
        reason,
        'victory',
        winnerSide,
      );
      this.emit({ type: 'match_end', winnerSide });
    } else {
      this.snapshot.phase = 'round_over';
      this.roundEndPauseSec = 3.0;
      this.pushCallout(
        `ROUND ${this.snapshot.roundNumber} — ${winner.displayName.toUpperCase()}!`,
        reason,
        'victory',
        winnerSide,
      );
      this.emit({
        type: 'round_end',
        winnerSide,
        roundNumber: this.snapshot.roundNumber,
      });
    }
  }

  // =========================================================================
  // Reactive AI Archmage (Speaks authentic counter spells, combos & ultimates)
  // =========================================================================
  private tickAiOpponent(dt: number): void {
    const ai = this.snapshot.right;
    const profile = AI_PROFILE[this.aiDifficulty];

    // Natural meadow footwork: AI subtly strafes across the wide grassland
    this.aiStrafeTimer -= dt;
    if (this.aiStrafeTimer <= 0) {
      this.aiStrafeTimer = 1.6 + Math.random() * 2.2;
      this.aiStrafeTargetX = (Math.random() - 0.5) * 11.5;
    }
    const strafeDiff = this.aiStrafeTargetX - ai.moveX;
    if (Math.abs(strafeDiff) > 0.15) {
      const step = Math.sign(strafeDiff) * Math.min(Math.abs(strafeDiff), 3.4 * dt);
      ai.moveX = Math.max(-10, Math.min(10, ai.moveX + step));
    }

    if (ai.silencedTimer > 0 || ai.globalCooldown > 0) return;

    // 1. Execute queued combo follow-up if ready
    if (this.aiFollowupSpell && this.elapsedSec >= this.aiFollowupAtSec) {
      const next = this.aiFollowupSpell;
      this.aiFollowupSpell = null;
      this.castSpell('right', next);
      return;
    }

    // 2. React to incoming player spell with smart elemental/dodge/counter pick
    const incoming = this.findClosestIncomingProjectile('right');
    if (incoming && !this.aiReactedProjIds.has(incoming.id)) {
      this.aiReactedProjIds.add(incoming.id);
      if (Math.random() <= profile.counterAccuracy) {
        const delay =
          profile.reactionDelayMin +
          Math.random() * (profile.reactionDelayMax - profile.reactionDelayMin);
        const counterSpell = this.pickAiDefenseOrCounter(incoming);
        if (counterSpell) {
          this.aiPendingReaction = {
            executeAtSec: this.elapsedSec + delay,
            spellId: counterSpell,
          };
        }
      }
    }

    if (this.aiPendingReaction && this.elapsedSec >= this.aiPendingReaction.executeAtSec) {
      const spell = this.aiPendingReaction.spellId;
      this.aiPendingReaction = null;
      const res = this.castSpell('right', spell);
      if (res.ok) return;
    }

    // 3. Periodic offensive spells, combos, and ultimates
    this.aiAttackTimer -= dt;
    if (this.aiAttackTimer <= 0) {
      this.aiAttackTimer =
        profile.attackIntervalMin +
        Math.random() * (profile.attackIntervalMax - profile.attackIntervalMin);

      // Cast Ultimate if 100% charged!
      if (ai.ultCharge >= 100 && ai.mana >= 30) {
        const ult = MAGIC_CLASSES[ai.classId].ultimateSpell;
        if (this.castSpell('right', ult).ok) return;
      }

      // Occasionally initiate a 2-spell Combo!
      if (Math.random() < profile.comboChance && ai.mana >= 36) {
        const comboPairs: [SpellId, SpellId][] = [
          ['ignis', 'ventus'],
          ['glacia', 'terra'],
          ['fulgur', 'aqua'],
          ['umbra', 'blink'],
        ];
        const pair = comboPairs[Math.floor(Math.random() * comboPairs.length)];
        if (this.castSpell('right', pair[0]).ok) {
          this.aiFollowupSpell = pair[1];
          this.aiFollowupAtSec = this.elapsedSec + 0.72;
          return;
        }
      }

      // Standard attack pool weighted toward AI's class signature spell
      const sig = MAGIC_CLASSES[ai.classId].signatureSpell;
      const attackPool: SpellId[] = ['ignis', 'fulgur', 'glacia', 'terra', 'umbra', 'aqua'];
      if (SPELLS[sig].category === 'attack') {
        attackPool.push(sig, sig);
      }
      // Occasionally cast Silencia to disrupt
      if (this.aiDifficulty !== 'apprentice' && Math.random() < 0.14) {
        attackPool.push('silencia');
      }

      const shuffled = attackPool.sort(() => Math.random() - 0.5);
      for (const candidate of shuffled) {
        if ((ai.cooldowns[candidate] ?? 0) <= 0 && ai.mana >= SPELLS[candidate].manaCost) {
          if (this.castSpell('right', candidate).ok) break;
        }
      }
    }
  }

  private pickAiDefenseOrCounter(incoming: ActiveProjectileState): SpellId | null {
    const ai = this.snapshot.right;
    const candidates: SpellId[] = [];

    // Occasionally trigger a hype SPELL CLASH by firing back an attack spell!
    if (incoming.clashable && Math.random() < 0.24) {
      candidates.push('ignis', 'fulgur', 'glacia', 'umbra');
    } else if (incoming.element === 'fire') {
      candidates.push('ventus', 'aqua', 'protego', 'blink');
    } else if (incoming.element === 'lightning') {
      candidates.push('terra', 'protego', 'aegis', 'phase');
    } else if (incoming.element === 'ice') {
      candidates.push('ignis', 'reflecto', 'rapidus', 'protego');
    } else if (incoming.element === 'earth') {
      candidates.push('levita', 'blink', 'aegis', 'absorba');
    } else if (incoming.element === 'shadow') {
      candidates.push('sanctum', 'dispel', 'reverse', 'phase');
    } else {
      candidates.push('protego', 'reflecto', 'absorba', 'blink');
    }

    for (const id of candidates) {
      if ((ai.cooldowns[id] ?? 0) <= 0 && ai.mana >= SPELLS[id].manaCost) {
        return id;
      }
    }
    return null;
  }
}
