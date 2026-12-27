import type {
  FateOutcome,
  FateResult,
  InspirationResult,
  OracleContext,
  OracleLikelihood,
  RoomRow,
  SceneCheckOutcome,
  SceneCheckResult,
  TurnRequestPayload,
  WorldCartridge,
} from '../../types/game';

export type Rng = () => number;

const FATE_THRESHOLDS: Record<OracleLikelihood, readonly number[]> = {
  unlikely: [5, 10, 15, 25, 35, 50, 55, 65, 75],
  even: [10, 15, 25, 35, 50, 65, 75, 85, 90],
  likely: [25, 35, 50, 55, 65, 75, 85, 90, 95],
};

const SCENE_TRANSITION_PATTERN =
  /\b(?:przechodz|wchodz|wychodz|idziemy\s+do|ruszamy\s+do|udajemy\s+si[eę]|kierujemy\s+si[eę]|nowa\s+scena|zmiana\s+sceny|go\s+to|head\s+to|move\s+to|enter\s+the|leave\s+the|exit\s+the|new\s+scene|change\s+scene)/i;

function clampChaos(chaosFactor: number): number {
  return Math.max(1, Math.min(9, Math.round(chaosFactor)));
}

function rollDie(sides: number, rng: Rng): number {
  const sample = rng();
  const clamped = Number.isFinite(sample) ? Math.min(0.999999999, Math.max(0, sample)) : 0;
  return Math.floor(clamped * sides) + 1;
}

function pickRandom<T>(items: readonly T[], rng: Rng): T {
  const index = Math.min(items.length - 1, Math.floor(Math.max(0, Math.min(0.999999999, rng())) * items.length));
  return items[index];
}

export class OracleEngine {
  static askFate(
    likelihood: OracleLikelihood,
    chaosFactor: number,
    rng: Rng = Math.random
  ): FateResult {
    const chaos = clampChaos(chaosFactor);
    const threshold = FATE_THRESHOLDS[likelihood][chaos - 1];
    const roll = rollDie(100, rng);

    const exceptionalYesMax = Math.max(1, Math.floor(threshold * 0.2));
    const exceptionalNoMin = 100 - Math.max(1, Math.floor((100 - threshold) * 0.2)) + 1;

    let outcome: FateOutcome;
    if (roll <= threshold) {
      outcome = roll <= exceptionalYesMax ? 'EXCEPTIONAL_YES' : 'YES';
    } else {
      outcome = roll >= exceptionalNoMin ? 'EXCEPTIONAL_NO' : 'NO';
    }

    const randomEventTriggered = roll % 11 === 0 && Math.floor(roll / 11) <= chaos;

    return {
      likelihood,
      chaosFactor: chaos,
      roll,
      threshold,
      outcome,
      randomEventTriggered,
    };
  }

  static checkScene(chaosFactor: number, rng: Rng = Math.random): SceneCheckResult {
    const chaos = clampChaos(chaosFactor);
    const roll = rollDie(10, rng);

    let outcome: SceneCheckOutcome;
    if (roll > chaos) {
      outcome = 'NORMAL';
    } else if (roll % 2 !== 0) {
      outcome = 'ALTERED';
    } else {
      outcome = 'INTERRUPT';
    }

    return {
      chaosFactor: chaos,
      roll,
      outcome,
    };
  }

  static rollInspiration(
    cartridge: WorldCartridge,
    includeEventFocus: boolean,
    rng: Rng = Math.random
  ): InspirationResult {
    const { actions, themes, random_event_focus } = cartridge.oracle_tables;
    return {
      action: pickRandom(actions, rng),
      theme: pickRandom(themes, rng),
      randomEventFocus:
        includeEventFocus && random_event_focus.length > 0
          ? pickRandom(random_event_focus, rng)
          : null,
    };
  }

  static evaluateTurn(
    input: Pick<TurnRequestPayload, 'actionText' | 'askOracleLikelihood' | 'requestNewScene'>,
    roomState: Pick<RoomRow, 'chaos_factor'>,
    cartridge: WorldCartridge,
    rng: Rng = Math.random
  ): OracleContext {
    const chaos = clampChaos(roomState.chaos_factor);
    const fate = input.askOracleLikelihood
      ? OracleEngine.askFate(input.askOracleLikelihood, chaos, rng)
      : null;

    const shouldCheckScene =
      Boolean(input.requestNewScene) || SCENE_TRANSITION_PATTERN.test(input.actionText);
    const sceneCheck = shouldCheckScene ? OracleEngine.checkScene(chaos, rng) : null;

    const needsEventFocus = Boolean(
      fate?.randomEventTriggered || sceneCheck?.outcome === 'INTERRUPT'
    );
    const needsInspiration = Boolean(
      fate !== null ||
        sceneCheck?.outcome === 'ALTERED' ||
        sceneCheck?.outcome === 'INTERRUPT'
    );

    const inspiration = needsInspiration
      ? OracleEngine.rollInspiration(cartridge, needsEventFocus, rng)
      : null;

    const parts: string[] = [];

    if (fate) {
      parts.push(
        `Wyrocznia Losu (${fate.likelihood}, Chaos ${fate.chaosFactor}): rzut k100=${fate.roll} (próg <=${fate.threshold}) -> ${fate.outcome}${
          fate.randomEventTriggered ? ' [WYDARZENIE LOSOWE: PODWÓJNA CYFRA!]' : ''
        }.`
      );
    }

    if (sceneCheck) {
      parts.push(
        `Test Sceny (Chaos ${sceneCheck.chaosFactor}): rzut k10=${sceneCheck.roll} -> ${sceneCheck.outcome}.`
      );
    }

    if (inspiration) {
      const focusPart = inspiration.randomEventFocus
        ? `, Fokus Wydarzenia: "${inspiration.randomEventFocus}"`
        : '';
      parts.push(
        `Inspiracja Wyroczni: Akcja="${inspiration.action}", Motyw="${inspiration.theme}"${focusPart}.`
      );
    }

    const summaryForPrompt =
      parts.length > 0
        ? parts.join(' ')
        : `Brak rzutu Wyroczni w tej turze (Poziom Chaosu: ${chaos}). Rozstrzygnij akcję naturalnie według zasad świata.`;

    return {
      fate,
      sceneCheck,
      inspiration,
      summaryForPrompt,
    };
  }
}
