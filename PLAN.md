# XTB Investments Tracker — plan

Aplikacja do podglądu własnych inwestycji w XTB (konta IKE i IKZE, waluta PLN). Źródłem danych jest plik XLSX wyeksportowany z xStation. Bez logowania, uruchamiana lokalnie.

## 1. Ustalenia

| Temat             | Decyzja                                                                                                                                                                                                                                                                               |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Plik wejściowy    | XLSX z xStation, **jeden plik na konto** (3 arkusze: `Closed Positions`, `Cash Operations`, `Open Positions`). Format opisuje sekcja 4, ustalona na trzech prawdziwych plikach z `sample-data/` (folder w `.gitignore`).                                                              |
| Aktualna wycena   | Z pliku: wartość pozycji otwartych z arkusza `Open Positions` (w PLN, na chwilę eksportu) plus gotówka policzona z operacji gotówkowych. Plik nie zawiera salda ani equity. UI zawsze pokazuje datę eksportu.                                                                         |
| Konta i waluty    | Wszystko w PLN. Trzy konta: **IKE**, **IKZE** i konto główne **My Trades**, które jest przelotowe (wpłata z zewnątrz, stąd przelew na IKE/IKZE). Każde ma osobny plik. Konto rozpoznajemy po numerze z arkuszy `Closed Positions`/`Cash Operations`. Dane sumujemy (z filtrem konta). |
| Grupowanie        | **Cykle per instrument.** Cykl trwa od pierwszego zakupu do momentu, gdy nie mam już żadnej sztuki. Ponowny zakup tej samej spółki otwiera nowy cykl, czyli nowy wiersz.                                                                                                              |
| Zysk/strata       | Zmiana ceny + dywidendy + opłaty (np. SEC fee). **Podatków nie wliczamy i nie pokazujemy** (IKE/IKZE). Operacje podatkowe zapisujemy w bazie, ale ukrywamy je w UI. Odsetki od wolnych środków liczą się tylko do wyniku całego portfela.                                             |
| ORM               | Drizzle ORM + sterownik `postgres` (postgres.js).                                                                                                                                                                                                                                     |
| Menedżer pakietów | **Wyłącznie pnpm.** Nie używamy `npm` ani `npx` (zasady w sekcji 2.1).                                                                                                                                                                                                                |
| Język             | UI po polsku, kod i nazwy w bazie po angielsku.                                                                                                                                                                                                                                       |
| Testy             | Poza zakresem MVP, opisane w `IDEAS.md`.                                                                                                                                                                                                                                              |

## 2. Stack i wersje

Wersje w rejestrze npm na dzień 2026-12-09. Instalujemy `@latest` przez pnpm, a dokładne wersje utrwala `pnpm-lock.yaml`.

| Narzędzie                 | Wersja                                     | Uwagi                                                                                                                                                                        |
| ------------------------- | ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Node.js                   | 24 (`.nvmrc`: `24`, zainstalowane 24.22.1) | Next 16 wymaga ≥ 20.9. Wersję wymuszają `.nvmrc`, `engines` (`>=24`) i `engine-strict`. Domyślny Node w terminalu to nadal 18.20, więc przed pracą trzeba wykonać `nvm use`. |
| pnpm                      | 12.28                                      | Instalacja przez `corepack enable`, a wersję przypina pole `packageManager` w `package.json`.                                                                                |
| Next.js                   | 16.5                                       | App Router, Turbopack, Server Actions, Cache Components (`"use cache"`, `cacheTag`).                                                                                         |
| React                     | 19.3                                       |                                                                                                                                                                              |
| TypeScript                | 7.0                                        | Ryzyko: jeśli `next build` nie obsłuży TS 7 (nowy kompilator natywny), przypinamy najnowszą wspieraną wersję 6.x lub 5.x i zapisujemy to w README.                           |
| Tailwind CSS              | 4.3                                        | Konfigurowany przez `shadcn init`.                                                                                                                                           |
| shadcn/ui                 | CLI 4.24                                   | Komponenty: button, card, table, dialog, alert-dialog, badge, input, select, tabs, toggle-group, pagination, skeleton, sonner, tooltip, separator, alert.                    |
| @tanstack/react-table     | 9.3                                        | Tylko do renderowania kolumn. Paginacja, sortowanie i filtrowanie dzieją się po stronie serwera.                                                                             |
| Drizzle ORM / drizzle-kit | 0.45 / 0.31                                | Migracje generowane do `drizzle/`.                                                                                                                                           |
| postgres (postgres.js)    | 4.3                                        |                                                                                                                                                                              |
| PostgreSQL                | 19 (`postgres:19-alpine`)                  | Jedyny kontener w `docker-compose.yml`.                                                                                                                                      |
| exceljs                   | 4.4                                        | Parsowanie XLSX. Pakiet `xlsx` z npm jest porzucony (0.18.5), więc go nie używamy.                                                                                           |
| zod                       | 4.6                                        | Walidacja wierszy z pliku i env.                                                                                                                                             |
| decimal.js                | najnowszy                                  | Arytmetyka kwot bez błędów float. W bazie kwoty są typu `numeric`.                                                                                                           |
| nuqs                      | najnowszy                                  | Stan tabeli w URL (`?q=&status=&page=&size=`).                                                                                                                               |
| next-themes               | najnowszy                                  | Tryb jasny i ciemny.                                                                                                                                                         |
| oxlint / oxfmt            | 1.97 / 0.82                                | Zamiast ESLint i Prettier.                                                                                                                                                   |

### 2.1 pnpm jako jedyny menedżer pakietów

| Zamiast                                | Używamy                                                                         |
| -------------------------------------- | ------------------------------------------------------------------------------- |
| `npm install`                          | `pnpm install`                                                                  |
| `npm install <pkg>` / `npm i -D <pkg>` | `pnpm add <pkg>` / `pnpm add -D <pkg>`                                          |
| `npm run <script>`                     | `pnpm <script>`                                                                 |
| `npx <tool>`                           | `pnpm dlx <tool>` (jednorazowo) lub `pnpm exec <tool>` (zainstalowany lokalnie) |
| `npm create next-app`                  | `pnpm create next-app@latest`                                                   |
| `npx shadcn add …`                     | `pnpm dlx shadcn@latest add …`                                                  |
| `npx drizzle-kit …`                    | `pnpm db:*` (skrypty) lub `pnpm exec drizzle-kit …`                             |

Pilnowanie zasady w repozytorium:

- pole `"packageManager": "pnpm@<wersja>"` w `package.json`, które razem z corepack wymusza właściwą wersję pnpm,
- skrypt `"preinstall": "node scripts/require-pnpm.mjs"`, który sprawdza `npm_config_user_agent` i blokuje `npm install` oraz `yarn` (bez `npx` i bez pobierania czegokolwiek),
- `"engines": { "node": ">=24", "pnpm": ">=12" }` oraz `engine-strict=true` w `.npmrc`,
- w repozytorium jest tylko `pnpm-lock.yaml`, a `package-lock.json` i `yarn.lock` są w `.gitignore`,
- `pnpm-workspace.yaml` z opcją `allowBuilds` (pnpm 12) wskazującą, które pakiety mogą uruchamiać skrypty instalacyjne; obecnie `sharp` i `unrs-resolver` są wyłączone, bo nie są potrzebne,
- README i wszystkie komendy w dokumentacji używają wyłącznie pnpm.

## 3. Architektura

```
Przeglądarka
  │  (form + File)            (RSC render)
  ▼                           ▲
Server Actions ──────────► Server Components ── odczyt ──┐
  uploadImport                 dashboard, preview         │
  confirmImport                                           ▼
  rejectImport ───── Drizzle ─────────────────────► PostgreSQL (docker)
        │
        └─ lib/xtb/parser (exceljs) → normalize → dedup
```

