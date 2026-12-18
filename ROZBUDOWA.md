# Rozbudowa: co jest w grze

Stan na 18.12.2026. Wszystko poniżej jest w kodzie i przeszło testy na dwóch udawanych telefonach (`tools/t12`, `t17`, `t20`–`t29`). Na prawdziwych iPhone'ach sprawdza się to po `npm run build` i `npm start`.

## Poprawione błędy
- Strzałka wstecz pyta, zamiast wyrzucać; do pokoju da się wrócić z ekranu startowego.
- List czyta tylko jedna osoba. Druga gra dalej, a zegar i domownik czekają na oboje (`tools/t22.mjs`).
- Sanie ruszają dopiero, gdy obie postacie siedzą na ławce (`tools/t17.mjs`).
- Gwiazda na choinkę: pierścień postępu dopasowany do przycisku i okrąg wokół choinki.
- Monety są wspólne: zebrana znika u obojga i oboje ją dostają (`cast('coin')` w `src/bum.js`).

## Miasteczko i krainy (`src/scenes/town.js`, `src/biomy.js`)
- Otwarta mapa z kamerą za plecami: lewy kciuk chodzi, drugi palec obraca kamerę, przycisk „Skok” (drugi skok w powietrzu robi piruet), laska cukrowa rozbija skrzynki.
- Cztery krainy: miasto (od początku), Toskania (2 wygrane mini gry), Cukrowa (5), Lodowa (9). Wybiera się je na mapce krain przy bramie albo z menu.
- Osiem stanowisk mini gier ze snopem światła i tabliczką; polecana gra płaci półtora raza więcej. Menu „Mini gry” pokazuje wszystkie naraz.
- Drzwi otwierają się od razu, bez ekranu ładowania: sklep, fabryka, garaż (nocna trasa saniami), domy mieszkańców.
- Uderzenie laską mieszkańca albo drugiej osoby: „Ała!” i podskok.
- Skuter albo sanki dla dwojga, staw z lodem, mieszkańcy z tekstami.

## Riwiera (`src/scenes/coast.js`)
Osobna scena, która dziedziczy po miasteczku: trzy ulice jedna nad drugą (Lungomare, Via Roma, Via dei Limoni), 31 adresów z tabliczkami, molo z latarnią, gaj cytrynowy i punkt widokowy.
- Skuter we dwoje: z przodu tylko gaz i hamulec, z tyłu tylko kierownica; tabliczka na ekranie pokazuje, kto co robi, a przycisk zamienia miejsca (dopiero po zatrzymaniu). W pojedynkę kieruje się normalnie. Gdy kierowca zsiądzie, pasażer przejmuje kierownicę. Po wyjściu z budynku skuter stoi tam, gdzie został.
- Pizza pod adresy (poziomy coraz dalej i szybciej, napiwek „we dwoje”), wyścig po trzech ulicach, cytryny w gaju, skarb na plaży, wspólne zdjęcie, pit stop przy bolidzie (cztery koła po trzy ruchy, rekord czasu, Charles ocenia).
- Charles na punkcie widokowym: zauważa Anitkę, podbiega, mówi coś miłego i wręcza list ze znacznikiem `@charles`; potem wspólne zdjęcie do albumu (druga osoba też, jeśli stoi obok). List otwiera się tylko na jej telefonie.
- Wędka na molo i na platformie latarni: „Zatnij!”, gdy spławik zanurkuje. Ryby dają monety, we dwoje częściej biorą rzadkie sztuki, a trzeci połów Anitki to butelka z listem (jeden taki list na wizytę).
- Wózek z lodami na deptaku: stojąc obok siebie, dostaje się „lody na pół” i monety.
- Widoki: zachód słońca, obłoki, snop światła z latarni, mewy, delfiny w zatoce (gospodarz losuje skok, widać go na obu telefonach), pranie nad uliczkami, parasole na plaży, pinie na zboczach.
- Plan miasteczka jest prostokątny (morze na dole) i ma pinezki do lodów i łowiska.

## Mapka krain
Wyspy w kolorach krain połączone morskim szlakiem, róża wiatrów, kłódka z licznikiem wygranych nad zamkniętą krainą. Układ osobny dla telefonu trzymanego pionowo i poziomo (`LAND`, `ROAD`, `ROAD_L` w `town.js`, `.wmap`, `.isle`, `.land` w `style.css`).

## Mini gry (`src/questy.js`)
kurier (parząca paczka z rąk do rąk), jamnik (łapanie w kleszcze), kula (pchanie razem), światła (dwie płyty naraz), bałwany (fale złych bałwanów), wyścig (skuter, oboje na pokładzie), zdjęcie (wspólna emotka i zdjęcie do albumu), skarb (jedno widzi X, drugie kopie). Tylko na Riwierze: pizza, cytryny, pit stop.

