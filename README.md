# Meblowanie – planer mieszkania (Wylosowane ~42 m², 39 m², 45 m²)

Aplikacja w przeglądarce do planowania umeblowania mieszkania z inwestycji SIM „KZN – Lubuskie Trójmiasto” (Nowa Sól).
Działa w całości po stronie przeglądarki (bez serwera i bez instalacji), więc można ją hostować na GitHub Pages.

## Co potrafi

- **Trzy mieszkania do wyboru**: **Wylosowane** – ok. 42 m² (2 pokoje, przedpokój, balkon; wymiary wyznaczone
  „metodą na łóżko”), ok. 39 m² (2 pokoje, lokal zaznaczony na zdjęciu) i ok. 45 m² (2 pokoje z przedpokojem).
- **Rzut 2D**: przeciąganie, obracanie, zmiana rozmiaru, przyciąganie do ścian i mebli, odległości od ścian,
  wykrywanie kolizji (także meble blokujące otwieranie drzwi), miarka, siatka, podkład ze zdjęcia rzutu.
- **Widok 3D**: orbita, widok z góry i **spacer po mieszkaniu** (W/A/S/D, na telefonie przyciski),
  dzień (słońce wg godziny i strony świata) i wieczór (lampy świecą), otwarte/zamknięte drzwi, zrzut PNG.
- **Elementy stałe**: kuchenka, zlewozmywak, umywalka, WC oraz wanna **lub** prysznic (przełącznik).
  Wszystko inne dodajesz sam.
- **Katalog** (~150 szablonów + gotowe zestawy): sofy, narożniki L/U, fotele, stoliki, szafki RTV, **TV 55/65/75/85"**,
  łóżka 90–200, szafy (zwykłe, przesuwne, z lustrem), komody, regały, stoły i krzesła, szafki kuchenne, lodówki,
  wyposażenie łazienki, przedpokój, balkon, **dywany** (różne wzory), lampy, kinkiety, szyny z reflektorami,
  rośliny, obrazy, zasłony (zasunięte/rozsunięte), rolety, ażurowe ścianki z lamel, panele tapicerowane,
  **lamele i panele z betonu dekoracyjnego**, a także **własne prostokąty / okręgi / ścianki**.
- **Kolory i materiały**: czerń, biel, szarości (mat/połysk), beże, greige, szałwia, butelkowa zieleń, granat,
  niebieskoszary, oliwka, pudrowy róż, musztarda, terakota, **dąb artisan**, dąb naturalny/bielony/czarny, orzech, rattan, tkaniny, bouclé, welur, skóra
  (czarna, koniakowa), beton, trawertyn, spieki, metal, mosiądz, szkło.
- **Ściany i podłogi**: farby (w tym beże, mokka, szałwia, zieleń, granat, terakota, niebieskoszara, oliwkowa,
  pudrowy róż, musztardowa), beton dekoracyjny
  (jasny, ciemny, płyty), tynk wapienny, trawertyn, cegła (biała, rozbiórkowa), spiek, **lamele na całą ścianę**
  (dąb, orzech, biel, czerń, szałwia), płytki (w tym zellige); podłogi: panele, deska (dąb, orzech), jodełka
  (naturalna, bielona, wędzona), mikrocement, płytki, lastryko. 20 palet jednym kliknięciem.
  Kolor drzwi, ram okien, listew i sufitu.
- **Gotowe aranżacje** (152: **120 dla Wylosowanego**, 20 dla 39 m², 12 dla 45 m²): plany rozmieszczenia mebli ×
  palety kolorów – jasny skandynawski, ciepła biel + dąb, grafit + lamele z LED, industrialny beton, butelkowa
  zieleń + orzech, japandi z tynkiem wapiennym, szałwia, total white, czarne lamele, granat + mosiądz, terakota +
  trawertyn, orzech + koniak, monochrom, ciemny grafit, loft z cegłą, niebieskoszary + dąb bielony, oliwka +
  trawertyn, pudrowy róż + biel, musztarda + grafit, taupe + orzech. Dla Wylosowanego jest 6 układów mebli
  (jak na rzucie dewelopera; narożnik z szezlongiem i kuchnia w L; wyspa z hokerami i słupki kuchenne;
  praca zdalna z biurkiem w sypialni; barek w aneksie i kącik do pracy; sofa pod oknem i TV na ściance aneksu),
  każdy w 20 paletach, część z prysznicem zamiast wanny. W galerii są filtry „Układ mebli” i „Kolory” oraz
  „🎲 Losuj”. Z galerii tworzysz nowy projekt albo nakładasz samą paletę (ściany, podłogi, kuchnia, szafy,
  tapicerka) na bieżący. Każda aranżacja jest sprawdzana pod kątem kolizji (meble, ściany, otwieranie drzwi).
- **Narożniki L i U „owinięte” wokół stolika**: kolizje liczone po rzeczywistym kształcie, regulowana głębokość
  siedziska i szerokość boków, przycisk „Dosuń stolik do narożnika”.