- **Zapis** odbywa się wyłącznie przez Server Actions: upload, zatwierdzenie i odrzucenie importu.
- **Odczyt** odbywa się w Server Components, które pytają bazę bezpośrednio przez Drizzle. Nie potrzebujemy API ani dodatkowego backendu.
- **Cykle i metryki** liczymy w TypeScripcie przy odczycie. Danych jest mało (setki lub tysiące wierszy), więc nie warto ich materializować. Wynik cache'ujemy przez `"use cache"` i `cacheTag("portfolio")`, a zatwierdzenie importu go unieważnia (`updateTag`).
- Server Actions domyślnie przyjmują żądania do 1 MB, dlatego ustawiamy `experimental.serverActions.bodySizeLimit = "10mb"`.

### Struktura katalogów

```
src/
  app/
    layout.tsx                 # header, nawigacja, ThemeProvider, Toaster
    page.tsx                   # Pulpit: KPI + tabela inwestycji
    import/page.tsx            # wybór pliku
    import/[id]/page.tsx       # podgląd importu (zatwierdź / odrzuć)
  actions/
    import.ts                  # uploadImport, confirmImport, rejectImport
  components/
    ui/                        # shadcn (generowane)
    dashboard/kpi-cards.tsx
    dashboard/investments-table.tsx
    dashboard/investments-toolbar.tsx   # search + filtr statusu
    dashboard/investment-dialog.tsx     # modal z transakcjami
    dashboard/table-pagination.tsx
    import/file-dropzone.tsx
    import/preview-tables.tsx
    common/money.tsx, pl-value.tsx      # formatowanie kwot / kolorowanie zysku i straty
  lib/
    db/schema.ts, db/client.ts
    xtb/parser.ts              # XLSX → surowe wiersze (wykrywanie arkuszy i nagłówków)
    xtb/normalize.ts           # surowe wiersze → typy domenowe (zod)
    xtb/dedup.ts               # klucze deduplikacji + porównanie z bazą
    portfolio/cycles.ts        # budowa cykli per instrument
    portfolio/metrics.ts       # KPI, zysk/strata cykli
    portfolio/query.ts         # filtr, sortowanie, paginacja, wyszukiwanie
    format.ts                  # Intl pl-PL (PLN, %, daty)
    env.ts
drizzle/                       # migracje SQL
docker-compose.yml
.env.example
```

## 4. Format pliku XTB i parser

Sekcja powstała na podstawie analizy trzech prawdziwych plików (`IKE_<numer>_<od>_<do>.xlsx`, `IKZE_…`, `PLN_…` z konta głównego „My Trades”). Plik jest po angielsku, zawiera jedno konto i trzy arkusze.

### 4.1 Co jest w pliku

| Arkusz             | Nagłówek (wiersze 1-4)                                                                                               | Tabela                                             | Wiersz sumy na końcu                        |
| ------------------ | -------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- | ------------------------------------------- |
| `Closed Positions` | `Account number`, `Date from (UTC)`, `Date to (UTC)`                                                                 | od wiersza 5, jeden wiersz na **każde zamknięcie** | `Instrument = "Profit/loss"` z sumą zysku   |
| `Cash Operations`  | jak wyżej                                                                                                            | od wiersza 5                                       | `Type = "Total"` z sumą wszystkich operacji |
| `Open Positions`   | `Account number`, `Data as of report generated` (czas eksportu), a niżej tabelka metryk `Open position value/profit` | od wiersza 9                                       | brak                                        |

Kolumny:

- **Closed Positions:** `Instrument, Ticker, Category, Type, Volume, Open Price, Open Time (UTC), Close Price, Close Time (UTC), Product, Profit/Loss, Gross Profit, Purchase Value, Sale Value, Commission, Open/Close Conversion Rate, Position ID, Comment` (m.in. puste `Stop Loss`, `Margin`, `Swap`, `Rollover`).
- **Cash Operations:** `Type, Instrument, Ticker, Category, Time, Amount, ID, Comment, Product, Position ID`.
- **Open Positions:** `Product, Instrument/Position, Ticker, Category, Type, Volume, Value, Current price, Open price, Open time (UTC), Net Profit %, Net Profit, Gross Profit, …`.

### 4.2 Ustalenia, które różnią się od pierwotnych założeń

1. **Brak salda i equity w pliku.** Wartość portfela trzeba policzyć: gotówka (suma wszystkich operacji gotówkowych konta) + wartość pozycji otwartych (sekcja 7).
2. **Wszystkie kwoty są już w PLN**, także dla akcji w USD (`Purchase Value`, `Sale Value`, `Value` zawierają przeliczenie po kursie, a `Open/Close Conversion Rate` jest tylko informacją). Ceny jednostkowe są w walucie instrumentu, więc nie liczymy z nich wartości.
3. **Czas jest w UTC** (`Time (UTC)`), więc zapisujemy go bez żadnej konwersji strefy.
4. **Numer konta bierzemy z arkuszy `Closed Positions`/`Cash Operations`.** W arkuszu `Open Positions` numer konta jest błędny: we wszystkich trzech plikach to numer konta głównego. Arkusz otwartych pozycji należy do konta z pozostałych arkuszy (kolumna `Product` się zgadza).
5. **Konto główne „My Trades” jest przelotowe.** Wpłata trafia na nie z zewnątrz (`Deposit`), a stąd przelewem na IKE/IKZE (`IKE deposit` / `IKZE deposit`, ujemne na koncie głównym i dodatnie na docelowym). Saldo konta głównego wynosi 0, a suma jego wpłat zewnętrznych równa się sumie przelewów na IKE i IKZE.
6. **Każdy arkusz kończy się wierszem sumy**, który trzeba pominąć, ale wykorzystujemy go do kontroli poprawności (sekcja 6).
7. **Częściowe zamknięcia dzielą `Position ID`.** Jedna pozycja kupiona jako 3,4 szt. i sprzedana w trzech zleceniach to trzy wiersze z tym samym `Position ID`. Koszt zakupu jest rozdzielany proporcjonalnie do wolumenu. Dlatego `Position ID` nie jest kluczem unikalnym (szczegóły w 4.3).
8. **Arkusz `Open Positions` ma dwa rodzaje wierszy:** wiersz zbiorczy instrumentu (kolumna `Type` pusta, brak czasu otwarcia) oraz wiersze pozycji (`Type = BUY`, w kolumnie `Instrument/Position` jest `Position ID`, jest `Open time`). Bierzemy tylko wiersze pozycji. Suma ich `Value` jest równa metryce `Open position value`, a zbiorcze wiersze policzone razem dałyby wartość dwukrotną.
9. **Nie parsujemy kolumny `Comment`.** Jej format bywa różny (`OPEN BUY 0.9658 @ 118.82` i `OPEN BUY YEXT.US 3/3.4046 @ 9.15`), a wszystko, czego potrzebujemy, jest w kolumnach strukturalnych.
10. **Pozycje z działań korporacyjnych** (np. `spinoff`) nie mają operacji zakupu w `Cash Operations` i mają koszt zakupu 0. Wynik procentowy takiego cyklu może być nieokreślony (sekcja 7).
11. **Typy operacji w próbce:** `Stock purchase`, `Stock sell`, `Deposit`, `IKE deposit`, `IKZE deposit`, `Dividend`, `Free funds interest`, `SEC fee`. Nie ma w niej wypłat ani podatków, więc te typy mapujemy po wzorcu nazwy (poniżej).
12. **Zależności zgodne z danymi (sprawdzone na wszystkich plikach):** `Profit/Loss = Gross Profit − Commission`; `Gross Profit = Sale Value − Purchase Value`; liczba i suma wierszy `Stock sell` równa się liczbie i sumie `Sale Value` w pozycjach zamkniętych.

