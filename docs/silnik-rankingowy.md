# Silnik rankingowy PZW+

[Moduł obliczeń](../backend/src/modules/ranking/engine.ts) działa bez bazy danych, serwera HTTP i frontendu. Odtwarza metodę z arkusza Wiking-Kenshin 2.09 i poprawia znalezione w nim błędy. Wyniki mogą się więc różnić od arkusza.

## Reguły

Oznaczenia: σ to dewiacja gracza, V to suma σ² drużyny, S to suma MMR drużyny.

- `C = √(2 · 187,5² + V_A + V_B)`.
- Oczekiwany wynik drużyny A to `1 / (1 + e^(−(S_A − S_B) / C))`, a drużyny B to dopełnienie do 1.
- Nowe MMR to `MMR + σ² / C · (wynik − oczekiwany)`, gdzie wynik to 1 dla zwycięzców i 0 dla przegranych.
- Nowa dewiacja to `σ · √(1 − σ² / C² · √V / C · p · (1 − p))`, gdzie V i p dotyczą drużyny gracza. Minimum wynosi 80.
- Szansa do oceny balansu to dystrybuanta rozkładu normalnego z `(S_A − S_B) / C`, jak w `Kalkulacja!I29`.
- Całą szóstkę liczymy z jednego stanu sprzed meczu, bez zaokrąglania.

| Szansa silniejszej drużyny | Komunikat      | Punkty za wygraną              |
| -------------------------- | -------------- | ------------------------------ |
| poniżej 55%                | Można grać     | +3                             |
| od 55% do poniżej 59%      | lekka przewaga | +3                             |
| od 59% do 65% włącznie     | duża przewaga  | +3                             |
| powyżej 65%                | duża przewaga  | faworyt +3, słabsza drużyna +4 |

Przegrani otrzymują −1. Wartości punktów pochodzą z Ustawień. Bonus dostaje tylko słabsza drużyna, która wygrała choć rywal miał ponad 65% szans.

Składy wybieramy z 10 podziałów według najmniejszej różnicy średnich MMR. `Lobby!Q2:Q7` to MMR z zakładki Gracze. Przy remisie decyduje pierwszy podział po ułożeniu graczy według identyfikatora, więc kolejność zaznaczania nie ma znaczenia.

## Różnice wobec arkusza

1. **Wygrana drużyny 2.** `F18:G20` i `F25:G27` korzystają z wartości policzonych dla wygranej drużyny 1. Zwycięzcy dostają zmianę zależną od szansy przeciwnika. Przykład: A ma po 1260 MMR, B po 1200, dewiacje po 100. Za wygraną B arkusz daje ±10,5, a PZW+ ±17,2.
2. **Komórka K17.** Strata przegranych używa sumy z `F8` zamiast `F15`. Przykład: MMR po 1200, dewiacje A po 160, B po 80. Po wygranej B arkusz odejmuje graczom A po 125,5, a PZW+ po 31,4. Przy równych sumach błąd nie występuje.
3. **Kolejność zapisu.** Skrypt zapisuje MMR zwycięzców i ponownie czyta przeliczoną Kalkulację, więc dalsze wartości powstają ze zmienionych danych. PZW+ używa jednego stanu.
4. **Granice komunikatów.** `Lobby!S43` zwraca pusty tekst dla dokładnie 55% i 65%. W PZW+ każda wartość ma komunikat.
5. **Bonus +4.** W arkuszu wybiera go prowadzący osobną funkcją MAX. PZW+ przyznaje go automatycznie.
6. **Malejące punkty.** Skrypt daje +2 powyżej 75 gier i +1 powyżej 150. PZW+ nie stosuje tej zasady.

[Testy](../backend/tests/modules/ranking/engine.test.ts) zawierają wzory z arkusza. Sprawdzają zgodność tam, gdzie arkusz liczy prawidłowo, oraz oba poprawione błędy wzorów.
