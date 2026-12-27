import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { chooseBotAction } from '../ai/bot';
import { sound } from '../audio/sound';
import {
  findDefaultCraftIds,
  getCraftableItems,
  isCraftableCard,
  ITEM_ACTIVE,
  ITEM_DESC,
  ITEM_NAME,
  ITEM_RECIPE,
  SPECIAL_POINTS,
  sumPoints,
  validRecipes,
  WINDOW_NAME,
} from '../engine/cards';
import { APP_VERSION } from '../engine/config';
import { applyAction, canPerformAction } from '../engine/engine';
import { makeRng, randomSeed } from '../engine/rng';
import type { Action, Card, GameState, ItemType, WindowCard } from '../engine/types';
import { getPlayerView, type PlayerView, type PublicPlayerView } from '../engine/view';
import type { LobbySnapshot, MultiplayerRole } from '../multiplayer/types';
import {
  ASSETS,
  CandleIcon,
  CardBackArt,
  DoorIcon,
  EmptyStreetArt,
  ItemIcon,
  MonsterArt,
  MonsterThumb,
  PortraitIcon,
} from './art';
import { CardView } from './CardView';
import { ItemBadge } from './ItemBadge';
import {
  AxeChoiceModal,
  DiscardExcessModal,
  GameOverModal,
  ItemDetailModal,
  KeyChoiceModal,
  LogModal,
  NotebookModal,
} from './Modals';
import { PeekOverlay } from './PeekOverlay';
import { BOT_DELAY_MS, type UserSettings } from './settings';

export interface MultiplayerGameBridge {
  roomCode: string;
  role: MultiplayerRole;
  clientId: string;
  lobby: LobbySnapshot;
  hostDisconnected: boolean;
  actionError: { id: number; message: string } | null;
  onAction: (action: Action) => void;
  onRoundReady: (round: number, forceHostStart?: boolean) => void;
  onAiTakeover?: () => void;
  onReturnToLobby?: () => void;
}

interface GameScreenProps {
  initialState?: GameState;
  remoteView?: PlayerView;
  multiplayer?: MultiplayerGameBridge;
  settings: UserSettings;
  isFullscreen?: boolean;
  fullscreenSupported?: boolean;
  onToggleFullscreen?: () => void;
  onToggleMute: () => void;
  onToggleMusic: () => void;
  onChangeAmbientVolume: (volume: number) => void;
  onPlayAgain: () => void;
  onMenu: () => void;
  onOpenRules: () => void;
  onOpenTutorial: () => void;
  onOpenSettings: () => void;
}

type PendingMode =
  | { kind: 'none' }
  | { kind: 'craft'; selectedIds: string[] }
  | { kind: 'selectedCard'; cardId: string }
  | { kind: 'targetSteal'; cardId: string; targetId?: number }
  | { kind: 'targetSpy'; cardId: string }
  | { kind: 'targetBoot'; itemId: string }
  | { kind: 'confirmRotation'; cardId: string }
  | { kind: 'keyChoice'; itemId: string }
  | { kind: 'axeChoice'; itemId: string }
  | { kind: 'targetAxeBarricade'; itemId: string };

type DragTarget =
  | { kind: 'table' }
  | { kind: 'window' }
  | { kind: 'opponent'; oppId: number };

interface DragState {
  card: Card;
  pointerId: number;
  x: number;
  y: number;
  offsetX: number;
  offsetY: number;
  width: number;
  height: number;
  hoverTarget: DragTarget | null;
}

interface PendingPointerDrag {
  card: Card;
  pointerId: number;
  pointerType: string;
  startX: number;
  startY: number;
  offsetX: number;
  offsetY: number;
  width: number;
  height: number;
  allowTouchScroll: boolean;
  startScrollLeft: number;
  gestureMode: 'pending' | 'scroll';
}

function pointInElement(x: number, y: number, el: HTMLElement | null, pad = 0): boolean {
  if (!el) return false;
  const r = el.getBoundingClientRect();
  return x >= r.left - pad && x <= r.right + pad && y >= r.top - pad && y <= r.bottom + pad;
}

interface Callout {
  id: number;
  text: string;
  tone: 'info' | 'danger' | 'good';
}

interface BlindPeekState {
  phase: 'raising' | 'open' | 'closing';
  card: WindowCard;
}

const ITEM_ACCENT: Record<ItemType, string> = {
  flashlight: 'blue',
  key: 'amber',
  boot: 'red',
  axe: 'green',
  barricade: 'yellow',
};