### 4.3 Zasady parsera

1. Arkusze rozpoznajemy po nazwie, a wiersz nagłówka tabeli znajdujemy po znanych nazwach kolumn (nie po numerze wiersza). Komórki dat mogą być obiektami `Date` albo tekstem ISO, a `Position ID` i `ID` normalizujemy do tekstu.
2. Wiersze bez wymaganych pól (sumy, puste) pomijamy. Każdy pozostały wiersz przechodzi walidację `zod`, a błędny trafia do ostrzeżeń w podglądzie i nie przerywa importu.
3. Mapowanie `Type` operacji gotówkowej na `kind` (surowy typ zostaje w `raw_type`):

   | Wzorzec typu                             | `kind`                          |
   | ---------------------------------------- | ------------------------------- |
   | `Deposit`, `IKE deposit`, `IKZE deposit` | `deposit` (wpłata/przelew)      |
   | zawiera `withdraw`                       | `withdrawal`                    |
   | `Stock purchase` / `Stock sell`          | `stock_purchase` / `stock_sell` |
   | `Dividend`                               | `dividend`                      |
   | `Free funds interest`                    | `interest`                      |
   | zawiera `fee` (np. `SEC fee`)            | `fee`                           |
   | zawiera `tax`                            | `tax` (ukryty w UI)             |
   | inne                                     | `other` (z ostrzeżeniem)        |

4. Klucze deduplikacji:
   - **operacje gotówkowe:** `(account_id, ID)`. `ID` jest unikalny w pliku i stabilny między eksportami,
   - **pozycje zamknięte:** `dedup_key = Position ID | Close Time (ms) | Volume | Sale Value | Purchase Value | #n`, gdzie `#n` to numer wystąpienia identycznego wiersza w pliku. Na próbce sam `Position ID | Close Time | Volume` dawał kolizje: raz wiersz identyczny w każdej kolumnie, raz dwa wiersze różniące się tylko `Sale Value` o grosz. Wiersze identyczne są wymienne, więc liczy się tylko ich liczba,
   - **pozycje otwarte:** brak deduplikacji, bo to zrzut stanu (sekcja 5).

> Tymczasowe skrypty analizy zostały usunięte po etapie 3. Ich rolę przejął `pnpm xtb:verify` (`scripts/verify-xtb.mts`).

## 5. Model danych (Drizzle / PostgreSQL)

Kwoty to `numeric(18,2)`, wolumeny i ceny jednostkowe `numeric(20,6)`, czas `timestamptz`.

```
accounts
  id                serial PK
  xtb_account_no    text UNIQUE        -- z arkuszy Closed Positions / Cash Operations
  product           text               -- "IKE" | "IKZE" | "My Trades" (z kolumny Product)
  created_at

imports
  id                uuid PK
  account_id        FK accounts
  file_name         text
  file_sha256       text               -- do ostrzeżenia „ten plik był już wgrany”
  date_from, date_to  timestamptz      -- zakres eksportu (UTC)
  exported_at       timestamptz        -- „Data as of report generated”
  open_value        numeric(18,2)      -- metryka „Open position value”
  open_profit       numeric(18,2)      -- metryka „Open position profit”
  file_totals       jsonb              -- wiersze sum z pliku, do kontroli: cash_total, closed_total
  status            enum(pending, confirmed, rejected)
  staged            jsonb NULL         -- sparsowane NOWE rekordy (tylko gdy pending)
  summary           jsonb              -- liczniki: nowe / pominięte / ostrzeżenia
  created_at, decided_at

cash_operations                         -- append-only
  id                bigserial PK
  account_id, import_id
  xtb_id            text               -- kolumna ID
  raw_type          text
  kind              enum(deposit, withdrawal, stock_purchase, stock_sell,
                         dividend, interest, fee, tax, other)
  occurred_at       timestamptz
  amount            numeric(18,2)
  ticker, instrument_name, category   text NULL
  position_id       text NULL
  comment           text
  UNIQUE(account_id, xtb_id)

closed_positions                        -- append-only, jeden wiersz na zamknięcie
  id                bigserial PK
  account_id, import_id
  position_id       text               -- NIE jest unikalny (częściowe zamknięcia)
  dedup_key         text               -- patrz 4.3
  ticker, instrument_name, category   text
  volume            numeric(20,6)
  open_price, close_price             numeric(20,6)
  opened_at, closed_at                timestamptz
  purchase_value, sale_value, gross_profit, profit_loss, commission   numeric(18,2)
  comment           text NULL          -- np. „SNT.PL spinoff”
  UNIQUE(account_id, dedup_key)

open_positions                          -- zrzut stanu z danego importu
  id                bigserial PK
  account_id, import_id (ON DELETE CASCADE)
  position_id       text
  ticker, instrument_name, category   text
  volume            numeric(20,6)
  value             numeric(18,2)      -- aktualna wartość w PLN
  net_profit        numeric(18,2)      -- koszt zakupu = value − net_profit
  open_price, current_price           numeric(20,6)
  opened_at         timestamptz
```

**Dlaczego pozycje otwarte są w osobnej tabeli:** pozycja otwarta to stan, a nie operacja, i zmienia się z każdym eksportem (cena rynkowa, a później zamknięcie). Każdy zatwierdzony import dodaje własny zrzut, a starych nie zmieniamy. Za „aktualny” uznajemy zrzut z importu o najnowszym `exported_at` dla danego konta, a nie z ostatnio wgranego pliku. Dzięki temu wgranie starszego pliku nie cofa stanu.

Pozycja otwarta i zamknięta nie wymaga deduplikacji między sobą, bo opisują różne części wolumenu. Pozycja zamknięta częściowo występuje w obu (zamknięta część i pozostała otwarta część) i nie jest liczona podwójnie.

## 6. Przepływ importu i deduplikacja

1. `/import`: użytkownik wybiera lub przeciąga plik `.xlsx`.
2. Akcja `uploadImport(formData)`:
   - parsuje plik i rozpoznaje konto (tworzy rekord `accounts`, jeśli go nie ma),
   - wykonuje **kontrole poprawności** na wierszach sum z pliku i pokazuje je w podglądzie: suma operacji gotówkowych równa się wierszowi `Total`, suma `Profit/Loss` pozycji zamkniętych równa się wierszowi `Profit/loss`, suma `Value` pozycji otwartych równa się metryce `Open position value`. Rozbieżność to ostrzeżenie o możliwym błędzie parsowania,
   - wykrywa **lukę w danych**: jeśli `date_from` pliku jest późniejszy niż `date_to` ostatniego zatwierdzonego importu konta, brakuje operacji z przedziału pomiędzy. Saldo gotówki liczymy z sumy wszystkich operacji, więc luka zafałszowałaby wartość portfela. W podglądzie jest czerwone ostrzeżenie,
   - liczy SHA-256 pliku. Jeśli plik był już zatwierdzony, w podglądzie pojawi się ostrzeżenie (nie blokada),
   - sprawdza jednym zapytaniem, które klucze deduplikacji są już w bazie,
   - zapisuje `imports` ze statusem `pending` i tylko **nowymi** rekordami w `staged`,
   - przekierowuje na `/import/[id]`.
3. `/import/[id]` pokazuje podgląd (opis UI w sekcji 8).
4. `confirmImport(id)` w jednej transakcji:
   - wstawia rekordy z `staged` przez `INSERT … ON CONFLICT DO NOTHING`, co chroni przed wyścigiem i podwójnym kliknięciem,
   - zapisuje zrzut pozycji otwartych,
   - ustawia `status = confirmed`, czyści `staged` i unieważnia cache `portfolio`,
   - przekierowuje na pulpit i pokazuje toast „Dodano N rekordów”.
