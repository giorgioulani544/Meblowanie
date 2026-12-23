# Mieszkanie 16 – planer umeblowania

Aplikacja w przeglądarce do urządzania jednego mieszkania: nr 16, 38,90 m², dwa pokoje, balkon na wschód.
Pokazuje gotowe układy mebli dopasowane do gniazdek, z cenami i linkami do sklepów. Działa bez serwera i bez
instalacji, także na telefonie. Projekty zapisują się w przeglądarce.

## Co jest w środku

- **10 gotowych układów** („✦ Układy”): od najtańszego na start po wersję premium. Każdy ma cenę, plusy, minusy
  i pełną listę zakupów. „Porównanie” zestawia je w tabeli, a „Złóż własny” łączy warianty poszczególnych pokoi
  (37 wariantów).
- **Telewizory Philips OLED 65" i 77"**: sześć modeli, na szafce albo na ścianie. Philips nie robi OLED-a 75".
- **Rzut 2D i widok 3D**: przesuwanie mebli, wykrywanie kolizji i zablokowanych drzwi, spacer po mieszkaniu,
  słońce według godziny, światło wieczorem.
- **Instalacje**: gniazdka, łączniki, lampy, internet, antena, siła 400 V, woda i wentylacja z projektu, na rzucie,
  w 3D i na widoku każdej ściany z wysokościami. Aplikacja sprawdza, czy meble nie zasłaniają gniazdek, i pokazuje,
  gdzie nie wiercić.
- **Zakupy**: 307 produktów IKEA oraz telewizory i kilka rzeczy z innych sklepów, z ceną, wymiarami, wielkością paczek
  i zamiennikami, które zmieszczą się w tym samym miejscu. Podział „na start” i „później”, budżet, eksport CSV,
  lista „Zmierz przed zamówieniem”. Przy produktach w promocji jest też cena z bezpłatną kartą IKEA Family i jej termin.
- **Ściany i podłogi**: 21 palet, farby, lamele, beton, płytki, panele.
- **Wymiary**: tabela na pomiary po odbiorze. Po wpisaniu wyników ściany ustawiają się same, a meble idą za nimi.
- **Udostępnianie**: link z całym projektem w adresie, eksport i import, wersje projektu, zdjęcie PNG.

## Skąd są dane

| Dane | Źródło |
|---|---|
| Ściany, okna, drzwi | rysunki wektorowe z projektu dewelopera, z odjętym tynkiem; powierzchnie zgadzają się z tabelą co do 0,02 m² |
| Gniazdka, łączniki, woda, wentylacja | rysunki instalacji elektrycznej i wod.-kan. |
| Meble | karty produktów IKEA: cena, wymiary, zdjęcia, paczki |
| Telewizory | wymiary i waga ze strony Philips, ceny z Ceneo |

Ceny są z **23.12.2026**: tego dnia wszystkie 307 produktów IKEA było pod swoimi linkami w podanej cenie. Przed zakupem
trzeba je sprawdzić jeszcze raz.

Czego nie ma w projekcie i co jest przybliżeniem:

- Rysunku ogrzewania nie było, więc grzejniki pod oknami są przypuszczeniem.
- Trasy przewodów i rur są orientacyjne. Przed wierceniem potrzebny jest detektor.
- Budowa miewa odchyłki 1–3 cm. Meble zamawia się dopiero po pomiarze, a najpierw mierzy wnękę kuchenną.

## Uruchomienie

Na GitHub Pages: **Settings → Pages → Deploy from a branch**, gałąź z aplikacją i folder `/ (root)`.
Pages pokazuje tylko wybraną gałąź, więc zmiany z innej trzeba najpierw do niej scalić.

Na komputerze (moduły ES nie działają z pliku, potrzebny jest dowolny serwer HTTP):

```bash
python3 -m http.server 8000
# i w przeglądarce http://localhost:8000
```

## Skróty klawiszowe

| Klawisz | Działanie |
|---|---|
| Delete / Backspace | usuń zaznaczone |
| Ctrl+D, Ctrl+C / Ctrl+V | duplikuj, kopiuj / wklej |
| R lub E / Q | obrót o 90° w prawo / w lewo (z Shift o 15°) |
| Strzałki | przesuń o 1 cm (z Shift o 10 cm) |
| Ctrl+Z / Ctrl+Y | cofnij / ponów |
| Shift + przeciąganie | zaznacz wiele |
| Alt podczas przeciągania | bez przyciągania |
| 1 / 2 / 3 | widok 2D / 2D + 3D / 3D |
| W/A/S/D, strzałki | chodzenie w trybie „Spacer” |

## Dla programisty

Czysty JavaScript (moduły ES), bez kroku budowania. three.js r170 leży w `vendor/three` (licencja MIT). Jednostki to
centymetry, oś X biegnie w prawo, Y w dół, a góra rzutu to wschód.

| Plik w `js/` | Zawartość |
|---|---|
| `layouts.js` | mieszkanie: ściany, otwory, pokoje, gniazdka, rury |
| `arrangements.js` | układy, warianty pokoi, palety |
| `products-data.js`, `products.js` | produkty, telewizory, zamienniki, paczki |
| `looks.js` | wygląd konkretnych produktów w 3D: podział frontów, nogi, klosze |
| `analysis.js`, `collisions.js` | ocena układu: gniazdka, przejścia, telewizor, kolizje |
| `scale.js` | pomiary, przesuwanie ścian razem z meblami, miejsca „na styk” |
| `shopping.js` | lista zakupów, sumy, CSV |
| `installations.js`, `elevation.js` | instalacje na rzucie i widoki ścian |
| `plan2d.js`, `symbols2d.js` | rzut 2D |
| `view3d.js`, `models3d.js`, `textures.js`, `materials.js`, `faces.js` | widok 3D |
| `thumb3d.js` | miniatury z modeli 3D zamiast zdjęć, których nie da się wczytać |
| `store.js`, `db.js`, `main.js` | stan, zapis w IndexedDB, start |
| `host.js`, `sync.js` | okna z pytaniami i zapis plików; wspólna baza projektów, gdy aplikacja działa jako strona w Claude |
| `ui*.js`, `gallery.js`, `catalog.js` | interfejs, miniatury, meble o dowolnych wymiarach |

Ta sama aplikacja działa jako strona w Claude. Składają się na nią `index.html`, `css/`, `js/` i `docs/podklad-16.jpg`
(three.js przychodzi wtedy z CDN), a strona musi mieć włączone funkcje `db` i `downloads`. Projekty są wtedy wspólne dla
wszystkich urządzeń, a zamiast zdjęć ze sklepu widać miniatury 3D.

Po zmianach w układach, produktach albo wymiarach uruchom test (Node 22 lub nowszy, ok. 15 sekund):

```bash
node tests/uklady.mjs
```

Sprawdza wszystkie układy, warianty pokoi i telewizory, pokoje o 1–3 cm mniejsze i większe niż w projekcie oraz dane
produktów.
