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

Plik nie trafia do repozytorium. Na serwerze ta sama treść jest w zmiennej `LIST`.
Po zmianie uruchom jeszcze raz `npm run build`.

## Poziomy

| Poziom | Czas na dom | Co się zmienia |
| --- | --- | --- |
| Łatwy | 4 min | wspólna lista prezentów, mocny sen domowników |
| Średni | 3 min | każde widzi listę drugiej osoby, hałas budzi |
| Trudny | 2 min | czujni domownicy, pies na straży, dwa życia |

„Krótka noc” to jeden dom, „Cała noc” to trzy.

## Gdzie co jest

- `src/scenes` – kolejne etapy: lobby, magazyn, lot, dom, finał
- `server` – serwer gry i przekaźnik łączący dwa telefony
- `blender/anitka_modele.blend` – wszystkie modele i animacje do obejrzenia w Blenderze
- `blender/*.py` – skrypty, z których te modele powstały
- `tools` – automatyczni gracze do testów

Po ponownym eksporcie modeli z Blendera uruchom `node tools/compress.mjs`.