## Sklep Mikołaja (`src/scenes/shop.js`, `src/sklep.js`, `src/podglad.js`)
Osobny budynek z półkami. Podejście do półki otwiera kartę z podglądem 3D: „Przymierz” nic nie kosztuje, płaci się dopiero przyciskiem „Kup”. Są stroje, czapki i dodatki, laski, ozdoby sań oraz ulepszenia (buty, rękawice, magnes, nitro...).

## Fabryka zabawek (`src/scenes/factory.js`)
Hala przedzielona ladą. Lewy lej to dół zabawki, prawy to góra, dodatek do dowolnego. Dwie dźwignie trzeba pociągnąć razem, potem oboje zatrzymują wskaźnik w zielonym. 486 możliwych zlepek trafia do albumu, zmiany na czas są coraz trudniejsze (od 4. każde widzi tylko część drugiej osoby, od 6. części zmieniają miejsca).

## Reszta
- Odwiedziny w domach (`src/scenes/visit.js`): rozmowa, jamnik, monety, list, wspólna gwiazda.
- Emotki, także we dwoje (przytulas, piątka, buziak).
- 30 listów do kolekcji (`list.txt`, tylko lokalnie i w zmiennej `LIST` na serwerze).
- Muzyka: osobny utwór na każdą krainę, sklep i dom, z drugim głosem co drugie powtórzenie (`src/audio.js`).

## Budynki w miasteczku (model -> bryła sz. x gł., drzwi x, przód z, wys. drzwi; przód = +Z)
Skala w miasteczku 1.7. Kopiec śniegu pod budynkiem: promień R, wysokość h (razy skala) -> `groundY`.
- sklep 3.8x2.6, drzwi 1.05, przód 1.30, 1.42, R 3.5
- fabryka_dom 4.6x3.0, drzwi 0, przód 1.5, 1.62, R 4.1
- garaz 4.4x3.0, brama 0.1, przód 1.5, 1.95, R 4.0
- piernik 3.2x2.6, drzwi 0.75, przód 1.3, 1.15, R 3.4
- muzeum 4.2x3.0, drzwi 1.25, przód 1.5, 1.5, R 3.9
- oranzeria 4.2x2.9, drzwi 1.0, przód 1.42, 1.45, R 3.8
- pizzeria 3.4x2.7, drzwi 0.85, przód 1.35, 1.4, R 3.5
- wieza: walec r 1.32; wiatrak: walec r 1.35, drzwi -0.25, przód 1.27, śmigła w (0, 3.35, 1.36)
- igloo: kopuła r 1.75, wejście do z 2.1
- houseA 3.2x2.6, drzwi 0.75, przód 1.3; houseB 3.0x2.8 + dobudówka x 1.3..2.7, drzwi 0.75, przód 1.4; houseC 3.0x2.7 + dobudówka x 1.4..2.5, drzwi 0.75, przód 1.35
- brama: słupki w x = +-2.6

Obroty budynków tylko co 90 stopni, więc kolizje to prostokąty plus koła (drzewa, fontanna, wieża) i okrągła granica mapy.

## Testy (`tools`, potrzebny działający `npm run dev`)
- `t12` cała noc we dwoje, `t17` wsiadanie do sań, `t22` listy, `t23` zmiana w fabryce
- `t20 [mapa] [poziomo]` miasteczko solo, `t21` miasteczko we dwoje, `mapa [mapa] [poziomo] [wygrane]` zrzuty mapek
- `t24` list jako obrazek i kolekcja w pauzie
- Riwiera: `t25` solo (skuter, pizza, cytryny, wyścig, skarb, zdjęcie, Charles), `t26` we dwoje (podział sterowania, zamiana miejsc, Charles, drzwi), `t27` dojazd pod każdy adres, `t28` lody, wędka i pit stop solo, `t29` to samo we dwoje, `t30` zrzuty mapki krain, `t31` obłoki i delfiny, `t32` Charles czeka, gdy ona czyta, i nie wita od nowa, póki nie odejdzie
- `look <mapa> "x,y,z,lx,ly,lz"` zrzut krainy z dowolnego miejsca
- `t16`, `t18`, `t19` opisują starszy przebieg (pauza przy liście, sklep jako okno) i są zastąpione przez `t22`, `t20`, `t21`

## Zostało
Sprawdzenie na prawdziwych iPhone'ach (dotyk, wydajność w miasteczku) i publikacja: wypchnięcie kodu, nowa treść zmiennej `LIST` na serwerze i ręczne wdrożenie. Publikacja dopiero po zgodzie.