5. `rejectImport(id)` ustawia `status = rejected`, czyści `staged` i przekierowuje na `/import`.

Gwarancja z wymagań: istniejące rekordy nigdy nie są aktualizowane ani usuwane. Tabele operacji są tylko uzupełniane (append-only), a unikalne indeksy wymuszają to na poziomie bazy.

**Zalecenie dla użytkownika:** eksportuj plik zawsze od daty końcowej poprzedniego eksportu (lub wcześniej). Nakładanie się zakresów jest bezpieczne, a luka nie.

## 7. Logika domenowa

### KPI portfela (dla wybranego konta lub sumy kont)

| KPI               | Wzór                                                                                                              |
| ----------------- | ----------------------------------------------------------------------------------------------------------------- |
| Wpłacono łącznie  | Σ `amount` operacji `deposit` i `withdrawal` ze wszystkich kont. **Przelewy między kontami własnymi się znoszą.** |
| Gotówka           | Σ `amount` wszystkich operacji gotówkowych konta                                                                  |
| Wartość portfela  | Gotówka + `open_value` z najnowszego zrzutu konta (czyli Σ `value` jego pozycji otwartych)                        |
| Zysk/strata (PLN) | Wartość portfela − Wpłacono łącznie                                                                               |
| Zysk/strata (%)   | Zysk/strata ÷ Wpłacono łącznie × 100                                                                              |
| Stan na           | `exported_at` najnowszego zrzutu (dla sumy kont najstarsza z tych dat, żeby nie zawyżać aktualności)              |

Dlaczego „wpłacono” to suma po wszystkich kontach: wpłata zewnętrzna `+X` na koncie głównym i przelew `−X` z niego na IKE znoszą się, a `+X` na IKE zostaje. Wynik jest więc taki sam niezależnie od tego, czy plik konta głównego został wgrany, i nigdy nie liczy tych samych pieniędzy dwa razy. Przy filtrze na jedno konto widać wpłaty netto na to konto.

**Sprawdzone na próbce:** dla IKE i IKZE zysk wyliczony jako `wartość − wpłaty` zgadza się co do grosza z sumą składników: zrealizowany wynik pozycji zamkniętych + niezrealizowany wynik pozycji otwartych (`Open position profit`) + dywidendy + odsetki + opłaty. Ta zależność jest dodatkowym testem poprawności przy implementacji.

**Podatki:** w próbce ich nie ma (IKE/IKZE). Jeśli operacje typu `tax` się pojawią, nie pokazujemy ich w UI i nie wliczamy do wyniku cykli. Z wyniku portfela odejmujemy ich sumę (czyli dodajemy z powrotem), a wartość portfela pozostaje faktycznym stanem konta.

### Cykle inwestycji (`lib/portfolio/cycles.ts`)

Każda pozycja to przedział `[opened_at, closed_at]`, gdzie `closed_at = ∞` dla pozycji otwartej. Źródła: wiersze `closed_positions` oraz `open_positions` z najnowszego zrzutu konta.

Algorytm dla każdej pary (konto, ticker):

1. Sortujemy przedziały po `opened_at`.
2. Scalamy nakładające się przedziały. Jeśli kolejna pozycja otwiera się po zamknięciu wszystkich wcześniejszych, zaczyna się nowy cykl.
3. Cykl jest **otwarty**, jeśli zawiera choć jedną pozycję otwartą. W przeciwnym razie jest zamknięty, a datą zamknięcia jest `max(closed_at)`.
4. Dywidendy i opłaty (`kind = dividend` lub `fee`, ten sam ticker) przypisujemy do cyklu, w którego przedziale wypadają. Jeśli wypadają po zamknięciu cyklu, trafiają do ostatniego cyklu przed nimi, a jeśli przed pierwszym cyklem, do pierwszego.

Ten sam instrument na IKE i na IKZE to dwa osobne wiersze (cykle są per konto). Przy widoku „Wszystkie konta” wiersz ma badge z nazwą konta.

Na próbce algorytm daje 10 cykli (IKE, 9 instrumentów) i 32 cykle (IKZE, 29 instrumentów), po 2 otwarte na konto.

### Metryki cyklu

| Pole                  | Wzór                                                                                                              |
| --------------------- | ----------------------------------------------------------------------------------------------------------------- |
| Liczba transakcji     | liczba wierszy (zamknięć i pozycji otwartych) w cyklu                                                             |
| Zainwestowano         | Σ `purchase_value` (zamknięte) + Σ (`value` − `net_profit`) (otwarte)                                             |
| Wartość               | Σ `sale_value` (zamknięte) + Σ `value` (otwarte)                                                                  |
| Dywidendy             | Σ dywidend przypisanych do cyklu                                                                                  |
| Opłaty                | Σ `commission` i opłat typu `fee` przypisanych do cyklu                                                           |
| **Zysk/strata (PLN)** | Wartość − Zainwestowano + Dywidendy + Opłaty (opłaty są ujemne)                                                   |
| **Zysk/strata (%)**   | Zysk/strata ÷ Zainwestowano × 100. Gdy `Zainwestowano = 0` (np. samo `spinoff`), pokazujemy „—” zamiast procentu. |

Suma wyników cykli różni się od wyniku portfela o odsetki od wolnych środków (`interest`) i opłaty, których nie da się przypisać do instrumentu. W UI wyjaśnia to tooltip z konkretną kwotą różnicy.

### Sortowanie, filtrowanie, wyszukiwanie, paginacja (`lib/portfolio/query.ts`)

- **Sortowanie:** najpierw cykle otwarte, posortowane malejąco po dacie ostatniej transakcji. Potem cykle zamknięte, malejąco po dacie zamknięcia (najdawniej zamknięte są na końcu).
- **Filtr statusu:** `all` (domyślnie), `open`, `closed`.
- **Wyszukiwanie:** po tickerze i nazwie instrumentu, bez rozróżniania wielkości liter i polskich znaków. Input działa na żywo z debounce 750 ms, a każda zmiana frazy lub filtra wraca do strony 1.
- **Paginacja:** `size ∈ {15, 30, 50, 100}`, domyślnie 15. Nieprawidłowa wartość w URL przechodzi na domyślną.
- Cały stan tabeli trzymamy w URL (`nuqs`), więc odświeżenie strony go nie gubi, a link można udostępnić.

## 8. UI i UX

Zasady: jeden główny ekran (pulpit), import jako osobny krok, kwoty w formacie `pl-PL` (`12 345,67 zł`), zysk na zielono, strata na czerwono (zawsze ze znakiem `+`/`−`, bo sam kolor nie wystarcza), tryb jasny i ciemny, układ responsywny (na mobile tabela przewija się w poziomie, a KPI układają się w siatkę 2×2).

### Layout

```
┌────────────────────────────────────────────────────────────────────┐
│ ◆ XTB Tracker        Pulpit   Import            [Konto: Wszystkie▾] ◐ │
└────────────────────────────────────────────────────────────────────┘
```

### Pulpit `/`

