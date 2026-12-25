# DON'T PEEK — Game Design Document

**Verzia:** 1.6 (aktualizovaná 25. 12. 2026)
**Žáner:** Kartová hra so skrytými informáciami, blafovaním a elimináciou hráčov. Atmosféra temného komiksového hororu a detektívky.
**Platforma:** PC, webová aplikácia (TypeScript + React + HTML5). Beží v prehliadači, neskôr sa dá zabaliť do `.exe`.
**Jazyk:** slovenčina
**Hráči:** 3–5 (optimálne 4); 1 človek proti AI botom
**Dĺžka partie:** cca 25–40 min (cieľ, doladí sa testovaním)

> Všetky pravidlá v tomto dokumente sú schválené. Číselné hodnoty sú ladiace konštanty (kap. 15.1) a môžu sa zmeniť po testovaní.

---

## 1. Vízia

Je noc, leje dážď. Hráči sú zavretí v jednom dome a za oknom niečo možno je, možno nie. Kto na konci noci nazbiera najmenej bodov, musí odhrnúť žalúzie a pozrieť sa von.

Hra stojí na troch pilieroch:

1. **Strach z neznáma:** karta za oknom je skrytá. Info o nej sa dá získať, ale stojí Sanity.
2. **Detektívka:** ruky hráčov sú tajné, stav dverí pozná len ten, kto naposledy použil kľúč. Hráč skladá stopy a rozhoduje sa na základe nich.
3. **Riadené riziko:** nízke body ťa pošlú k oknu. Zbierať body ale znamená nevyrábať predmety, ktoré ťa chránia.

---

## 2. Herné komponenty

### 2.1 Hlavný balíček (48 kariet)

Žiadna karta v hre nemá bodovú hodnotu 0 – aj špeciálne karty majú vysokú bodovú hodnotu, takže hráč vždy rieši dilemu, či ich zahrať pre efekt (a prísť o body), alebo si ich nechať v ruke / vyložiť na stôl pre isté body.

| Typ | Počet | Body | Poznámka |
|---|---|---|---|
| Farebné karty | 32 | 1–4 | 4 farby (modrá, červená, zelená, žltá) × hodnoty 1–4 × 2 kópie |
| Rotation | 4 | 4 | Zahraním zamieša Okno (odhodí sa), alebo sa vyloží na stôl pre 4 body; nepatrí do receptov |
| Steal Blind | 4 | 4 | Zahraním ukradne náhodnú kartu z ruky (odhodí sa), alebo sa vyloží pre 4 body; nepatrí do receptov |
| Pozrieť karty (Spy) | 4 | 4 | Zahraním tajne pozrie celú ruku hráča (odhodí sa), alebo sa vyloží pre 4 body; nepatrí do receptov |
| Universal (žolík) | 4 | 5 | Najvyššia bodová hodnota v hre; žolík pri skladaní predmetov (len z tajnej ruky) |

### 2.2 Balíček Okna (samostatný)

| Karta | Počet |
|---|---|
| Príšera | 2 |
| Prázdno | 4 |

Šanca na príšeru je 1/3. Pomer je ladiaca konštanta (pozri kap. 15).

### 2.3 Ďalšie prvky

- **Okno:** jedna karta Okna leží lícom nadol.
- **Dvere:** globálny stav *odomknuté / zamknuté*. Stav je skrytá informácia (pozri 7.2).
- **Sanity:** každý hráč má 0–7. Štart aj strop je 7.
- **Predmety:** 5 kariet predmetov (Baterka, Kľúč, Topánka, Sekera, Barikáda) leží priamo na hernej ploche ako spoločná ponuka pre danú noc (po 1 ks z každého). Keď si niekto predmet zloží a vezme, z plochy fyzicky zmizne. Predmety sú jednorazové a na konci kola zanikajú (na novej noci sa ponuka 5 predmetov obnoví).
- **Otvorená ponuka kariet (Market):** 3 karty lícom nahor vyložené vedľa ťahacieho balíčka. Po vzatí karty sa na jej miesto okamžite doplní nová karta z ťahacieho balíčka.
- **Odhadzovací balíček.**

---

## 3. Cieľ hry a eliminácia

- Každý hráč začína so **7 Sanity**.
- Hráč, ktorý klesne na **0 Sanity, definitívne vypadáva**. Jeho karty z ruky aj zo stola idú do odhadzovacieho balíčka.
- **Vyhráva posledný hráč so Sanity > 0.**
- Sanity nikdy nerastie, neexistuje žiadne liečenie. Strop 7 je teda len štartová hodnota.

---

## 4. Štruktúra hry

```mermaid
flowchart TD
    A["Príprava hry"] --> B["Začiatok kola (noci)"]
    B --> C["Ťah hráča"]
    C --> D{"Úspešný Kick Out?"}
    D -- áno --> F["Vyhodnotenie Kick Out"]
    D -- nie --> E{"Balíček doťahaný?"}
    E -- nie --> C2["Ďalší hráč"] --> C
    E -- áno --> G["Peek: ide hráč s najnižším skóre"]
    F --> H["Reset kola"]
    G --> H
    H --> I{"Zostal 1 hráč?"}
    I -- nie --> B
    I -- áno --> J["Koniec hry"]
```

