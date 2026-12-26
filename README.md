# Wyścigi QR

Wyścigi zdalnie sterowanych aut w 3D na dużym ekranie, w których telefon jest pilotem. Cztery trasy po prawdziwych ulicach Bydgoszczy, jazda swobodna po całym mieście, moce i boty. Do 6 graczy, bez instalowania aplikacji.

1. Otwórz stronę na laptopie lub telewizorze.
2. Każdy gracz skanuje kod QR i wpisuje imię.
3. Skręcasz, przechylając telefon jak kierownicę, albo palcem po ekranie.

Można też grać bez telefonu: WASD i spacja, strzałki i Enter (dwie osoby na jednej klawiaturze) albo pad. W jeździe swobodnej C (drugi gracz: /, pad: Y) zmienia auto; na telefonie wybiera się je z listy. W wyścigach auta różnią się tylko wyglądem.

W jeździe swobodnej można rozbić latarnie, znaki, światła i inne auta. Uszkodzone auto jest wolniejsze. Naprawia je postój na stacji paliw albo zmiana auta. Całkiem rozbite zapala się i wybucha.

- Drift: gaz i hamulec naraz podczas skrętu, a na telefonie przycisk „Drift”, który sam trzyma gaz.
- Instalacja: przycisk „Zainstaluj jako aplikację” w menu albo ta sama opcja w menu przeglądarki; na iPhonie Udostępnij, potem „Do ekranu początkowego”. Miejsca, które raz się wczytały, działają też bez internetu (`sw.js`).
- Palenie gumy: gaz i hamulec na postoju, ze skrętem bączki. Punkty dają drift, skoki, palenie gumy i mijanie na styk (`js/punkty.js`).
- Kierunkowskazy: `Q` i `E`, awaryjne: `X`.
- Samolot i dron są na liście pojazdów w jeździe swobodnej.
- Biegi `1`–`6` ograniczają prędkość, `0` to automat bez ograniczenia. Zaczyna się na trójce (do 80 km/h).
- Trasa (`J`): skąd, dokąd i kto prowadzi. Domyślnie auto jedzie samo; dotknięcie gazu lub kierownicy oddaje je graczowi, a `K` włącza autopilota znowu. Cel można też kliknąć na mapie. Trasy liczy `js/nawigacja.js` po ulicach z OpenStreetMap.
- Budynki da się zburzyć: robotem (cios i laser), wybuchem albo mocnym uderzeniem autem (`js/burzenie.js`, `js/zawal.js`). Wracają po ponownym wczytaniu gry.
- T albo przycisk „Przenieś na ulicę” (na telefonie „Ulica”) przenosi na wpisaną ulicę.

## Jak to działa

