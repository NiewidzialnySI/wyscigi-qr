# Co dalej

Notatka do dalszej pracy na innym urządzeniu.

## Start

1. `git clone https://github.com/NiewidzialnySI/wyscigi-qr`
2. `npm install` (potrzebne tylko do zdjęć i patrolu; używają zainstalowanego Chrome)
3. Uruchomić dowolny serwer plików w tym folderze, np. `python -m http.server 8123`, i otworzyć `http://localhost:8123`.
4. Testy: `node --test test/*.test.js`. Zdjęcie z gry: `node tools/patrol/foto.mjs plik.jpg "x,z,kierunek"`. Kilka ujęć naraz: `node tools/patrol/kadry.mjs`.

Wysłanie zmian na `main` od razu odświeża https://niewidzialnysi.github.io/wyscigi-qr/.

## Do zrobienia

- Ścieżki rowerowe: brakuje 30 krótkich odcinków na wiaduktach i estakadach. Przejść dla pieszych nie porównano jeszcze z OpenStreetMap (`highway=crossing`), bo serwer map nie odpowiadał.
- Unilever: potwierdzić miejsce sklepiku fabrycznego, budki ochrony i pola dla drona. Teraz są ustawione umownie (`js/unilever.js`, `js/unilever-dane.js`, sklepik w `miasto/sklepy.json`).
- Rondo Jagiellonów: lampy, belki i wnętrza sklepów w przejściu podziemnym są umowne; zdjęć korytarzy jest mało.
- 15 miejsc, w których pas ruchu przecina budynek.
- 17 alarmów patrolu miasta, z których obejrzano tylko część.

## Zasady

- Zdjęcia służą tylko jako wzór. Nie wklejamy ich do gry i nie używamy Google Street View.
- Auta gracza są małe, jak zdalnie sterowane (`SKALA` w `js/auta.js`).
- Bez mandatów: przepisów pilnuje tylko ruch uliczny. Auta stoją i jeżdżą tylko tam, gdzie wolno.
- Dane źródłowe map (zdjęcia lotnicze, pomiary GUGiK) nie są w repozytorium; skrypty w `tools` potrzebują ich pobrania od nowa. Sama gra działa bez nich.
- Hotel Focus przy Rondzie Jagiellonów wygląda jak zwykły blok, a naprawdę ma niebieskie szkło; tylne ściany banku i Bernardyńskiej 16 są gładkie.
- Dachy: kominy i nadbudówki są tylko ozdobą, auto przez nie przejeżdża. Autopilot zna tylko pełny gaz albo jego brak.
- Auta z miasta rzadko, po 8 s wzajemnego zakleszczenia, nadal przez siebie przenikają (test/jazda-si.test.js pilnuje kolejek na światłach).
