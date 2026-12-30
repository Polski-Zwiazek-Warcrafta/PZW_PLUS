# PZW+ | Polski Związek Warcrafta

Plan aplikacji do prowadzenia sezonów Warcraft III 3v3. Frontend w Vue, backend w Node.js.

**Do czterech pierwszych miejsc zajmują gracze z najwyższym MMR spełniający próg gier. Domyślnie wymagane jest minimum 40 gier w bieżącym sezonie. Próg ustala streamer dla każdego sezonu.** MMR i dewiacja są widoczne wyłącznie w panelu
prowadzącego.

## Nawigacja

- [ ] Projektować przede wszystkim na komputer. Zapewnić RWD na mniejszych ekranach, czytelne przewijanie tabel i układanie kart pod sobą. Bez osobnej aplikacji mobilnej.

- [ ] Strona główna pod logo PZW+ dla obu ról pokazuje liczbę graczy, rozegrane mecze i najnowszy film YouTube. Kafelek „Gracze” otwiera ranking odpowiedniej roli. Pominąć liczbę lobby, najczęstszą mapę, czołówkę i popularność ras.
- [ ] Sezony jako pierwsza pozycja panelu streamera. W rankingu pominąć licznik MMR, minimum gier i próg finałów. W Statystykach użyć krótkiej etykiety, np. „TOP 15”.
- [ ] Lobby — widoczne checkboxy i licznik wyboru. Dla nowego zgłoszenia „Dodaj” otwiera formularz gracza w tym samym widoku. W Graczach „Edytuj” przy każdym wierszu otwiera dialog edycji.
- [ ] „Reset zgłoszeń” czyści wyłącznie listę zgłoszeń. Nie usuwa profili, aktywnych lobby, składów ani wyników. Nie zwalnia graczy w aktywnych meczach.
- [ ] W lobby pokazać duże komunikaty o balansie i reakcje KroLu przy mapie. Koło fortuny wyłącznie w dialogu przy lobby. Zakładka Mapy służy do dodawania map z nazwą i zdjęciem.

- [ ] W zakładce Zasady wyświetlić [Regulamin PZW](regulamin.md).

- [ ] Zastosować jedno menu po lewej stronie dla obu ról, bez górnej nawigacji. Po zalogowaniu streamer widzi dodatkowe pozycje w tym samym menu. Po prawej wyświetlać zawartość wybranej zakładki.

| Gracz      | Streamer   |
| ---------- | ---------- |
| Ranking    | Ranking    |
| Lobby      | Lobby      |
| Statystyki | Statystyki |
| Tier Lista | Tier Lista |
| Finały     | Finały     |
| Historia   | Historia   |
| Zasady     | Zasady     |
|            | Sezony     |
|            | Gracze     |
|            | Mecze      |
|            | Mapy       |
|            | Integracje |
|            | Ustawienia |

- [ ] Udostępnić wspólne widoki Lobby i Finałów. Gracze mają dostęp tylko do odczytu. Wyłącznie streamer może edytować dane i korzystać z dodatkowych zakładek. Sprawdzać uprawnienia również na serwerze.
- [ ] W publicznym Lobby pokazywać na żywo status zapisów, zgłoszenia, aktywne lobby, składy z rasami i rangami, komunikat o przewadze, wybraną mapę z miniaturą i wynik meczu. Ukryć MMR, dewiację oraz procentowe szanse zwycięstwa.

## 1. Odtworzenie reguł PZW