### 4.1 Príprava hry

1. Každý hráč má 7 Sanity a prázdnu ruku.
2. Náhodne sa určí začínajúci hráč prvého kola.

### 4.2 Začiatok kola (noci)

1. Všetky karty, ktoré **nie sú v rukách hráčov**, sa zamiešajú do nového ťahacieho balíčka.
2. Každý žijúci hráč si potiahne **2 karty**. Deje sa to na začiatku *každého* kola, nielen prvého. Hráč, ktorý všetko minul, tak nezačne kolo s prázdnou rukou.
3. Vedľa ťahacieho balíčka sa vyložia **3 karty lícom nahor** ako **otvorená ponuka kariet (Market)**.
4. **Dvere** sa nastavia na *zamknuté* a všetci to vedia.
5. Balíček Okna (všetkých 6 kariet) sa zamieša a **1 karta sa položí lícom nadol k oknu**.
6. Na hernú plochu sa vyloží **spoločná ponuka všetkých 5 predmetov** (Baterka, Kľúč, Topánka, Sekera, Barikáda).
7. Začína hráč po ľavici začínajúceho hráča z minulého kola (poradie v smere hodín).

---

## 5. Ťah hráča

### 5.1 Fázy ťahu

**1. Dobratie (povinné).** Hráč si vyberie buď **1 z 3 viditeľných kariet v otvorenej ponuke (Market)** (na jej miesto sa okamžite doplní nová karta z ťahacieho balíčka), alebo zariskuje a potiahne si **1 kartu naslepo z ťahacieho balíčka** do ruky.

**2. Hlavná fáza (ľubovoľné poradie, všetko je voliteľné):**

| Akcia | Limit za ťah | Cena |
|---|---|---|
| **Kartová akcia:** vyložiť kartu z ruky na svoj stôl, alebo zahrať špeciálnu kartu (Rotation / Steal Blind / Spy) | **max 2** spolu | — |
| **Sneak Peek:** tajne sa pozrieť na kartu Okna | max 1 | −1 Sanity |
| **Vyrobiť predmet:** odhodiť 4 karty **výhradne z vlastnej tajnej ruky** | max 1, nepočíta sa do limitu 2 kariet | 4 karty z ruky |
| **Použiť aktívny predmet:** Kľúč, Topánka, Sekera | bez limitu | predmet sa spotrebuje |

**3. Koniec ťahu.** **Limit ruky je 6 kariet.** Ak má hráč na konci ťahu v ruke viac, musí prebytok **vyložiť na stôl**. Toto vykladanie sa nepočíta do limitu 2 kariet.

### 5.2 Upresnenia

- Potiahnutá karta ide do ruky. Hráč ju môže v tom istom ťahu vyložiť alebo zahrať (zaberie to 1 z 2 kartových akcií).
- **Žiadna karta nemá hodnotu 0.** Aj špeciálnu kartu (Rotation = 4, Steal Blind = 4, Spy = 4) možno namiesto zahrania efektu **vyložiť na vlastný stôl** – tým hráč zabezpečí jej vysoké body pred `Steal Blind` a uvoľní miesto v ruke (na úkor straty efektu a prenosu do ďalšej noci). Špeciálne karty (Rotation, Steal Blind, Spy) sa však **nesmú počítať do žiadneho receptu na predmet** – ani ako číslo 4 pre Kľúč.
- **Universal (5 bodov)** sa nedá „zahrať“ pre efekt. Je to bodovo najsilnejšia karta v balíčku: dá sa držať v ruke (5 skrytých bodov + použiteľný ako žolík pri výrobe predmetu), alebo vyložiť na stôl (5 bezpečných bodov chránených pred krádežou – **po vyložení na stôl sa však už na výrobu predmetu nedá použiť**).
- Vyložená karta sa **nedá vrátiť do ruky**.
- **Sneak Peek pri Sanity 1 je zakázaný** (bola by to samovražda). Roleta ani tlačidlo sa nedajú použiť.
- Ak hráč potiahne **poslednú kartu** z ťahacieho balíčka (priamo naslepo alebo pri doplnení otvorenej ponuky), ťah normálne dohrá a potom kolo končí Peekom (kap. 6.2).

---

## 6. Koniec kola (noci)

Kolo končí jedným z dvoch spôsobov.

### 6.1 Úspešný Kick Out

- Hráč použije **Topánku** na súpera a dvere sú **odomknuté** (na začiatku kola sú vždy zamknuté, takže ich najprv musí niekto odomknúť **Kľúčom**).
- Karta Okna sa **odhalí všetkým**.
- Vykopnutý hráč dostane trest podľa tabuľky v kap. 8.
- **Kolo okamžite končí.** Peek sa nekoná.

### 6.2 Doťahaný balíček → Peek

