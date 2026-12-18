# Scuderia Mikołaj

Świąteczna gra 3D dla dwojga. Działa w przeglądarce iPhone'a, bez App Store.

## Jak zagrać w domu

Komputer i oba telefony muszą być w tej samej sieci (to samo Wi-Fi albo ten sam hotspot).

1. Na komputerze, w folderze gry:

   ```powershell
   npm run build
   ```

   ```powershell
   npm start
   ```

2. Sprawdź adres komputera (`ipconfig`, pozycja „Adres IPv4” przy Wi-Fi).
3. Na telefonie otwórz w Safari `http://ADRES:8080`.
4. Jedna osoba wybiera „Załóż pokój”, druga wpisuje kod albo otwiera link z przycisku udostępniania.

Dźwięk włącza się po pierwszym dotknięciu ekranu.

## Listy

Treść listu jest w pliku `list.txt` obok gry. Akapity dzieli pusta linia, pierwszy to powitanie, ostatni to podpis.
Pod nim są krótkie listy, które Anitka znajduje w grze. Każdy zaczyna się linią `=== obrazek` (nazwa pliku z `public/icons`), potem jest tytuł, pusta linia i treść. Nowe dopisuj na końcu, bo kolekcja pamięta numery.
List z dopiskiem `@charles` w pierwszej linii (`=== kask @charles`) nie leży na mapie: wręcza go Charles na Riwierze.

Plik nie trafia do repozytorium. Na serwerze ta sama treść jest w zmiennej `LIST`.
Po zmianie uruchom jeszcze raz `npm run build` (`npm run dev` sam wczyta plik od nowa).

## Co można robić

- **Wyścig** – nocna trasa saniami: pakowanie w magazynie, lot przez pierścienie, skradanie po domu, gwiazda na choinkę.
- **Miasteczko** – otwarta mapa do biegania we dwoje. Lewy kciuk chodzi, drugi palec obraca kamerę, „Skok” skacze (drugi raz w powietrzu robi piruet), laska cukrowa rozbija skrzynki i wytrząsa monety.
- **Riwiera** – włoskie miasteczko na zboczu nad morzem, otwarte od początku. Pizzę rozwozi się skuterem pod adresy z tabliczek: we dwoje osoba z przodu ma tylko gaz i hamulec, a osoba z tyłu kierownicę (w pojedynkę kieruje się normalnie). Do tego pit stop przy bolidzie, cytryny w gaju, wędka na molo, lody na deptaku i punkt widokowy, na którym Charles zauważa Anitkę, podchodzi i wręcza jej list.
- **Mini gry** – stanowiska ze snopem światła (osiem w miasteczkach, sześć na Riwierze). Wygrane otwierają kolejne krainy: Toskanię (2), Cukrową (5) i Lodową (9). Mapkę krain pokazuje brama i przycisk menu.
- **Sklep Mikołaja** – stroje, czapki, laski, ozdoby sań i ulepszenia. „Przymierz” jest za darmo, płaci się dopiero przyciskiem „Kup”. Monety są wspólne.
- **Fabryka zabawek** – zlepianie zabawek z dwóch części. Dwie dźwignie i wskaźnik trzeba obsłużyć razem, zmiany na czas są coraz trudniejsze, a zlepki trafiają do albumu.
- **Domy mieszkańców** – wejście przez drzwi, bez ekranu ładowania.
- **Listy** – koperty widzi tylko Anitka. Kiedy czyta, druga osoba gra dalej, a zegar czeka. Każdy list zostaje w kolekcji („Moje listy” w lobby i w pauzie), a przycisk „Zapisz lub wyślij” robi z niego obrazek do zdjęć albo do wysłania.

Szczegóły rozbudowy są w `ROZBUDOWA.md`.

## Poziomy

| Poziom | Czas na dom | Co się zmienia |
| --- | --- | --- |
| Łatwy | 4 min | wspólna lista prezentów, mocny sen domowników |
| Średni | 3 min | każde widzi listę drugiej osoby, hałas budzi |
| Trudny | 2 min | czujni domownicy, pies na straży, dwa życia |

„Krótka noc” to jeden dom, „Cała noc” to trzy.

## Gdzie co jest

- `src/scenes` – kolejne etapy: lobby, magazyn, lot, dom, finał, miasteczko, Riwiera (`coast.js`), sklep, fabryka, odwiedziny
- `src/questy.js` – mini gry z miasteczka, `src/biomy.js` – krainy, `src/sklep.js` – towary i ulepszenia
- `server` – serwer gry i przekaźnik łączący dwa telefony
- `blender/anitka_modele.blend` – wszystkie modele i animacje do obejrzenia w Blenderze
- `blender/*.py` – skrypty, z których te modele powstały
- `tools` – automatyczni gracze do testów

Po ponownym eksporcie modeli z Blendera uruchom `node tools/compress.mjs`.