export const GameScreen: React.FC<GameScreenProps> = ({
  initialState,
  remoteView,
  multiplayer,
  settings,
  isFullscreen = false,
  fullscreenSupported = false,
  onToggleFullscreen,
  onToggleMute,
  onToggleMusic,
  onChangeAmbientVolume,
  onPlayAgain,
  onMenu,
  onOpenRules,
  onOpenTutorial,
  onOpenSettings,
}) => {
  const [game, setGame] = useState<GameState | null>(initialState ?? null);
  const [mode, setMode] = useState<PendingMode>({ kind: 'none' });
  const [showGameMenu, setShowGameMenu] = useState(false);
  const [showNotebook, setShowNotebook] = useState(false);
  const [showLogModal, setShowLogModal] = useState(false);
  const [hasUnreadIntel, setHasUnreadIntel] = useState(false);
  const showNotebookRef = useRef(false);
  showNotebookRef.current = showNotebook;
  const [inspectedItem, setInspectedItem] = useState<ItemType | null>(null);
  const [peekAckRound, setPeekAckRound] = useState<number>(0);
  const [spyPopup, setSpyPopup] = useState<{ targetName: string; cards: Card[] } | null>(null);
  const [callout, setCallout] = useState<Callout | null>(null);
  const [errorToast, setErrorToast] = useState<string | null>(null);
  const [blindPeek, setBlindPeek] = useState<BlindPeekState | null>(null);
  const [blindTwitch, setBlindTwitch] = useState(false);
  const [discardSelectedIds, setDiscardSelectedIds] = useState<string[]>([]);
  const [discardMinimized, setDiscardMinimized] = useState(false);
  const [discardSubmitting, setDiscardSubmitting] = useState(false);
  const [dragState, setDragState] = useState<DragState | null>(null);

  const aiRandRef = useRef<() => number>(makeRng(randomSeed()));
  const initialEvents = remoteView?.events ?? initialState?.events ?? [];
  const lastEventSeqRef = useRef<number>(initialEvents[initialEvents.length - 1]?.seq ?? 0);
  const blindTimersRef = useRef<number[]>([]);
  const zoneTableRef = useRef<HTMLDivElement | null>(null);
  const windowStageRef = useRef<HTMLDivElement | null>(null);
  const handStripRef = useRef<HTMLDivElement | null>(null);
  const opponentRefs = useRef<Record<number, HTMLDivElement | null>>({});
  const dragPendingRef = useRef<PendingPointerDrag | null>(null);
  const dragStateRef = useRef<DragState | null>(null);
  const suppressClickUntilRef = useRef<number>(0);
  const dragCleanupRef = useRef<(() => void) | null>(null);
  const opponentsRef = useRef<PublicPlayerView[]>([]);
  const myHandLengthRef = useRef<number>(0);
  const dispatchRef = useRef<(action: Action) => void>(() => {});
  dragStateRef.current = dragState;

  const clearBlindTimers = useCallback(() => {
    for (const id of blindTimersRef.current) window.clearTimeout(id);
    blindTimersRef.current = [];
  }, []);

  const closeBlind = useCallback(
    (card: WindowCard) => {
      clearBlindTimers();
      sound.playBlindPullDown();
      setBlindPeek({ phase: 'closing', card });
      const tDone = window.setTimeout(() => {
        setBlindPeek(null);
      }, 700);
      blindTimersRef.current.push(tDone);
    },
    [clearBlindTimers],
  );

  const startBlindReveal = useCallback(
    (card: WindowCard) => {
      clearBlindTimers();
      sound.playBlindPullUp();
      setBlindPeek({ phase: 'raising', card });

      const tOpen = window.setTimeout(() => {
        setBlindPeek({ phase: 'open', card });
        if (card === 'monster') {
          sound.playSneakMonster();
        } else {
          sound.playEmptyRelief();
        }
      }, 740);

      const tClose = window.setTimeout(() => {
        closeBlind(card);
      }, 3400);

      blindTimersRef.current.push(tOpen, tClose);
    },
    [clearBlindTimers, closeBlind],
  );

  useEffect(() => () => clearBlindTimers(), [clearBlindTimers]);

  useEffect(() => {
    if (!showGameMenu) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowGameMenu(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showGameMenu]);

  const view: PlayerView = useMemo(() => {
    if (remoteView) return remoteView;
    return getPlayerView(game!, 0);
  }, [remoteView, game]);

  const myId = view.viewerId;
  const me = view.me;
  const opponents = view.players.filter((p) => p.id !== myId);
  const isMyTurn =
    view.current === myId &&
    me.alive &&
    (view.phase === 'draw' || view.phase === 'main' || view.phase === 'discard');
  const isDrawing = isMyTurn && view.phase === 'draw';
  const isDiscarding = isMyTurn && view.phase === 'discard';
  const myHand = me.hand ?? [];
  const excessHandCount = Math.max(0, myHand.length - view.config.handLimit);
  const myScore = sumPoints(me.table);
  opponentsRef.current = opponents;
  myHandLengthRef.current = myHand.length;

  const hasOtherHandCard = myHand.length >= 2;
  const isPickingStealTarget = mode.kind === 'targetSteal' && mode.targetId === undefined;
  const isPickingStealGive = mode.kind === 'targetSteal' && mode.targetId !== undefined;

  const canPlayHandCard =
    isMyTurn &&
    view.phase === 'main' &&
    mode.kind !== 'craft' &&
    view.turnState.cardActions < view.config.cardActionsPerTurn;

  const selectedHandCardId =
    mode.kind === 'selectedCard' ||
    mode.kind === 'confirmRotation' ||
    mode.kind === 'targetSteal' ||
    mode.kind === 'targetSpy'
      ? mode.cardId
      : null;

  // Keď sa skončí náš ťah alebo zmení fáza, vyresetujeme lokálny rozpracovaný výber
  useEffect(() => {
    if (!isMyTurn || view.phase !== 'main') {
      setMode({ kind: 'none' });
    }
  }, [isMyTurn, view.phase]);

  // Ochrana pred neaktuálnym ID vybranej karty z ruky
  useEffect(() => {
    if (selectedHandCardId === null) return;
    if (!myHand.some((c) => c.id === selectedHandCardId)) {
      setMode({ kind: 'none' });
    }
  }, [selectedHandCardId, myHand]);

  // Ochrana pred neaktuálnym cieľom alebo nedostatkom kariet v kroku 2 výmeny Steal Blind
  useEffect(() => {
    if (mode.kind !== 'targetSteal' || mode.targetId === undefined) return;
    const targetOpp = opponents.find((o) => o.id === mode.targetId);
    if (myHand.length < 2 || !targetOpp || !targetOpp.alive || targetOpp.handCount === 0) {
      setMode({ kind: 'none' });
    }
  }, [mode, opponents, myHand.length]);

  // Zrušenie aktuálneho výberu klávesou Escape (keď nie je otvorený žiadny modál)
  useEffect(() => {
    if (mode.kind === 'none') return;
    if (showGameMenu || showNotebook || showLogModal || inspectedItem || spyPopup) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMode({ kind: 'none' });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mode.kind, showGameMenu, showNotebook, showLogModal, inspectedItem, spyPopup]);

  const stopPointerDrag = useCallback(() => {
    dragPendingRef.current = null;
    dragStateRef.current = null;
    setDragState(null);
    if (dragCleanupRef.current) {
      dragCleanupRef.current();
      dragCleanupRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (!canPlayHandCard) {
      stopPointerDrag();
    }
  }, [canPlayHandCard, stopPointerDrag]);

  useEffect(() => () => stopPointerDrag(), [stopPointerDrag]);

  useEffect(() => {
    if (!dragState) return;
    const onTouchMove = (e: TouchEvent) => {
      e.preventDefault();
    };
    window.addEventListener('touchmove', onTouchMove, { passive: false });
    return () => window.removeEventListener('touchmove', onTouchMove);
  }, [dragState !== null]);

  // Synchronizácia výberu kariet pri vstupe/výstupe z fázy odhadzovania
  useEffect(() => {
    setDiscardSelectedIds([]);
    setDiscardMinimized(false);
    setDiscardSubmitting(false);
  }, [isDiscarding, view.round, view.turn]);

  // Ochrana pred neaktuálnymi ID kariet v ruke (napr. po reconnecte/syncu)
  useEffect(() => {
    if (!isDiscarding) return;
    const validIds = new Set(myHand.map((c) => c.id));
    setDiscardSelectedIds((prev) => {
      const next = prev.filter((id) => validIds.has(id));
      return next.length === prev.length ? prev : next;
    });
    setDiscardSubmitting(false);
  }, [isDiscarding, myHand]);

  // Chyby vrátené autoritatívnym Hostom v online multiplayeri
  useEffect(() => {
    if (!multiplayer?.actionError) return;
    setDiscardSubmitting(false);
    setErrorToast(multiplayer.actionError.message);
    const t = window.setTimeout(() => setErrorToast(null), 2800);
    return () => window.clearTimeout(t);
  }, [multiplayer?.actionError]);

  const showPeekOverlay =
    view.roundResult !== null &&
    (view.phase === 'roundEnd' || (view.phase === 'gameOver' && peekAckRound < view.roundResult.round));

  const showGameOver = view.phase === 'gameOver' && !showPeekOverlay;

  // Zvuk tlkotu srdca pri Sanity <= 2
  useEffect(() => {
    const lowSanity = me.alive && me.sanity <= 2 && view.phase !== 'gameOver';
    sound.setHeartbeat(lowSanity);
    return () => sound.setHeartbeat(false);
  }, [me.alive, me.sanity, view.phase]);

  // Reakcie na udalosti (zvuky + komiksové bubliny + spy popup)
  useEffect(() => {
    const fresh = view.events.filter((e) => e.seq > lastEventSeqRef.current);
    if (fresh.length === 0) return;
    lastEventSeqRef.current = fresh[fresh.length - 1].seq;

    for (const ev of fresh) {
      if (
        !showNotebookRef.current &&
        (ev.type === 'spy' ||
          ev.type === 'spyResult' ||
          ev.type === 'sneakPeek' ||
          ev.type === 'sneakPeekResult' ||
          ev.type === 'steal' ||
          ev.type === 'stealResult' ||
          ev.type === 'key' ||
          ev.type === 'keyResult' ||
          ev.type === 'rotation')
      ) {
        setHasUnreadIntel(true);
      }
      switch (ev.type) {
        case 'draw':
        case 'layDown':
        case 'discardExcess':
          sound.playCard();
          break;
        case 'sneakPeek':
          if (ev.player !== myId) {
            sound.playWhisper();
            setBlindTwitch(true);
            window.setTimeout(() => setBlindTwitch(false), 680);
            triggerCallout('ŠUCH... (Sneak Peek)', 'info');
          }
          break;
        case 'sneakPeekResult':
          if (ev.player === myId) {
            startBlindReveal(ev.card);
          }
          break;
        case 'roundStart':
          clearBlindTimers();
          setBlindPeek(null);
          break;
        case 'rotation':
          sound.playWhisper();
          triggerCallout('ROTATION!', 'info');
          break;
        case 'steal':
          sound.playCard();
          triggerCallout('SLEPÁ VÝMENA!', 'info');
          break;
        case 'spy':
          sound.playWhisper();
          break;
        case 'spyResult':
          if (ev.player === myId) {
            setSpyPopup({
              targetName: view.players[ev.target]?.name ?? 'Súper',
              cards: ev.cards,
            });
          }
          break;
        case 'craft':
          sound.playCraft();
          triggerCallout(`VYROBENÉ: ${ITEM_NAME[ev.item].toUpperCase()}!`, 'good');
          break;
        case 'key':
          sound.playLock();
          triggerCallout('CVAK!', 'info');
          break;
        case 'kickFail':
          sound.playKick(true);
          triggerCallout('ZAMKNUTÉ!', 'danger');
          break;
        case 'axe':
          sound.playAxe();
          triggerCallout(`SEKERA! SANITY → ${ev.level}`, 'danger');
          break;
        case 'axeBreakBarricade': {
          sound.playAxe();
          const victimName = view.players[ev.target]?.name ?? 'Súper';
          triggerCallout(`BARIKÁDA ROZBITÁ! (${victimName})`, 'danger');
          break;
        }
      }
    }
  }, [view.events, view.players, myId, startBlindReveal, clearBlindTimers]);

  // Ťahy AI botov (len pre lokálny Singleplayer; v multiplayeri ich riadi autoritatívny Host)
  useEffect(() => {
    if (multiplayer || !game) return;
    if (showPeekOverlay || view.phase === 'gameOver') return;
    if (view.phase === 'roundEnd') return;
    const activePlayer = game.players[game.current];
    if (!activePlayer || activePlayer.isHuman) return;

    const [minD, maxD] = BOT_DELAY_MS[settings.botSpeed];
    const delay = me.alive ? minD + Math.random() * (maxD - minD) : 260;

    const timer = window.setTimeout(() => {
      setGame((prev) => {
        if (!prev) return prev;
        if (prev.phase !== 'draw' && prev.phase !== 'main' && prev.phase !== 'discard') return prev;
        if (prev.players[prev.current]?.isHuman) return prev;
        const botView = getPlayerView(prev, prev.current);
        const action = chooseBotAction(botView, aiRandRef.current);
        return applyAction(prev, action);
      });
    }, delay);

    return () => window.clearTimeout(timer);
  }, [game, multiplayer, showPeekOverlay, settings.botSpeed, me.alive, view.phase]);

  function triggerCallout(text: string, tone: Callout['tone']) {
    const id = Date.now() + Math.random();
    setCallout({ id, text, tone });
    window.setTimeout(() => {
      setCallout((cur) => (cur && cur.id === id ? null : cur));
    }, 1500);
  }

  function dispatch(action: Action) {
    sound.unlock();
    if (multiplayer) {
      setMode({ kind: 'none' });
      multiplayer.onAction(action);
      return;
    }
    if (!game) return;
    const err = canPerformAction(game, action);
    if (err) {
      setDiscardSubmitting(false);
      setErrorToast(err);
      window.setTimeout(() => setErrorToast(null), 2600);
      return;
    }
    setMode({ kind: 'none' });
    setGame((prev) => (prev ? applyAction(prev, action) : prev));
  }
  dispatchRef.current = dispatch;

  function resolveDropTarget(
    x: number,
    y: number,
    card: Card,
    centerX?: number,
    centerY?: number,
  ): DragTarget | null {
    const hits = (el: HTMLElement | null, pad: number) =>
      pointInElement(x, y, el, pad) ||
      (centerX !== undefined && centerY !== undefined && pointInElement(centerX, centerY, el, pad));

    if (hits(zoneTableRef.current, 14)) {
      return { kind: 'table' };
    }
    if (card.kind === 'rotation' && hits(windowStageRef.current, 10)) {
      return { kind: 'window' };
    }
    if (card.kind === 'steal' || card.kind === 'spy') {
      for (const opp of opponentsRef.current) {
        if (!opp.alive) continue;
        if (card.kind === 'steal' && (opp.handCount === 0 || myHandLengthRef.current < 2)) continue;
        if (hits(opponentRefs.current[opp.id] ?? null, 8)) {
          return { kind: 'opponent', oppId: opp.id };
        }
      }
    }
    return null;
  }

  function handleHandCardPointerDown(e: React.PointerEvent<HTMLButtonElement>, card: Card) {
    if (!canPlayHandCard || isPickingStealGive) return;
    if (e.pointerType === 'mouse') {
      if (e.button !== 0) return;
      e.preventDefault();
    }

    stopPointerDrag();

    const rect = e.currentTarget.getBoundingClientRect();
    const strip = handStripRef.current;
    const allowTouchScroll = Boolean(strip && strip.scrollWidth > strip.clientWidth + 2);
    const startScrollLeft = strip ? strip.scrollLeft : 0;

    const pending: PendingPointerDrag = {
      card,
      pointerId: e.pointerId,
      pointerType: e.pointerType,
      startX: e.clientX,
      startY: e.clientY,
      offsetX: e.clientX - rect.left,
      offsetY: e.clientY - rect.top,
      width: rect.width,
      height: rect.height,
      allowTouchScroll,
      startScrollLeft,
      gestureMode: 'pending',
    };
    dragPendingRef.current = pending;

    const cleanup = () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerCancel);
      window.removeEventListener('blur', onWindowBlur);
    };

    const onPointerMove = (ev: PointerEvent) => {
      const active = dragStateRef.current;
      if (active) {
        if (ev.pointerId !== active.pointerId) return;
        const cx = ev.clientX - active.offsetX + active.width / 2;
        const cy = ev.clientY - active.offsetY + active.height / 2;
        const hoverTarget = resolveDropTarget(ev.clientX, ev.clientY, active.card, cx, cy);
        const next: DragState = {
          ...active,
          x: ev.clientX,
          y: ev.clientY,
          hoverTarget,
        };
        dragStateRef.current = next;
        setDragState(next);
        return;
      }

      const p = dragPendingRef.current;
      if (!p || ev.pointerId !== p.pointerId) return;

      const dx = ev.clientX - p.startX;
      const dy = ev.clientY - p.startY;

      if (p.gestureMode === 'scroll') {
        if (handStripRef.current) {
          handStripRef.current.scrollLeft = p.startScrollLeft - dx;
        }
        suppressClickUntilRef.current = Date.now() + 250;
        return;
      }

      const threshold = p.pointerType === 'touch' ? 8 : 6;
      if (Math.hypot(dx, dy) < threshold) return;

      if (p.pointerType === 'touch' && p.allowTouchScroll) {
        const isUpwardDrag = dy < -5 && Math.abs(dy) >= Math.abs(dx) * 0.42;
        const isLeftEdgeDrag = dx < -5 && p.startScrollLeft <= 2 && Math.abs(dx) >= Math.abs(dy);
        if (!isUpwardDrag && !isLeftEdgeDrag) {
          p.gestureMode = 'scroll';
          if (handStripRef.current) {
            handStripRef.current.scrollLeft = p.startScrollLeft - dx;
          }
          suppressClickUntilRef.current = Date.now() + 250;
          return;
        }
      }

      dragPendingRef.current = null;
      sound.playClick();
      setMode({ kind: 'none' });
      const cx = ev.clientX - p.offsetX + p.width / 2;
      const cy = ev.clientY - p.offsetY + p.height / 2;
      const started: DragState = {
        card: p.card,
        pointerId: p.pointerId,
        x: ev.clientX,
        y: ev.clientY,
        offsetX: p.offsetX,
        offsetY: p.offsetY,
        width: p.width,
        height: p.height,
        hoverTarget: resolveDropTarget(ev.clientX, ev.clientY, p.card, cx, cy),
      };
      dragStateRef.current = started;
      setDragState(started);
    };

    const onPointerUp = (ev: PointerEvent) => {
      const active = dragStateRef.current;
      const p = dragPendingRef.current;
      if (active && ev.pointerId === active.pointerId) {
        const cx = ev.clientX - active.offsetX + active.width / 2;
        const cy = ev.clientY - active.offsetY + active.height / 2;
        suppressClickUntilRef.current = Date.now() + 250;
        const dropTarget = resolveDropTarget(ev.clientX, ev.clientY, active.card, cx, cy);
        stopPointerDrag();
        if (!dropTarget) return;
        if (dropTarget.kind === 'table') {
          dispatchRef.current({ type: 'LAY_DOWN', cardId: active.card.id });
        } else if (dropTarget.kind === 'window' && active.card.kind === 'rotation') {
          dispatchRef.current({ type: 'PLAY_ROTATION', cardId: active.card.id });
        } else if (dropTarget.kind === 'opponent') {
          if (active.card.kind === 'steal') {
            sound.playClick();
            setMode({ kind: 'targetSteal', cardId: active.card.id, targetId: dropTarget.oppId });
          } else if (active.card.kind === 'spy') {
            dispatchRef.current({
              type: 'PLAY_SPY',
              cardId: active.card.id,
              target: dropTarget.oppId,
            });
          }
        }
        return;
      }
      if (p && ev.pointerId === p.pointerId) {
        if (p.gestureMode === 'scroll') {
          suppressClickUntilRef.current = Date.now() + 250;
        }
        stopPointerDrag();
      }
    };

    const onPointerCancel = (ev: PointerEvent) => {
      const active = dragStateRef.current;
      const p = dragPendingRef.current;
      if ((active && ev.pointerId === active.pointerId) || (p && ev.pointerId === p.pointerId)) {
        if (active) suppressClickUntilRef.current = Date.now() + 200;
        stopPointerDrag();
      }
    };

    const onWindowBlur = () => {
      stopPointerDrag();
    };

    dragCleanupRef.current = cleanup;
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerCancel);
    window.addEventListener('blur', onWindowBlur);
  }

  function handleTableZoneClick() {
    if (!canPlayHandCard || selectedHandCardId === null) return;
    dispatch({ type: 'LAY_DOWN', cardId: selectedHandCardId });
  }

  function toggleDiscardCard(cardId: string) {
    if (!isDiscarding || discardSubmitting) return;
    sound.playClick();
    setDiscardSelectedIds((prev) => {
      if (prev.includes(cardId)) {
        return prev.filter((id) => id !== cardId);
      }
      if (excessHandCount <= 1) {
        return excessHandCount === 1 ? [cardId] : [];
      }
      if (prev.length >= excessHandCount) {
        return prev;
      }
      return [...prev, cardId];
    });
  }

  function confirmDiscardExcess() {
    if (!isDiscarding || discardSubmitting) return;
    if (discardSelectedIds.length !== excessHandCount) return;
    setDiscardSubmitting(true);
    dispatch({ type: 'DISCARD_EXCESS', cardIds: discardSelectedIds });
  }

  function cancelDiscard() {
    if (!isDiscarding || discardSubmitting) return;
    sound.playClick();
    setDiscardSelectedIds([]);
    setDiscardMinimized(false);
    dispatch({ type: 'CANCEL_DISCARD' });
  }

  function toggleCraftCard(card: Card) {
    if (mode.kind !== 'craft') return;
    if (!isCraftableCard(card)) {
      setErrorToast('Špeciálne karty (Rotation, Steal Blind, Spy) sa nedajú použiť v žiadnom recepte.');
      window.setTimeout(() => setErrorToast(null), 2400);
      return;
    }
    const exists = mode.selectedIds.includes(card.id);
    if (exists) {
      setMode({ kind: 'craft', selectedIds: mode.selectedIds.filter((id) => id !== card.id) });
    } else if (mode.selectedIds.length < 4) {
      setMode({ kind: 'craft', selectedIds: [...mode.selectedIds, card.id] });
    }
  }

  function handleHandCardClick(card: Card) {
    if (Date.now() < suppressClickUntilRef.current) return;
    if (!isMyTurn) return;

    if (view.phase === 'draw') {
      setErrorToast('Najprv si dober 1 kartu z otvorenej ponuky alebo naslepo z balíčka.');
      window.setTimeout(() => setErrorToast(null), 2200);
      return;
    }

    if (view.phase === 'discard') {
      toggleDiscardCard(card.id);
      return;
    }

    if (mode.kind === 'craft') {
      toggleCraftCard(card);
      return;
    }

    if (mode.kind === 'targetSteal' && mode.targetId !== undefined) {
      if (card.id === mode.cardId) return;
      dispatch({
        type: 'PLAY_STEAL',
        cardId: mode.cardId,
        target: mode.targetId,
        giveCardId: card.id,
      });
      return;
    }

    if (view.turnState.cardActions >= view.config.cardActionsPerTurn) {
      setErrorToast('Už si minul obe kartové akcie v tomto ťahu.');
      window.setTimeout(() => setErrorToast(null), 2200);
      return;
    }

    if (card.kind === 'number' || card.kind === 'universal') {
      sound.playClick();
      if (mode.kind === 'selectedCard' && mode.cardId === card.id) {
        setMode({ kind: 'none' });
      } else {
        setMode({ kind: 'selectedCard', cardId: card.id });
      }
      return;
    }

    if (card.kind === 'rotation') {
      sound.playClick();
      if (mode.kind === 'confirmRotation' && mode.cardId === card.id) {
        setMode({ kind: 'none' });
      } else {
        setMode({ kind: 'confirmRotation', cardId: card.id });
      }
      return;
    }

    if (card.kind === 'steal') {
      sound.playClick();
      if (mode.kind === 'targetSteal' && mode.cardId === card.id) {
        setMode({ kind: 'none' });
      } else {
        setMode({ kind: 'targetSteal', cardId: card.id });
      }
      return;
    }

    if (card.kind === 'spy') {
      sound.playClick();
      if (mode.kind === 'targetSpy' && mode.cardId === card.id) {
        setMode({ kind: 'none' });
      } else {
        setMode({ kind: 'targetSpy', cardId: card.id });
      }
    }
  }

  function handleOpponentClick(opp: PublicPlayerView) {
    if (!isMyTurn || !opp.alive) return;
    if (mode.kind === 'targetSteal') {
      if (opp.handCount === 0 || myHand.length < 2) return;
      sound.playClick();
      setMode({ kind: 'targetSteal', cardId: mode.cardId, targetId: opp.id });
    } else if (mode.kind === 'targetSpy') {
      dispatch({ type: 'PLAY_SPY', cardId: mode.cardId, target: opp.id });
    } else if (mode.kind === 'targetBoot') {
      sound.playKick(false);
      dispatch({ type: 'USE_BOOT', itemId: mode.itemId, target: opp.id });
    } else if (mode.kind === 'targetAxeBarricade') {
      if (!opp.items.some((i) => i.type === 'barricade')) return;
      dispatch({
        type: 'USE_AXE',
        itemId: mode.itemId,
        mode: 'breakBarricade',
        target: opp.id,
      });
    }
  }

  function handleItemClick(itemId: string, type: ItemType) {
    if (!isMyTurn || view.phase !== 'main' || !ITEM_ACTIVE[type]) return;
    if (type === 'key') {
      sound.playClick();
      setMode({ kind: 'keyChoice', itemId });
    } else if (type === 'boot') {
      sound.playClick();
      setMode({ kind: 'targetBoot', itemId });
    } else if (type === 'axe') {
      sound.playClick();
      setMode({ kind: 'axeChoice', itemId });
    }
  }

  // Výpočet platných receptov v režime výroby (výhradne z tajnej ruky a dostupných predmetov na ploche)
  const craftSelectedCards = useMemo(() => {
    if (mode.kind !== 'craft') return [];
    return myHand.filter((c) => mode.selectedIds.includes(c.id));
  }, [mode, myHand]);
  const allMatchingRecipes = useMemo(
    () => validRecipes(craftSelectedCards, view.config.maxUniversalsPerCombo),
    [craftSelectedCards, view.config.maxUniversalsPerCombo],
  );
  const craftRecipes = useMemo(
    () => allMatchingRecipes.filter((rec) => view.availableItems.includes(rec)),
    [allMatchingRecipes, view.availableItems],
  );
  const takenMatchingRecipes = useMemo(
    () => allMatchingRecipes.filter((rec) => !view.availableItems.includes(rec)),
    [allMatchingRecipes, view.availableItems],
  );
  const craftableItems = useMemo(
    () => getCraftableItems(myHand, view.config.maxUniversalsPerCombo, view.availableItems),
    [myHand, view.config.maxUniversalsPerCombo, view.availableItems],
  );

  const canSneakPeek =
    isMyTurn &&
    view.phase === 'main' &&
    !view.turnState.sneakPeeked &&
    me.sanity >= view.config.sneakPeekMinSanity;

  const isSelectingTarget =
    isPickingStealTarget ||
    mode.kind === 'targetSpy' ||
    mode.kind === 'targetBoot' ||
    mode.kind === 'targetAxeBarricade';

  const axeLevel = Math.max(me.sanity, view.config.axeFloor);
  const axeAffectedCount = opponents.filter((o) => o.alive && o.sanity > axeLevel).length;
  const barricadeHolders = opponents.filter(
    (o) => o.alive && o.items.some((i) => i.type === 'barricade'),
  );

  const currentActorName = view.players[view.current]?.name ?? '';
  const activePlayerOffline =
    Boolean(multiplayer) &&
    (view.phase === 'draw' || view.phase === 'main' || view.phase === 'discard') &&
    multiplayer!.lobby.players.some(
      (lp) => lp.playerId === view.current && !lp.online,
    );

  const mpOnlineHumans = multiplayer
    ? multiplayer.lobby.players.filter((p) => p.online)
    : [];
  const mpReadyCount = multiplayer
    ? mpOnlineHumans.filter((p) => multiplayer.lobby.readyClientIds.includes(p.clientId)).length
    : 0;
  const mpIAmReady = multiplayer
    ? multiplayer.lobby.readyClientIds.includes(multiplayer.clientId)
    : false;

  function handleWindowBlindClick() {
    sound.unlock();
    if (mode.kind === 'confirmRotation') {
      dispatch({ type: 'PLAY_ROTATION', cardId: mode.cardId });
      return;
    }
    if (blindPeek?.phase === 'open') {
      closeBlind(blindPeek.card);
      return;
    }
    if (blindPeek) return;
    if (canSneakPeek) {
      dispatch({ type: 'SNEAK_PEEK' });
      return;
    }
    if (isMyTurn && view.phase === 'draw') {
      setErrorToast('Najprv si vyber 1 kartu z ponuky alebo potiahni naslepo z balíčka.');
      window.setTimeout(() => setErrorToast(null), 2200);
      return;
    }
    if (isMyTurn && view.phase === 'main') {
      if (me.sanity < view.config.sneakPeekMinSanity) {
        setErrorToast('Pri Sanity 1 sa nedá robiť Sneak Peek.');
        window.setTimeout(() => setErrorToast(null), 2400);
      } else if (view.turnState.sneakPeeked) {
        setErrorToast('V tomto ťahu si už cez roletu nakukol.');
        window.setTimeout(() => setErrorToast(null), 2400);
      }
    }
  }

  function handleBoardItemClick(type: ItemType) {
    const canCraftTurn = isMyTurn && view.phase === 'main' && !view.turnState.crafted;
    if (canCraftTurn && mode.kind === 'craft' && craftRecipes.includes(type)) {
      dispatch({ type: 'CRAFT', cardIds: mode.selectedIds, item: type });
      return;
    }
    if (canCraftTurn && craftableItems.has(type)) {
      sound.playClick();
      const autoIds = findDefaultCraftIds(myHand, type, view.config.maxUniversalsPerCombo);
      setMode({ kind: 'craft', selectedIds: autoIds });
      return;
    }
    sound.playClick();
    setInspectedItem(type);
  }

  const turnBadgeText =
    view.phase === 'roundEnd'
      ? 'Vyhodnotenie noci'
      : view.phase === 'gameOver'
        ? 'Koniec hry'
        : isDiscarding
          ? 'TVOJ ŤAH • ODHOĎ'
          : isDrawing
            ? 'TVOJ ŤAH • DOBRATIE'
            : isMyTurn
              ? 'TVOJ ŤAH'
              : view.phase === 'discard'
                ? `${currentActorName} odhadzuje...`
                : `Na ťahu: ${currentActorName}`;

  const doorShortLabel =
    view.knowledge.door === 'unlocked'
      ? 'Odomk.'
      : view.knowledge.door === 'locked'
        ? 'Zamk.'
        : 'Dvere ?';

  return (
    <div className={`game-screen ${me.alive && me.sanity <= 2 ? 'low-sanity-active' : ''}`}>
      <div className="rain-layer rain-subtle" />
      {me.alive && me.sanity <= 2 && <div className="low-sanity-vignette" />}

      <div className="top-shell">
      {/* Horná lišta */}
      <header className="top-bar">
        <div className="top-bar-left">
          <span className="brand-mini">DON'T PEEK</span>
          {multiplayer && (
            <span
              className="online-pill"
              title={`Online miestnosť ${multiplayer.roomCode} (${
                multiplayer.role === 'host' ? 'Hostiteľ' : 'Klient'
              })`}
            >
              🌐 {multiplayer.roomCode}
              {multiplayer.role === 'host' ? ' • HOST' : ''}
            </span>
          )}
          <span className="night-pill">NOC {view.round}</span>
          <span
            className={`top-door-pill door-pill-${view.knowledge.door}`}
            title={`Dvere do ulice: ${
              view.knowledge.door === 'unlocked'
                ? 'Odomknuté'
                : view.knowledge.door === 'locked'
                  ? 'Zamknuté'
                  : 'Neznáme (?)'
            }`}
          >
            <DoorIcon state={view.knowledge.door} size={17} />
            <span>
              {view.knowledge.door === 'unlocked'
                ? 'Dvere: Odomknuté'
                : view.knowledge.door === 'locked'
                  ? 'Dvere: Zamknuté'
                  : 'Dvere: ?'}
            </span>
          </span>
          <span className="turn-pill">{turnBadgeText}</span>
        </div>
        <div className="top-bar-right">
          <div className="quick-intel-pill" role="group" aria-label="Rýchly prístup">
            <button
              type="button"
              className="btn btn-sm btn-secondary quick-intel-btn quick-notebook-btn"
              onClick={() => {
                sound.unlock();
                sound.playClick();
                setHasUnreadIntel(false);
                setShowNotebook(true);
              }}
              aria-label="Detektívny zápisník"
              title="Detektívny zápisník"
            >
              <span aria-hidden="true">📓</span>
              {hasUnreadIntel && <span className="unread-dot" aria-label="Nové informácie" />}
            </button>
          </div>
          <button
            type="button"
            className={`btn btn-sm game-menu-trigger ${showGameMenu ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => {
              sound.unlock();
              sound.playClick();
              setShowGameMenu((v) => !v);
            }}
            aria-haspopup="dialog"
            aria-expanded={showGameMenu}
            title="Menu hry, zvuk, tutoriál, pravidlá a nastavenia"
          >
            <span aria-hidden="true">☰</span>
            <span> Menu</span>
          </button>
        </div>
      </header>

      {/* Súperi */}
      <section className="opponents-row">
        {opponents.map((opp) => {
          const isActive =
            view.current === opp.id &&
            opp.alive &&
            (view.phase === 'draw' || view.phase === 'main' || view.phase === 'discard');
          const dragTargetKind =
            dragState?.card.kind === 'steal'
              ? myHand.length >= 2
                ? 'targetSteal'
                : null
              : dragState?.card.kind === 'spy'
                ? 'targetSpy'
                : null;
          const activeTargetMode = dragTargetKind ?? (isSelectingTarget ? mode.kind : null);
          const validTarget =
            activeTargetMode !== null &&
            opp.alive &&
            (activeTargetMode !== 'targetSteal' || (opp.handCount > 0 && myHand.length >= 2)) &&
            (activeTargetMode !== 'targetAxeBarricade' ||
              opp.items.some((i) => i.type === 'barricade'));
          const isSwapSelected = mode.kind === 'targetSteal' && mode.targetId === opp.id;
          const isDropHover =
            dragState?.hoverTarget?.kind === 'opponent' && dragState.hoverTarget.oppId === opp.id;
          const peeked = view.activity.sneakPeekers.includes(opp.id);
          const usedKey = view.activity.keyUsers.includes(opp.id);
          const spied = view.knowledge.spied[opp.id];

          return (
            <div
              key={opp.id}
              ref={(el) => {
                opponentRefs.current[opp.id] = el;
              }}
              className={`opponent-card comic-box ${isActive ? 'opp-active' : ''} ${
                !opp.alive ? 'opp-dead' : ''
              } ${validTarget ? 'opp-targetable' : ''} ${isSwapSelected ? 'opp-swap-selected' : ''} ${
                isDropHover ? 'opp-drop-hover' : ''
              }`}
              onClick={() => validTarget && !dragState && handleOpponentClick(opp)}
            >
              <div className="opp-head">
                <PortraitIcon id={opp.portrait} alive={opp.alive} size={32} />
                <div className="opp-title">
                  <div className="opp-name">
                    <span className="opp-name-text">{opp.name}</span>
                    {!opp.alive && <span className="dead-tag">VYRADENÝ</span>}
                    {multiplayer &&
                      opp.isHuman &&
                      multiplayer.lobby.players.some(
                        (lp) => lp.playerId === opp.id && !lp.online,
                      ) && <span className="offline-tag">OFFLINE</span>}
                  </div>
                  <div className="candles-row" title={`Sanity: ${opp.sanity} / 7`}>
                    {Array.from({ length: view.config.maxSanity }).map((_, i) => (
                      <CandleIcon key={i} lit={i < opp.sanity} size={11} />
                    ))}
                    <span className="sanity-num">{opp.sanity}</span>
                  </div>
                </div>
                <span className="opp-sanity-compact" title={`Sanity: ${opp.sanity} / 7`}>
                  🕯{opp.sanity}
                </span>
              </div>

              <div className="opp-stats">
                <span className="stat-chip" title="Počet tajných kariet v ruke">
                  🃏 <strong>{opp.handCount}</strong>
                </span>
                <span className="stat-chip" title="Súčet vyložených kariet na stole">
                  Stôl: <strong>{sumPoints(opp.table)} b.</strong>
                </span>
                {peeked && <span className="activity-tag">👁 Nakukol</span>}
                {usedKey && <span className="activity-tag">🔑 Kľúč</span>}
                {spied && spied.round === view.round && (
                  <span className="activity-tag tag-spy" title="Máš snímku ruky v zápisníku">
                    🔍 Špeh.
                  </span>
                )}
              </div>

              {(opp.table.length > 0 || opp.items.length > 0) && (
                <div className="opp-footer">
                  {opp.table.length > 0 && (
                    <div className="opp-table-cards">
                      {opp.table.map((c) => (
                        <CardView key={c.id} card={c} compact disabled />
                      ))}
                    </div>
                  )}

                  {opp.items.length > 0 && (
                    <div className="opp-items">
                      {opp.items.map((it) => (
                        <ItemBadge key={it.id} type={it.type} size="sm" />
                      ))}
                    </div>
                  )}
                </div>
              )}

              {validTarget && (
                <div className="target-cta">
                  {(dragState?.card.kind === 'steal' ? 'targetSteal' : dragState?.card.kind === 'spy' ? 'targetSpy' : mode.kind) === 'targetBoot'
                    ? 'VYKOPNÚŤ VON'
                    : (dragState?.card.kind === 'steal' ? 'targetSteal' : dragState?.card.kind === 'spy' ? 'targetSpy' : mode.kind) === 'targetSteal'
                      ? 'VYMENIŤ KARTU'
                      : mode.kind === 'targetAxeBarricade'
                        ? '🪓 ROZBIŤ BARIKÁDU'
                        : 'POZRIEŤ RUKU'}
                </div>
              )}
            </div>
          );
        })}
      </section>
      </div>

      <div className="middle-shell">
      {/* Stred stola: Balíček | Okno | Dvere & Log */}
      <section className="center-stage">
        {/* Ľavý stĺpec: Ťahací balíček + Otvorená ponuka 3 kariet (Market) + Odhadzovací */}
        <div className={`deck-column comic-box ${isDrawing ? 'deck-column-draw-active' : ''}`}>
          <div className="deck-top-row">
            <button
              type="button"
              className={`deck-box deck-btn ${view.deckCount <= 5 ? 'deck-urgent' : ''} ${
                isDrawing && view.deckCount > 0 ? 'deck-btn-ready' : ''
              }`}
              disabled={!isDrawing || view.deckCount === 0}
              onClick={() => dispatch({ type: 'DRAW_DECK' })}
              title={
                isDrawing
                  ? 'Potiahnuť 1 kartu z balíčka'
                  : 'Ťahací balíček'
              }
            >
              <div className="deck-stack">
                <CardBackArt className="deck-card-svg" />
                <span className="deck-count">{view.deckCount}</span>
              </div>
              <div className="deck-label">
                <strong>Balíček</strong>
                {isDrawing && view.deckCount > 0 ? (
                  <span className="deck-cta-text">Potiahnuť</span>
                ) : view.deckCount === 0 ? (
                  <span className="muted">Posledný ťah!</span>
                ) : null}
              </div>
            </button>

            <div className="discard-box" title="Odhadzovací balíček" aria-label="Odhadzovací balíček">
              <div className="discard-preview">
                {view.discardTop ? (
                  <CardView card={view.discardTop} compact disabled />
                ) : (
                  <div className="discard-empty" />
                )}
              </div>
            </div>
          </div>

          <div className={`market-section ${isDrawing ? 'market-ready' : ''}`}>
            <div className="market-head">
              <span className="market-title">OTVORENÁ PONUKA ({view.market.length})</span>
              {isDrawing && <span className="market-cta">Vyber 1</span>}
            </div>
            <div className="market-cards">
              {view.market.length === 0 ? (
                <div className="zone-empty">Ponuka je prázdna</div>
              ) : (
                view.market.map((card) => (
                  <CardView
                    key={card.id}
                    card={card}
                    highlight={isDrawing}
                    disabled={!isDrawing}
                    badge={isDrawing ? 'VZIAŤ' : undefined}
                    onClick={() => dispatch({ type: 'DRAW_MARKET', cardId: card.id })}
                  />
                ))
              )}
            </div>
          </div>
        </div>

        {/* Stred: ČISTÉ OKNO S INTERAKTÍVNOU ROLETOU */}
        <div
          ref={windowStageRef}
          className={`window-stage comic-box ${
            mode.kind === 'confirmRotation' || dragState?.card.kind === 'rotation'
              ? 'window-rotation-ready'
              : ''
          } ${dragState?.hoverTarget?.kind === 'window' ? 'window-drop-hover' : ''}`}
        >
          <div className="center-mobile-hud">
            <span className="night-pill">NOC {view.round}</span>
            <span
              className={`center-door-pill door-pill-${view.knowledge.door}`}
              title={`Dvere: ${doorShortLabel}`}
            >
              <DoorIcon state={view.knowledge.door} size={15} />
              <span>{doorShortLabel}</span>
            </span>
            <span className={`turn-pill ${isMyTurn ? 'turn-pill-mine' : ''}`}>{turnBadgeText}</span>
            {multiplayer && (
              <span className="online-pill" title={`Online miestnosť ${multiplayer.roomCode}`}>
                🌐 {multiplayer.roomCode}
              </span>
            )}
          </div>
          <div
            role="button"
            tabIndex={canSneakPeek || blindPeek?.phase === 'open' || mode.kind === 'confirmRotation' ? 0 : -1}
            aria-label={
              mode.kind === 'confirmRotation'
                ? 'Zahrať Rotation – zamiešať balíček Okna'
                : blindPeek?.phase === 'open'
                  ? 'Zatiahnuť roletu späť nadol'
                  : canSneakPeek
                    ? 'Sneak Peek (−1 Sanity)'
                    : 'Okno s roletou'
            }
            className={`window-frame ${
              (canSneakPeek && !blindPeek) || mode.kind === 'confirmRotation'
                ? 'window-frame-interactive'
                : ''
            } ${
              blindPeek?.phase === 'open' && blindPeek.card === 'monster' && !settings.disableJumpscare
                ? 'window-frame-shake'
                : ''
            }`}
            onClick={handleWindowBlindClick}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                handleWindowBlindClick();
              }
            }}
          >
            {/* Pozadie za sklom – vykreslí sa iba počas reálneho Sneak Peeku */}
            {blindPeek && (
              <div
                className={`window-outside ${
                  blindPeek.card === 'monster' ? 'outside-monster' : 'outside-empty'
                }`}
              >
                {blindPeek.card === 'monster' ? (
                  <MonsterArt className="window-outside-svg" />
                ) : (
                  <EmptyStreetArt className="window-outside-svg" />
                )}
                {blindPeek.phase === 'open' && (
                  <div
                    className={`window-reveal-banner ${
                      blindPeek.card === 'monster' ? 'reveal-danger' : 'reveal-safe'
                    }`}
                  >
                    <span>{blindPeek.card === 'monster' ? 'PRÍŠERA!' : 'PRÁZDNA ULICA'}</span>
                  </div>
                )}
              </div>
            )}

            {/* Fyzická roleta, ktorá sa vytiahne nahor a potom zas spustí */}
            <div
              className={`window-blind ${
                blindPeek && (blindPeek.phase === 'raising' || blindPeek.phase === 'open')
                  ? 'blind-raised'
                  : ''
              } ${blindTwitch ? 'blind-twitch' : ''}`}
            >
              <img src={ASSETS.window} alt="Okno s roletou" className="window-img" />
              <div className="rain-layer" />
              <div className="blind-bottom-bar" />
              <div className={`blind-cord-wrap ${canSneakPeek && !blindPeek ? 'cord-ready' : ''}`}>
                <div className="blind-cord-line" />
                <div className="blind-cord-ring" />
                {canSneakPeek && !blindPeek && (
                  <span className="blind-pull-hint">
                    <CandleIcon lit={true} size={11} />
                    <span>−1</span>
                  </span>
                )}
              </div>
            </div>

            {callout && !blindPeek && (
              <div className={`comic-callout callout-${callout.tone}`}>{callout.text}</div>
            )}
          </div>

          {/* Úzky drevený parapet pod oknom – nezakrýva grafiku okna */}
          <div className="window-sill">
            <span className="sill-info">
              <span className="sill-deck-hint">
                <MonsterThumb size={16} />
                <span>
                  Okno: {view.windowMonsters} Príšery / {view.windowEmpty} Prázdno
                </span>
              </span>
            </span>
            {view.knowledge.window && (
              <span
                className={`sill-intel ${
                  view.knowledge.window.card === 'monster' ? 'sill-monster' : 'sill-empty'
                } ${view.knowledge.window.stale ? 'sill-stale' : ''}`}
              >
                {view.knowledge.window.card === 'monster' && <MonsterThumb size={17} />}
                <span>
                  {view.knowledge.window.stale
                    ? `Zastarané: ${WINDOW_NAME[view.knowledge.window.card]}`
                    : `👁 Videl si: ${WINDOW_NAME[view.knowledge.window.card]}`}
                </span>
              </span>
            )}
          </div>
        </div>
      </section>

      {/* Spoločná ponuka predmetov priamo na hernej ploche */}
      <section className="table-items-shelf comic-box">
        <div className="shelf-head">
          <span className="shelf-title">
            VOĽNÉ PREDMETY ({view.availableItems.length}/5)
          </span>
        </div>

        {view.availableItems.length === 0 ? (
          <div className="shelf-empty">Žiadne voľné predmety</div>
        ) : (
          <div className="shelf-cards">
            {view.availableItems.map((itemType) => {
              const canCraftThisNow = mode.kind === 'craft' && craftRecipes.includes(itemType);
              const playerHasCards =
                isMyTurn &&
                view.phase === 'main' &&
                !view.turnState.crafted &&
                craftableItems.has(itemType);
              const clickable =
                isMyTurn && view.phase === 'main' && !view.turnState.crafted;

              return (
                <button
                  key={itemType}
                  type="button"
                  className={`board-item-card board-item-${ITEM_ACCENT[itemType]} ${
                    canCraftThisNow ? 'board-item-ready' : playerHasCards ? 'board-item-available' : ''
                  } ${!clickable ? 'board-item-readonly' : ''}`}
                  onClick={() => handleBoardItemClick(itemType)}
                  title={`${ITEM_NAME[itemType]} (${ITEM_RECIPE[itemType]}) – ${ITEM_DESC[itemType]}`}
                >
                  <div className="board-item-art">
                    <ItemIcon type={itemType} className="board-item-icon" />
                    <span className="board-item-kind">
                      {ITEM_ACTIVE[itemType] ? 'AKTÍVNY' : 'PASÍVNY'}
                    </span>
                  </div>
                  <div className="board-item-body">
                    <div className="board-item-name">{ITEM_NAME[itemType]}</div>
                    <div className="board-item-recipe">{ITEM_RECIPE[itemType]}</div>
                    {canCraftThisNow && (
                      <div className="board-item-cta">ZLOŽIŤ A VZIAŤ</div>
                    )}
                    {!canCraftThisNow && playerHasCards && mode.kind !== 'craft' && (
                      <div className="board-item-hint">Máš karty!</div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>
      </div>

      {/* Kontextové lišty (dobratie / výber cieľa / výroba / Rotation / odhodenie / chyba / multiplayer) */}
      {(multiplayer?.hostDisconnected ||
        (multiplayer?.role === 'host' && activePlayerOffline) ||
        errorToast ||
        isDrawing ||
        (mode.kind !== 'none' && mode.kind !== 'selectedCard') ||
        isDiscarding ||
        !me.alive) && (
        <div
          className={`context-banner comic-box ${
            isDrawing &&
            !errorToast &&
            !multiplayer?.hostDisconnected &&
            !(multiplayer?.role === 'host' && activePlayerOffline) &&
            (mode.kind === 'none' || mode.kind === 'selectedCard') &&
            !isDiscarding &&
            me.alive
              ? 'context-banner-draw-only'
              : ''
          }`}
        >
          {multiplayer?.hostDisconnected && (
            <div className="context-row">
              <span className="txt-danger">
                ⚠ Hostiteľ stratil pripojenie alebo ukončil miestnosť.
              </span>
              <button type="button" className="btn btn-danger btn-sm" onClick={onMenu}>
                Opustiť miestnosť
              </button>
            </div>
          )}

          {!multiplayer?.hostDisconnected &&
            multiplayer?.role === 'host' &&
            activePlayerOffline && (
              <div className="context-row">
                <span className="txt-danger">
                  ⚠ Hráč <strong>{currentActorName}</strong> je momentálne offline.
                </span>
                {multiplayer.onAiTakeover && (
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={multiplayer.onAiTakeover}
                  >
                    🤖 Odohrať krok za {currentActorName} (AI)
                  </button>
                )}
              </div>
            )}

          {errorToast && <span className="txt-danger">⚠ {errorToast}</span>}

          {!errorToast && isDrawing && (
            <span>
              <strong>Dobratie:</strong> vyber 1 kartu z ponuky alebo balíčka
            </span>
          )}

          {!me.alive && (
            <span>
              ☠ Bol si vyradený. Sleduješ zvyšok partie, kým nezostane posledný preživší...
            </span>
          )}

          {isDiscarding && (
            <div className="context-row">
              <span className="txt-danger">
                <strong>Limit ruky ({view.config.handLimit}):</strong> Máš {myHand.length} kariet –
                vyber <strong>{excessHandCount}</strong>{' '}
                {excessHandCount === 1
                  ? 'kartu'
                  : excessHandCount >= 2 && excessHandCount <= 4
                    ? 'karty'
                    : 'kariet'}{' '}
                na odhadzovací balíček (vybrané: {discardSelectedIds.length}/{excessHandCount}).
              </span>
              <div className="btn-group">
                {discardMinimized && (
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => {
                      sound.playClick();
                      setDiscardMinimized(false);
                    }}
                  >
                    🃏 Otvoriť výber ({discardSelectedIds.length}/{excessHandCount})
                  </button>
                )}
                {discardMinimized && discardSelectedIds.length === excessHandCount && (
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    disabled={discardSubmitting}
                    onClick={confirmDiscardExcess}
                  >
                    ✓ Potvrdiť odhodenie
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={discardSubmitting}
                  onClick={cancelDiscard}
                  title="Zrušiť odhadzovanie a vrátiť sa k akciám v tomto ťahu"
                >
                  ← Späť na akcie
                </button>
              </div>
            </div>
          )}

          {mode.kind === 'confirmRotation' && (
            <div className="context-row">
              <span>
                <strong>Rotation:</strong> klikni na okno (zamiešať) alebo na Stôl (+{SPECIAL_POINTS.rotation} b.)
              </span>
              <div className="btn-group">
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => dispatch({ type: 'PLAY_ROTATION', cardId: mode.cardId })}
                >
                  Zahrať efekt
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => {
                    sound.playClick();
                    setMode({ kind: 'none' });
                  }}
                >
                  Zrušiť
                </button>
              </div>
            </div>
          )}

          {(mode.kind === 'targetSteal' ||
            mode.kind === 'targetSpy' ||
            mode.kind === 'targetBoot' ||
            mode.kind === 'targetAxeBarricade') && (
            <div className="context-row">
              <span>
                {mode.kind === 'targetBoot'
                  ? view.knowledge.door === 'locked'
                    ? '⚠ Pozor: Dvere sú ZAMKNUTÉ – vykopnutie zlyhá a Topánka sa zničí! (Najprv ich musí niekto odomknúť Kľúčom.)'
                    : 'Vyber súpera hore, ktorého chceš vykopnúť von Topánkou!'
                  : mode.kind === 'targetAxeBarricade'
                    ? '🪓 Sekera – Rozbiť Barikádu: klikni na súpera hore s Barikádou a znič ju do konca noci!'
                    : mode.kind === 'targetSteal'
                      ? mode.targetId !== undefined
                        ? `Steal Blind (2/2): vyber 1 kartu z ruky pre ${view.players[mode.targetId]?.name ?? 'súpera'}`
                        : !hasOtherHandCard
                          ? `Steal Blind: nemáš inú kartu na výmenu – vylož na Stôl (+${SPECIAL_POINTS.steal} b.)`
                          : opponents.some((o) => o.alive && o.handCount > 0)
                            ? `Steal Blind (1/2): vyber súpera na výmenu alebo Stôl (+${SPECIAL_POINTS.steal} b.)`
                            : `Steal Blind: žiadny súper nemá karty – vylož na Stôl (+${SPECIAL_POINTS.steal} b.)`
                      : `Spy: vyber súpera alebo klikni na Stôl (+${SPECIAL_POINTS.spy} b.)`}
              </span>
              <div className="btn-group">
                {mode.kind === 'targetSteal' && mode.targetId !== undefined && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => {
                      sound.playClick();
                      setMode({ kind: 'targetSteal', cardId: mode.cardId });
                    }}
                  >
                    ← Späť
                  </button>
                )}
                {mode.kind === 'targetAxeBarricade' && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => {
                      sound.playClick();
                      setMode({ kind: 'axeChoice', itemId: mode.itemId });
                    }}
                  >
                    ← Späť na výber
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => {
                    sound.playClick();
                    setMode({ kind: 'none' });
                  }}
                >
                  Zrušiť
                </button>
              </div>
            </div>
          )}

          {mode.kind === 'craft' && (
            <div className="context-row craft-bar">
              <div>
                <strong>Výroba ({mode.selectedIds.length}/4):</strong>
              </div>
              <div className="btn-group">
                {craftRecipes.map((rec) => (
                  <button
                    key={rec}
                    type="button"
                    className="btn btn-safe btn-sm"
                    title={ITEM_DESC[rec]}
                    onClick={() =>
                      dispatch({ type: 'CRAFT', cardIds: mode.selectedIds, item: rec })
                    }
                  >
                    Zložiť: {ITEM_NAME[rec]} ({ITEM_RECIPE[rec]})
                  </button>
                ))}
                {mode.selectedIds.length === 4 && craftRecipes.length === 0 && (
                  <span className="txt-danger">
                    {takenMatchingRecipes.length > 0
                      ? `${takenMatchingRecipes.map((r) => ITEM_NAME[r]).join(' / ')} už túto noc niekto vzal z plochy.`
                      : 'Neplatná štvorica kariet.'}
                  </span>
                )}
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => {
                    sound.playClick();
                    setMode({ kind: 'none' });
                  }}
                >
                  Zavrieť
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Spodný HUD hráča */}
      <section className={`player-hud comic-box ${isMyTurn ? 'hud-my-turn' : ''}`}>
        <div className="hud-header">
          <div className="hud-identity">
            <PortraitIcon id={me.portrait} alive={me.alive} size={34} />
            <div>
              <div className="hud-name">{me.name}</div>
              <div className="candles-row" title={`Tvoja Sanity: ${me.sanity} / 7`}>
                {Array.from({ length: view.config.maxSanity }).map((_, i) => (
                  <CandleIcon key={i} lit={i < me.sanity} size={13} />
                ))}
                <span className="sanity-num">{me.sanity} / 7</span>
              </div>
            </div>
          </div>

          <div className="hud-meters">
            <div className="meter-chip" title="Tvoje body vyložené na stole (iba tie sa rátajú na konci noci)">
              Body: <strong>{myScore}</strong>
            </div>
            <div className="meter-chip">
              Akcie:{' '}
              <strong>
                {view.turnState.cardActions}/{view.config.cardActionsPerTurn}
              </strong>
            </div>
            <div
              className={`meter-chip ${myHand.length > view.config.handLimit ? 'meter-warn' : ''}`}
              title={
                excessHandCount > 0
                  ? `Počas ťahu môžeš držať nad limit – pri ukončení ťahu odhodíš ${excessHandCount}`
                  : `Limit ruky na konci ťahu je ${view.config.handLimit} kariet`
              }
            >
              Ruka: <strong>{myHand.length}/{view.config.handLimit}</strong>
            </div>
          </div>

          <div className="hud-actions">
            {isDiscarding ? (
              <>
                <button
                  type="button"
                  className="btn btn-secondary hud-discard-cancel"
                  disabled={discardSubmitting}
                  onClick={cancelDiscard}
                  title="Zrušiť odhadzovanie a vrátiť sa k akciám v tomto ťahu"
                >
                  ← Späť
                </button>
                <button
                  type="button"
                  className="btn btn-danger"
                  disabled={
                    discardSubmitting ||
                    (!discardMinimized && discardSelectedIds.length !== excessHandCount)
                  }
                  title={
                    discardSelectedIds.length === excessHandCount
                      ? 'Potvrdiť odhodenie vybraných kariet'
                      : 'Otvorí výber prebytočných kariet na odhodenie'
                  }
                  onClick={() => {
                    if (discardSelectedIds.length === excessHandCount) {
                      confirmDiscardExcess();
                    } else {
                      sound.playClick();
                      setDiscardMinimized(false);
                    }
                  }}
                >
                  {discardSelectedIds.length === excessHandCount
                    ? `✓ Odhoď (${discardSelectedIds.length}/${excessHandCount})`
                    : `Odhoď karty (${discardSelectedIds.length}/${excessHandCount})`}
                </button>
              </>
            ) : (
              <button
                type="button"
                className="btn btn-primary"
                disabled={!isMyTurn || view.phase !== 'main'}
                title={
                  excessHandCount > 0
                    ? `Ukončí ťah a otvorí výber ${excessHandCount} kariet na odhodenie do limitu ${view.config.handLimit}`
                    : 'Ukončí tvoj ťah a posunie hru ďalšiemu hráčovi'
                }
                onClick={() => dispatch({ type: 'END_TURN' })}
              >
                {excessHandCount > 0
                  ? `Ukončiť (−${excessHandCount})`
                  : 'Ukončiť ťah →'}
              </button>
            )}
          </div>
        </div>

        <div className="hud-zones">
          {/* Tvoj stôl */}
          {(() => {
            const tableDropReady =
              canPlayHandCard &&
              ((selectedHandCardId !== null && !isPickingStealGive) || dragState !== null);
            const tableDropHover = dragState?.hoverTarget?.kind === 'table';
            const tableClickable = canPlayHandCard && selectedHandCardId !== null && !isPickingStealGive;
            return (
              <div
                ref={zoneTableRef}
                role={tableClickable ? 'button' : undefined}
                tabIndex={tableClickable ? 0 : undefined}
                aria-label={tableClickable ? 'Vyložiť vybranú kartu na stôl' : undefined}
                className={`zone-table ${tableDropReady ? 'zone-table-drop-ready' : ''} ${
                  tableDropHover ? 'zone-table-drop-hover' : ''
                }`}
                onClick={tableClickable ? handleTableZoneClick : undefined}
                onKeyDown={
                  tableClickable
                    ? (e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          handleTableZoneClick();
                        }
                      }
                    : undefined
                }
              >
                <div className="mobile-me-stats">
                  <span className="me-stat-pill" title={`Tvoja Sanity: ${me.sanity}/7`}>
                    🕯 <strong>{me.sanity}</strong>
                  </span>
                  <span className="me-stat-pill" title="Body na stole">
                    <strong>{myScore}</strong>b
                  </span>
                  <span className="me-stat-pill" title="Kartové akcie">
                    ⚡<strong>{view.turnState.cardActions}/{view.config.cardActionsPerTurn}</strong>
                  </span>
                  <span
                    className={`me-stat-pill ${myHand.length > view.config.handLimit ? 'me-stat-warn' : ''}`}
                    title="Karty v ruke / limit"
                  >
                    🃏<strong>{myHand.length}/{view.config.handLimit}</strong>
                  </span>
                </div>
                <div className="zone-label zone-table-label">
                  <span className="mobile-me-role" title={`Tvoja rola: ${me.name}`}>
                    <PortraitIcon id={me.portrait} alive={me.alive} size={15} />
                    <span className="mobile-me-role-name">{me.name}</span>
                  </span>
                  <span>STÔL ({me.table.length})</span>
                </div>
                <div className="cards-strip">
                  {me.table.length === 0 ? (
                    <div className="zone-empty">{tableDropReady ? 'Vyložiť sem' : '—'}</div>
                  ) : (
                    me.table.map((c) => <CardView key={c.id} card={c} compact disabled />)
                  )}
                </div>
              </div>
            );
          })()}

          {/* Tvoja ruka */}
          <div className={`zone-hand ${isPickingStealGive ? 'zone-hand-swap-pick' : ''}`}>
            <div className="zone-label">RUKA ({myHand.length})</div>
            <div
              ref={handStripRef}
              className={`cards-strip hand-strip ${dragState ? 'hand-strip-dragging' : ''}`}
              data-hand-bucket={
                myHand.length >= 9
                  ? '9'
                  : myHand.length >= 8
                    ? '8'
                    : myHand.length >= 7
                      ? '7'
                      : myHand.length >= 6
                        ? '6'
                        : '5'
              }
            >
              {myHand.length === 0 ? (
                <div className="zone-empty">Prázdna ruka</div>
              ) : (
                myHand.map((c) => {
                  const selected =
                    (isDiscarding && discardSelectedIds.includes(c.id)) ||
                    (mode.kind === 'craft' && mode.selectedIds.includes(c.id)) ||
                    (mode.kind === 'selectedCard' && mode.cardId === c.id) ||
                    (mode.kind === 'confirmRotation' && mode.cardId === c.id) ||
                    (mode.kind === 'targetSteal' && mode.cardId === c.id) ||
                    (mode.kind === 'targetSpy' && mode.cardId === c.id);

                  const disabled =
                    !isMyTurn ||
                    view.phase === 'draw' ||
                    (mode.kind === 'craft' && !isCraftableCard(c)) ||
                    (isPickingStealGive && c.id === mode.cardId) ||
                    (isDiscarding &&
                      (discardSubmitting ||
                        (excessHandCount > 1 &&
                          !discardSelectedIds.includes(c.id) &&
                          discardSelectedIds.length >= excessHandCount)));

                  const extraClasses = [
                    canPlayHandCard && !isPickingStealGive ? 'card-draggable' : '',
                    dragState?.card.id === c.id ? 'card-dragging-source' : '',
                  ]
                    .filter(Boolean)
                    .join(' ');

                  const cardBadge =
                    isPickingStealGive && c.id === mode.cardId
                      ? 'STEAL'
                      : isDiscarding && discardSelectedIds.includes(c.id)
                        ? 'ODHODIŤ'
                        : undefined;

                  return (
                    <CardView
                      key={c.id}
                      card={c}
                      selected={selected}
                      highlight={
                        isDiscarding ||
                        (mode.kind === 'craft' && isCraftableCard(c)) ||
                        (isPickingStealGive && c.id !== mode.cardId)
                      }
                      disabled={disabled}
                      extraClassName={extraClasses}
                      badge={cardBadge}
                      onClick={() => handleHandCardClick(c)}
                      onPointerDown={(e) => handleHandCardPointerDown(e, c)}
                    />
                  );
                })
              )}
            </div>
          </div>

          {/* Tvoje predmety */}
          <div className="zone-items">
            <div className="zone-label">PREDMETY ({me.items.length})</div>
            <div className="items-strip">
              {me.items.length === 0 ? (
                <div className="zone-empty">—</div>
              ) : (
                me.items.map((it) => (
                  <ItemBadge
                    key={it.id}
                    type={it.type}
                    size="md"
                    clickable={isMyTurn && view.phase === 'main' && ITEM_ACTIVE[it.type]}
                    onClick={() => handleItemClick(it.id, it.type)}
                  />
                ))
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Modály & Overlays */}
      {isDiscarding && !discardMinimized && excessHandCount > 0 && (
        <DiscardExcessModal
          hand={myHand}
          handLimit={view.config.handLimit}
          selectedIds={discardSelectedIds}
          submitting={discardSubmitting}
          onToggleCard={toggleDiscardCard}
          onConfirm={confirmDiscardExcess}
          onCancel={cancelDiscard}
          onMinimize={() => {
            sound.playClick();
            setDiscardMinimized(true);
          }}
        />
      )}

      {showGameMenu && (
        <div
          className="modal-backdrop game-menu-backdrop"
          onClick={() => setShowGameMenu(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Menu hry"
        >
          <div className="modal-box comic-box game-menu-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header game-menu-header">
              <div className="game-menu-title-group">
                <h2>MENU HRY</h2>
                <span className="game-menu-ver">v{APP_VERSION}</span>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => {
                  sound.playClick();
                  setShowGameMenu(false);
                }}
                aria-label="Zavrieť menu"
              >
                ✕
              </button>
            </div>

            <div className="game-menu-audio">
              <div className="game-menu-audio-toggles">
                <button
                  type="button"
                  className={`btn btn-sm ${settings.muted ? 'btn-danger' : 'btn-safe'}`}
                  onClick={() => {
                    sound.unlock();
                    onToggleMute();
                  }}
                >
                  {settings.muted ? '🔇 Zvuk: Stíšené' : '🔊 Zvuk: Zapnutý'}
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${!settings.musicEnabled || settings.muted ? 'btn-secondary' : 'btn-primary'}`}
                  onClick={() => {
                    sound.unlock();
                    sound.playClick();
                    onToggleMusic();
                  }}
                >
                  {settings.musicEnabled ? '🎵 Hudba: Zapnutá' : '🎶 Hudba: Vypnutá'}
                </button>
              </div>
              <label className="game-menu-slider">
                <span>Hudba a dážď: {Math.round(settings.ambientVolume * 100)} %</span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  disabled={settings.muted}
                  value={settings.ambientVolume}
                  onChange={(e) => {
                    sound.unlock();
                    onChangeAmbientVolume(Number(e.target.value));
                  }}
                />
              </label>
            </div>

            <div className="game-menu-grid">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  sound.playClick();
                  setShowGameMenu(false);
                  setHasUnreadIntel(false);
                  setShowNotebook(true);
                }}
              >
                📓 Detektívny zápisník
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  sound.playClick();
                  setShowGameMenu(false);
                  setShowLogModal(true);
                }}
              >
                📜 Záznam noci
              </button>
              <button
                type="button"
                className="btn btn-safe"
                onClick={() => {
                  sound.playClick();
                  setShowGameMenu(false);
                  onOpenTutorial();
                }}
              >
                🎓 Tutoriál
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  sound.playClick();
                  setShowGameMenu(false);
                  onOpenRules();
                }}
              >
                ? Pravidlá hry
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  sound.playClick();
                  setShowGameMenu(false);
                  onOpenSettings();
                }}
              >
                ⚙ Nastavenia
              </button>
              {fullscreenSupported && onToggleFullscreen && (
                <button
                  type="button"
                  className={`btn ${isFullscreen ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => {
                    sound.unlock();
                    sound.playClick();
                    onToggleFullscreen();
                  }}
                >
                  {isFullscreen ? '🗗 Okno (Fullscreen vyp.)' : '⛶ Celá obrazovka'}
                </button>
              )}
            </div>

            <div className="game-menu-footer">
              <button
                type="button"
                className="btn btn-danger game-menu-leave"
                onClick={() => {
                  sound.playClick();
                  setShowGameMenu(false);
                  onMenu();
                }}
              >
                🚪 {multiplayer ? 'Opustiť miestnosť' : 'Odísť do hlavného menu'}
              </button>
            </div>
          </div>
        </div>
      )}

      {showNotebook && (
        <NotebookModal
          knowledge={view.knowledge}
          activity={view.activity}
          players={view.players}
          round={view.round}
          onClose={() => setShowNotebook(false)}
        />
      )}

      {showLogModal && (
        <LogModal
          log={view.log}
          round={view.round}
          onClose={() => setShowLogModal(false)}
        />
      )}

      {inspectedItem && (
        <ItemDetailModal
          item={inspectedItem}
          canStartCraft={
            isMyTurn &&
            view.phase === 'main' &&
            !view.turnState.crafted &&
            craftableItems.has(inspectedItem)
          }
          onStartCraft={() => {
            sound.playClick();
            const autoIds = findDefaultCraftIds(
              myHand,
              inspectedItem,
              view.config.maxUniversalsPerCombo,
            );
            setInspectedItem(null);
            setMode({ kind: 'craft', selectedIds: autoIds });
          }}
          onClose={() => setInspectedItem(null)}
        />
      )}

      {mode.kind === 'keyChoice' && (
        <KeyChoiceModal
          onChoose={(lock) => dispatch({ type: 'USE_KEY', itemId: mode.itemId, lock })}
          onCancel={() => setMode({ kind: 'none' })}
        />
      )}

      {mode.kind === 'axeChoice' && (
        <AxeChoiceModal
          axeLevel={axeLevel}
          affectedCount={axeAffectedCount}
          barricadeHolders={barricadeHolders}
          onEqualize={() =>
            dispatch({ type: 'USE_AXE', itemId: mode.itemId, mode: 'equalize' })
          }
          onBreakBarricade={() => {
            sound.playClick();
            setMode({ kind: 'targetAxeBarricade', itemId: mode.itemId });
          }}
          onCancel={() => {
            sound.playClick();
            setMode({ kind: 'none' });
          }}
        />
      )}

      {spyPopup && (
        <div className="modal-backdrop" onClick={() => setSpyPopup(null)}>
          <div className="modal-box comic-box" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>🔍 TAJNÁ RUKA: {spyPopup.targetName}</h2>
              <button type="button" className="btn btn-ghost" onClick={() => setSpyPopup(null)}>
                ✕
              </button>
            </div>
            <p className="muted">Snímka bola uložená do tvojho Detektívneho zápisníka.</p>
            <div className="cards-strip" style={{ justifyContent: 'center', padding: '14px 0' }}>
              {spyPopup.cards.length === 0 ? (
                <span className="muted">Súper má prázdnu ruku.</span>
              ) : (
                spyPopup.cards.map((c) => <CardView key={c.id} card={c} disabled />)
              )}
            </div>
            <button
              type="button"
              className="btn btn-primary"
              style={{ width: '100%' }}
              onClick={() => setSpyPopup(null)}
            >
              Zapamätať si
            </button>
          </div>
        </div>
      )}

      {showPeekOverlay && view.roundResult && (
        <PeekOverlay
          result={view.roundResult}
          players={view.players}
          viewerId={myId}
          maxSanity={view.config.maxSanity}
          isGameOver={view.phase === 'gameOver'}
          disableJumpscare={settings.disableJumpscare}
          continueLabel={
            multiplayer && view.phase === 'roundEnd'
              ? mpIAmReady
                ? `✓ Čakám na ostatných (${mpReadyCount}/${Math.max(1, mpOnlineHumans.length)})...`
                : `Pripravený na Noc ${view.roundResult.round + 1} (${mpReadyCount}/${Math.max(1, mpOnlineHumans.length)})`
              : undefined
          }
          continueDisabled={Boolean(multiplayer && view.phase === 'roundEnd' && mpIAmReady)}
          secondaryAction={
            multiplayer && multiplayer.role === 'host' && view.phase === 'roundEnd'
              ? {
                  label: `Spustiť Noc ${view.roundResult.round + 1} hneď`,
                  onClick: () => multiplayer.onRoundReady(view.roundResult!.round, true),
                }
              : undefined
          }
          onContinue={() => {
            if (view.phase === 'gameOver') {
              setPeekAckRound(view.roundResult!.round);
            } else if (multiplayer) {
              multiplayer.onRoundReady(view.roundResult!.round, false);
            } else {
              dispatch({ type: 'NEXT_ROUND' });
            }
          }}
        />
      )}

      {showGameOver && (
        <GameOverModal
          winnerId={view.winner}
          viewerId={myId}
          players={view.players}
          rounds={view.round}
          canPlayAgain={!multiplayer || multiplayer.role === 'host'}
          playAgainLabel={multiplayer ? 'Hrať znova (všetci)' : 'Hrať znova'}
          menuLabel={multiplayer ? 'Opustiť miestnosť' : 'Hlavné menu'}
          onPlayAgain={onPlayAgain}
          onBackToLobby={
            multiplayer?.role === 'host' ? multiplayer.onReturnToLobby : undefined
          }
          onMenu={onMenu}
        />
      )}

      {dragState &&
        createPortal(
          <div
            className="drag-card-ghost"
            aria-hidden="true"
            style={{
              left: dragState.x - dragState.offsetX,
              top: dragState.y - dragState.offsetY,
              width: dragState.width,
              height: dragState.height,
            }}
          >
            <CardView card={dragState.card} />
          </div>,
          document.body,
        )}
    </div>
  );
};