1. Pre každého žijúceho hráča sa spočíta **skóre = súčet hodnôt všetkých kariet na stole + v tajnej ruke** (farebné 1–4, Rotation / Steal Blind / Spy = 4, Universal = 5).
2. Kandidát na Peek je hráč s **najnižším skóre**.
3. **Barikáda:** ak má kandidát Barikádu, zostáva na **plnej sile aj proti Príšere** – spotrebuje sa, zachráni ho pred stratou Sanity a kandidátom sa stáva ďalší najnižší. Platí to opakovane (ak ju predtým nerozbila Sekera).
   - Barikáda sa spotrebuje **len vtedy, keď hráča reálne zachráni**.
   - Ak majú Barikádu všetci kandidáti, Peek nerobí nikto. Okno sa len odhalí.
4. **Remíza v najnižšom skóre:** ide hráč s **vyššou Sanity** (vyrovnávací prvok). Ak je zhodná aj Sanity, rozhodne náhoda.
5. Vybraný hráč odhrnie žalúzie: karta Okna sa odhalí a uplatní sa trest podľa kap. 8.
6. oznámi sa **len meno hráča**, ktorý ide k oknu. **Skóre ani ruky sa neodhaľujú**, lebo ruky prechádzajú do ďalšieho kola a ich tajomstvo musí ostať zachované.

### 6.3 Reset kola

- Všetky **vyložené karty** idú do odhadzovacieho balíčka.
- Všetky **predmety zanikajú**, aj tie nepoužité.
- Karta Okna sa vráti do balíčka Okna.
- **Karty v ruke zostávajú** a prechádzajú do ďalšieho kola.
- Vedomosti o okne zo Sneak Peeku strácajú platnosť.

---

## 7. Skryté informácie

### 7.1 Čo kto vidí

| Informácia | Viditeľnosť |
|---|---|
| Sanity všetkých hráčov | verejná |
| Vyložené karty na stoloch | verejné |
| **Počet** kariet v ruke | verejný |
| **Obsah** ruky | tajný (iba vlastník a hráč, ktorý zahral Spy, a to ako snímku z daného momentu) |
| Vlastnené predmety | verejné |
| Karta Okna | tajná |
| Kto urobil Sneak Peek | verejné (vidno *že* sa pozrel, nie *čo* videl) |
| Výsledok Sneak Peeku | iba daný hráč |
| Stav dverí | pozri 7.2 |
| Otvorená ponuka kariet (3 karty) a výber z nej | verejné (ostatní vidia, akú kartu si hráč vzal z ponuky; ťah z balíčka ostáva tajný) |
| Počet kariet v ťahacom balíčku | verejný |

### 7.2 Dvere a vedomosti o nich

Hra pre každého hráča eviduje, či stav dverí **pozná**, alebo nie.

- Na začiatku kola sú dvere **zamknuté** a **všetci to vedia**. Topánka preto na začiatku kola nefunguje, kým ich niekto pomocou Kľúča neodomkne.
- Keď hráč použije **Kľúč**, sám zvolí *zamknúť* alebo *odomknúť*. Ostatní vidia, že Kľúč bol použitý, ale nevidia voľbu – nový stav dverí zostáva naďalej tajný a ich vedomosť sa zmení na **„?“**. Hráč, ktorý Kľúč použil, stav pozná, kým ho niekto iný nezmení ďalším kľúčom (alebo kým sa stav neodhalí).
- **Neúspešný Kick Out** (dvere sú zamknuté) stav **odhalí všetkým** (všetci zistia, že dvere sú stále zamknuté). **Úspešný Kick Out** (dvere boli odomknuté) okamžite ukončí kolo.

### 7.3 Detektívny zápisník (UI)

Každý hráč, vrátane bota, má automatický zápisník svojich zistení:

- výsledok vlastného Sneak Peeku (po Rotation označený ako *zastaraný*),
- snímky rúk zo Spy,
- posledný známy stav dverí,
- prehľad toho, kto kedy ukradol kartu, urobil Sneak Peek alebo použil kľúč.

---

## 8. Sanity a tresty

| Situácia | Okno = Prázdno | Okno = Príšera |
|---|---|---|
| **Sneak Peek** (na vlastnom ťahu) | −1 | −1 |
| **Peek na konci kola** (najnižšie skóre) | −1 (s Baterkou **0**) | **−4** |
| **Kick Out** (platí vykopnutý) | −2 (s Baterkou **0**) | **−4** |
| Low Sanity (≤ 2) | bez extra trestu | — |

- Baterka **nechráni pred príšerou**.
- Ak Sanity klesne na 0, hráč okamžite vypadáva.

---

## 9. Predmety

### 9.1 Všeobecné pravidlá