```
Stan na 08.12.2026 (data ostatniego eksportu)

┌──────────────┐ ┌──────────────┐ ┌──────────────┐ ┌──────────────┐
│ Wpłacono      │ │ Wartość       │ │ Zysk/strata   │ │ Zwrot         │
│ 48 000,00 zł │ │ 55 312,40 zł │ │ +7 312,40 zł │ │ +15,23 %     │
└──────────────┘ └──────────────┘ └──────────────┘ └──────────────┘

Inwestycje
┌──────────────────────────┐  [ Wszystkie | Otwarte | Zamknięte ]
│ 🔍 Szukaj instrumentu…    │
└──────────────────────────┘
┌──────────┬──────────┬────┬─────────────────────┬───────────┬───────────┬─────────┬─────────────┬────────┐
│Instrument│ Status   │ Tr.│ Okres               │Zainwest.  │ Wartość   │Dywidendy│ Zysk/strata │   %    │
├──────────┼──────────┼────┼─────────────────────┼───────────┼───────────┼─────────┼─────────────┼────────┤
│VWCE.DE   │● Otwarta │ 14 │ 03.2023 – teraz     │ 21 000,00 │ 25 870,10 │    0,00 │ +4 870,10   │ +23,2% │
│PKN.PL    │○ Zamkn.  │  5 │ 01.2024 – 06.2025   │  4 200,00 │  4 610,00 │  180,00 │   +584,00   │ +13,9% │
│ …        │          │    │                     │           │           │         │             │        │
└──────────┴──────────┴────┴─────────────────────┴───────────┴───────────┴─────────┴─────────────┴────────┘
Wierszy na stronę [15 ▾]            1–15 z 87          ‹  1  2  3  4  ›
```

- Cały wiersz jest klikalny (z `cursor-pointer`, `hover` i obsługą klawiatury: Enter/Spacja) i otwiera modal.
- Kolumna „Tr.” to badge `×14` z tooltipem „Zsumowano 14 transakcji”.
- Jeśli symbol ma więcej niż jeden cykl, przy nazwie pojawia się mały dopisek „cykl 2”.
- Podczas zmiany filtra, wyszukiwania lub strony tabela pokazuje stan ładowania (`useTransition` + przyciemnienie).
- **Pusty stan** (brak importów): karta z ilustracją-ikoną, tekstem „Nie masz jeszcze danych” i przyciskiem „Wgraj plik z XTB”.
- **Brak wyników wyszukiwania:** „Brak inwestycji pasujących do «…»” i przycisk „Wyczyść filtry”.

### Modal szczegółów inwestycji

```
┌ VWCE.DE · Otwarta ────────────────────────────────────────── ✕ ┐
│ 03.03.2023 – teraz · 14 transakcji · konto IKE                  │
│                                                                 │
│ Zainwestowano  Wartość      Dywidendy  Prowizje  Zysk/strata    │
│ 21 000,00 zł   25 870,10 zł 0,00 zł    0,00 zł   +4 870,10 zł   │
│                                                   +23,19 %      │
│ Transakcje                                                      │
│ ┌──────┬────────┬───────────────────┬───────────────────┬──────┐│
│ │Wolum.│ Kupno  │ Sprzedaż          │ Zakup → Wartość   │ Wynik││
│ │ 3    │03.03.23│ —  (otwarta)      │ 1 500 → 1 860     │ +360 ││
│ │      │ 500,00 │                   │                   │+24 % ││
│ │ 2    │05.04.23│ 12.06.24  612,30  │ 1 010 → 1 224     │ +214 ││
│ └──────┴────────┴───────────────────┴───────────────────┴──────┘│
│ Dywidendy (jeśli są): data · kwota                              │
└─────────────────────────────────────────────────────────────────┘
```

Modal to shadcn `Dialog`, który na mobile otwiera się jako pełny ekran. Dane do modala pochodzą z już policzonych cykli, więc nie wymagają dodatkowego zapytania. Transakcje są posortowane chronologicznie po dacie kupna.

### Import `/import`

```
Import danych z XTB
┌───────────────────────────────────────────────────────────┐
│                     ⬆                                      │
│     Przeciągnij plik .xlsx tutaj lub kliknij, aby wybrać   │
│     Eksport z xStation: Historia konta → Eksportuj (XLSX)  │
└───────────────────────────────────────────────────────────┘
                                          [ Przeanalizuj plik ]
```

- Walidacja po stronie klienta (rozszerzenie i rozmiar do 10 MB) i serwera.
- Podczas parsowania przycisk jest w stanie ładowania (`useActionState` / `pending`).
- Błąd parsowania (np. to nie jest plik XTB) pokazuje czytelny `Alert` w miejscu, bez przeładowania strony.

### Podgląd importu `/import/[id]`

```
Podgląd importu · konto 12345678 (IKE) · eksport z 08.12.2026
┌────────────────┐ ┌────────────────┐ ┌────────────────┐
│ Nowe operacje   │ │ Nowe zamknięte  │ │ Pominięte       │
│ gotówkowe: 12   │ │ pozycje: 3      │ │ (już w bazie): 241│
└────────────────┘ └────────────────┘ └────────────────┘
⚠ Ostrzeżenia (2) ▸ (rozwijane: nieznane typy operacji, błędne wiersze)

[ Operacje gotówkowe (12) | Pozycje zamknięte (3) | Pozycje otwarte (8) ]
┌ tabela nowych rekordów aktywnej zakładki ──────────────────────────┐
└────────────────────────────────────────────────────────────────────┘

────────────────────────────────────────────── (sticky na dole) ──────
                                  [ Odrzuć ]  [ Zatwierdź import (15) ]
```

- Pod kartami podsumowania jest rząd **kontroli poprawności** (✓/✗): suma operacji = wiersz `Total`, suma wyników zamkniętych = wiersz `Profit/loss`, suma wartości otwartych = `Open position value`. Gdy brakuje danych z przedziału między eksportami, pojawia się czerwone ostrzeżenie o luce.
- „Pozycje otwarte” to snapshot stanu. Opis pod zakładką: „Zastąpi aktualny stan otwartych pozycji (wycena na dzień eksportu)”.
- Jeśli nie ma żadnych nowych rekordów, pojawia się komunikat „Wszystkie operacje z tego pliku są już w bazie”, a przycisk zmienia się na „Zaktualizuj tylko wycenę”. Taki import nadal ma sens, bo odświeża ceny otwartych pozycji.
- Jeśli plik jest starszy niż najnowszy zatwierdzony import konta, widać informację, że wycena nie zostanie zmieniona.
- „Odrzuć” wymaga potwierdzenia w `AlertDialog`. „Zatwierdź” blokuje się po kliknięciu.
- Import, który był już zatwierdzony lub odrzucony, jest tylko do odczytu i nie ma przycisków.

## 9. Etapy implementacji

**Etap 0. Przygotowanie**

- Node 24 (`.nvmrc` istnieje), `corepack enable` (pnpm), sprawdzenie, czy Docker działa.
- Przykładowy plik XLSX w `sample-data/`.

**Etap 1. Szkielet i narzędzia**

- Szkielet Next.js 16 (utworzony przez `create-next-app`, potem dostosowany: kod przeniesiony do `src/`, alias `@/*` wskazuje na `src/*`, usunięty ESLint).
- Konfiguracja pnpm według sekcji 2.1: `packageManager`, `engines`, `preinstall` (`scripts/require-pnpm.mjs`), `.npmrc`, `pnpm-workspace.yaml`. Usunięcie ewentualnego `package-lock.json`.
- Dodanie oxlint (`.oxlintrc.json`, z pluginami react, typescript, nextjs, import i jsx-a11y; pliki `src/components/ui` są wyłączone z lintu i formatowania) oraz oxfmt (`.oxfmtrc.json`).
- Skrypty: `dev`, `build`, `start`, `lint`, `lint:fix`, `format`, `format:check`, `typecheck`. Skrypty `db:up`, `db:down`, `db:generate`, `db:migrate`, `db:studio` dochodzą w etapie 2, razem z `docker-compose.yml` i Drizzle.
- `pnpm dlx shadcn@latest init` i `pnpm dlx shadcn@latest add …` (komponenty), layout z headerem, `ThemeProvider`, `Toaster`.
- `.gitignore` (z `sample-data/` i `.env*`), `.env.example`, `README.md` (uruchomienie).
- Sprawdzenie kompatybilności TS 7 z `next build`.

