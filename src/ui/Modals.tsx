import React from 'react';
import {
  cardLabel,
  ITEM_DESC,
  ITEM_NAME,
  ITEM_RECIPE,
  SPECIAL_DESC,
  SPECIAL_NAME,
  SPECIAL_POINTS,
  sumPoints,
  WINDOW_NAME,
} from '../engine/cards';
import type {
  Card,
  ItemType,
  Knowledge,
  LogEntry,
  RoundActivity,
  SpecialKind,
} from '../engine/types';
import type { PublicPlayerView } from '../engine/view';
import { DoorIcon, ItemIcon, MonsterThumb, PortraitIcon } from './art';
import { CardView } from './CardView';
import { ItemBadge } from './ItemBadge';
import type { BotSpeed, UserSettings } from './settings';
import { ITEM_ACTIVE } from '../engine/cards';

export const RulesModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const items: ItemType[] = ['flashlight', 'key', 'boot', 'axe', 'barricade'];
  const specials: SpecialKind[] = ['rotation', 'steal', 'spy', 'universal'];

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-box comic-box modal-wide" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>PRAVIDLÁ – DON'T PEEK</h2>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            ✕ Zavrieť
          </button>
        </div>

        <div className="rules-body">
          <section>
            <h3>Cieľ hry</h3>
            <p>
              Každý začína so <strong>7 Sanity</strong>. Kto klesne na <strong>0</strong>, definitívne vypadáva.
              Vyhráva posledný preživší.
            </p>
          </section>

          <section>
            <h3>Priebeh ťahu</h3>
            <ul>
              <li>
                <strong>Dobratie (1 karta):</strong> na začiatku ťahu si vyberieš buď{' '}
                <strong>1 z 3 viditeľných kariet v otvorenej ponuke (Market)</strong> – hneď sa na
                jej miesto doplní nová z balíčka – alebo zariskuješ a potiahneš{' '}
                <strong>1 kartu naslepo z ťahacieho balíčka</strong>.
              </li>
              <li>
                Môžeš vykonať <strong>max 2 kartové akcie</strong>: vyložiť ľubovoľnú kartu z ruky na svoj stôl (chráni jej body pred výmenou cez Steal Blind) alebo zahrať efekt špeciálnej karty (odhodí sa).
              </li>
              <li>
                <strong>Sneak Peek (−1 Sanity, max 1×/ťah):</strong> klikni na roletu v strede stola – plynulo sa vytiahne, tajne odhalí čo je za oknom a po chvíli sa zas zatiahne. Zakázané pri Sanity 1.
              </li>
              <li>
                <strong>Vyrobiť predmet (max 1×/ťah):</strong> odhodíš{' '}
                <strong>4 karty výhradne z tajnej ruky</strong> (len bežné farebné karty 1–4 a max
                2 žolíky Universal; karty na stole ani špeciálne karty Rotation / Steal Blind / Spy
                sa do receptov nepočítajú) a vezmeš si voľný predmet zo spoločnej ponuky na ploche.
                Nepočíta sa do limitu 2 kariet.
              </li>
              <li>
                <strong>Limit ruky je 6 kariet:</strong> počas ťahu môžeš držať aj viac kariet a
                voľne hrať. Ak máš pri ukončení ťahu v ruke viac ako 6 kariet, vyberieš prebytočné
                karty a pošleš ich na odhadzovací balíček.
              </li>
            </ul>
          </section>

          <section>
            <h3>Koniec noci a tresty</h3>
            <ul>
              <li>
                <strong>Doťahaný balíček → Peek:</strong> ide hráč s najnižším súčtom bodov <strong>vyložených na stole</strong> (karty v ruke sa do vyhodnotenia nerátajú; žiadna karta nemá 0 bodov). Pri remíze na najnižšom skóre idú k oknu <strong>všetci remizujúci naraz</strong> a každý dostane <strong>plný trest</strong> (poškodenie sa nedelí). Prázdne okno = <strong>−1 Sanity</strong> (Baterka = 0), Príšera = <strong>−4 Sanity</strong>.
              </li>
              <li>
                <strong>Topánka (Kick Out):</strong> dvere sú na začiatku <strong>1. noci</strong> zamknuté a ich stav <strong>pretrváva medzi nocami</strong> – okrem úspešného vykopnutia, po ktorom sa pre ďalšiu noc <strong>automaticky znova zamknú</strong>. Topánka nefunguje, kým ich niekto Kľúčom neodomkne (nový stav po Kľúči zostáva tajný). Pri odomknutých dverách okamžite vyhodnotí okno na vykopnutom a noc končí bez Peeku (ruky nad 6 kariet sa skrátia do limitu). Prázdno = <strong>−2 Sanity</strong> (Baterka = 0), Príšera = <strong>−4 Sanity</strong>.
              </li>
              <li>
                <strong>Reset po noci:</strong> vyložené karty a predmety zanikajú a na ploche sa znova objaví všetkých 5 predmetov. <strong>Karty v ruke zostávajú</strong> (max 6) a na štarte novej noci každý dostane +2 karty. <strong>Stav dverí pretrváva</strong> z predchádzajúcej noci – výnimkou je úspešný <strong>Kick Out</strong>, po ktorom sa dvere pre ďalšiu noc automaticky znova zamknú.
              </li>
            </ul>
            <div className="rules-monster-preview">
              <MonsterThumb size={54} className="rules-monster-img" />
              <div>
                <strong>Karta Príšery za oknom (2× v balíčku okna)</strong>
                <p>
                  Ak pri <strong>Peeku</strong> alebo <strong>Kick Out</strong> odhalíš za roletou
                  Príšeru, cieľ okamžite stráca <strong>−4 Sanity</strong>. Baterka pred ňou nechráni!
                </p>
              </div>
            </div>
          </section>

          <section>
            <h3>Predmety (spoločná ponuka na ploche – po 1 ks na noc)</h3>
            <div className="rules-grid">
              {items.map((t) => (
                <div key={t} className="rules-item-card">
                  <ItemBadge type={t} size="sm" />
                  <div>
                    <strong>{ITEM_NAME[t]}</strong> <span className="muted">({ITEM_RECIPE[t]})</span>
                    <p>{ITEM_DESC[t]}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section>
            <h3>Špeciálne karty (2–5 bodov – žiadna nula!)</h3>
            <p className="muted" style={{ marginTop: 0, marginBottom: 8 }}>
              Vyber si: zahraj kartu pre jej silný efekt (odhodí sa), alebo ju vylož
              na stôl pre bezpečné body. Špeciálne karty Rotation, Steal Blind a Spy sa
              nedajú použiť v žiadnom recepte (ani ako čísla pre Kľúč); Universal funguje ako žolík
              len z tajnej ruky.
            </p>
            <div className="rules-grid">
              {specials.map((k) => (
                <div key={k} className="rules-item-card">
                  <CardView card={{ id: `rule-${k}`, kind: k }} compact disabled />
                  <div>
                    <strong>{SPECIAL_NAME[k]}</strong>{' '}
                    <span className="muted">({SPECIAL_POINTS[k]} b.)</span>
                    <p>{SPECIAL_DESC[k]}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};

export const SettingsModal: React.FC<{
  settings: UserSettings;
  onChange: (next: UserSettings) => void;
  onClose: () => void;
}> = ({ settings, onChange, onClose }) => {
  const speeds: { id: BotSpeed; label: string }[] = [
    { id: 'slow', label: 'Pomaly' },
    { id: 'normal', label: 'Normálne' },
    { id: 'fast', label: 'Rýchlo' },
  ];

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-box comic-box" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>NASTAVENIA</h2>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            ✕
          </button>
        </div>

        <div className="settings-list">
          <label className="setting-check">
            <input
              type="checkbox"
              checked={settings.muted}
              onChange={(e) => onChange({ ...settings, muted: e.target.checked })}
            />
            <span>Stíšiť všetok zvuk a hudbu (Mute)</span>
          </label>

          <label className="setting-check">
            <input
              type="checkbox"
              checked={settings.musicEnabled}
              onChange={(e) => onChange({ ...settings, musicEnabled: e.target.checked })}
            />
            <span>Atmosférická hudba a dážď na pozadí</span>
          </label>

          <label className="setting-row">
            <span>Hlasitosť hudby a dažďa ({Math.round(settings.ambientVolume * 100)} %)</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              disabled={!settings.musicEnabled}
              value={settings.ambientVolume}
              onChange={(e) => onChange({ ...settings, ambientVolume: Number(e.target.value) })}
            />
          </label>

          <label className="setting-row">
            <span>Hlasitosť efektov ({Math.round(settings.sfxVolume * 100)} %)</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.sfxVolume}
              onChange={(e) => onChange({ ...settings, sfxVolume: Number(e.target.value) })}
            />
          </label>

          <label className="setting-check">
            <input
              type="checkbox"
              checked={settings.disableJumpscare}
              onChange={(e) => onChange({ ...settings, disableJumpscare: e.target.checked })}
            />
            <span>Vypnúť jump-scare efekty pri Príšere (jemnejší zvuk a bez záblesku)</span>
          </label>

          <div className="setting-row">
            <span>Rýchlosť botov</span>
            <div className="btn-group">
              {speeds.map((sp) => (
                <button
                  key={sp.id}
                  type="button"
                  className={`btn ${settings.botSpeed === sp.id ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => onChange({ ...settings, botSpeed: sp.id })}
                >
                  {sp.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export const NotebookModal: React.FC<{
  knowledge: Knowledge;
  activity: RoundActivity;
  players: PublicPlayerView[];
  round: number;
  onClose: () => void;
}> = ({ knowledge, activity, players, round, onClose }) => (
  <div className="modal-backdrop" onClick={onClose}>
    <div className="modal-box comic-box" onClick={(e) => e.stopPropagation()}>
      <div className="modal-header">
        <h2>DETEKTÍVNY ZÁPISNÍK – NOC {round}</h2>
        <button type="button" className="btn btn-ghost" onClick={onClose}>
          ✕
        </button>
      </div>

      <div className="notebook-body">
        <div className="notebook-row">
          <span className="nb-label">Okno (tvoj Sneak Peek):</span>
          {knowledge.window ? (
            <span
              className={`nb-window-val ${
                knowledge.window.card === 'monster' ? 'txt-danger' : 'txt-safe'
              }`}
            >
              {knowledge.window.card === 'monster' && <MonsterThumb size={22} />}
              <strong>{WINDOW_NAME[knowledge.window.card]}</strong>
              {knowledge.window.stale && <em className="stale-badge"> ZASTARANÉ (Rotation)</em>}
            </span>
          ) : (
            <span className="muted">Zatiaľ si nenakukol.</span>
          )}
        </div>

        <div className="notebook-row">
          <span className="nb-label">Stav dverí:</span>
          <span className="nb-door">
            <DoorIcon state={knowledge.door} size={22} />
            <strong>
              {knowledge.door === 'unlocked'
                ? 'Odomknuté'
                : knowledge.door === 'locked'
                  ? 'Zamknuté'
                  : 'Neznáme (?)'}
            </strong>
          </span>
        </div>

        <div className="notebook-row">
          <span className="nb-label">Kto túto noc nakukol:</span>
          <span>
            {activity.sneakPeekers.length > 0
              ? activity.sneakPeekers.map((id) => players[id]?.name).join(', ')
              : 'Nikto'}
          </span>
        </div>

        <div className="notebook-row">
          <span className="nb-label">Kto použil Kľúč:</span>
          <span>
            {activity.keyUsers.length > 0
              ? activity.keyUsers.map((id) => players[id]?.name).join(', ')
              : 'Nikto'}
          </span>
        </div>

        <div className="notebook-section">
          <h4>Snímky rúk (Spy)</h4>
          {Object.keys(knowledge.spied).length === 0 ? (
            <p className="muted">Zatiaľ si nikoho nešpehoval.</p>
          ) : (
            Object.entries(knowledge.spied).map(([pid, snap]) => {
              const p = players[Number(pid)];
              if (!p) return null;
              return (
                <div key={pid} className="nb-spy-entry">
                  <strong>{p.name}</strong>{' '}
                  <span className="muted">
                    (Noc {snap.round}, ťah {snap.turn}):
                  </span>{' '}
                  {snap.cards.length > 0 ? snap.cards.map(cardLabel).join(', ') : 'prázdna ruka'}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  </div>
);

export const KeyChoiceModal: React.FC<{
  onChoose: (lock: boolean) => void;
  onCancel: () => void;
}> = ({ onChoose, onCancel }) => (
  <div className="modal-backdrop" onClick={onCancel}>
    <div className="modal-box comic-box modal-sm" onClick={(e) => e.stopPropagation()}>
      <div className="modal-header">
        <h2>POUŽIŤ KĽÚČ</h2>
      </div>
      <p className="muted">
        Len ty budeš vedieť, ako si dvere nastavil. Ostatní uvidia iba to, že si použil Kľúč.
      </p>
      <div className="key-choice-btns">
        <button type="button" className="btn btn-safe btn-lg" onClick={() => onChoose(false)}>
          🔓 Odomknúť dvere
        </button>
        <button type="button" className="btn btn-danger btn-lg" onClick={() => onChoose(true)}>
          🔒 Zamknúť dvere
        </button>
      </div>
      <button type="button" className="btn btn-ghost" style={{ marginTop: 12 }} onClick={onCancel}>
        Zrušiť
      </button>
    </div>
  </div>
);

export const AxeChoiceModal: React.FC<{
  axeLevel: number;
  affectedCount: number;
  barricadeHolders: PublicPlayerView[];
  onEqualize: () => void;
  onBreakBarricade: () => void;
  onCancel: () => void;
}> = ({ axeLevel, affectedCount, barricadeHolders, onEqualize, onBreakBarricade, onCancel }) => {
  const hasBarricadeTarget = barricadeHolders.length > 0;
  const holderNames = barricadeHolders.map((p) => p.name).join(', ');

  return (
    <div className="modal-backdrop" onClick={onCancel}>
      <div className="modal-box comic-box modal-sm axe-choice-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>🪓 POUŽIŤ SEKERU</h2>
        </div>
        <p className="muted">
          Vyber si <strong>presne jednu</strong> z týchto dvoch akcií. Sekera sa po použití spotrebuje.
        </p>
        <div className="axe-choice-btns">
          <button type="button" className="btn btn-danger axe-choice-btn" onClick={onEqualize}>
            <span className="axe-choice-title">⚖ Zrovnať Sanity</span>
            <span className="axe-choice-desc">
              {affectedCount > 0
                ? `Dorovná Sanity ${
                    affectedCount === 1 ? '1 súperovi' : `${affectedCount} súperom`
                  } na tvoju úroveň (${axeLevel}).`
                : `Nikto nemá vyššiu Sanity než ${axeLevel} (bez zmeny).`}
            </span>
          </button>

          <button
            type="button"
            className="btn btn-primary axe-choice-btn"
            disabled={!hasBarricadeTarget}
            title={
              hasBarricadeTarget
                ? `Vyber súpera a znič mu Barikádu (${holderNames})`
                : 'Nikto na stole nemá Barikádu'
            }
            onClick={onBreakBarricade}
          >
            <span className="axe-choice-title">🪵 Rozbiť Barikádu</span>
            <span className="axe-choice-desc">
              {hasBarricadeTarget
                ? `Vyber cieľového hráča (${holderNames}) a znič mu Barikádu do konca noci.`
                : 'Nikto na stole nemá Barikádu.'}
            </span>
          </button>
        </div>
        <button type="button" className="btn btn-ghost" style={{ marginTop: 12 }} onClick={onCancel}>
          Zrušiť
        </button>
      </div>
    </div>
  );
};

function discardCardsWord(n: number): string {
  if (n === 1) return 'kartu';
  if (n >= 2 && n <= 4) return 'karty';
  return 'kariet';
}

export const DiscardExcessModal: React.FC<{
  hand: Card[];
  handLimit: number;
  selectedIds: string[];
  submitting?: boolean;
  onToggleCard: (cardId: string) => void;
  onConfirm: () => void;
  onCancel?: () => void;
  onMinimize: () => void;
}> = ({
  hand,
  handLimit,
  selectedIds,
  submitting = false,
  onToggleCard,
  onConfirm,
  onCancel,
  onMinimize,
}) => {
  const requiredCount = Math.max(0, hand.length - handLimit);
  const selectedSet = new Set(selectedIds);
  const remainingToPick = Math.max(0, requiredCount - selectedIds.length);
  const isReady = selectedIds.length === requiredCount && requiredCount > 0 && !submitting;
  const keptCards = hand.filter((c) => !selectedSet.has(c.id));
  const discardedCards = hand.filter((c) => selectedSet.has(c.id));
  const keptPoints = sumPoints(keptCards);
  const discardedPoints = sumPoints(discardedCards);

  return (
    <div className="modal-backdrop discard-modal-backdrop" role="dialog" aria-modal="true" aria-label="Odhodenie prebytočných kariet">
      <div className="modal-box comic-box discard-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header discard-modal-header">
          <h2>🃏 ODHOĎ PREBYTOK</h2>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={submitting}
            onClick={onMinimize}
            title="Dočasne skryť okno a pozrieť sa na stôl"
          >
            👁 Pozrieť stôl
          </button>
        </div>

        <p className="discard-modal-lead">
          V ruke máš <strong>{hand.length}</strong> kariet (limit na konci ťahu je{' '}
          <strong>{handLimit}</strong>). Vyber presne{' '}
          <strong>
            {requiredCount} {discardCardsWord(requiredCount)}
          </strong>{' '}
          na odhadzovací balíček.
        </p>

        <div className="discard-stats-bar">
          <span
            className={`discard-stat-pill ${
              selectedIds.length === requiredCount ? 'discard-pill-ready' : 'discard-pill-warn'
            }`}
          >
            Vybrané: <strong>{selectedIds.length} / {requiredCount}</strong>
          </span>
          <span className="discard-stat-pill">
            Zostane v ruke: <strong>{keptCards.length} / {handLimit}</strong>
          </span>
          <span className="discard-stat-pill">
            Body v ruke: <strong>{keptPoints} b.</strong>
            {discardedPoints > 0 && <span className="txt-danger"> (−{discardedPoints})</span>}
          </span>
        </div>

        <div className="discard-cards-scroll">
          <div className="discard-cards-grid">
            {hand.map((card) => {
              const isSelected = selectedSet.has(card.id);
              const isLockedOut =
                requiredCount > 1 && !isSelected && selectedIds.length >= requiredCount;
              return (
                <div
                  key={card.id}
                  className={`discard-card-slot ${
                    isSelected ? 'discard-card-selected' : isLockedOut ? 'discard-card-dimmed' : ''
                  }`}
                >
                  <CardView
                    card={card}
                    selected={isSelected}
                    highlight={isSelected}
                    disabled={submitting || isLockedOut}
                    badge={isSelected ? 'ODHODIŤ' : undefined}
                    onClick={() => onToggleCard(card.id)}
                  />
                </div>
              );
            })}
          </div>
        </div>

        <div className="discard-modal-footer">
          {onCancel && (
            <button
              type="button"
              className="btn btn-secondary btn-lg"
              disabled={submitting}
              onClick={onCancel}
              title="Zrušiť odhadzovanie a vrátiť sa k akciám v tomto ťahu"
            >
              ← Späť na akcie
            </button>
          )}
          <button
            type="button"
            className={`btn btn-lg discard-confirm-btn ${isReady ? 'btn-danger' : 'btn-secondary'}`}
            disabled={!isReady}
            onClick={onConfirm}
          >
            {submitting
              ? 'Odosielam...'
              : remainingToPick > 0
                ? `Vyber ešte ${remainingToPick} ${discardCardsWord(remainingToPick)}`
                : `✓ Odhodiť (${requiredCount}) a ukončiť ťah`}
          </button>
        </div>
      </div>
    </div>
  );
};

export const GameOverModal: React.FC<{
  winnerId: number | null;
  viewerId?: number;
  players: PublicPlayerView[];
  rounds: number;
  canPlayAgain?: boolean;
  playAgainLabel?: string;
  menuLabel?: string;
  onPlayAgain: () => void;
  onBackToLobby?: () => void;
  onMenu: () => void;
}> = ({
  winnerId,
  viewerId = 0,
  players,
  rounds,
  canPlayAgain = true,
  playAgainLabel = 'Hrať znova',
  menuLabel = 'Hlavné menu',
  onPlayAgain,
  onBackToLobby,
  onMenu,
}) => {
  const winner = winnerId !== null ? players[winnerId] : null;
  const youWon = winnerId !== null && winnerId === viewerId;

  return (
    <div className="modal-backdrop">
      <div className="modal-box comic-box gameover-box">
        <span className="peek-night-tag">KONIEC HRY • {rounds} NOCÍ</span>
        {!youWon && (
          <div className="gameover-monster-wrap">
            <MonsterThumb size={76} className="gameover-monster-img" />
          </div>
        )}
        <h2 className={youWon ? 'txt-safe' : 'txt-danger'}>
          {youWon ? 'PREŽIL SI NOC!' : 'PRÍŠERA SI VYBRALA SVOJU DAŇ'}
        </h2>
        {winner ? (
          <div className="winner-card">
            <PortraitIcon id={winner.portrait} alive={true} size={64} />
            <div>
              <div className="winner-label">Víťaz partie</div>
              <div className="winner-name">{winner.name}</div>
              <div className="muted">Zostávajúca Sanity: {winner.sanity} / 7</div>
            </div>
          </div>
        ) : (
          <p className="muted" style={{ marginTop: 4, marginBottom: 12 }}>
            Nikto neprežil noc — všetci hráči prišli o rozum naraz.
          </p>
        )}

        <div className="gameover-roster">
          {players.map((p) => (
            <div key={p.id} className={`roster-row ${p.alive ? 'roster-alive' : 'roster-dead'}`}>
              <span>
                {p.name}
                {p.id === viewerId ? ' (ty)' : ''}
              </span>
              <span>{p.alive ? `Sanity ${p.sanity}` : '☠ Vyradený'}</span>
            </div>
          ))}
        </div>

        <div className="btn-group" style={{ marginTop: 18, justifyContent: 'center' }}>
          {canPlayAgain ? (
            <button type="button" className="btn btn-primary btn-lg" onClick={onPlayAgain}>
              {playAgainLabel}
            </button>
          ) : (
            <span className="muted" style={{ width: '100%', marginBottom: 4 }}>
              ⏳ Čaká sa, kým Hostiteľ spustí novú hru alebo sa vráti do lobby...
            </span>
          )}
          {onBackToLobby && (
            <button type="button" className="btn btn-safe btn-lg" onClick={onBackToLobby}>
              Späť do lobby
            </button>
          )}
          <button type="button" className="btn btn-secondary btn-lg" onClick={onMenu}>
            {menuLabel}
          </button>
        </div>
      </div>
    </div>
  );
};

export const ItemDetailModal: React.FC<{
  item: ItemType;
  canStartCraft: boolean;
  onStartCraft: () => void;
  onClose: () => void;
}> = ({ item, canStartCraft, onStartCraft, onClose }) => {
  const active = ITEM_ACTIVE[item];

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-box comic-box modal-sm item-detail-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>{ITEM_NAME[item].toUpperCase()}</h2>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
            ✕
          </button>
        </div>

        <div className="item-detail-hero">
          <div className="item-detail-art">
            <ItemIcon type={item} className="item-detail-icon" />
          </div>
          <div className="item-detail-meta">
            <span className={`item-detail-tag ${active ? 'tag-active' : 'tag-passive'}`}>
              {active ? 'AKTÍVNY PREDMET' : 'PASÍVNY PREDMET'}
            </span>
            <div className="item-detail-recipe">Recept: {ITEM_RECIPE[item]}</div>
          </div>
        </div>

        <p className="item-detail-desc">{ITEM_DESC[item]}</p>

        <div className="btn-group" style={{ justifyContent: 'center', marginTop: 14 }}>
          {canStartCraft && (
            <button type="button" className="btn btn-safe" onClick={onStartCraft}>
              🛠 Vyrobiť (vyber 4 karty)
            </button>
          )}
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Zavrieť
          </button>
        </div>
      </div>
    </div>
  );
};

export const LogModal: React.FC<{
  log: LogEntry[];
  round: number;
  onClose: () => void;
}> = ({ log, round, onClose }) => (
  <div className="modal-backdrop" onClick={onClose}>
    <div className="modal-box comic-box log-modal" onClick={(e) => e.stopPropagation()}>
      <div className="modal-header">
        <h2>📜 ZÁZNAM NOCI {round}</h2>
        <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
          ✕
        </button>
      </div>
      <div className="event-log-scroll log-modal-scroll">
        {log.slice(-40).map((entry) => (
          <div key={entry.id} className={`log-line log-${entry.kind}`}>
            {entry.text}
          </div>
        ))}
      </div>
    </div>
  </div>
);