- Všetkých 5 predmetov leží na začiatku noci **priamo na hernej ploche ako spoločná ponuka** (1 kus z každého predmetu na noc).
- Predmet sa vyrobí odhodením **4 kariet výhradne z vlastnej tajnej ruky (`hand`)**. Karty vyložené na stole (`table`) sa do receptov **nepočítajú** a nedajú sa na crafting použiť. Odhodené karty idú do odhadzovacieho balíčka.
- Do žiadneho receptu (Baterka, Kľúč, Topánka, Sekera, Barikáda) sa **nesmú počítať špeciálne karty** (Rotation, Spy, Steal Blind) – aj keď majú bodovú hodnotu 4, pre Kľúč neplatia ako číslo 4. Do receptov patria výhradne **bežné farebné karty (1–4)** a **žolíky Universal** (max. 2 v štvorici, teda aspoň 2 bežné farebné karty).
- Keď si hráč predmet zloží a vezme, **predmet fyzicky zmizne z hernej plochy** – do konca noci si rovnaký predmet nemôže vziať nikto ďalší.
- Všetky predmety sú **jednorazové** a na konci kola **zanikajú**; na začiatku novej noci sa všetkých 5 predmetov vráti na plochu.
- Hráč môže vlastniť viac rôznych predmetov naraz.
- Predmety sa **nedajú ukradnúť**.
- **Universal** (len kým je v ruke) nahradí ľubovoľnú farbu alebo číselnú hodnotu (1–4); v jednej štvorici môžu byť **max 2 Universal** (a aspoň 2 bežné farebné karty).
- Ak štvorica v ruke spĺňa viac dostupných receptov na ploche (napr. 2× červená 3 + 2× Universal = Topánka alebo Kľúč), **hráč si vyberie**.

### 9.2 Zoznam predmetov

| Predmet | Recept | Typ | Efekt |
|---|---|---|---|
| **Baterka** | 4 modré (1–4, z ruky) | pasívny, spustí sa automaticky | Ak je za oknom **Prázdno**, strata Sanity z Peeku alebo Kick Outu je **0**. Pri príšere nemá efekt a nespotrebuje sa. |
| **Kľúč** | 4 bežné karty **rovnakého čísla (1–4)** z ruky (špeciálne karty za 4 b. neplatia) | aktívny, na vlastnom ťahu | Zamkne alebo odomkne dvere (na začiatku kola sú vždy zamknuté). Nový stav zostáva tajný – voľbu vidí iba používateľ, ostatným sa zobrazí „?“. |
| **Topánka** (Kick Out) | 4 červené (1–4, z ruky) | aktívny, na vlastnom ťahu | Vyber súpera. Na začiatku kola nefunguje, lebo dvere sú zamknuté – treba ich najprv odomknúť Kľúčom. **Odomknuté dvere:** súper je vykopnutý, okno sa odhalí, trest podľa kap. 8, kolo končí. **Zamknuté dvere:** útok zlyhá, stav dverí sa odhalí všetkým, Topánka sa spotrebuje a ťah pokračuje. |
| **Sekera** | 4 zelené (1–4, z ruky) | aktívny, na vlastnom ťahu | Pri použití si hráč vyberie **presne jednu** z dvoch akcií: **(1) Zrovnať Sanity** – Sanity všetkých ostatných hráčov, ktorí majú viac ako ty, klesne na tvoju úroveň (nikomu Sanity nezvýši a nikoho nevyradí, lebo tvoja Sanity je vždy ≥ 1); alebo **(2) Rozbiť Barikádu** – vyber cieľového súpera, ktorý má Barikádu, a znič mu ju (Barikáda ide mimo hry do konca kola a na ďalšej noci sa opäť obnoví v spoločnej ponuke). |
| **Barikáda** | 4 žlté (1–4, z ruky) | pasívny | Plná imunita proti Peeku na konci kola **vrátane ochrany pred stratou Sanity z Príšery**. Na Peek ide ďalší najnižší (kap. 6.2). Nechráni pred Kick Outom a súper ju môže rozbiť Sekerou. |

---

## 10. Špeciálne karty

Zahranie efektu špeciálnej karty je kartová akcia (zaberá 1 z limitu 2 za ťah) a po zahraní ide karta do odhadzovacieho balíčka (hráč obetuje jej body za efekt). Alternatívne ju hráč môže **vyložiť na stôl** (tiež 1 kartová akcia), čím získa jej body bezpečne chránené pred `Steal Blind`, ale vzdá sa jej efektu. Špeciálne karty **Rotation, Steal Blind a Spy sa nedajú použiť v žiadnom recepte na predmet** (ani ako hodnota 4 pre Kľúč).

