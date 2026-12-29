# Co dalej

Notatka do dalszej pracy na innym urządzeniu.

## Start

1. `git clone https://github.com/NiewidzialnySI/wyscigi-qr`
2. `npm install` (potrzebne tylko do zdjęć i patrolu; używają zainstalowanego Chrome)
3. Uruchomić dowolny serwer plików w tym folderze, np. `python -m http.server 8123`, i otworzyć `http://localhost:8123`.
4. Testy: `node --test test/*.test.js`. Zdjęcie z gry: `node tools/patrol/foto.mjs plik.jpg "x,z,kierunek"`. Kilka ujęć naraz: `node tools/patrol/kadry.mjs`.

Wysłanie zmian na `main` od razu odświeża https://niewidzialnysi.github.io/wyscigi-qr/.

## Do zrobienia

- Ścieżki rowerowe: brakuje 30 krótkich odcinków na wiaduktach i estakadach (dane źródłowe poza repo, do pobrania z OSM). Przejść dla pieszych nie porównano jeszcze z OpenStreetMap (`highway=crossing`), bo serwer map nie odpowiadał.
- Naprawione 2026-12-29: wstęgi ścieżek/chodników mają łączenia na zakrętach i zaokrąglone końce (js/wstegi.js), urwane końcówki kilka metrów od siebie są spinane łącznikami poza jezdnią/budynkami/wodą, ścieżki rowerowe mają białe linie krawędziowe, drzewa nie rosną na jezdni/wodzie/w budynkach/na ścieżkach rowerowych. Stadion Zawiszy: siedziska niebiesko-żółte sektorami, 80-metrowy dach nad Trybuną B (zachód) z budynkiem pod nią, stara Trybuna A ze szklaną ścianą i kabinami VIP od Gdańskiej, ceglane wejście główne.
- Unilever: potwierdzić miejsce sklepiku fabrycznego, budki ochrony i pola dla drona. Teraz są ustawione umownie (`js/unilever.js`, `js/unilever-dane.js`, sklepik w `miasto/sklepy.json`).
- Rondo Jagiellonów: lampy, belki i wnętrza sklepów w przejściu podziemnym są umowne; zdjęć korytarzy jest mało.
- 15 miejsc, w których pas ruchu przecina budynek.
- 17 alarmów patrolu miasta, z których obejrzano tylko część.

## Zgodność z rzeczywistością (audyt 2026-12-29)

Znaczniki miejsc zweryfikowano względem Wikipedii/Wikidaty/OSM: 43 z 45 było w promieniu 150 m. Poprawiono Port Lotniczy (był 1,35 km od pasa), Pałac w Ostromecku (na Pałac Nowy), Politechnikę (główny kampus al. Kaliskiego w Fordonie zamiast budynku przy Mazowieckiej) i środek Stadionu Zawiszy. Stadion Zawiszy dostał niebieską bieżnię, boisko, trybuny, zadaszenie od Gdańskiej, maszty, boisko treningowe, parking, hotel i przystanek.

Do poprawy w kolejnych iteracjach:

- Spichrze: znacznik ok. 140 m za daleko na wschód, przesunąć na budynki przy Grodzkiej. Marina i Szpital Dziecięcy granicznie (110-130 m).
- Stadion Polonii: sama misa żużlowa bez toru, trybun i oświetlenia jak na Zawiszy; zweryfikować kształt i okolice (ul. Sportowa, Brda).
- Hala Łuczniczka i Torbyd: wygląd brył z danych miasta, brak charakterystycznych elewacji i napisów.
- Opera Nova, Filharmonia, Teatr Polski: sylwetki budynków generyczne, do porównania ze zdjęciami.
- Dworzec Główny i Autobusowy: perony, wiaty i napisy do weryfikacji.
- Myślęcinek: położenia atrakcji ustawione częściowo umownie, do porównania z planem parku LPKiW punkt po punkcie.
- Kompleks Zawiszy: hale (gier, gimnastyki, boksu), kryta bieżnia, strzelnica i korty tenisowe są tylko generycznymi budynkami z danych miasta; boiska treningowe trawiaste (4) bez linii. Położenia potwierdzić w OSM.
- Hotel Focus przy Rondzie Jagiellonów wygląda jak zwykły blok, a naprawdę ma niebieskie szkło (z listy wyżej).

## Zasady

- Zdjęcia służą tylko jako wzór. Nie wklejamy ich do gry i nie używamy Google Street View.
- Auta gracza są małe, jak zdalnie sterowane (`SKALA` w `js/auta.js`).
- Bez mandatów: przepisów pilnuje tylko ruch uliczny. Auta stoją i jeżdżą tylko tam, gdzie wolno.
- Dane źródłowe map (zdjęcia lotnicze, pomiary GUGiK) nie są w repozytorium; skrypty w `tools` potrzebują ich pobrania od nowa. Sama gra działa bez nich.
- Hotel Focus przy Rondzie Jagiellonów wygląda jak zwykły blok, a naprawdę ma niebieskie szkło; tylne ściany banku i Bernardyńskiej 16 są gładkie.
- Dachy: kominy i nadbudówki są tylko ozdobą, auto przez nie przejeżdża. Autopilot zna tylko pełny gaz albo jego brak.
- Auta z miasta rzadko, po 8 s wzajemnego zakleszczenia, nadal przez siebie przenikają (test/jazda-si.test.js pilnuje kolejek na światłach).
