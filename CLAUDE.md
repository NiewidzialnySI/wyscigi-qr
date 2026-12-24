# Wyścigi QR

## Graf kodu (graphify)

Lokalna mapa funkcji i wywołań, bez modelu i bez zużywania tokenów. Wynik leży w `graphify-out/` (poza repozytorium).

- Po zmianach w kodzie, przed pytaniem grafu: `graphify update .`
- `graphify explain buildTile --all` – kto woła funkcję i co ona woła, z numerami linii
- `graphify path "stepCar" "height"` – jak dwie rzeczy są ze sobą połączone

Graf pokazuje powiązania, nie treść: przed zmianą i tak przeczytaj kod. Instalacja: `uv tool install --python 3.12 graphifyy==0.9.133`.