| Karta | Body | Efekt (pri zahraní) | Taktická hodnota na stole |
|---|---|---|---|
| **Rotation** | **4** | Celý balíček Okna (vrátane karty pri okne) sa zamieša a k oknu sa položí nová karta lícom nadol. Všetky doterajšie Sneak Peeky sú *zastarané*. | 4 bezpečné body chránené pred krádežou. |
| **Steal Blind** | **4** | Vezmi si 1 náhodnú kartu z ruky vybraného súpera. Obeť vidí, ktorú kartu stratila. | 4 bezpečné body (zmysluplné najmä na konci noci alebo keď súperi nemajú karty v ruke). |
| **Spy** (Pozrieť karty) | **4** | Tajne si pozri celú ruku vybraného súpera. Do zápisníka sa uloží snímka ruky. Ostatní vidia, *koho* si špehoval. | 4 bezpečné body (ušetrí stratu 4 bodov tesne pred Peekom). |
| **Universal** | **5** | Nedá sa zahrať pre efekt. Slúži ako žolík pri výrobe predmetov (max 2 v štvorici), **len kým je v tajnej ruke**. | Najvyššia karta v hre (5 bodov) – na stole je chránená pred krádežou, ale nedá sa už použiť na výrobu predmetu. |

---

## 11. AI boti

**Jedna obťažnosť** („rozumný súper“). Rozhodovanie je heuristické s váhami a pridanou náhodou.

### 11.1 Čo bot vie

- Vidí iba to, čo by videl človek na jeho mieste: vlastnú ruku, verejné info a vlastný zápisník. **Bot nepodvádza.**
- Skóre súperov odhaduje ako vyložené karty + (počet kariet v ruke × očakávaná hodnota ~3,1 b.). Snímky zo Spy odhad spresnia.
- Rešpektuje spoločnú ponuku predmetov na ploche (vyrába len predmety, ktoré sú ešte voľné, výhradne z kariet v ruke) a zvažuje 4–5 bodovú cenu špeciálnych kariet pri rozhodovaní medzi zahraním efektu a vyložením na stôl.
- Vyhodnocuje **otvorenú ponuku 3 kariet (Market)**: porovnáva ponúkané karty s očakávanou hodnotou ťahu naslepo podľa bodovej hodnoty, synergie s receptami voľných predmetov (výhradne z kariet v tajnej ruke), hodnoty špeciálnych kariet a blokovania súperov (napr. červené karty proti Topánke pri známej ruke zo Spy). Ak ponuka nevyhovuje, zariskuje ťah naslepo.
- **Plánovanie výroby z ruky:** keď bot cieli na konkrétny dostupný predmet (má v ruke 2–3 karty do receptu alebo žolíkov Universal), **necháva si potrebné karty v tajnej ruke** a nevykladá ich na stôl (ani pri bežnej ochrane bodov, ani pri pretečení limitu ruky, kým má iné menej dôležité karty). Na vyložené karty na stole sa pri výrobe nespolieha.

### 11.2 Priority rozhodovania (zjednodušene)

1. **Nebyť najnižší, keď sa balíček míňa.** Drží v ruke vysoké karty. Ak hrozí, že bude najnižší, vyrobí Barikádu alebo Baterku.
2. **Sneak Peek** urobí, keď zostáva málo kariet, nemá aktuálnu informáciu o okne a má Sanity ≥ 3.
3. **Kick Out** použije, keď *vie* (zo Sneak Peeku), že za oknom je Príšera (alebo je v núdzi na konci kola), a dvere **nie sú** známe ako zamknuté (neplytvá Topánkou na začiatku kola, keď vie, že dvere ešte neboli odomknuté). Cieľ je hráč s najvyššou Sanity alebo človek, ktorý vedie.
4. **Rotation** zahrá, keď vie, že je za oknom Príšera a sám je v ohrození (alebo hrozí vykopnutie od súpera s Topánkou pri odomknutých/neznámych dverách či s Kľúčom).
5. **Kľúč** vyrába a používa na **odomknutie**, keď má Topánku (alebo ju plánuje zložiť) a chystá Kick Out; prípadne na **zamknutie** (alebo zablokovanie ponuky/blaf), keď súper má Topánku či zbiera červené karty.
6. **Sekeru** vyrába a používa takticky podľa porovnania oboch režimov: **Zrovnať Sanity** uprednostní, keď má výrazne nižšiu Sanity ako ostatní (rozdiel ≥ 3 alebo nízka vlastná Sanity), zatiaľ čo **Rozbiť Barikádu** zvolí, keď súper drží Barikádu a hrozí mu Peek, rozbitie zachráni samotného bota alebo bot vie o Príšere za oknom. Súperovu Barikádu zohľadňuje aj pri výrobe Sekery a výbere zelených kariet z ponuky.
7. **Spy** zahrá na hráča, ktorého skóre je najneistejšie. **Steal Blind** na hráča s najväčšou rukou.

### 11.3 Blafovanie

- S pravdepodobnosťou ~20 % zvolí neoptimálnu, ale vierohodnú akciu, napr. vyloží nízke karty, aby pôsobil slabo, alebo urobí Sneak Peek bez dôvodu.
- Bot sa niekedy pozrie (Sneak Peek) a potom sa správa naopak, než by zodpovedalo tomu, čo videl.
- Pred každou akciou čaká 0,8–1,5 s („premýšľa“), aby hráč stihol sledovať dianie.

---

## 12. UX / UI

### 12.1 Obrazovky