- **Lista zakupów**: ceny, budżet, linki, notatki, eksport CSV.
- **Udostępnianie linkiem**: cały projekt skompresowany w adresie (`#p=…`), bez serwera.
- **Telefon**: dolny pasek nawigacji, cofnij/ponów, zwijany panel z szybkimi akcjami, kompaktowe paski narzędzi.
- **Zapis w IndexedDB**: autozapis, wiele projektów (wariantów) na mieszkanie, **wersje** (historia zmian),
  cofnij/ponów, eksport/import projektu w JSON (przeniesienie na inne urządzenie).
- **Korekta układu**: przesuwanie ścian i okien/drzwi, wpisywanie dokładnych wymiarów,
  skalowanie całego mieszkania do podanego metrażu lub wymiarów pokoju (meble przy ścianach zostają przy nich,
  stykające się szafki przesuwają się razem), wysokość pomieszczeń.

## Skąd wymiary?

**Wylosowane** (`docs/podklad-wylosowane.jpg`) – „metoda na łóżko”: łóżko 160 cm narysowane na rzucie ma na zdjęciu
259 px, więc 1 px ≈ 0,62 cm. Sprawdzenie: długość tego łóżka wychodzi wtedy ok. 2 m, a drzwi ok. 80–90 cm, czyli
rysunek trzyma skalę. Wnętrze ma ok. **6,66 × 6,61 m**: salon z aneksem ok. 21,7 m², sypialnia ok. 10,8 m²,
przedpokój ok. 4,6 m², łazienka ok. 5,1 m² – razem ok. **42 m²** (karta lokalu może podawać trochę inny metraż;
wtedy wystarczy „Skaluj” w zakładce **Układ**). Balkon i okna są na rzucie u góry, czyli – przy tej samej
orientacji co plan budynku (północ w prawo) – od zachodu.

**39 m² i 45 m²** – wymiary zostały odczytane ze zdjęć rzutu z prezentacji (`docs/plan-budynku.jpg`, `docs/plan-zblizenie.jpg`).
Skala została dobrana tak, aby powierzchnie wynosiły ok. **39 m²** i **45 m²** (≈1,27 cm na piksel zdjęcia).
Symbole mebli na rzucie dewelopera są narysowane mniejsze niż w rzeczywistości, więc nie nadawały się do kalibracji
(łóżko z rzutu dawałoby metraż ok. 58 m²). Są to więc **wymiary szacunkowe** – przed zakupem mebli na wymiar
sprawdź kartę lokalu i popraw układ w zakładce **Układ** (np. funkcją „Skaluj” do dokładnego metrażu).
Na rzucie strzałka północy wskazuje w prawo – w tych dwóch mieszkaniach balkon i okna są od strony wschodniej.

## Uruchomienie na GitHub Pages

1. Na GitHubie wejdź w **Settings → Pages**.
2. W „Build and deployment” wybierz **Source: Deploy from a branch**.
3. Wybierz gałąź z aplikacją (np. `main` po scaleniu albo bieżącą gałąź) i folder **`/ (root)`**, zapisz.
4. Po minucie aplikacja będzie pod adresem `https://<użytkownik>.github.io/Meblowanie/`.

Plik `.nojekyll` wyłącza przetwarzanie Jekyllem – pliki są serwowane bez zmian.

## Uruchomienie lokalne

Moduły ES wymagają serwera HTTP (nie działa przez `file://`):

```bash
python3 -m http.server 8000
# potem otwórz http://localhost:8000
```

## Skróty klawiszowe

| Klawisz | Działanie |
|---|---|
| Delete / Backspace | usuń zaznaczone |
| Ctrl+D, Ctrl+C / Ctrl+V | duplikuj, kopiuj / wklej |
| R lub E / Q (Shift = 15°) | obrót w prawo / w lewo o 90° |
| Strzałki (Shift = 10 cm) | przesuń o 1 cm |
| Ctrl+Z / Ctrl+Y | cofnij / ponów |
| Shift + przeciąganie | zaznacz wiele |
| Alt podczas przeciągania | bez przyciągania |
| 1 / 2 / 3 | widok 2D / 2D+3D / 3D |
| W/A/S/D, strzałki | chodzenie w trybie „Spacer” |

## Technikalia

- Czysty JavaScript (moduły ES), bez kroku budowania; three.js r170 dołączony w `vendor/three` (licencja MIT).
- Tekstury (drewno, beton, marmur, płytki, tkaniny, dywany) są generowane proceduralnie na `<canvas>`.
- Struktura: `js/layouts.js` (układy mieszkań), `js/catalog.js` (szablony), `js/materials.js`,
  `js/plan2d.js` (rzut), `js/view3d.js` + `js/models3d.js` (3D), `js/store.js` + `js/db.js` (stan, IndexedDB),
  `js/arrangements.js` (gotowe aranżacje i palety), `js/gallery.js` (miniatury, link do projektu),
  `js/ui.js` (interfejs).