Punktem odniesienia jest [Wiking-Kenshin 2.09](https://docs.google.com/spreadsheets/d/1husmUg1hqKjdZwmSeYQtceybBS3pReMdQ8EmnKY377k/edit?gid=1624515474#gid=1624515474) oraz projekt Apps Script „KENSHIN
2.0”.

- [ ] Spisać reguły zwykłych meczów ligowych z PZW ranking functions.gs i Run functions.gs. Tryby MAX i mmrFight są poza zakresem pierwszej wersji.
- [ ] Zweryfikować punktację sezonu, progi rang, kolejność przy remisach i zgodność z nowymi zasadami sezonów.
- [ ] Prześledzić źródło wartości Lobby!Q2:Q7 używanych do dobierania składów.
- [ ] Przenieść wzory MMR i dewiacji z Kalkulacja do testowalnych funkcji Node.js. Sprawdzić stałą 187,5, minimum dewiacji 80 i precyzję obliczeń.
- [ ] Sprawdzić K17 w Kalkulacja. Wzór dla przegranych używa F8, choć ich suma kwadratów dewiacji jest w F15. Porównać wyniki przy różnych dewiacjach drużyn przed decyzją o zmianie.
- [ ] Przygotować fikcyjne mecze testowe według wzorów z arkusza i oczekiwane wyniki dla całej szóstki. Uwzględnić wygraną faworyta, niespodziankę, równe składy i różne dewiacje.

## 2. Fundament aplikacji i panel prowadzącego

- [ ] Trzy indywidualne konta administratorów — Paweł, Wiking i KroLu. Logowanie loginem i hasłem. Twitch i YouTube służą do integracji. Bez publicznego tworzenia kont administratorów i bez modułu banowania.
- [ ] W Ustawieniach administrator edytuje punktację (standardowo +3, bonus +4, porażka −1) oraz rangi — pełną nazwę, skrót, próg MMR, opcjonalną grafikę z podglądem. Sprawdzić unikalność i kolejność progów. Zachować wersję reguł użytą w meczu.
- [ ] Rasy do wyboru — Ludzie, Orki, Nieumarli, Nocne elfy i Random. Używać tych samych nazw w formularzach, tabelach i statystykach.
- [ ] Kliknięcie nicku w rankingu otwiera publiczny profil zawodnika z rangą, rasą, miejscem, punktami, grami, W/L, win ratio i ostatnimi wynikami. Nie ujawniać MMR ani dewiacji.

- [ ] Utworzyć frontend/ w Vue i backend/ w Node.js. Ustalić wersje środowiska, bazę danych i sposób uruchamiania lokalnie.
- [ ] Rozdzielić publiczny odczyt i uprawnienia prowadzącego. Publiczne API i transmisje na żywo mają pomijać MMR, dewiację i dokładne szanse zwycięstwa.
- [ ] Zaprojektować dane graczy, powiązanych kont, sezonów, zapisów do ligi, lobby, map, meczów i zmian rankingu.
- [ ] Dodać rejestrację zawodnika w lidze niezależnie od zgłoszenia do wspólnej kolejki.
- [ ] Poza aktywnym nasłuchiwaniem streamer może ręcznie edytować rasę, MMR i dewiację gracza niezależnie od siebie. Zachować historię zmian. Każdy gracz ma jedno MMR i jedną dewiację wspólne dla wszystkich ras. Sama zmiana rasy nie zmienia tych wartości.
- [ ] Przy ręcznym dodawaniu gracza lub tworzeniu profilu z !join streamer ręcznie wybiera rasę i ustawia początkowy MMR oraz dewiację. Po edycji rasy w profilu natychmiast przeliczyć liczbę i udział procentowy każdej rasy wśród wszystkich graczy oraz w aktualnym TOP N. Win ratio ras liczyć według rasy zapisanej w meczu.

## 3. Zarządzanie sezonami

- [ ] W danym momencie tylko jeden aktywny sezon, również podczas finałów. Zablokować start drugiego sezonu także przy równoczesnej próbie dwóch administratorów.
- [ ] Po starcie sezonu zablokować próg gier TOP 4 i liczbę finalistów. Nowe wartości można ustalić przy tworzeniu kolejnego sezonu. Nie zmniejszać automatycznie liczby finalistów.

- [ ] Każdy gracz może rozegrać dowolną liczbę meczów. Próg gier (domyślnie 40) dotyczy wyłącznie kwalifikacji do TOP 4 MMR.

- [ ] Dodać w panelu streamera formularz tworzenia sezonu z własną nazwą (np. „Sezon 1”), liczbą finalistów (domyślnie 15) i minimalną liczbą gier do TOP 4 MMR (domyślnie 40). Zapisać ustawienia
      osobno dla każdego sezonu.
- [ ] Sprawdzić, czy liczba finalistów pozwala utworzyć pełne trójki i rozegrać finał między dwiema drużynami.
- [ ] MMR i dewiację przechowywać na stałe w profilu gracza, niezależnie od sezonów. Utworzenie, zakończenie ani usunięcie sezonu nie resetuje, nie cofa i nie przelicza tych wartości. W nowym sezonie wyzerować gry, W/L i punkty. Gry z poprzednich sezonów nie liczą się do progu TOP 4.
- [ ] Umożliwić streamerowi otwarcie rozgrywek, zamknięcie fazy ligowej, przeprowadzenie finałów i zakończenie sezonu. Zachować ranking z momentu zamknięcia ligi.
- [ ] Umożliwić streamerowi usunięcie sezonu, w tym testowego, po potwierdzeniu jego nazwy. Usunąć go z archiwum i statystyk zbiorczych. Zachować konta graczy oraz pozostałe sezony. Sprawdzić, że usunięcie poprzedniego sezonu po rozegraniu meczów w kolejnym pozostawia bieżące MMR i dewiację każdego gracza bez zmian.
- [ ] Sprawdzić na dwóch sezonach z różnymi progami, że nowy sezon nie zmienia archiwalnych miejsc ani rang.

## 4. Lobby 3v3 i rozegranie meczu

### Równoległe lobby

- [ ] „Start zapisów” rozpoczyna nową turę od pustej listy. Usunąć wszystkie poprzednie zgłoszenia, również niewybranych osób. Zachować aktywne lobby, ich składy, rezerwacje i mapy. Po zamknięciu zapisów nowe lobby przypisać do nowej tury.
- [ ] Rozróżniać tury na kartach lobby. Każda nowa tura wymaga nowego losowania. Pozwolić zakręcić ponownie. Zmieniać mapę tylko w lobby bieżącej tury, także dla kolejnych lobby tej tury. Nie modyfikować poprzednich tur ani zapisanych meczów. Każde losowanie zużywa mapę z puli do końca cyklu.
- [ ] Test — otworzyć zapisy podczas gry poprzednich lobby, sprawdzić pustą listę i zachowane mecze. Po zakończeniu zapisów utworzyć lobby i losować dwukrotnie. Stare lobby zachowują poprzednią mapę.

- [ ] Dopiero po zakończeniu nasłuchiwania streamer może tworzyć pierwsze i kolejne lobby przyciskiem „+ Dodaj lobby”, niezależnie zapisywać ich wyniki i przewijać kolejne rzędy. Liczba lobby jest nieograniczona. Cztery jednocześnie widoczne karty to przykład układu. Pokazać nazwę, stan i liczbę graczy każdego lobby.
- [ ] Wszystkie lobby danej tury korzystają z jednej zamkniętej listy zgłoszeń ręcznych oraz !join z Twitcha i YouTube. Streamer wybiera zawodników wyłącznie z tej listy.
- [ ] Po zaznaczeniu gracza zarezerwować go w tym lobby. W pozostałych pokazać np. „Zajęty w Lobby 2” i zablokować wybór również na serwerze. Zwolnić rezerwację roboczą po odznaczeniu. Rezerwację zatwierdzonego składu zwolnić po zapisaniu podmiany, anulowaniu wstrzymanego lobby lub zatwierdzeniu wygranej A albo B.
- [ ] Zachować osobno zaznaczenia, drużyny, ocenę przewagi i wynik każdego lobby oraz wspólną mapę tury, również po odświeżeniu strony.
- [ ] Zapisywać wyniki do wspólnego rankingu sezonu. „Cofnij wynik” dotyczy tylko danego meczu i nie może nadpisać zmian z innych lobby.
- [ ] Test równoległy — rozdzielić 12 graczy między dwa lobby, sprawdzić blokadę podwójnego wyboru, zapisać oba wyniki i poprawić pierwszy. Drugi mecz pozostaje bez zmian, a ranking obejmuje oba prawidłowe wyniki po jednym razie.

### Obsługa pojedynczego meczu

- [ ] „Wygrana A” i „Wygrana B” otwierają potwierdzenie z numerem lobby, mapą, składem zwycięzców i punktacją. Dopiero potwierdzenie zapisuje wynik. Anulowanie niczego nie zmienia.
- [ ] W zakładce Mecze umożliwić cofnięcie dowolnego wyniku bez limitu czasu, także po kolejnych meczach. Zachować historię korekty. Przeliczać zależne wyniki chronologicznie z uwzględnieniem późniejszych ręcznych korekt i obowiązujących wtedy reguł. Zachować niezależne wyniki. Nie zwalniać rezerwacji z innego aktywnego lobby.

- [ ] Poza aktywnym nasłuchiwaniem umożliwić ręczne dodawanie do kolejki, żeby można było rozegrać mecz również bez czatu.

### Układanie składu na żywo

- [ ] Po zakończeniu zapisów „+ Dodaj lobby” otwiera roboczy skład. Po lewej lista zgłoszeń z checkboxami, po prawej stale widoczne drużyny A/B, licznik 0–6, stan balansu i akcje. Bez dialogu podmiany gracza i dodatkowego przycisku obliczania składu.
- [ ] Kliknięcie checkboxa lub wiersza przełącza wybór. Nie przesuwać wierszy, nie resetować wyszukiwania ani przewijania. Wyłączone pozycje wyjaśniają powód (inne lobby lub brak profilu). „Dodaj” przy nowym graczu uzupełnia profil, zachowując roboczy skład.
- [ ] Przy 0–5 graczach pokazać zajęte i wolne miejsca, liczbę brakujących osób i nieaktywny przycisk zatwierdzenia. Nie pokazywać starej oceny. Algorytm nie wybiera zawodników.
- [ ] Szóste zaznaczenie automatycznie wylicza podział i przewagę bez przeładowania. Przy 6/6 umożliwić odznaczenie dowolnej osoby, a siódmy wybór zablokować. Podpowiedzieć, że w celu podmiany wystarczy odznaczyć gracza i wybrać innego.
- [ ] Przy zmianie 6 → 5 → 6 zachować pozostałą piątkę, natychmiast zwolnić usunięte miejsce i przeliczyć podział oraz komunikat dla nowej szóstki. Odrzucać spóźnione odpowiedzi dla poprzedniego składu. Nie zmieniać mapy ani pozostałych lobby.
- [ ] Przy pełnym składzie pokazać „Utwórz lobby” lub „Zapisz wybór”. Przy bardzo dużej przewadze pozostawić świadomy wybór „Graj mimo przewagi”. Sam wybór szóstki nie rozpoczyna meczu. Przed zapisem ponownie zweryfikować dostępność graczy na serwerze.
- [ ] „Zmień graczy” przed rozpoczęciem gry otwiera ten sam widok z zaznaczoną szóstką. Rezerwacje pierwotnego składu zachować do zapisu zmian. „Anuluj zmiany” przywraca poprzedni skład. „Anuluj wybór” porzuca nowy szkic i zwalnia jego rezerwacje.
- [ ] W widoku zawodnika pokazywać tylko zatwierdzone składy. Usunięcie istniejącego lobby wymaga potwierdzenia. Nie usuwać rozegranych meczów z historii.
- [ ] Test — wybrać sześciu z dużą przewagą B, wymienić jedną osobę checkboxami, zobaczyć „Można grać” i zatwierdzić nowy skład. Sprawdzić również szybkie kliknięcia, konflikt rezerwacji i anulowanie.
- [ ] Porównać 10 unikalnych podziałów 3v3 i zastosować ten z najmniejszą różnicą średnich według arkusza. Ustalić powtarzalny wybór przy remisie.
- [ ] W zwykłym lobby 3v3 streamer wybiera wyłącznie uczestników. Podział na A i B jest zawsze automatyczny. Po każdej zmianie szóstki wyznaczyć drużyny od nowa. Serwer wyznacza składy z listy sześciu graczy i nie przyjmuje ręcznego przypisania do drużyn.
- [ ] Po każdej zmianie przeliczyć przewagę według Kalkulacja!I29:I30 i wyświetlić wyłącznie jeden z komunikatów poniżej.
  - Można grać
  - Drużyna A – lekka przewaga
  - Drużyna B – lekka przewaga
  - Drużyna A – duża przewaga
  - Drużyna B – duża przewaga
- [ ] Przetestować granice 55%, 59% i 65% z Lobby!S43 dla obu stron. Każdy wynik musi dawać komunikat. Przy bardzo dużej przewadze nadal wyświetlać „duża przewaga” ze wskazaniem drużyny, bez procentów i bez blokady zatwierdzenia meczu.
- [ ] Gdy przed meczem szansa silniejszej drużyny przekracza 65%, każdy zwycięzca otrzymuje +4 punkty sezonowe zamiast +3, a każdy przegrany −1. Zasada obowiązuje niezależnie od tego, która drużyna wygrała. Przy dokładnie 65% stosować zwykłą punktację.
- [ ] Sprawdzić wygraną faworyta i słabszej drużyny oraz cofnięcie i zmianę wyniku. Punktację ustalać z ostatecznych składów i wartości sprzed meczu.
- [ ] W zakładce Lobby przycisk „Losuj mapę” otwiera dialog z jednym kołem fortuny dla całej tury. Wszystkie lobby tej tury, także dodane później, mają tę samą mapę i miniaturę. Na kartach pokazać nazwę mapy bez dodatkowego oznaczenia wspólnej puli. Wylosowana mapa znika z koła do końca cyklu.
- [ ] Po wylosowaniu ostatniej mapy przywrócić przed kolejnym losowaniem pełną pulę map sezonu. Cykl jest wspólny dla wszystkich lobby. Zachować stan koła między meczami i po odświeżeniu strony.
- [ ] Test koła — przy trzech mapach pierwsze trzy losowania dają trzy różne mapy, a czwarte korzysta z pełnej puli. Cofnięcie wyniku zachowuje mapę meczu i stan koła.
- [ ] Pozwolić zatwierdzić zwycięstwo A lub B. Zapisać składy, mapę, rasy, wynik, punkty i stan MMR oraz dewiacji przed i po meczu.
- [ ] Liczyć zmiany całej szóstki z jednego stanu sprzed meczu. Zapisać wynik i aktualizacje razem, zabezpieczyć przed podwójnym kliknięciem.
- [ ] Zatwierdzenie wygranej A lub B usuwa rozegrane lobby z aktywnych. Przed rozpoczęciem gry, w tym przy wstrzymanym meczu, streamer może kliknąć „Usuń lobby” i potwierdzić anulowanie tego lobby. Zwolnić rezerwacje bez zapisywania wyniku i bez zmiany MMR, dewiacji, punktów, statystyk, mapy i pozostałych lobby. Gracze pozostają dostępni, jeżeli ich zgłoszeń nie zresetowano. W zakładce Mecze zachować przycisk „Cofnij wynik”.
- [ ] „Cofnij wynik” przywraca ten sam mecz z zachowanymi składami, rasami i mapą, bez wskazanego zwycięzcy. Wycofać punkty, zmiany MMR i dewiacji oraz wpływ meczu na ranking, liczniki i statystyki. Zabezpieczyć cofnięcie przed podwójnym kliknięciem.
- [ ] Pozwolić ponownie wskazać zwycięzcę A lub B i zapisać wynik w tym samym meczu.
- [ ] Test korekty — zapisać wygraną A, kliknąć „Cofnij wynik”, sprawdzić stan sprzed meczu, następnie zapisać wygraną B. Po odświeżeniu porównać ranking, MMR, dewiacje i statystyki z wariantem, w którym od razu wygrała B. Mecz i mapa mają być policzone dokładnie raz.

**Pierwszy test od początku do końca** — prowadzący klika „Start zapisów”, czeka na siedem zgłoszeń !join, klika „Zakończ zapisy”, klika „+ Dodaj lobby”, wybiera szóstkę, podmienia jednego uczestnika checkboxami, sprawdza automatyczny podział, losuje mapę i zapisuje wynik. Po odświeżeniu ranking i historia uwzględniają mecz
dokładnie raz.

## 5. Zapisy z Twitcha i YouTube

- [ ] Przy otwartych zapisach obsługiwać !join oraz !leave na obu czatach. !leave usuwa tylko własne bieżące zgłoszenie. Po zamknięciu ignorować obie komendy i spóźnione wiadomości z poprzedniej tury.
- [ ] Po zamknięciu zapisów tylko streamer może usunąć pojedyncze zgłoszenie. Nie usuwać profilu ani nie rozbijać aktywnego lobby. Oddzielić tę czynność od resetu całej listy.
- [ ] Dialog „Dodaj” pokazuje platformę, nick i odnośnik do konta zgłaszającego. Domyślnie uzupełnić nick PZW nazwą z czatu, pozwolić wpisać osobną nazwę wyświetlaną w lidze. Zachować link oraz stały identyfikator platformy.
- [ ] Alternatywa „Połącz z graczem” bez opuszczania Lobby — wyszukać istniejący profil po nicku PZW lub linku do powiązanego konta, pokazać dopasowanie i potwierdzić. Obie platformy wskazują ten sam profil, jeden wpis w kolejce, wspólne MMR i historię. Zablokować przypisanie konta do dwóch profili.

- [ ] Po zatwierdzeniu wyniku oznaczyć zgłoszenia całej szóstki jako wykorzystane. Zwolnienie rezerwacji nie przywraca graczy do kolejki. Aby zagrać ponownie, każdy wpisuje !join podczas kolejnych otwartych zapisów. Zgłoszenie z poprzedniej tury nie blokuje nowego !join.

- [ ] Podłączyć kanał Twitch i aktywną transmisję YouTube. Pokazać stan każdego połączenia.
- [ ] Duży zielony przycisk „Start zapisów” nad listą zgłoszeń otwiera zapisy na obu czatach i zmienia się w czerwony przycisk „Zakończ zapisy”. Sam start nie tworzy lobby.
- [ ] Podczas nasłuchiwania pokazywać listę !join na żywo. Jedyna dostępna akcja streamera to „Zakończ zapisy”. Zablokować wszystkie inne działania w interfejsie i na serwerze, w tym ręczne zgłoszenia, edycję, reset, tworzenie i obsługę lobby, losowanie oraz wyniki. Zachować istniejące lobby. Zebranie sześciu lub więcej osób nie kończy zapisów automatycznie.
- [ ] Po kliknięciu „Zakończ zapisy” zatrzymać przyjmowanie !join na obu platformach. Zachować listę uczestników i dopiero wtedy odblokować „+ Dodaj lobby” oraz wybór graczy z tej listy. Tworzenie kolejnych lobby nie wznawia nasłuchiwania.
- [ ] Test kolejności — zebrać 12 graczy i sprawdzić, że nadal nie można utworzyć lobby. Zakończyć nasłuchiwanie, zignorować spóźnione !join i utworzyć dwa lobby z zapisanej dwunastki.
- [ ] Wyświetlać zgłoszenia na żywo wraz z platformą i nickiem. Powtórne !join nie tworzy drugiego wpisu.
- [ ] Na liście zgłoszeń na żywo i przy wyborze graczy do lobby pokazać obok nicku liczbę rozegranych gier i procent zwycięstw w bieżącym sezonie (np. „20 gier · 60% wygranych” przy 12 wygranych). Uwzględniać wyłącznie zatwierdzone wyniki i odświeżać statystyki po korekcie.
- [ ] Nowy profil oznaczyć „Nowy” zamiast statystyk. Dla powracającego gracza bez gier w bieżącym sezonie pokazać „0 gier · —” zamiast 0% wygranych.
- [ ] Rozpoznawać konta po platformie i identyfikatorze. Umożliwić powiązanie kont Twitch i YouTube z jednym graczem bez automatycznego łączenia po nicku.
- [ ] Po pierwszym !join z Twitcha lub YouTube pokazać zgłoszenie na liście. Po zamknięciu zapisów streamer łączy istniejący profil albo tworzy nowy profil, wybiera rasę i ustawia MMR oraz dewiację przed doborem drużyn. Przy kolejnych zgłoszeniach używać istniejącego profilu.
- [ ] Przetestować utratę połączenia, ponowne dostarczenie wiadomości, niedostępność jednej platformy i spóźnione zgłoszenia po zamknięciu zapisów.

## 6. Ranking i strona publiczna

- [ ] Do TOP 4 wybrać maksymalnie czterech graczy z najwyższym MMR spośród osób spełniających próg sezonu. Przy domyślnych ustawieniach 39 gier nie wystarcza, a 40 pozwala na awans. Sprawdzić też próg zmieniony
      przez streamera.
- [ ] Dynamiczne TOP 4 — najpierw umieścić zakwalifikowanych graczy (maksymalnie czterech) według malejącego MMR. Od pierwszego wolnego miejsca klasyfikować wszystkich pozostałych według punktów, również graczy spełniających próg poza czołową czwórką MMR. Bez luk i powtórzeń.
- [ ] W TOP 4, także przy wyborze ostatniego miejsca, porównywać kolejno MMR → punkty → liczbę gier → win ratio. W części punktowej porównywać punkty → MMR → liczbę gier → win ratio. Każde kolejne kryterium stosować tylko przy remisie. Wyższa wartość wygrywa. Punkty, gry i win ratio liczyć z bieżącego sezonu.
- [ ] Wyróżnić złotem tylko miejsca przyznane za MMR. Nie ujawniać wartości MMR.
- [ ] Przetestować 0, 1, 2, 3, 4 i więcej kwalifikujących się graczy. Przy 0 cały ranking jest punktowy, przy 2 punkty decydują od miejsca 3, a przy 4 lub więcej od miejsca 5. Po zmianie lub cofnięciu wyniku przeliczyć kolejność.
- [ ] Pokazać pozycję, nick, gry, punkty, wygrane, porażki, procent zwycięstw i rangę wynikającą z ukrytego MMR.
- [ ] Tier Lista w obu rolach. Gracz ma podgląd, streamer ma przycisk „Zarządzaj rangami” i edycję przy każdym poziomie. Używać tej samej konfiguracji nazw, skrótów, progów MMR i grafik co w Ustawieniach. Po zapisie odświeżyć przydział zawodników do rang.
- [ ] Wyświetlać najnowszy film z kanału YouTube z miniaturą i linkiem.
- [ ] Dodać zakładkę „Historia sezonów”. Po wybraniu nazwy pokazać tylko końcowy ranking oraz zwycięską drużynę ze składem i wynikiem BO5. Bez historii pojedynczych meczów i szczegółowych statystyk w
      archiwum.

## 7. Finały sezonu

- [ ] Streamer może zastąpić nieobecnego finalistę dowolnym zawodnikiem ligi, niezależnie od kolejności rankingu. Zachować liczbę miejsc i wykluczyć duplikaty. Nazwy drużyn nadaje streamer.
- [ ] Koło fortuny do losowania map także dla BO1, dogrywek i poszczególnych gier BO5. Finały wykluczyć ze statystyk ras i map, sezonowych i zbiorczych. Zachować wyniki w turnieju i zwycięzców w archiwum.

- [ ] Mecze fazy grupowej, dogrywki i finał BO5 nie zmieniają MMR ani dewiacji. Sprawdzić, że zapisanie i korekta wyników finałów pozostawiają bieżące MMR i dewiację na profilach bez zmian.

- [ ] Pobrać z zamkniętego rankingu TOP N według ustawień sezonu. Domyślnie TOP 15 daje pięć drużyn 3v3. Próg gier do TOP 4 MMR dotyczy wyłącznie pierwszych czterech miejsc.
- [ ] Streamer ręcznie układa trójki z zakwalifikowanych zawodników. Sprawdzić kompletność składów i wykluczyć powtórzenie gracza w dwóch drużynach.
- [ ] Wygenerować fazę grupową BO1, każdy z każdym po jednym meczu. Przy pięciu drużynach daje to 10 meczów, po 4 na drużynę.
- [ ] Umożliwić streamerowi wpisywanie i poprawianie wyników BO1. Aktualizować tabelę zwycięstw i porażek. Po rozegraniu grupy i rozstrzygnięciu remisów awansują dwie najlepsze drużyny.
- [ ] Przy każdym remisie decydującym o awansie wygenerować dogrywkę BO1 wyłącznie dla remisujących drużyn. Każdy gra z każdym raz. Dwie drużyny rozgrywają jeden mecz, trzy drużyny trzy mecze, a cztery drużyny sześć meczów.
- [ ] Streamer wpisuje wyniki do osobnej tabeli rundy. Zachować rozstrzygnięte miejsca. Jeśli nadal jest remis na granicy awansu, powtarzać dogrywkę tylko dla drużyn, które wciąż rywalizują o wolne miejsca, bez limitu rund aż do wyłonienia obu finalistów.
- [ ] W finale BO5 umożliwić wpisywanie zwycięzcy każdej gry i pokazywać bieżący wynik serii. Zakończyć po trzecim zwycięstwie jednej drużyny.
- [ ] Zapisać mistrzów sezonu, skład i wynik serii niezależnie od miejsc w lidze. Pokazać zwycięzców w historii sezonów.
- [ ] Przetestować pełny turniej dla 15 graczy, inną liczbę finalistów, remis na granicy awansu i wyniki finału 3–0, 3–1 i 3–2.

## 8. Statystyki i historia

PZW+ startuje z pustą bazą. Nie importujemy graczy, meczów ani sezonów z Excela. Arkusz służy wyłącznie jako odniesienie do zasad, wzorów i wyglądu. Statystyki i historia obejmują tylko dane z PZW+.

- [ ] Pokazać liczbę rozegranych meczów na każdej mapie i liczbę graczy w każdej randze.
- [ ] Pokazać dwa zakresy statystyk ras obok siebie — „Wszyscy gracze” oraz „TOP N”. N odpowiada liczbie finalistów wybranej przez streamera przy tworzeniu sezonu (np. TOP 15). W obu zakresach pokazać liczbę i udział procentowy graczy według ras.
- [ ] Test zmiany rasy — po zmianie orka na nocnego elfa w TOP 15 liczba elfów rośnie o 1, a orków maleje o 1 w obu zestawieniach. Zmiana gracza spoza TOP 15 aktualizuje tylko zestawienie ogólne.
- [ ] Do statystyk TOP N wybierać aktualną czołówkę sezonu według punktów, bez pierwszeństwa TOP 4 MMR i bez progu liczby gier. Remisy rozstrzygać jak w klasyfikacji punktowej. Uwzględniać mecze bieżącego sezonu tych graczy także sprzed ich wejścia do TOP N.
- [ ] Po zapisaniu, cofnięciu lub korekcie wyniku przeliczyć skład TOP N i oba zestawy statystyk. Sprawdzić zmianę gracza na granicy TOP N i sezon z mniejszą liczbą graczy niż N.
- [ ] Pokazać procent zwycięstw każdej rasy dla wszystkich graczy i osobno dla aktualnego TOP N. Opisać sposób liczenia przy kilku graczach tej samej rasy.
- [ ] Obsłużyć brak gier i brak danych o rasie bez przypisywania fikcyjnych wyników.
- [ ] Zweryfikować statystyki bieżącego sezonu i zbiorcze poza zakładką historii sezonów.

## 9. Przed pierwszą transmisją

- [ ] Przeprowadzić próbę z oboma czatami, nowym graczem, zmianą uczestników i automatycznym podziałem i kolejnymi meczami.
- [ ] Sprawdzić aktualizację publicznego rankingu po meczu i brak wycieku ukrytych wartości do przeglądarki widza.
- [ ] Przygotować wdrożenie, konfigurację sekretów, kopie zapasowe i test odtworzenia danych.