1. **Hlavné menu:** celoobrazovkový titulný artwork s nápisom **„DON'T PEEK“** (`menu-bg.jpg`), na ktorom sú presne zarovnané funkčné klikateľné tlačidlá **NOVÁ HRA**, **NASTAVENIA** a **KONIEC** bez zdvojených textov (s plávajúcim tlačidlom Pravidlá a Mute v pravom hornom rohu).
2. **Nová hra:** výber počtu hráčov (3–5) a meno hráča. Boti dostanú mená a portréty (napr. *Detektív Hrubý, Pani Vdova, Kňaz, Nočný strážnik*).
3. **Herný stôl:** hlavná obrazovka (12.2).
4. **Vyhodnotenie Peeku / Kick Outu:** dramatická animácia (12.3).
5. **Medzi kolami:** súhrn noci (kto šiel k oknu, zmeny Sanity, kto vypadol).
6. **Koniec hry:** víťaz, štatistiky a „Hrať znova“.
7. **Pravidlá:** ilustrovaný skrátený prehľad pravidiel.
8. **Nastavenia:** hlasitosť hudby a efektov, **vypnutie jump-scare**, rýchlosť botov.

### 12.2 Rozloženie herného stola (1920×1080, škálovateľné od 1280×720)

```
┌──────────────────────────────────────────────────────────────┐
│ [NOC X] [Na ťahu]          [🔊 Zvuk] [📓] [?] [⚙] [Menu]     │
├──────────────────────────────────────────────────────────────┤
│     [Bot 1]            [Bot 2]            [Bot 3]            │
│  portrét, Sanity, počet kariet, vyložené karty, predmety     │
│                                                              │
│  [Balíček]   ┌──────────────────────┐   [Dvere 🔒/🔓/?]       │
│  [Odhadz.]   │  ČISTÉ OKNO s roletou│   [Záznam noci]        │
│  [Market:    │  (klik = vytiahnutie)│                        │
│   3 karty]   └──────────────────────┘                        │
│  [VOĽNÉ PREDMETY NA PLOCHE: Baterka | Kľúč | Topánka | ...]  │
│                                                              │
│  TVOJ STÔL: vyložené karty (body)        TVOJE PREDMETY       │
│  TVOJA RUKA: karty (klik pre vyloženie / efekt)              │
│  [👁 Sneak Peek −1] [🛠 Vyrobiť] [Ukončiť ťah] Sanity ●●●●●○○ │
└──────────────────────────────────────────────────────────────┘
```

- **Stred stola (interaktívna roleta):** nový artwork zatiahnutej rolety (`window-blind.webp`) bez prekrývajúcich textových boxov; pri Sneak Peeku hráč priamo **klikne na roletu**, roleta sa s plynulou animáciou vytiahne nahor, odhalí pohľad za okno (Príšera / Prázdna ulica) a po chvíli sa zas plynulo zatiahne späť.
- **Ťahací balíček a otvorená ponuka (Market):** vedľa ťahacieho balíčka ležia 3 karty lícom nahor; vo fáze dobratia na začiatku ťahu sa rozsvieti balíček aj ponuka a hráč jedným kliknutím zvolí kartu z ponuky (okamžite sa doplní) alebo ťah naslepo.
- **Spoločná ponuka predmetov na ploche:** všetkých 5 dostupných predmetov je viditeľných priamo ako karty na stole; po zložení predmet z plochy fyzicky zmizne.
- **Tlačidlo Mute (`🔊 Zvuk` / `🔇 Stíšené`):** rýchle zapnutie/vypnutie hudby a všetkých zvukov v hornej lište aj v menu.
- Sanity sa zobrazuje ako **7 sviečok**, ktoré postupne zhasínajú.
- Počítadlo akcií: „Kartové akcie: 1/2“.
- **Výroba predmetu:** hráč označí 4 karty **výhradne zo svojej tajnej ruky** (bežné farebné 1–4 + max 2 Universal; karty na stole ani špeciálne karty Rotation / Steal Blind / Spy sa nedajú vybrať) a klikne na voľný predmet na ploche (alebo v lište); zvýraznenie **„Máš karty!“** sa zobrazí len vtedy, keď má hráč celú platnú štvoricu v ruke; už rozobraté predmety nie je možné vyrobiť.
- Pri hraní kariet a predmetov na súpera (Steal, Spy, Topánka, Sekera – Rozbiť Barikádu) sa zvýraznia platné ciele; pri špeciálnych kartách je vždy dostupná voľba **Vyložiť na stôl (+4 b.)**.
- **Použitie Sekery:** po kliknutí na Sekeru sa otvorí jasný výber oboch akcií (**Zrovnať Sanity** vs. **Rozbiť Barikádu**). Ak nikto zo súperov na stole nemá Barikádu, možnosť „Rozbiť Barikádu“ je neaktívna / zašednutá.
- Pri Sanity ≤ 2 sa okraje obrazovky stmavia a pulzujú, ozýva sa tlkot srdca.

### 12.3 Animácia Sneak Peeku a Peeku

