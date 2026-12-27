import React, { useEffect, useState } from 'react';
import { sound } from '../audio/sound';
import {
  ALL_ITEMS,
  ITEM_DESC,
  ITEM_NAME,
  ITEM_RECIPE,
  SPECIAL_POINTS,
} from '../engine/cards';
import type { Card, DoorKnowledge } from '../engine/types';
import {
  CandleIcon,
  CardBackArt,
  DoorIcon,
  MonsterThumb,
} from './art';
import { CardView } from './CardView';
import { ItemBadge } from './ItemBadge';

interface TutorialModalProps {
  onClose: () => void;
  onStartGame?: () => void;
}

interface TutorialStep {
  id: string;
  tag: string;
  title: string;
  summary: string;
}

const STEPS: TutorialStep[] = [
  {
    id: 'night-peek',
    tag: '1 / 6 • ZÁKLAD',
    title: 'Nočný balíček & Nakukovanie',
    summary:
      'Začínaš so 7 Sanity. Keď sa minie ťahací balíček noci, hráč s najnižšími bodmi na stole musí vykuknúť z okna.',
  },
  {
    id: 'hand-limit',
    tag: '2 / 6 • RUKA & ŤAH',
    title: 'Limit ruky (6) & Odhodenie',
    summary:
      'Počas ťahu môžeš držať aj viac ako 6 kariet. Pri ukončení ťahu však prebytočné karty odhodíš späť na 6.',
  },
  {
    id: 'key-lock',
    tag: '3 / 6 • DVERE',
    title: 'Kľúč, Topánka & Pretrvávanie zámku',
    summary:
      'Dvere sú zamknuté na začiatku 1. noci a stav pretrváva medzi nocami – okrem úspešného vykopnutia Topánkou, po ktorom sa pre ďalšiu noc znova zamknú!',
  },
  {
    id: 'crafting',
    tag: '4 / 6 • PREDMETY',
    title: 'Výroba predmetov z ruky',
    summary:
      'Raz za ťah (mimo 2 kartových akcií) môžeš odhodiť 4 karty výhradne z tajnej ruky a vziať si voľný predmet z plochy.',
  },
  {
    id: 'spy-steal',
    tag: '5 / 6 • ŠPECIÁLY',
    title: 'Spy (2 b.), Steal Blind & Rotation',
    summary:
      'Špeciálne karty nemajú nikdy 0 bodov! Zahraj ich efekt (odhodia sa), alebo ich vylož na stôl pre isté body.',
  },
  {
    id: 'tie-break',
    tag: '6 / 6 • REMÍZA',
    title: 'Remíza na dne = Plné poškodenie',
    summary:
      'Do vyhodnotenia noci sa rátajú len karty na stole. Ak viacerí remizujú na najnižšom skóre, trest dostane každý naplno!',
  },
];

const DEMO_CARDS: Record<string, Card> = {
  blue3: { id: 'tut-b3', kind: 'number', color: 'blue', value: 3 },
  blue4: { id: 'tut-b4', kind: 'number', color: 'blue', value: 4 },
  blue1: { id: 'tut-b1', kind: 'number', color: 'blue', value: 1 },
  uni: { id: 'tut-uni', kind: 'universal' },
  spy: { id: 'tut-spy', kind: 'spy' },
  steal: { id: 'tut-steal', kind: 'steal' },
  rot: { id: 'tut-rot', kind: 'rotation' },
};