**Status etapu 1: zrobiony.** `pnpm lint`, `pnpm format:check`, `pnpm typecheck` i `pnpm build` przechodzą na Node 24 z TypeScriptem 7.0.2 (zgodność potwierdzona, więc nie trzeba przypinać starszej wersji). Zainstalowano komponenty shadcn (styl `base-nova`, oparty o Base UI): button, card, table, dialog, alert-dialog, badge, input, select, tabs, toggle-group, pagination, skeleton, sonner, tooltip, separator, alert.

**Etap 2. Baza danych**

- `docker-compose.yml`: tylko `postgres:19-alpine`, wolumen nazwany (zamontowany w `/var/lib/postgresql`, bo od wersji 18 obraz trzyma dane w podkatalogu wersji), healthcheck `pg_isready`, port **5433** na `127.0.0.1` (5432 zajmuje lokalny Postgres.app), dane logowania z `.env`.
- Schemat Drizzle (sekcja 5, dopasowany do analizy plików), `drizzle.config.ts`, pierwsza migracja, klient DB jako singleton (bezpieczny dla HMR).
- `lib/env.ts` z walidacją `DATABASE_URL` (zod).

**Status etapu 2: zrobiony.** `pnpm db:up` uruchamia `postgres:19-alpine` (healthy), a `pnpm db:migrate` tworzy 5 tabel z migracji `drizzle/0000_*.sql`. Sprawdzono w samej bazie, że unikalne indeksy odrzucają duplikaty, `ON CONFLICT DO NOTHING` zachowuje pierwotny wiersz, a zły enum jest odrzucany. Klient Drizzle działa w Next.js, a brak `DATABASE_URL` daje czytelny błąd. Pakiet `postgres` ma wersję 4.3.0.

**Etap 3. Parser XTB**

- Analiza przykładowych plików: **zrobiona**, wyniki w sekcji 4.
- `parser.ts`, `normalize.ts` (zod i mapowanie typów), `dedup.ts` według zasad z sekcji 4.3.
- Weryfikacja: `pnpm xtb:verify` (`scripts/verify-xtb.mts`) parsuje pliki z `sample-data/` i sprawdza kontrole sum z pliku, unikalność i stabilność kluczy deduplikacji, symulację ponownego importu oraz zależność z sekcji 7 (wartość − wpłaty = suma składników, osobno dla każdego konta i dla sumy).

**Status etapu 3: zrobiony.** Moduł `src/lib/xtb`: `parser.ts` (odczyt arkuszy po nazwach kolumn), `normalize.ts` (walidacja zod, mapowanie typów operacji), `dedup.ts` (klucze i podział na nowe/znane), `checks.ts` (kontrole sum), `parse.ts` (`parseXtbFile`), `types.ts`, `numbers.ts`. `pnpm xtb:verify` przechodzi na wszystkich trzech plikach, a pliki uszkodzone, bez arkuszy, z mieszanymi kontami lub błędnymi wierszami dają czytelne komunikaty polskie (błędny wiersz jest pomijany z ostrzeżeniem, a kontrola sum wykrywa jego brak).

Uwagi do etapu 4: `parseXtbFile` zwraca daty jako `Date`, więc przy zapisie do `imports.staged` (jsonb) trzeba je zserializować i po odczycie sparsować ponownie. `exceljs` działa po stronie serwera i może wymagać wpisu w `serverExternalPackages` w `next.config.ts`. Kontrole luki w danych i duplikatu pliku (SHA-256) wymagają bazy, więc powstaną w akcji `uploadImport`.

**Etap 4. Przepływ importu**

- Akcje `uploadImport`, `confirmImport`, `rejectImport` (zwracają typowany wynik, a błędy pokazują się jako `Alert` lub toast).
- Strony `/import` i `/import/[id]` z dropzone, podsumowaniem, zakładkami, ostrzeżeniami i stickiem z akcjami.
- Sprawdzenie ręczne: import pliku, ponowny import tego samego pliku (0 nowych), import nowszego pliku (tylko różnica), odrzucenie.

**Status etapu 4: zrobiony.** Przepływ działa od pliku do zatwierdzonych danych:

- **Akcje** (`src/actions/import.ts`): `uploadImport`, `confirmImport`, `rejectImport`. Logika jest w `src/lib/import/service.ts`, a odczyt i zapis `staged` (z odtwarzaniem dat) w `staged.ts`.
- **Strony:** `/import` (pole wyboru pliku z przeciąganiem, walidacją po stronie klienta i serwera oraz kartą „Dane w bazie”, która pokazuje, do kiedy sięgają dane każdego konta) i `/import/[id]` (podgląd: ostrzeżenia, karty podsumowania, kontrole sum, zakładki z nowymi rekordami, pasek akcji).
- **Zatwierdzenie** jest jedną transakcją z blokadą wiersza importu (`FOR UPDATE`) i `ON CONFLICT DO NOTHING`. Po sukcesie następuje przekierowanie na `/?imported=N`, gdzie `ImportedToast` pokazuje toast i czyści parametr z adresu.

Odstępstwa i ustalenia:

- Konto (`accounts`) powstaje już przy wgraniu pliku, więc odrzucony import zostawia konto bez danych. Pulpit (etap 6) pokazuje tylko konta z zatwierdzonym importem.
- Przycisk zatwierdzenia ma trzy warianty: „Zatwierdź import (N)”, „Zaktualizuj tylko wycenę” (brak nowych rekordów) oraz wyłączony „Brak zmian do zatwierdzenia” (brak nowych rekordów i plik starszy niż ostatni import konta).
- Luka w danych jest wykrywana względem końca zakresu ostatniego zatwierdzonego importu konta. Dziury między wcześniejszymi importami nie są wykrywane (patrz `IDEAS.md`).
- Strony błędów (`notFound()`) mają treść po polsku, ale **status HTTP 200**, bo `notFound()` wywołuje się w strumieniu za `Suspense`, po wysłaniu powłoki strony. W lokalnej aplikacji nie ma to znaczenia.
- Aplikacja nie ma logowania, więc Server Actions są dostępne dla każdego, kto dotrze do serwera. Uruchamiamy ją lokalnie i nie wystawiamy do internetu.

Weryfikacja:

- `pnpm import:verify` (`scripts/verify-import.mts`) sprawdza przepływ na prawdziwej bazie: podgląd nic nie zapisuje, zatwierdzenie, ponowny import tego samego pliku (0 nowych), nowszy plik (tylko różnica, a zmieniona kwota istniejącej operacji nie nadpisuje oryginału), odrzucenie, wyścig dwóch zatwierdzeń oraz wykrywanie luki. Skrypt działa wyłącznie na bazie o nazwie kończącej się na `_test`.
- Scenariusz w prawdziwej przeglądarce (Chrome, Playwright uruchomiony poza repozytorium) przeszedł w całości: wybór pliku, błędy klienta i serwera, podgląd i zakładki, zatwierdzenie z toastem, widok tylko do odczytu, duplikat pliku, odrzucenie, nieprawidłowe adresy i brak błędów w konsoli.

**Etap 5. Logika portfela**

- `cycles.ts`, `metrics.ts`, `query.ts`, `format.ts` i cache z `cacheTag("portfolio")`.

**Status etapu 5: zrobiony.** Logika leży w `src/lib/portfolio/` i jest podzielona na czyste warstwy bez zależności od bazy, ładowanie danych oraz cienką warstwę cache:

- `types.ts` (dane wejściowe i wyniki), `cycles.ts` (grupowanie pozycji w cykle), `metrics.ts` (zysk cyklu, KPI), `build.ts` (`buildPortfolio`: konta, KPI per konto i łącznie, cykle), `query.ts` (parametry adresu, wyszukiwanie, filtr, sortowanie, paginacja).
- `data.ts` (`server-only`) czyta bazę: ostatni zatwierdzony import każdego konta, sumy operacji gotówkowych wg rodzaju, dywidendy i opłaty, zamknięte pozycje oraz pozycje otwarte wyłącznie z najnowszego zrzutu.
- `get-portfolio.ts`: `getPortfolio()` z `"use cache"`, `cacheTag("portfolio")` i `cacheLife("max")`. Unieważnia go `updateTag("portfolio")` po zatwierdzeniu importu.

Odstępstwa i ustalenia:

- Pozycje należą do jednego cyklu, gdy ich przedziały czasu się nakładają lub stykają (pozycja otwarta trwa „w nieskończoność”). Wypłaty i opłaty trafiają do ostatniego cyklu instrumentu, który zaczął się nie później niż w chwili zdarzenia, a wcześniejsze do pierwszego cyklu. Zdarzenia bez tickera lub z nieznanym tickerem są „nieprzypisane”.
- Koszty pozycji (prowizje, opłaty regulacyjne) to `profit_loss − (sprzedaż − zakup)`, więc wynik transakcji = wartość − zakup + koszty.
- Zysk portfela = wartość − wpłaty (podatki dodawane z powrotem, żeby nie były widoczne w wyniku). Różnica względem sumy cykli (`unallocated`) to odsetki od gotówki i ewentualna reszta. Na danych przykładowych reszta wynosi 0, więc cały wynik wyjaśniają cykle i odsetki. Pulpit pokaże to w tooltipie.
- Procent jest `null` (w UI „—”), gdy podstawa wynosi 0 (np. pozycja z wydzielenia spółki bez kosztu zakupu albo brak wpłat).
- Wynik z cache musi być serializowalny: kwoty są tekstem, a daty `Date` (sprawdzone, że przeżywają cache).
- `getPortfolio()` trzeba wołać dopiero po odczytaniu danych runtime (np. `await searchParams`), inaczej zapytanie do bazy wykonałoby się podczas `next build`.

Weryfikacja:

- `pnpm portfolio:verify` (`scripts/verify-portfolio.mts`): część 1 na danych syntetycznych (cykle, przypisywanie wypłat, metryki, KPI, zapytania), część 2 na plikach z `sample-data/` przez bazę testową: liczba cykli i transakcji, tożsamości zysku, zgodność gotówki i wpłat z plikami, kolejność, paginacja, wyszukiwanie oraz zachowanie przy nowszym i starszym zrzucie pozycji otwartych. Działa wyłącznie na bazie `_test`.
- Cache sprawdzony na serwerze produkcyjnym w Chrome: wynik jest stały do zatwierdzenia importu przez interfejs, a po nim odświeża się (`updateTag`).

**Etap 6. Pulpit**

- KPI, przełącznik konta, toolbar (wyszukiwanie z debounce 750 ms i filtr statusu), tabela, paginacja z wyborem rozmiaru strony, modal szczegółów, stany puste i ładowania.

**Status etapu 6: zrobiony.** Pulpit (`src/app/page.tsx` i `src/components/dashboard/`):

- Strona to cienka powłoka: nagłówek i `Suspense` ze szkieletem, a w środku komponent serwerowy, który najpierw czyta `searchParams`, potem woła `getPortfolio()` i `queryInvestments()`. Do klienta trafiają tylko wiersze bieżącej strony (z transakcjami, więc modal nie robi dodatkowych zapytań).
- Stan tabeli (`account`, `status`, `q`, `page`, `size`) jest w adresie URL przez `nuqs` (`shallow: false`, więc każda zmiana renderuje stronę na serwerze, a `useTransition` przyciemnia tabelę). `NuqsAdapter` jest w `layout.tsx`. Parametry czysto domyślne nie trafiają do URL.
- Wyszukiwanie: pole reaguje od razu, a adres i zapytanie aktualizują się 750 ms po ostatnim znaku (`limitUrlUpdates: debounce(750)`, `history: "replace"`). Zmiana frazy, statusu, konta lub rozmiaru strony wraca na stronę 1.
- Komponenty: `kpi-cards` (4 karty z tooltipami, w tym rozbicie wyniku na inwestycje i odsetki), `account-switcher`, `investments-toolbar` (wyszukiwanie i filtr statusu z licznikami), `investments-table`, `table-pagination` (15/30/50/100, numery stron z wielokropkiem), `cycle-dialog` (modal), `dashboard-skeleton`. Dodane też `Percent` i formatowanie `formatMonth`, `formatSignedPercent`.

Odstępstwa i ustalenia:

- Modal pokazuje przy każdej transakcji cenę kupna i sprzedaży za jednostkę (dla pozycji otwartej bieżącą cenę) w walucie instrumentu. Plik XTB **nie podaje waluty**, więc `src/lib/portfolio/currency.ts` wnioskuje ją z końcówki symbolu (`.US` USD, `.PL` PLN, `.DE` i inne giełdy strefy euro EUR itd.), a dla Londynu (`.UK`) z przelicznika PLN na jednostkę ceny (`koszt zakupu / (wolumen × cena)`: poniżej 0,2 to GBX, od 4,5 GBP, w przeciwnym razie USD). Jest to heurystyka, więc modal zaznacza, że waluta jest wywnioskowana. Gdy giełdy nie da się rozpoznać, cena jest bez waluty. Kolumn „Open/Close Conversion Rate” z pliku nie zapisujemy, bo wymagałoby to zmiany schematu i uzupełniania już zaimportowanych rekordów.
- Przełącznik konta jest na pulpicie, a nie w nagłówku aplikacji, bo potrzebuje listy kont z bazy, a nagłówek jest statyczny. Konto główne (przelotowe, bez własnych inwestycji) nie jest na liście, ale zawsze liczy się do widoku „Wszystkie konta”.
- Nieznane konto z adresu działa jak „Wszystkie konta”, a nieprawidłowe parametry wracają do wartości domyślnych.
- Cały wiersz jest klikalny myszą, a dla klawiatury (Tab, Enter, Spacja) służy przycisk w pierwszej kolumnie. Dzięki temu nie trzeba nadawać roli elementowi `<tr>`.
- Kwoty zawsze mają separator tysięcy (`useGrouping: "always"`), bo `pl-PL` domyślnie pomija go przy liczbach czterocyfrowych, przez co kolumny wyglądały niespójnie.
- Next.js zachowuje w DOM ukryte poprzednie strony (np. podgląd importu po przejściu na pulpit), więc w testach przeglądarkowych selektory trzeba zawężać do widocznej strony.

Weryfikacja (Chrome, produkcyjny build, baza testowa z plikami przykładowymi): KPI zgodne z `portfolio:verify`, filtr statusu, wyszukiwanie z debounce (URL zmienia się po ≥ 750 ms, nie wcześniej), brak wyników i „Wyczyść filtry”, paginacja i zmiana rozmiaru, modal (mysz, Enter na przycisku, Escape), przełącznik konta, odświeżenie zachowujące stan, nieprawidłowe parametry, widok mobilny bez poziomego przewijania strony, tryb ciemny, pusty stan oraz pełny przepływ „wgraj plik → zatwierdź → pulpit z toastem” bez błędów w konsoli.

**Etap 7. Dopracowanie**

- Dostępność (focus, aria-labels, obsługa klawiatury w tabeli), widok mobilny, tooltipy wyjaśniające wzory, `error.tsx` i `not-found.tsx`.
- `pnpm lint`, `pnpm format:check`, `pnpm typecheck` i `pnpm build` bez błędów.
- Uzupełnienie README.

**Status etapu 7: zrobiony.**