- **Sneak Peek (priamo na hernom stole):** po kliknutí na roletu v strede stola sa ozve mechanický šuchot rolety, roleta sa s plynulou animáciou vytiahne nahor, odhalí scénu za sklom (**Príšera** s temným efektom alebo **Prázdna ulica** s lampou v daždi) a po chvíli (alebo po kliknutí) sa opäť plynulo stiahne nadol.
- **Peek / Kick Out na konci noci:** celoobrazovkový dramatický pohľad na novú zatiahnutú roletu – hráč **reálne klikne na roletu**, tá sa plynulo vytiahne nahor, odhalí Príšeru (silueta + záblesk + zvukový stinger; dá sa zjemniť v nastaveniach) alebo Prázdnu ulicu s úľavným tónom, ukáže vyhodnotenie kola a po chvíli sa opäť plynulo zatiahne nadol.

---

## 13. Vizuál a assety

### 13.1 Štýl

Temný komiks s hrubými tušovými obrysmi, špinavými textúrami dreva a tlmenou paletou (hnedá, petrolejová, žltá lampa). Okraje sú stmavené (vignette) a efekty dopĺňajú komiksové bubliny (*„BUM!“*, *„CVAK“*).

### 13.2 Existujúce arty (orezať zo screenshotov)

| Súbor | Použitie | Orez |
|---|---|---|
| titulná obrazovka (`menu-bg.jpg`) | celoobrazovkové hlavné menu so zarovnanými tlačidlami NOVÁ HRA / NASTAVENIA / KONIEC | 16:9 full-bleed |
| zatiahnutá roleta (`window-blind.webp`) | interaktívna roleta v strede stola a pri vyhodnotení Peeku | okno s roletou bez okraja |
| kľúče (`958282244…`) | ikona a karta predmetu Kľúč | na výšku, zo stredu screenshotu |
| topánka (`958204807…`) | Topánka | na výšku |
| sekera (`958204857…`) | Sekera | na šírku |
| baterka (`952373817…`) | Baterka | na šírku |

Pri oreze treba odstrániť UI mobilného editora aj značku ✦ v pravom dolnom rohu.

### 13.3 Placeholdery (SVG/CSS, v rovnakej estetike)

- **Farebné karty:** tmavá textúra papiera, farebný rám, veľká komiksová číslica a symbol farby (modrá = kvapka dažďa, červená = krv, zelená = list, žltá = plameň sviečky).
- **Špeciálne karty:** ikony (Rotation = točiace sa oko, Steal = ruka, Spy = lupa, Universal = otáznik).
- **Barikáda:** zabednené okno. **Príšera:** silueta s očami. **Prázdno:** lampa v daždi.
- **Rub karty:** žalúzie so škárou, cez ktorú svieti oko.
- **Dvere:** zamknuté, odomknuté a „?“.
- **Písma:** komiksové písmo s licenciou OFL, priložené lokálne, aby hra fungovala aj offline. Písmo musí podporovať slovenskú diakritiku.

---

## 14. Zvuk

Celý zvuk a hudba na pozadí sú **generované procedurálne cez Web Audio API**, takže netreba žiadne externé licencie ani mp3. Hráč má vždy k dispozícii jednoduché tlačidlo **Mute (`🔊 Zvuk` / `🔇 Stíšené`)** v hornej lište aj v menu.

| Zvuk | Kedy |
|---|---|
| Temný ambientný drone (nízke vrstvy + dýchajúci filter + občasné temné tóny) | stále na pozadí |
| Dážď (filtrovaný šum) + občasný vzdialený hrom | stále na pozadí |
| Jemné kliknutie UI | klikanie na tlačidlá a karty |
| Ťahanie rolety nahor a nadol (šuchot látky + mechanické kliknutia + dosadnutie) | interaktívny Sneak Peek aj koniec noci |
| Šuchot karty | potiahnutie, vyloženie karty |
| Cvaknutie zámku | použitie Kľúča |
| Úder a buchnutie dverí | Kick Out |
| Tlkot srdca | Sanity ≤ 2 |
| Napätý dron | animácia Peeku |
| Stinger / temné odhalenie | odhalená Príšera (pri Sneak Peeku aj na konci noci) |
| Úľavný tón | odhalené Prázdno |

---

## 15. Technická architektúra

- **Stack:** Vite + React + TypeScript, testy cez Vitest.
- **Spustenie:** `npm run dev`. Build vytvorí statický priečinok `dist/`. Neskôr sa dá zabaliť cez Tauri alebo Electron do `.exe` (mimo MVP).
- **Oddelené vrstvy:**
  - `engine/`: čisté herné pravidlá bez UI. Nemenný stav, akcie a reducer, náhoda s nastaviteľným seedom (kvôli testom a opakovaniu partie). Pravidlá pokryté unit testami.
  - `ai/`: boti pracujú iba s pohľadom hráča (`PlayerView`), ktorý filtruje skryté informácie.
  - `ui/`: React komponenty a CSS animácie.
  - `audio/`: Web Audio syntéza.
  - `assets/`: orezané arty a SVG.
