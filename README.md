# XTB Investments Tracker

Aplikacja do podglądu własnych inwestycji w XTB (konta IKE i IKZE, PLN) na podstawie plików XLSX wyeksportowanych z xStation. Szczegóły i harmonogram: [PLAN.md](PLAN.md), pomysły na później: [IDEAS.md](IDEAS.md).

## Jak to działa

1. **Import** (`/import`): wgraj plik XLSX z xStation (jeden plik na konto: IKE, IKZE, konto główne). Aplikacja pokazuje podgląd tylko nowych rekordów, ostrzeżenia i kontrole sum z pliku. Nic nie trafia do bazy, dopóki nie zatwierdzisz importu. Rekordy, które już są w bazie, nigdy nie są zmieniane, więc ponowne wgranie tego samego pliku daje 0 nowych rekordów.
2. **Pulpit** (`/`): wpłacono łącznie, wartość portfela, zysk lub strata w PLN i procentach oraz data „Stan na” (data ostatniego eksportu). Poniżej lista inwestycji.
3. **Inwestycje** to cykle: wiersz zbiera wszystkie transakcje jednego instrumentu na jednym koncie od pierwszego zakupu do pełnej sprzedaży. Kolejny zakup po pełnej sprzedaży to nowy cykl. Wynik cyklu = wartość − zainwestowano + dywidendy + prowizje i opłaty. Kliknięcie wiersza otwiera szczegóły: transakcje z cenami kupna i sprzedaży oraz dywidendy.
4. Lista ma filtr statusu (wszystkie, otwarte, zamknięte), wyszukiwanie na żywo (po 750 ms od ostatniego znaku) i paginację 15/30/50/100 (domyślnie 15). Stan widoku jest w adresie URL, więc odświeżenie go nie gubi, a link można zapisać.

Podatki (IKE i IKZE) nie są nigdzie pokazywane ani wliczane do wyniku. Waluta cen w szczegółach jest wywnioskowana z symbolu instrumentu, bo plik XTB jej nie podaje. Aplikacja nie ma logowania i jest przeznaczona do uruchamiania lokalnie.

## Wymagania

- Node.js 24 (`.nvmrc`): `nvm install && nvm use`
- pnpm 12 (`corepack enable`). Projekt blokuje instalację przez npm i yarn.
- Docker (PostgreSQL w kontenerze)

## Uruchomienie

```sh
pnpm install
cp .env.example .env
pnpm db:up        # PostgreSQL w Dockerze (port 5433)
pnpm db:migrate   # schemat bazy
pnpm dev
```

Aplikacja działa pod http://localhost:3000.

## Skrypty

| Skrypt                  | Opis                                                                  |
| ----------------------- | --------------------------------------------------------------------- |
| `pnpm dev`              | serwer deweloperski (Turbopack)                                       |
| `pnpm build`            | build produkcyjny                                                     |
| `pnpm start`            | uruchomienie buildu produkcyjnego                                     |
| `pnpm lint`             | oxlint                                                                |
| `pnpm lint:fix`         | oxlint z automatycznymi poprawkami                                    |
| `pnpm format`           | oxfmt (zapis zmian)                                                   |
| `pnpm format:check`     | oxfmt (tylko sprawdzenie)                                             |
| `pnpm typecheck`        | generowanie typów tras i `tsc --noEmit`                               |
| `pnpm db:up`            | start kontenera PostgreSQL (czeka na healthcheck)                     |
| `pnpm db:down`          | zatrzymanie kontenera (dane zostają w wolumenie)                      |
| `pnpm db:generate`      | nowa migracja z zmian w `src/lib/db/schema.ts`                        |
| `pnpm db:migrate`       | zastosowanie migracji                                                 |
| `pnpm db:studio`        | Drizzle Studio (podgląd bazy)                                         |
| `pnpm xtb:verify`       | weryfikacja parsera na plikach z `sample-data/`                       |
| `pnpm import:verify`    | weryfikacja przepływu importu na bazie testowej (patrz niżej)         |
| `pnpm portfolio:verify` | weryfikacja logiki portfela (cykle, KPI, zapytania) na bazie testowej |

## Stack

Next.js 16 (App Router, Server Actions, Cache Components), React 19, TypeScript 7, Tailwind CSS 4, shadcn/ui (styl `base-nova`), oxlint i oxfmt, PostgreSQL 19 w Dockerze z Drizzle ORM.

## Dane lokalne

Pliki z `sample-data/` zawierają prawdziwe dane finansowe i są ignorowane przez git. Nie commituj ich.

## Komponenty shadcn

Pliki w `src/components/ui` są generowane (`pnpm dlx shadcn@latest add <komponent>`) i wyłączone z oxlint i oxfmt.

## Baza danych

Jedyny kontener to PostgreSQL (`docker-compose.yml`). Dane leżą w nazwanym wolumenie `xtb-tracker-pgdata`, więc przetrwają `pnpm db:down`. Pełne wyczyszczenie bazy: `docker compose down -v`.

Kontener nasłuchuje na `127.0.0.1:5433`, a nie na 5432, żeby nie kolidować z lokalnym Postgresem (np. Postgres.app). Port zmienisz w `.env` (`POSTGRES_PORT` i `DATABASE_URL`).

## Weryfikacja importu i portfela

`pnpm import:verify` i `pnpm portfolio:verify` zapisują dane, więc działają wyłącznie na bazie, której nazwa kończy się na `_test`. Utwórz ją w tym samym kontenerze:

```sh
docker exec xtb-tracker-db psql -U xtb -d postgres -c "create database xtb_tracker_test"
DATABASE_URL=postgres://xtb:xtb@localhost:5433/xtb_tracker_test pnpm db:migrate
DATABASE_URL=postgres://xtb:xtb@localhost:5433/xtb_tracker_test pnpm import:verify
DATABASE_URL=postgres://xtb:xtb@localhost:5433/xtb_tracker_test pnpm portfolio:verify
```

Skrypty korzystają z plików w `sample-data/` i czyszczą bazę testową przed każdym uruchomieniem.
