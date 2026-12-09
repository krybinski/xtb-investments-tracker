# Pomysły na później

## Testy

- **Testy jednostkowe (Vitest):** parser XTB (na zanonimizowanym pliku-fixture), normalizacja typów operacji, deduplikacja, algorytm cykli (nakładające się pozycje, ponowne otwarcie, częściowe zamknięcia, dywidenda po zamknięciu), metryki i formatowanie kwot.
- **Testy integracyjne:** Server Actions importu na prawdziwym Postgresie (Testcontainers lub osobna baza w docker compose), w tym idempotencja zatwierdzenia i `ON CONFLICT`.
- **Testy E2E (Playwright):** upload, podgląd, zatwierdzenie i pulpit; filtr, wyszukiwanie z debounce, paginacja, modal.
  - Scenariusz importu został już raz przeklikany ręcznie w Chrome (Playwright poza repozytorium): wybór pliku, błędy klienta i serwera, podgląd i zakładki, zatwierdzenie z toastem, widok tylko do odczytu, duplikat pliku, odrzucenie i nieprawidłowe adresy. Można go zamienić w stały test.
- Skrypty `xtb:verify` i `import:verify` przerobić na testy Vitest, a bazę testową tworzyć automatycznie (Testcontainers).
- **CI (GitHub Actions):** lint, format:check, typecheck, testy i build.

## Dane i wycena

- Ceny na żywo z zewnętrznego API (np. Stooq), w tym mapowanie tickerów XTB i cache cen.
- Bieżąca wartość otwartych pozycji (live): cykliczne odświeżanie wyceny, żeby było widać, czy pozycja rośnie, czy spada (zmiana od ostatniego odczytu i od zakupu, kolor zielony/czerwony, strzałka w górę/w dół). Korzysta z tego samego źródła cen i mapowania tickerów co pozycja wyżej.
- Historia importów (`/imports`) z możliwością podglądu i usuwania porzuconych importów `pending`.
- Wykrywanie dziur między wcześniejszymi zakresami importów. Dziś ostrzegamy tylko o luce za końcem ostatniego importu.
- Łączenie podglądu kilku plików (IKE, IKZE i konto główne) w jeden import z jednym zatwierdzeniem.
- Automatyczne czyszczenie importów `pending` starszych niż N dni.
- Edycja etykiet kont (IKE / IKZE) i pełnych nazw instrumentów.
- Obsługa kont w innych walutach (przeliczanie po kursach NBP).

## IKE / IKZE

- Licznik rocznych limitów wpłat IKE i IKZE (wpłacono w danym roku vs limit) z ostrzeżeniem przy zbliżaniu się do limitu.
- Widok podziału wyniku per konto.

## Analityka

- **Wykres stanu portfela na każdy dzień**, jeśli się da. Linie: wartość portfela, suma wpłat, a opcjonalnie zysk/strata. Możliwe, ale plik XTB nie wystarczy do wiernej wyceny dziennej. Warianty od najprostszego:
  1. _Punkty z importów._ Każdy zatwierdzony import zapisuje `equity` na dzień eksportu, więc wykres ma tyle punktów, ile było eksportów. Nie wymaga nowych danych, ale nie ma wartości dziennych.
  2. _Rekonstrukcja z historii operacji, bez cen rynkowych._ Dla każdego dnia liczymy gotówkę (suma operacji gotówkowych do tego dnia) i posiadane pozycje według ceny zakupu (z dat otwarcia i zamknięcia pozycji). Daje dzienną linię „wpłacono vs zainwestowano”, ale bez wahań kursów. Wymaga zaimportowania pełnej historii konta od jego założenia.
  3. _Pełna wycena dzienna._ Wariant 2 plus historyczne ceny zamknięcia (np. Stooq, darmowe dzienne CSV dla GPW, USA i Niemiec). Wartość dnia to gotówka + Σ(wolumen × kurs zamknięcia). Wymaga:
     - mapowania tickerów XTB na tickery źródła cen (np. `VWCE.DE`),
     - tabeli `daily_prices` z cache (pobieramy tylko brakujące dni),
     - obsługi dni bez notowań (przenosimy ostatni znany kurs),
     - przeliczania walut, jeśli instrument nie jest w PLN (kursy NBP, tabela A),
     - kontroli zgodności: wartość wyliczona na dzień eksportu powinna być bliska `equity` z pliku.
       Rekomendacja: zacząć od wariantu 1 i 2 (nie zależą od zewnętrznego źródła), a 3 dodać razem z cenami na żywo z sekcji „Dane i wycena”, bo oba używają tego samego źródła i mapowania tickerów.
- Wykresy dla każdego konta osobno (np. wartość, wpłaty i wynik w czasie), z możliwością przełączania między kontami tak jak w przełączniku kont na dashboardzie.
- Struktura portfela (udział instrumentów i klas aktywów).
- Ranking najlepszych i najgorszych inwestycji, wynik roczny.
- Stopa zwrotu ważona czasem i pieniądzem (TWR / XIRR).
- Eksport widoku do CSV.

## UX

- Sortowanie po dowolnej kolumnie tabeli.
- Sortowanie po zyskowności (najbardziej zyskowne na górze lub najmniej zyskowne na górze, rosnąco i malejąco), osobno po zysku kwotowym i po zysku procentowym.
- Zapamiętywanie ostatnich ustawień tabeli w localStorage.
- Instalacja jako PWA.
- Ikony instrumentów w tabeli i na liście pozycji, tak jak w XTB (np. logo spółki dla akcji, osobna ikona dla ETF-ów, flaga kraju/giełdy). Źródło: statyczne logotypy po tickerze lub domenie spółki, z ikoną zastępczą według typu instrumentu (akcja / ETF / inne), gdy logo brakuje.