- **Uloženie:** nastavenia v `localStorage`. Ukladanie rozohranej partie nie je v MVP.

### 15.1 Ladiace konštanty (`config.ts`)

| Konštanta | Hodnota |
|---|---|
| Štartová / maximálna Sanity | 7 / 7 |
| Kariet na začiatku kola | 2 |
| Otvorená ponuka kariet (Market) | 3 karty lícom nahor vedľa ťahacieho balíčka (hneď sa dopĺňajú) |
| Kartové akcie za ťah | 2 |
| Limit ruky | 6 |
| Okno: Príšera / Prázdno | 2 / 4 |
| Sneak Peek | −1 |
| Peek: prázdno / príšera | −1 / −4 |
| Kick Out: prázdno / príšera | −2 / −4 |
| Max Universal v štvorici | 2 |
| Bodová hodnota špeciálnych kariet | Rotation = 4, Steal Blind = 4, Spy = 4, Universal = 5 (žiadna 0) |
| Spoločná ponuka predmetov na ploche | 1 ks z každého z 5 predmetov na noc (obnoví sa na ďalšej noci) |
| Pravdepodobnosť blafu bota | 20 % |
| Sekera: minimálna Sanity, pod ktorú nezrazí (`axeFloor`) | 0 = bez obmedzenia (zrazí na úroveň hráča); pri silnej Sekere zmeniť napr. na 2 |

---

## 16. Rozhodnutia a história

- **Sekera** je zámerne dramatická comeback aj proti-obranná karta (hráč volí buď zrovnanie Sanity, alebo rozbitie Barikády). Ak bude zrovnanie Sanity v testoch príliš silné, zvýši sa `axeFloor`.
- **„Vyradenie do konca kola“ bolo vypustené.** Pri príšere stačí strata −4 Sanity.
- **v1.2 (po 1. playteste):** Zrušené 0-bodové karty (špeciálne karty = 4 b., Universal = 5 b.) pre zmysluplné vykladanie na stôl; predmety tvoria viditeľnú spoločnú ponuku na hernej ploche (po zložení fyzicky zmiznú); stred stola zjednodušený na čisté okno s interaktívnou roletou pre Sneak Peek; pridaný temný Web Audio ambientný drone + zvuk rolety a tlačidlo Mute.
- **v1.3:** Celoobrazovková úvodná obrazovka s titulným artworkom „DON'T PEEK“ a presne zarovnanými tlačidlami NOVÁ HRA / NASTAVENIA / KONIEC; nový artwork zatiahnutej rolety v strede stola aj na konci kola s reálnym kliknutím na vytiahnutie a opätovným zatiahnutím; otvorená ponuka 3 kariet (Market) vedľa ťahacieho balíčka s aktualizovanou AI logikou botov.
- **v1.4:** Zmena pravidla dverí – na začiatku každého kola sú dvere vždy zamknuté a všetci to vedia; Topánka (Kick Out) preto nefunguje, kým ich niekto pomocou Kľúča neodomkne (nový stav dverí po Kľúči zostáva tajný až do odhalenia/vykopnutia); upravená AI logika botov, aby neplytvali Topánkou pri zamknutých dverách a cielene pracovali s Kľúčom.
- **v1.5:** Balans Barikády a Sekery – Barikáda zostáva na plnej sile proti Peeku aj pri Príšere, no Sekera získava 2 voliteľné režimy (hráč si pri použití vyberie presne jednu akciu: **Zrovnať Sanity** alebo **Rozbiť Barikádu** vybranému súperovi, čím ju zničí mimo hry do konca kola); pridaný modálny výber akcie v UI (s neaktívnym „Rozbiť Barikádu“, keď nikto Barikádu nemá) a rozhodovanie AI botov medzi oboma režimami.
- **v1.6:** Zmena pravidla pre výrobu predmetov (crafting) – predmety sa odteraz skladajú **výhradne z kariet v tajnej ruke (`hand`)**, karty vyložené na stole (`table`) sa do receptov nepočítajú ani nedajú použiť (vrátane žolíka Universal); do žiadneho receptu nesmú ísť špeciálne karty (`Rotation`, `Spy`, `Steal Blind` neplatia ani ako číslo 4 pre Kľúč), patria tam len bežné farebné karty (1–4) a max. 2 žolíky `Universal`; upravené UI zvýraznenie „Máš karty!“ aj logika AI botov, aby si pri cielení na predmet nechávali potrebné karty v ruke.

---

## 17. Rozsah MVP

**V MVP:** 1 človek proti 2–4 botom, kompletné pravidlá, slovenské UI, zápisník, animácia Peeku, procedurálny zvuk, orezané arty a SVG placeholdery, obrazovka s pravidlami, nastavenia.

**Mimo MVP:** online multiplayer, hra viacerých ľudí na jednom PC, viac obťažností, ukladanie partie, `.exe` balík, finálne ilustrácie kariet, anglická lokalizácia.