export const TutorialModal: React.FC<TutorialModalProps> = ({ onClose, onStartGame }) => {
  const [stepIndex, setStepIndex] = useState(0);
  const [previewDoor, setPreviewDoor] = useState<DoorKnowledge>('locked');
  const [previewBlindOpen, setPreviewBlindOpen] = useState(false);

  const step = STEPS[stepIndex];
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === STEPS.length - 1;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowRight' && stepIndex < STEPS.length - 1) {
        sound.playClick();
        setStepIndex((i) => i + 1);
      } else if (e.key === 'ArrowLeft' && stepIndex > 0) {
        sound.playClick();
        setStepIndex((i) => i - 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [stepIndex, onClose]);

  const goTo = (idx: number) => {
    sound.playClick();
    setStepIndex(idx);
  };

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="Tutoriál hry">
      <div className="modal-box comic-box modal-wide tutorial-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header tutorial-header">
          <div className="tutorial-title-wrap">
            <span className="tutorial-step-tag">{step.tag}</span>
            <h2>{step.title}</h2>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => {
              sound.playClick();
              onClose();
            }}
            aria-label="Zavrieť tutoriál"
          >
            ✕
          </button>
        </div>

        {/* Klikateľná navigácia krokov */}
        <div className="tutorial-progress" role="tablist" aria-label="Kroky tutoriálu">
          {STEPS.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              role="tab"
              aria-selected={idx === stepIndex}
              className={`tutorial-dot ${idx === stepIndex ? 'active' : idx < stepIndex ? 'visited' : ''}`}
              onClick={() => goTo(idx)}
              title={s.title}
            >
              <span>{idx + 1}</span>
            </button>
          ))}
        </div>

        <p className="tutorial-summary">{step.summary}</p>

        {/* Obsah aktuálneho kroku */}
        <div className="tutorial-stage">
          {step.id === 'night-peek' && (
            <div className="tut-split">
              <div className="tut-card-box">
                <div className="tut-visual-row">
                  <div className="tut-deck-mini">
                    <CardBackArt className="tut-deck-svg" />
                    <span className="tut-deck-zero">0</span>
                  </div>
                  <div className="tut-vs-arrow">→</div>
                  <button
                    type="button"
                    className={`tut-blind-demo ${previewBlindOpen ? 'open' : ''}`}
                    onClick={() => {
                      sound.playClick();
                      setPreviewBlindOpen((v) => !v);
                    }}
                    title="Klikni pre ukážku Sneak Peeku"
                  >
                    {previewBlindOpen ? (
                      <div className="tut-blind-revealed">
                        <MonsterThumb size={36} />
                        <span>PRÍŠERA (−4)</span>
                      </div>
                    ) : (
                      <div className="tut-blind-closed">
                        <span>👁 Klikni pre</span>
                        <strong>Sneak Peek (−1)</strong>
                      </div>
                    )}
                  </button>
                </div>
                <ul className="tut-bullets">
                  <li>
                    <strong>Dobratie na začiatku ťahu:</strong> vezmi 1 kartu z{' '}
                    <strong>otvorenej ponuky (3 karty)</strong> alebo potiahni naslepo z{' '}
                    <strong>Nočného balíčka</strong>.
                  </li>
                  <li>
                    <strong>Sneak Peek (−1 Sanity, 1×/ťah):</strong> klikni na roletu v strede stola a
                    tajne zisti, či je vonku Príšera alebo prázdna ulica (zakázané pri Sanity 1).
                  </li>
                  <li>
                    <strong>Koniec noci (Balíček = 0):</strong> k oknu ide hráč s najnižším súčtom na
                    stole. Prázdno = <strong>−1 Sanity</strong>, Príšera = <strong>−4 Sanity</strong>.
                  </li>
                </ul>
              </div>
            </div>
          )}

          {step.id === 'hand-limit' && (
            <div className="tut-split">
              <div className="tut-card-box">
                <div className="tut-hand-demo">
                  <div className="tut-meter-group">
                    <span className="tut-pill">⚡ Kartové akcie: 2 / ťah</span>
                    <span className="tut-pill tut-pill-warn">🃏 Ruka: 8 / 6 → Odhoď 2</span>
                  </div>
                  <div className="tut-cards-row">
                    <CardView card={DEMO_CARDS.blue3} compact disabled />
                    <CardView card={DEMO_CARDS.blue4} compact disabled />
                    <CardView card={DEMO_CARDS.uni} compact disabled />
                    <CardView card={DEMO_CARDS.spy} compact disabled />
                    <CardView card={DEMO_CARDS.blue1} compact selected badge="ODHODIŤ" />
                  </div>
                </div>
                <ul className="tut-bullets">
                  <li>
                    <strong>Voľnosť počas ťahu:</strong> aj keď máš v ruke 7–9 kariet, môžeš najprv
                    vyrobiť predmet alebo zahrať až <strong>2 kartové akcie</strong>.
                  </li>
                  <li>
                    <strong>Odhodenie pri ukončení ťahu:</strong> ak máš po kliknutí na{' '}
                    <strong>Ukončiť ťah</strong> stále viac ako <strong>6 kariet</strong>, vyberieš
                    prebytočné karty na odhodenie.
                  </li>
                  <li>
                    <strong>Prechod do ďalšej noci:</strong> karty vyložené na stole sa po noci
                    zmažú, ale <strong>karty v ruke ti zostávajú</strong> (+2 nové na štarte ďalšej
                    noci).
                  </li>
                </ul>
              </div>
            </div>
          )}

          {step.id === 'key-lock' && (
            <div className="tut-split">
              <div className="tut-card-box">
                <div className="tut-door-demo">
                  <button
                    type="button"
                    className={`tut-door-toggle door-${previewDoor}`}
                    onClick={() => {
                      sound.playLock();
                      setPreviewDoor((d) => (d === 'locked' ? 'unlocked' : 'locked'));
                    }}
                  >
                    <DoorIcon state={previewDoor} size={38} />
                    <div>
                      <div className="tut-door-title">
                        {previewDoor === 'locked' ? '🔒 ZAMKNUTÉ' : '🔓 ODOMKNUTÉ'}
                      </div>
                      <small>Klikni pre otestovanie Kľúča</small>
                    </div>
                  </button>
                  <div className="tut-item-pair">
                    <ItemBadge type="key" size="sm" />
                    <span>+</span>
                    <ItemBadge type="boot" size="sm" />
                  </div>
                </div>
                <ul className="tut-bullets">
                  <li>
                    <strong>Začiatok hry:</strong> v <strong>1. noci</strong> sú dvere vždy{' '}
                    <strong>zamknuté</strong>.
                  </li>
                  <li>
                    <strong>Stav dverí pretrváva:</strong> po bežnom konci noci (Peek) zostávajú
                    dvere tak, ako ich nastavil Kľúč. Po úspešnom vykopnutí Topánkou (Kick Out) sa
                    však pre ďalšiu noc <strong>automaticky znova zamknú</strong> a všetci o tom
                    vedia.
                  </li>
                  <li>
                    <strong>Tajné ovládanie & Topánka:</strong> Kľúčom tajne nastavíš stav (ostatní
                    vidia len použitie Kľúča). <strong>Topánka</strong> vykopne súpera (−2 Prázdno /
                    −4 Príšera) len pri odomknutých dverách — pri zamknutých sa zničí!
                  </li>
                </ul>
              </div>
            </div>
          )}

          {step.id === 'crafting' && (
            <div className="tut-split">
              <div className="tut-card-box">
                <div className="tut-craft-formula">
                  <div className="tut-cards-row">
                    <CardView card={DEMO_CARDS.blue3} compact disabled />
                    <CardView card={DEMO_CARDS.blue4} compact disabled />
                    <CardView card={DEMO_CARDS.blue1} compact disabled />
                    <CardView card={DEMO_CARDS.uni} compact highlight badge="ŽOLÍK" />
                  </div>
                  <span className="tut-vs-arrow">→</span>
                  <ItemBadge type="flashlight" />
                </div>
                <div className="tut-items-mini-grid">
                  {ALL_ITEMS.map((t) => (
                    <div key={t} className="tut-item-line">
                      <ItemBadge type={t} size="sm" />
                      <div>
                        <strong>{ITEM_NAME[t]}</strong>{' '}
                        <span className="tut-recipe">({ITEM_RECIPE[t]})</span>
                        <div className="tut-item-desc">{ITEM_DESC[t]}</div>
                      </div>
                    </div>
                  ))}
                </div>
                <p className="tut-note">
                  <strong>Pozor:</strong> vyrábať sa dá <strong>len zo 4 kariet v tajnej ruke</strong>{' '}
                  (max 2 žolíky Universal). Karty na stole ani Spy/Steal/Rotation sa nedajú použiť.
                </p>
              </div>
            </div>
          )}

          {step.id === 'spy-steal' && (
            <div className="tut-split">
              <div className="tut-card-box">
                <div className="tut-specials-grid">
                  <div className="tut-special-card">
                    <CardView card={DEMO_CARDS.spy} compact disabled />
                    <div>
                      <strong>Spy ({SPECIAL_POINTS.spy} b.)</strong>
                      <p>
                        Zahraj efekt (odhodí sa): <strong>tajne si pozrieš celú ruku súpera</strong>{' '}
                        (uloží sa do Zápisníka). Alebo vylož na stôl pre <strong>+2 body</strong>.
                      </p>
                    </div>
                  </div>
                  <div className="tut-special-card">
                    <CardView card={DEMO_CARDS.steal} compact disabled />
                    <div>
                      <strong>Steal Blind ({SPECIAL_POINTS.steal} b.)</strong>
                      <p>
                        Zahraj efekt (odhodí sa): <strong>vymeníš 1 vybranú kartu zo svojej ruky za 1 náhodnú kartu z ruky</strong>{' '}
                        súpera (karty na stole sú chránené; potrebuješ aspoň 1 ďalšiu kartu v ruke). Alebo vylož pre <strong>+4 body</strong>.
                      </p>
                    </div>
                  </div>
                  <div className="tut-special-card">
                    <CardView card={DEMO_CARDS.rot} compact disabled />
                    <div>
                      <strong>Rotation ({SPECIAL_POINTS.rotation} b.)</strong>
                      <p>
                        Zahraj efekt (odhodí sa): zamieša kartu za oknom a zneplatní všetky doterajšie
                        Sneak Peeky. Alebo vylož pre <strong>+4 body</strong>.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {step.id === 'tie-break' && (
            <div className="tut-split">
              <div className="tut-card-box">
                <div className="tut-tie-board">
                  <div className="tut-tie-row tut-tie-hit">
                    <span>Detektív A</span>
                    <span>Stôl: 4 b.</span>
                    <span className="txt-danger">
                      <CandleIcon lit={false} size={12} /> −4 Sanity (plný trest!)
                    </span>
                  </div>
                  <div className="tut-tie-row tut-tie-hit">
                    <span>Detektív B</span>
                    <span>Stôl: 4 b.</span>
                    <span className="txt-danger">
                      <CandleIcon lit={false} size={12} /> −4 Sanity (plný trest!)
                    </span>
                  </div>
                  <div className="tut-tie-row tut-tie-safe">
                    <span>Detektív C</span>
                    <span>Stôl: 9 b.</span>
                    <span className="txt-safe">✓ Bezpečný</span>
                  </div>
                </div>
                <ul className="tut-bullets">
                  <li>
                    <strong>Počítajú sa len karty na stole:</strong> body, ktoré si necháš v tajnej
                    ruke, sa pri Peeku nepočítajú (stôl prázdny = 0 b.).
                  </li>
                  <li>
                    <strong>Remíza na najnižšom skóre:</strong> k oknu idú{' '}
                    <strong>všetci remizujúci naraz</strong> (okrem hráčov s{' '}
                    <strong>Barikádou</strong>).
                  </li>
                  <li>
                    <strong>Žiadne delenie poškodenia:</strong> každý remizujúci hráč utŕži{' '}
                    <strong>plný trest</strong> (−1 pri prázdnej ulici, −4 pri Príšere), pokiaľ
                    ho neochráni vlastná Baterka.
                  </li>
                </ul>
              </div>
            </div>
          )}
        </div>

        <div className="tutorial-footer">
          <button
            type="button"
            className="btn btn-secondary"
            disabled={isFirst}
            onClick={() => goTo(stepIndex - 1)}
          >
            ← Predchádzajúci
          </button>

          <div className="tutorial-footer-right">
            {!isLast ? (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => goTo(stepIndex + 1)}
              >
                Ďalej →
              </button>
            ) : (
              <>
                {onStartGame && (
                  <button
                    type="button"
                    className="btn btn-safe"
                    onClick={() => {
                      sound.playClick();
                      onClose();
                      onStartGame();
                    }}
                  >
                    ▶ Spustiť hru
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => {
                    sound.playClick();
                    onClose();
                  }}
                >
                  ✓ Rozumiem, zavrieť
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