- **Strony błędów:** `src/app/error.tsx` (granica błędów z przyciskiem „Spróbuj ponownie” i podpowiedzią o `pnpm db:up`), `src/app/global-error.tsx` (gdy zawiedzie układ strony) i `src/app/not-found.tsx`. W tej wersji Next.js propsem błędu jest `retry` (a nie `reset`) i `error` ma typ `unknown`.
- **Dostępność:** link „Przejdź do treści”, podpis tabeli dla czytników ekranu, tooltipy wzorów dostępne z klawiatury (`InfoHint` to przycisk z `aria-label`, otwiera się na fokus) przy KPI i w nagłówkach „Zainwestowano” i „Zysk / strata”, `aria-pressed` na filtrze statusu, przewijany podgląd importu z fokusem, polska etykieta przycisku zamykania modala, `prefers-reduced-motion` w `globals.css`. Kolory zysku i straty mają kontrast co najmniej 4,5:1 (zieleń przyciemniona do `emerald-700`).
- **Widok mobilny:** karty KPI w siatce 2×2, tabela przewijana w poziomie wewnątrz ramki, modal na pełnym ekranie, zakładki podglądu importu jedna pod drugą (wcześniej wypychały stronę w poziomie).
- Usunięty nieużywany komponent `ui/pagination` (paginacja jest własna, z polskimi etykietami).

Weryfikacja (Chrome, build produkcyjny, baza testowa): audyt `axe-core` (WCAG 2.0/2.1 A i AA oraz dobre praktyki) bez naruszeń na pulpicie, w modalu, w stanie „brak wyników”, na stronach importu i podglądu oraz w 404, w trybie jasnym i ciemnym oraz na telefonie. Test samą klawiaturą: link pomijający nawigację, tooltip na fokus, Spacja i Enter otwierają modal, fokus zostaje w modalu i wraca na wiersz po zamknięciu, filtr z klawiatury. Granica błędów przy niedostępnej bazie (serwer ze złym `DATABASE_URL`) pokazuje komunikat i zachowuje nagłówek aplikacji.

## 10. Kryteria akceptacji

- [x] Projekt instaluje się i uruchamia wyłącznie przez pnpm: `npm install` jest blokowane, a w repozytorium jest tylko `pnpm-lock.yaml`.
- [x] `docker compose up -d` uruchamia wyłącznie Postgresa, a `pnpm db:migrate` tworzy schemat.
- [x] Wgranie pliku XTB pokazuje podgląd. Nic nie trafia do tabel operacji przed zatwierdzeniem.
- [x] Ponowne wgranie tego samego pliku pokazuje 0 nowych operacji. Nowszy plik pokazuje tylko brakujące rekordy, a istniejące rekordy pozostają niezmienione.
- [x] Odrzucenie importu nie zmienia danych.
- [x] Pulpit pokazuje: wpłacono łącznie, wartość portfela, zysk/stratę w PLN i %, datę „stan na”.
- [x] Tabela pokazuje cykle inwestycji z liczbą zsumowanych transakcji, statusem, zyskiem/stratą w PLN i %.
- [x] Kliknięcie wiersza otwiera modal z pojedynczymi transakcjami (i dywidendami).
- [x] Filtr: wszystkie / otwarte / zamknięte.
- [x] Kolejność: otwarte na górze, potem zamknięte od najnowszej daty zamknięcia.
- [x] Paginacja 15 / 30 / 50 / 100, domyślnie 15.
- [x] Wyszukiwanie na żywo z debounce 750 ms.
- [x] Podatki nie są nigdzie pokazywane ani wliczane do wyniku cykli.
- [x] `lint`, `format:check`, `typecheck` i `build` przechodzą.

**Weryfikacja kryteriów (09.12.2026): wszystkie 14 spełnione.** Sprawdzone od zera na świeżej bazie testowej, w Chrome na buildzie produkcyjnym, na plikach z `sample-data/`:

- Punkty 1-2: guard preinstall odrzuca `npm` i `yarn` (kod 1) i przepuszcza `pnpm`, jest jeden lockfile (`pnpm-lock.yaml`), `docker compose` ma jedną usługę (Postgres), a `pnpm db:migrate` na pustej bazie tworzy 5 tabel.
- Punkty 3-5: po wgraniu pliku tabele operacji mają 0 wierszy aż do zatwierdzenia, a odrzucenie ich nie zmienia. Ten sam plik daje 0 nowych rekordów. Plik IKZE bez 10 najnowszych operacji, a potem pełny: podgląd pokazał dokładnie 10 brakujących, przybyło 10 (327 → 337), wcześniejsze wiersze bez zmian i bez duplikatów. Nadpisywanie zmienionej kwoty istniejącej operacji sprawdza `pnpm import:verify`.
- Punkty 6-12: pulpit, tabela, modal (12 transakcji i 6 dywidend dla jednego z instrumentów), filtr statusu, kolejność (4 otwarte, potem 38 zamkniętych malejąco po dacie zamknięcia), paginacja i wyszukiwanie z debounce (URL zmienia się po 910 ms od pierwszego znaku, a nie wcześniej).
- Punkt 13: w UI nie ma słowa „podatek”. Prawdziwa operacja `tax` (−50 zł) wstawiona do bazy obniżyła gotówkę i wartość portfela o 50 zł, ale nie zmieniła zysku, wyniku cykli ani zysku łącznego.
- Punkt 14: `lint`, `format:check`, `typecheck` i `build` kończą się kodem 0 bez ostrzeżeń. Przechodzą też `xtb:verify`, `import:verify` i `portfolio:verify`.

Zmiana po weryfikacji: rozmiar strony 15 dodany i ustawiony jako domyślny (nowe wartości: 15 / 30 / 50 / 100, czyli 25 zastąpione przez 30), co sprawdzono ponownie w przeglądarce i w `portfolio:verify`. Ograniczenia: próbka ma tylko 42 cykle, więc rozmiary strony 50 i 100 dają na niej ten sam widok (obcięcie sprawdza `portfolio:verify` na 60 cyklach syntetycznych). Kolejność zamkniętych w przeglądarce sprawdzona z dokładnością do miesiąca, a do dnia w `portfolio:verify`. Jako „starszy eksport” posłużył plik z usuniętymi wierszami, a nie prawdziwy starszy eksport z XTB.

## 11. Ryzyka i otwarte kwestie

Stan na 09.12.2026. Sześć wcześniej wymienionych ryzyk (format XLSX, luka w danych, nieznane typy operacji, pliki z różnych zakresów dat, TS 7 z Next 16 i podatek u źródła od dywidend) zostało sprawdzonych testami i usuniętych z listy. Dwa pozostałe są otwarte, bo zapisane wcześniej postępowanie okazało się nieprawdziwe.

| Ryzyko                                        | Stan i propozycja                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Brak logowania, a Server Actions są publiczne | **Otwarte.** Baza słucha tylko na `127.0.0.1`, ale serwer aplikacji (`next dev` i `next start`) słucha na wszystkich interfejsach (`*:3100`), a żądanie po adresie LAN zwróciło HTTP 200. Każde urządzenie w tej samej sieci widzi dane i może wgrywać, zatwierdzać i odrzucać importy. Propozycja: uruchamiać serwer z `-H 127.0.0.1` w skryptach `dev` i `start`.                                                                                           |
| Lokalny domyślny Node 18                      | **Otwarte.** `engine-strict=true` nie przerywa `pnpm install` (pnpm 12 pokazuje tylko ostrzeżenie „Unsupported engine”), a więc zapis „zgłosi błąd wersji” był nieprawdziwy. `pnpm build` i `pnpm dev` pod Node 18 kończą się jednak czytelnym błędem Next.js (wymaga Node 20.9 lub nowszego). Propozycja: sprawdzać wersję Node także w skrypcie `preinstall` (`scripts/require-pnpm.mjs`). Do tego czasu przed pracą `nvm use` (`.nvmrc` wskazuje Node 24). |
