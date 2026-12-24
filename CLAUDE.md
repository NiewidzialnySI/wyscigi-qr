# Wyścigi QR

## Graf kodu (graphify)

Lokalna mapa funkcji i wywołań, bez modelu i bez zużywania tokenów. Wynik leży w `graphify-out/` (poza repozytorium).

- Po zmianach w kodzie, przed pytaniem grafu: `graphify update .`
- `graphify explain buildTile --all` – kto woła funkcję i co ona woła, z numerami linii
- `graphify path "stepCar" "height"` – jak dwie rzeczy są ze sobą połączone

Graf pokazuje powiązania, nie treść: przed zmianą i tak przeczytaj kod. Instalacja: `uv tool install --python 3.12 graphifyy==0.9.133`.

## Oszczędzanie tokenów

- Jedna sesja = jeden model i poziom myślenia, ustawione na początku.
- Proste rzeczy (szukanie w kodzie, testy) idą do pomocnika (subagenta) na tańszym modelu.
- Trudne rzeczy (fizyka jazdy, przeróbki silnika) zostają na modelu głównej sesji.
- Nowy, niezwiązany temat: zaproponuj nową sesję z dobranym modelem i poziomem myślenia.
- Ultracode: powiedz, kiedy warto go włączyć, a kiedy to marnowanie tokenów.