Strona jest w całości statyczna (GitHub Pages). Telefony łączą się z dużym ekranem przez WebRTC, a fizykę liczy duży ekran. Do nawiązania połączenia służy publiczny serwer [PeerJS](https://peerjs.com).

Gdy telefon i ekran są w różnych sieciach i nie mogą połączyć się bezpośrednio, dane idą przez publiczny serwer MQTT (EMQX albo HiveMQ). Są zaszyfrowane (AES-GCM) kluczem z kodu pokoju, który jest tylko w kodzie QR. Najszybciej działa wspólna sieć Wi-Fi.

## Praca lokalna

```
python tools/serwer.py
npm test
```

Lokalnie pilota otwiera się kliknięciem w kod QR. Na komputerze działają strzałki, a spacja używa mocy.

## Mapa

Miasto powstało z danych © autorów [OpenStreetMap](https://www.openstreetmap.org/copyright), licencja ODbL. `python tools/bydgoszcz.py KATALOG_Z_JSON .` (wymaga pakietu shapely) zamienia wycinki z Overpass API na kafle 500 × 500 m w katalogu `miasto` oraz `js/miasto-dane.js`. Gra wczytuje tylko kafle w pobliżu aut. Po każdej zmianie drzew, podwórek, mebli ulicznych, parkingów, placów albo terenu trzeba uruchomić `node tools/kawalki.mjs`: dzieli te dane na kawałki w `miasto/dodatki`, które gra pobiera razem z kaflem.

Wysokości terenu, piętra, bryły i dachy budynków oraz kolory pochodzą z danych [GUGiK](https://www.geoportal.gov.pl) (NMT, BDOT10k, modele LoD2, ortofotomapa). Kolejność skryptów w `tools` (ścieżki rowerowe i brakujące chodniki dokłada na końcu, po `meble.py`, `rowery.mjs`): `bydgoszcz.py`, `teren.py`, `obiekty.py`, `bryly.py`, `plan.py`, `ruch.py`, `linie.py`, `sklepy.py`, `drogi.py`, `meble.py`, `ulice.py`, `parkingi.py`, `place.py`, `drzewa3d.py`, `drzewa.py`, `unilever.py`, `podworka.py`; opis argumentów jest na początku każdego pliku.

## Zieleń i parkowanie

- Położenie, wysokość i szerokość drzew: [modele 3D drzew GUGiK](https://www.geoportal.gov.pl/pl/dane/modele-3d-drzew/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), uproszczone. Gdzie ich brakuje, drzewa pochodzą z OpenStreetMap i ortofotomapy.
- Gatunki w lasach: [Bank Danych o Lasach](https://www.bdl.lasy.gov.pl), Lasy Państwowe. Poza lasami państwowymi gatunek jest umowny.
- Zaparkowane auta stoją na parkingach z OpenStreetMap albo przy krawężniku z odstępami według art. 46–49 Prawa o ruchu drogowym (skrzyżowania, przejścia, przystanki, tory). Zakazy ze znaków, których nie ma w danych, mogą być pominięte.

## Cmentarze i podwórka

`python tools/podworka.py` układa cmentarze, place zabaw, boiska, działki, garaże i podwórka. Obrysy pochodzą z [OpenStreetMap](https://www.openstreetmap.org/copyright). Rozmieszczenie grobów, wyposażenie podwórek i ogrodów są umowne; na nagrobkach nie ma żadnych nazwisk.

## Zakład Unilever

`python tools/unilever.py` odtwarza zakład przy Kraszewskiego 20: obrysy z OpenStreetMap, wysokości z NMPT, a urządzenia na dachach z pomiaru [GUGiK](https://www.geoportal.gov.pl). Nawierzchnie placu, parking przed biurem i trawniki (`js/unilever-dane.js`) są odczytane ze zdjęcia lotniczego GUGiK, a elewacje, tablice i flagi narysowane w kodzie według [zdjęć z Wikimedia Commons](https://commons.wikimedia.org/w/index.php?search=Unilever+Bydgoszcz) i zdjęć prasowych. Stojaki na rowery są tam, gdzie zaznacza je OpenStreetMap. Umowne są: położenie sklepiku fabrycznego, budki ochrony i pola dla drona. Nazwa jest znakiem towarowym właściciela; gra nie jest z nim związana.

## Ruch, znaki i sklepy

- Autobusy i tramwaje jadą według rozkładu ZDMiKP (CC0): prawdziwe linie, trasy, przystanki i godziny (`tools/linie.py`, `miasto/linie.json`). Stają na przystankach i światłach, hamują przed autami, a na dużej mapie widać je na żywo z numerem linii. Pociągi jadą według rozkładu PKP PLK, oba ze strony [mkuran.pl/gtfs](https://mkuran.pl/gtfs/). Między 22:45 a 5:00 gra pokazuje godziny o 12 późniejsze, żeby coś jeździło.
- Znaki, światła, sklepy, stacje paliw i paczkomaty pochodzą z OpenStreetMap, część firm także z [Overture Maps](https://overturemaps.org) (CDLA-Permissive-2.0, Apache-2.0, CC0). Część znaków wynika z danych o ulicy (np. ograniczenie prędkości stoi tam, gdzie zmienia się na mapie), więc ich dokładne miejsce może się różnić.
- Na przystanku autobus otwiera drzwi, czeka, włącza lewy kierunkowskaz i rusza, a auta go wpuszczają (`js/ruch.js`).
- Auta ustępują według znaków, ronda, rangi drogi i zasady prawej ręki, stają na STOP i włączają kierunkowskazy (`js/ulica.js`). Jeżdżą też Ubery oraz kurierzy Glovo na skuterach i rowerach; potrąceni się przewracają.
- Auta miejskie jeżdżą po ulicach z OpenStreetMap: prawą stroną, zgodnie z kierunkami i ograniczeniami prędkości, i stają na czerwonym. Natężenie ruchu jest umowne.
- Loty są umowne: samoloty co kilka minut lądują i startują na prawdziwym pasie, bez rozkładu.

## Modele, tekstury i dźwięki

- Szybkie auto: [Car Concept](https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CarConcept), Eric Chadwick, © 2024 Darmstadt Graphics Group GmbH, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Model został uproszczony.
- Ratusz (`js/ratusz.js`): zbudowany w kodzie według zdjęć [Pit1233, Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Town_Hall_in_Bydgoszcz), CC0.
- Stary Rynek (`js/rynek.js`, `js/rynek-dane.js`): kamienice nr 1–27, płyta, latarnie, studzienka i pomnik zbudowane w kodzie według zdjęć z [Wikimedia Commons](https://en.wikipedia.org/wiki/Old_Market_Square,_Bydgoszcz) (m.in. Pit1233, CC0). Zdjęcia były tylko wzorem i nie są częścią gry. Szerokość frontów i wysokość domów pochodzą z OpenStreetMap i GUGiK, drobne zdobienia są uproszczone.
- Uliczki od rynku do pomnika Kazimierza Wielkiego (`js/blanki.js`, `js/blanki-dane.js`): pomnik, mury miejskie, parking Pod Blankami, Octownia, kamienice przy Pod Blankami i Długiej oraz zabytkowy tramwaj nr 33, zbudowane w kodzie według zdjęć z [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Bydgoszcz). Zdjęcia były tylko wzorem i nie są częścią gry.
- Ulica Cieszkowskiego (`js/cieszkowskiego.js`, `js/karty.js`): każda kamienica ma krótką kartę wyglądu (kolory, okna, wykusze, balkony, szczyt), z której gra sama składa elewację. Karty powstały według zdjęć z Wikimedia Commons z artykułu [Ulica Augusta Cieszkowskiego w Bydgoszczy](https://pl.wikipedia.org/wiki/Ulica_Augusta_Cieszkowskiego_w_Bydgoszczy). Zdjęcia były tylko wzorem i nie są częścią gry. Szerokość i wysokość domów pochodzą z OpenStreetMap i GUGiK, zdobienia są uproszczone, a elewacje od podwórza umowne. Test: `node --test test/cieszkowskiego.test.js`.
- Gdańska 208–234 i Nowodworska 25 (`js/bloki.js`) oraz schody na skarpie koło sądu: kształt, wysokość i przebieg schodów pochodzą z GUGiK i OpenStreetMap. Od ulicy Gdańska 218, 220, brama przy 222 i dwie klatki za nią są odwzorowane ze zdjęcia z ogłoszenia (tylko wzór). Kolory, balkony i wejścia pozostałych domów, podwórzy i Nowodworskiej 25 są przyjęte, bo brakuje zdjęć.
- Zwykłe auta (sedan, kombi, hatchback, SUV, van) powstają w `js/nadwozia.js`, bez plików z zewnątrz.
- Pozostałe auta w `modele`: [Kenney Car Kit](https://opengameart.org/content/car-kit), CC0. Śmieciarka, bolidy, straż, traktor i odłamki.
- Elewacje, witryny, drzewa i trawa są rysowane w kodzie (`js/city.js`, `js/trawa.js`).
- Nawierzchnie i dachówka: [Poly Haven](https://polyhaven.com), CC0.
- Silnik: [Racing car engine sound loops](https://opengameart.org/content/racing-car-engine-sound-loops), domasx2, CC0.

## Biblioteki

W katalogu `vendor`: [three.js](https://threejs.org) (MIT), [PeerJS](https://github.com/peers/peerjs) (MIT) i [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) (MIT).

## Autobusy, tramwaje, znaki i szyldy

Tramwaje (`js/tramwaje.js`) to modele Pesa Swing, Pesa Tramicus i Konstal 805Na w barwach bydgoskich, narysowane od zera na podstawie zdjęć z [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Trams_in_Bydgoszcz). Autobusy (`js/autobusy.js`) to Solaris Urbino i Mercedes Conecto, 12 i 18 m. Rozkład nie podaje typu wozu, więc przydział do kursów jest umowny; barwy przyjęto jednakowe u wszystkich przewoźników.

Znaki (`tools/ruch.py`) stoją przy prawej krawędzi jezdni, poza ulicami, torami i budynkami. Zmienna `TYLKO_ZNAKI=1` przelicza same znaki, a `PAMIEC=plik` zapamiętuje wczytaną mapę.

Szyldy (`js/sklepy.js`) mają nazwy z mapy oraz kolory i krój zbliżone do znanych sieci. W repozytorium nie ma plików z logo. Nazwy są znakami towarowymi właścicieli, a gra nie jest z nimi związana.

## Skrzydła i pokoje

W jeździe swobodnej moc w trakcie turbo wybija auto, w powietrzu rozkłada skrzydła, a przy rozłożonych włącza turbo, które unosi i przyspiesza (`glide` w `js/sim.js`).

Pokój łączy do 9 urządzeń w jeździe swobodnej albo w wyścigu (`js/ekipa.js`, `grupa` w `js/lacze.js`). Każde urządzenie liczy swoje auta i około 10 razy na sekundę rozsyła ich stan, zaszyfrowany kluczem z kodu pokoju, przez publiczne serwery MQTT. Ruch uliczny i zniszczenia otoczenia każdy ma własne.

Serwery (`js/serwery.js`, `js/serwery-ui.js`): cztery publiczne są na liście zawsze, własny zakłada gracz i może dać mu hasło. To takie same pokoje, tylko z listą: jedna osoba z każdego serwera co 4 s ogłasza jego nazwę i liczbę graczy, a serwer bez ogłoszeń znika po 13 s. Kod serwera na hasło liczy się z hasła (PBKDF2), więc bez niego nie da się czytać czatu ani dołączyć. Na serwerach bez hasła czat jest publiczny. Wiadomości mają limit (5 na 10 s), a każdego gracza można u siebie wyciszyć. `node tools/patrol/serwery.mjs` sprawdza to w trzech oknach gry bez internetu.

Czat głosowy (`js/glos.js`): mikrofon jest domyślnie wyłączony, gra się na niego tylko trzymając Ctrl (na telefonie: przycisk z ikoną mikrofonu). Pokój służy tylko do umówienia połączenia (WebRTC, oferta/odpowiedź/ICE idą zaszyfrowane tą samą drogą co czat), sam dźwięk leci już bezpośrednio między urządzeniami, więc nie obciąża publicznych serwerów MQTT. Wyciszenie gracza (ten sam przycisk co w czacie tekstowym) wyłącza u siebie i jego tekst, i jego głos. Dwa darmowe serwery STUN Google są na liście w jednym miejscu, jak serwery MQTT w `lacze.js`; własny STUN/TURN dopisuje się tam na początku. Bez przekaźnika TURN połączenie czasem się nie uda przy ciasnych NAT-ach, wtedy po prostu nie słychać tej osoby. Bezpośrednie połączenie — tak jak w każdej rozmowie WebRTC bez własnego przekaźnika — pokazuje drugiej stronie adres IP; na publicznych serwerach (obcy ludzie) to tyle, ile widzi zwykła strona internetowa odwiedzona przez tę osobę, nic więcej z gry się nie ujawnia.

Wyścig w pokoju (`js/wspolny.js`): „Start dla wszystkich” wysyła trasę i liczbę okrążeń, każdy ją wczytuje, a odliczanie rusza razem. Miejsca, wyniki, rakiety, olej i zakłócacz działają między urządzeniami. `node tools/patrol/duo.mjs [wyscig|swobodna]` sprawdza to dwoma prawdziwymi oknami gry.

Witryny sklepów (`js/witryny.js`) są narysowane od zera: Stara Mydlarnia, Katarynka, Sweet Factory, Folkstar i Muzeum Mydła według zdjęć ulic Batorego, Mostowej i Długiej z [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Streets_in_Bydgoszcz_by_name), sieci według ich typowych frontów, a pozostałe według branży.

Każde auto ma własny silnik (`js/silniki.js`): układ cylindrów, wydech i obroty są opisane liczbami, a dźwięk liczy się w przeglądarce.

## Chowany

Mini gra w menu „Mini gry”. Losowy gracz szuka, reszta ma minutę na kryjówkę (także pod wodą) i nie rusza się aż do finału. Szukający jedzie kolejno Maluchem (łapie dotknięciem), Strażą (armatka wodna), Policją (siatka, ruch uliczny zjeżdża), Robotem (skok, laser) i dronem (działko). Koła na mapie widać od początku szukania; z czasem maleją, ale zawsze jest w nich ktoś ukryty. Ukryte auto co kilka–kilkanaście sekund się odzywa, z bliska pasek podaje odległość, a nad widocznym autem jest żółty znacznik. Dron ma radar na minimapie: promień obiega okolicę co 5 sekund i na chwilę pokazuje auta do 110 m, ale nie te pod wodą. Pierwsze trafienie spowalnia, drugie w ciągu 8 sekund łapie, a złapany szuka razem z innymi.

- `js/chowany.js` – zasady bez DOM: etapy, broń, ślady, strefa, kryjówki botów. Liczby do strojenia są na początku pliku.
- `js/chowany-gra.js` – przebieg rundy, napisy i wiadomości do pokoju; `js/chowany3d.js` – granica strefy, woda i strzały.
- W pokoju szukający zgłasza trafienia (sumami, więc zgubiona wiadomość nie szkodzi), a urządzenie chowającego decyduje, że został złapany. Kto gra sam, szuka botów.

## Punkty i mecze rankingowe

Po każdym Wyścigu i Chowanym gracze dostają punkty, które widać przy wynikach. W „Mini gry” jest też „Szukaj meczu rankingowego”: gra sama znajduje do 6 osób o podobnym poziomie, losuje trasę albo miejsce i zaczyna. Wyścig i Chowany mają osobne poziomy, a pierwsze 5 gier szybko ustala, od którego zacząć. Zwykłe gry i boty dają tylko punkty.

- `js/ranking.js` – zasady bez DOM: poziom (Elo), punkty, dobieranie i profil; liczby do strojenia są na początku pliku.
- `js/ranking-gra.js` – szukanie, zbiórka, rozliczenie i menu. Szukający ogłaszają się na wspólnym kanale MQTT; im dłużej ktoś czeka, tym większą różnicę poziomów dopuszcza, a po minucie gra z każdym.
- Kto wychodzi albo zamyka stronę w trakcie, przegrywa. Gdy zerwie się jego własne połączenie, mecz mu się nie liczy.
- Poziom jest zapisany w przeglądarce (`localStorage`), a każde urządzenie liczy go samo, więc da się oszukać. Tabela pokazuje tylko graczy spotkanych w meczach. Pewny, wspólny ranking wymaga własnego serwera.
- `node tools/patrol/ranking.mjs wyscig|chowany|pilot` sprawdza to w dwóch oknach gry bez internetu.

## Gra na samym telefonie

Na urządzeniu dotykowym strona główna sama włącza sterowanie na ekranie (`js/telefon.js`), kciukiem albo przechyłem, oraz lżejszą grafikę. `?ekran=1` wymusza tryb dużego ekranu z kodem QR, a `?telefon=1` pozwala obejrzeć tryb telefonu na komputerze.

## Jezdnie, schody i parking

Szerokość i nawierzchnię jezdni przelicza `tools/jezdnie.py` z pomiarów BDOT10k (GUGiK) i OpenStreetMap: asfalt, bruk, kostka i drogi gruntowe. Brakujące schody dokłada `tools/schody.py`. Do Parkingu Pod Blankami wjeżdża się od Jana Kazimierza: szlaban podnosi się sam, a rampy prowadzą na dwa piętra (`js/parking-pb.js`).

## Adresy i sterowanie

`python tools/adresy.py` układa `miasto/adresy.json`: ulice z numerami domów (© autorzy OpenStreetMap). Pola adresu podpowiadają najpierw ulicę, potem numer; gdy numeru nie ma, gra bierze najbliższy. Lista funkcji w czasie jazdy jest w `js/funkcje.js`, więc komputer, gra na telefonie i pilot mają ten sam panel (`U` albo „Menu”).

## Patrol: automat sprawdzający miasto

`npm run patrol` składa każdy kafel tak jak gra, szuka brył wiszących w powietrzu i zapisuje raport ze zdjęciami w `raport/index.html`. Przerwany rusza od miejsca, w którym skończył. `npm run patrol:auta` sprawdza pasy ruchu i zaparkowane auta względem budynków i wody. Oba wymagają `playwright-core` i Chrome.

## Auta: LED-y, drzwi, kabina i robot

`B` otwiera garaż: auto, lakier, efekt i kolor LED-ów, kolor nitro. `L` przełącza światła (mijania, drogowe, zgaszone, postojowe), `Q` `E` `X` włączają kierunkowskazy i awaryjne, `Y` to klakson, `I` zmienia sam efekt LED, `O` otwiera drzwi, `V` przełącza widok z kabiny. Na telefonie są te same przyciski pod „Więcej”. Wnętrza i drzwi powstają w kodzie (`js/wnetrze.js`): karoseria jest cięta wzdłuż szczelin drzwi, a okna rysowane osobno jako przezroczyste.

Auto „Robot” (`js/robot.js`, zasady w `js/burzenie.js`) działa w jeździe swobodnej. `R` zmienia je w robota i z powrotem, kiedy gracz chce; rozpędzone auto wyskakuje i ląduje już jako robot, a fala uderzeniowa odrzuca auta wokół.

- Moce auta: `F` pięść z maski, `G` kamuflaż (na 20 s wygląda i ma wielkość zwykłego auta z ulicy, znika z mapy innych graczy).
- Woda: przycisk mocy zmienia się w „Wyskok” i wynosi auto łukiem na najbliższy wolny brzeg, spod mostu najpierw wypływa (`js/wyskok.js`).
- Robot na komputerze: `WSAD` chodzenie, mysz celowanie, lewy przycisk cios, prawy laser, spacja skok (dłużej = wyżej). Robot nie lata.
- Robot na telefonie i pilocie: lewa gałka to kierunek chodzenia, prawa strona to rozglądanie się i celowanie (`js/galka.js`), przyciski Skok, Cios, Laser i Auto.

## Pogoda, pora dnia i trasy

`P` zmienia pogodę (sucho, deszcz, śnieg, gołoledź) razem z przyczepnością, `N` porę dnia. Trasy wyścigów biegną po prawdziwych jezdniach; układa je `node tools/trasy.mjs --zapisz`.

## Rondo Jagiellonów

Obrys jezdni, wyspy, pasy, strzałki, linie i maszty (`js/rondo-dane.js`) są odczytane z aktualnego zdjęcia lotniczego [GUGiK](https://www.geoportal.gov.pl), a tory i perony z OpenStreetMap. Wiaty, kioski i maszty rysuje `js/rondo.js` według zdjęć prasowych i z Wikimedia Commons (zdjęcia nie są częścią gry). Rondo nie ma przejść dla pieszych w poziomie jezdni; odwzorowany jest stan sprzed planowanej przebudowy. Test: `node --test test/rondo.test.js`.

### Przejście podziemne

Układ korytarzy i dziesięć zejść pochodzi z OpenStreetMap (`js/tunele.js`), tak samo jak sklepy z poziomu −1. Łukowe przeszklone dachy, ściany z łamanego kamienia, lastryko i schody są narysowane w kodzie według zdjęć (`js/podziemia.js`). Schodami da się zjechać autem. Umowne są lampy, belki i dokładny wygląd sklepów. Test: `node --test test/tunele.test.js`.

## Galerie, bary i detale budynków

- `js/muzea.js` i `js/muzea-dane.js`: muzea według zdjęć (Gdańska 4, Centrum Pieniądza, Czerwony Spichlerz, Dom Wyczółkowskiego, Muzeum Kanału, Muzeum Wojsk Lądowych, Młyny Rothera z kominem, wieża ciśnień). `MUZEA` mówi, który budynek dostaje jaką skórę, `PRZESLA` pilnuje całych okien na ścianach.
- `js/parki.js`, `js/parki-dane.js` i `js/rzezby.js`: parki Kazimierza Wielkiego (fontanna Potop), Kochanowskiego (Łuczniczka, kompozytorzy) i Witosa. Obrysy, alejki i zarośla z © OpenStreetMap, wygląd według zdjęć z Wikimedia Commons. `POMNIKI` i `KWIETNIKI` to listy do rozbudowy, a rzeźby są lepione w kodzie z kul i kości (`ulep`).
- `js/galerie.js`: Focus Mall, Zielone Arkady, Galeria Pomorska, CH Rondo, Galeria Fordon, Auchan, Rywal, Jedynak oraz wolno stojące McDonald's i KFC. Obrysy z OpenStreetMap, elewacje i wejścia narysowane w kodzie według zdjęć z Wikimedia Commons (zdjęcia nie są częścią gry). Galeria Drukarnia jest w `js/bloki.js`. Park Handlowy Batory i Galeria Miedzyń są w `js/batory-miedzyn.js`. Kryte galerie nie mają szyldów i drzwi sklepów na zewnątrz (`wGalerii`). Comfy Park na Glinkach (Carrefour, przebudowany w 2026 roku) jest w `js/comfy.js`, według zdjęcia z dnia otwarcia. Galeria Pomorska stoi na obrysie z mapy, bo pomiar lotniczy jest sprzed rozbudowy. Nazwy i znaki należą do właścicieli.
- `js/detale.js`: balkony, rynny, wejścia do klatek, bramy hal i urządzenia na dachach. Rozmieszczenie jest umowne.
