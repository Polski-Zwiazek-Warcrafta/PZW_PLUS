# PZW+ | Polski Związek Warcrafta

Plan aplikacji do prowadzenia sezonów Warcraft III 3v3. Frontend w Vue, backend w Node.js.

**Do czterech pierwszych miejsc zajmują gracze z najwyższym MMR spełniający próg gier. Domyślnie wymagane jest minimum 40 gier w bieżącym sezonie. Próg ustala streamer dla każdego sezonu.** MMR i dewiacja są widoczne wyłącznie w panelu
prowadzącego.

PZW+ startuje z pustą bazą. Nie importujemy graczy, meczów ani sezonów z Excela. Arkusz służy wyłącznie jako odniesienie do zasad, wzorów i wyglądu. Statystyki i historia obejmują tylko dane z PZW+.

**Praca w każdym etapie** — sprawdzić odpowiednie widoki w [Figmie](https://www.figma.com/design/fWUgeWlYcMzWK79Fwwx4rI/), dopisać testy po angielsku z tytułami zaczynającymi się od `it should`, uruchomić `npm run check` i odznaczyć zweryfikowane zadania.

## Kolejność prac

Etapy poniżej opisują zakres. Realizujemy go w tej kolejności:

1. Lobby — zapisy i profile (ręcznie), potem składy, balans i losowanie mapy.
2. Twitch — `!join` i `!leave` w Lobby. Główna droga dodawania graczy to zgłoszenie z czatu i przycisk „Dodaj”.
3. Wynik meczu — „Wygrana A” i „Wygrana B”.
4. Gracze — lista, edycja i historia zmian.
5. Ranking na prawdziwych danych.

Czat YouTube działa po nazwie kanału i wymaga klucza `YOUTUBE_API_KEY` na serwerze. Do sprawdzenia na prawdziwej transmisji. Zgłoszenie z czatu można połączyć z istniejącym graczem, więc jeden gracz może mieć kilka kont.

**Stan prac** — gotowe w kodzie: zapisy i lista zgłoszeń, składy, balans, koło map, wynik meczu, cofanie i korekta wyników, lista graczy z historią zmian, ranking oraz odczyt czatu Twitcha po nazwie kanału, bez klucza transmisji. Sprawdzone testami z atrapami bazy i w przeglądarce na danych przykładowych. Zapisy z czatu Twitcha, lobby, koło i wyniki sprawdzone przez prowadzącego na żywo. Strona główna i Statystyki działają na danych z ligi. Otwarte strony zmieniają się od razu przez Socket.IO. Serwer wysyła tylko sygnał o zmianie, a strona pobiera dane zgodne z uprawnieniami. Odznaczone zadania porównano z kodem i testami. Nieodznaczone mają jeszcze braki albo wymagają próby na żywo lub wdrożenia.

## Etap 1 — Architektura i wygląd aplikacji

Widoki korzystają z danych przykładowych. Przełącznik w `/ui` służy tylko do podglądu komponentów. [Model danych](docs/model-danych.md) opisuje schematy przed wdrożeniem modułów.

- [x] Utworzyć frontend/ w Vue i backend/ w Node.js. Ustalić wersje środowiska, bazę danych i sposób uruchamiania lokalnie.
- [x] Skonfigurować monorepo npm, Node.js 24.22.3, TypeScript, Mongoose, Vitest, ESLint i Prettier.

### Frontend

- [x] Dodać Vue Router i umieścić strony w `frontend/src/pages/`.
- [x] Skonfigurować Pinia do zarządzania stanem aplikacji.
- [x] Podłączyć Tailwind CSS i zdefiniować kolory, typografię oraz odstępy na podstawie Figmy.
- [x] Przygotować wspólnego klienta API z walidacją odpowiedzi.
- [x] Zapisać lokalnie stałe grafiki z Figmy, w tym elementy nagłówka i reakcje KroLu. Pominąć zdjęcia dodawane przez streamera.

### Wspólne komponenty

- [x] `BaseButton`
- [x] `BaseInput`
- [x] `BaseSelect`
- [x] `BaseCheckbox`
- [x] `BaseDialog`
- [x] `BaseTable`
- [x] `RaceBadge`
- [x] `RankBadge`
- [x] `ConfirmDialog`
- [x] `Toast`
- [x] Udostępnić katalog komponentów pod `/ui` z przykładowymi danymi i przełącznikiem widoku.

### Nawigacja

- [x] Przygotować układ gracza i streamera z lewym menu i grafiką „Skill issue” w stopce. Sprawdzić podgląd na komputerze i telefonie.
- [x] Projektować przede wszystkim na komputer. Zapewnić RWD na mniejszych ekranach, czytelne przewijanie tabel i układanie kart pod sobą. Bez osobnej aplikacji mobilnej.
- [x] Zastosować jedno menu po lewej stronie dla obu ról, bez górnej nawigacji. Po zalogowaniu streamer widzi dodatkowe pozycje w tym samym menu. Po prawej wyświetlać zawartość wybranej zakładki.
- [x] Sezony jako pierwsza pozycja panelu streamera. W rankingu pominąć licznik MMR, minimum gier i próg finałów. W Statystykach użyć krótkiej etykiety, np. „TOP 15”.

| Gracz      | Streamer   |
| ---------- | ---------- |
| Ranking    | Ranking    |
| Lobby      | Lobby      |
| Mecze      | Mecze      |
| Statystyki | Statystyki |
| Tier Lista | Tier Lista |
| Finały     | Finały     |
| Historia   | Historia   |
| Zasady     | Zasady     |
|            | Sezony     |
|            | Gracze     |
|            | Mapy       |
|            | Integracje |
|            | Ustawienia |

### Backend i wspólne schematy

- [x] Uruchomić Express i wydzielić moduł sprawdzania dostępności API oraz bazy danych.
- [x] Dodać wspólną obsługę błędów API.
- [x] Udostępnić obu aplikacjom schematy Zod i wynikające z nich typy w `@pzw/shared`.
- [x] Zaprojektować dane graczy, powiązanych kont, sezonów, zapisów do ligi, lobby, map, meczów i zmian rankingu.

## Etap 2 — Logowanie i uprawnienia

- [x] Jedno konto superadministratora z `ADMIN_LOGIN` i `ADMIN_PASS` w `.env`. Logowanie loginem i hasłem. Twitch i YouTube służą do integracji. Bez publicznego tworzenia kont administratorów i bez modułu banowania.
- [x] Dodać formularz logowania z poziomu lewego menu i obsłużyć błędne dane logowania.
- [x] Utrzymywać sesję po odświeżeniu strony. Po wylogowaniu lub wygaśnięciu sesji unieważnić dostęp do panelu.
- [x] Powiązać widoczność zakładek z sesją administratora. Oddzielić przełącznik podglądu w katalogu komponentów od rzeczywistych uprawnień.
- [x] Rozdzielić publiczny odczyt i uprawnienia prowadzącego. Publiczne API i transmisje na żywo mają pomijać MMR, dewiację i dokładne szanse zwycięstwa.
- [x] Udostępnić wspólne widoki Lobby i Finałów. Gracze mają dostęp tylko do odczytu. Wyłącznie streamer może edytować dane i korzystać z dodatkowych zakładek. Sprawdzać uprawnienia również na serwerze.
- [x] Zabezpieczyć endpointy administracyjne i przetestować bezpośrednie żądania bez sesji, po wylogowaniu oraz z aktywną sesją.

- [x] Odczytywać konfigurację Twitcha i YouTube według stałego identyfikatora właściciela sesji.

## Etap 3 — Sezony i ustawienia

### Tworzenie sezonu

- [x] Tworzyć sezon bez wyboru map, również przy pustej bibliotece.

- [x] Dodać w panelu streamera formularz bezpośrednio w karcie „Nowy sezon”, bez dodatkowego dialogu, z własną nazwą (np. „Sezon 1”), liczbą finalistów (domyślnie 15) i minimalną liczbą gier do TOP 4 MMR (domyślnie 40). Zapisać ustawienia
      osobno dla każdego sezonu.
- [x] W karcie i API wymagać co najmniej 6 finalistów i podzielności przez 3. Pokazać błąd pod polem i zablokować utworzenie sezonu.
- [x] W danym momencie tylko jeden aktywny sezon, również podczas finałów. Zablokować start drugiego sezonu także przy równoczesnej próbie dwóch administratorów.
- [x] Po starcie sezonu zablokować próg gier TOP 4 i liczbę finalistów. Nowe wartości można ustalić przy tworzeniu kolejnego sezonu. Nie zmniejszać automatycznie liczby finalistów.
- [x] Każdy gracz może rozegrać dowolną liczbę meczów. Próg gier (domyślnie 40) dotyczy wyłącznie kwalifikacji do TOP 4 MMR.
- [x] MMR i dewiację przechowywać na stałe w profilu gracza, niezależnie od sezonów. Utworzenie, zakończenie ani usunięcie sezonu nie resetuje, nie cofa i nie przelicza tych wartości. W nowym sezonie wyzerować gry, W/L i punkty. Gry z poprzednich sezonów nie liczą się do progu TOP 4.

### Konfiguracja punktacji i rang

- [x] W Ustawieniach administrator edytuje punktację (standardowo +3, bonus +4, porażka −1) a w Tier Liście rangi — pełną nazwę, skrót, próg MMR, opcjonalną grafikę z podglądem. Sprawdzić unikalność i kolejność progów. Zachować wersję reguł użytą w meczu.

### Zamykanie i usuwanie sezonów

- [x] Zablokować zamknięcie ligi w panelu i API, gdy w sezonie jest mniej zawodników niż finalistów (domyślnie 15). Przycisk „Zakończ fazę ligową” pozostaje aktywny. Dopiero po kliknięciu pokazać pod nim komunikat „Nie można zakończyć fazy ligowej bez 15 finalistów.” z liczbą z ustawień sezonu. Próg gier do TOP 4 nie ogranicza udziału w finałach.
- [x] Wymagać dokładnego przepisania nazwy w dialogu usuwania sezonu, również w archiwum. Potwierdzenie sprawdzać też na serwerze.

- [x] Umożliwić streamerowi otwarcie rozgrywek, zamknięcie fazy ligowej, przejście do fazy finałowej i zakończenie sezonu po wpisaniu mistrzów i wyniku BO5. Obsługa turnieju pozostaje w etapie 11. Zachować ranking z momentu zamknięcia ligi.
- [x] Umożliwić streamerowi usunięcie sezonu, w tym testowego, po potwierdzeniu jego nazwy. Usunąć go z archiwum i statystyk zbiorczych. Zachować konta graczy oraz pozostałe sezony. Sprawdzić, że usunięcie poprzedniego sezonu po rozegraniu meczów w kolejnym pozostawia bieżące MMR i dewiację każdego gracza bez zmian.
- [x] Sprawdzić na dwóch sezonach z różnymi progami, że nowy sezon nie zmienia archiwalnych miejsc ani rang.

## Etap 4 — Gracze

- [x] Dodać rejestrację zawodnika w lidze niezależnie od zgłoszenia do wspólnej kolejki.
- [x] Rasy do wyboru — Ludzie, Orki, Nieumarli, Nocne elfy i Random. Używać tych samych nazw w formularzach, tabelach i statystykach.
- [x] Umożliwić usunięcie gracza bez meczu w obecnym sezonie, z blokadą dla osób w lobby i w finałach. Poprzednie sezony nadal pokazują jego nick i wyniki.
- [x] Dodać listę graczy z wyszukiwaniem po nicku PZW i sortowaniem kolumn.
- [x] W zakładce Gracze otwierać formularze „Dodaj” i „Edytuj” w dialogach. Zapisywać nick PZW, rasę, MMR i dewiację w profilu.
- [x] Przy ręcznym dodawaniu gracza lub tworzeniu profilu z !join streamer ręcznie wybiera rasę i ustawia początkowy MMR oraz dewiację. Formularz podpowiada MMR 1000 i dewiację 180 (wartość z arkusza dla 0–20 gier). Po edycji rasy w profilu natychmiast przeliczyć liczbę i udział procentowy każdej rasy wśród wszystkich graczy oraz w aktualnym TOP N. Win ratio ras liczyć według rasy zapisanej w meczu.
- [x] Poza aktywnym nasłuchiwaniem streamer może ręcznie edytować rasę, MMR i dewiację gracza niezależnie od siebie. Zachować historię zmian. Każdy gracz ma jedno MMR i jedną dewiację wspólne dla wszystkich ras. Sama zmiana rasy nie zmienia tych wartości.
- [x] Pokazać historię ręcznych zmian oraz powiązane konta Twitch i YouTube w szczegółach gracza.
- [x] Automatycznie przypisywać rangę według MMR i progów z Tier Listy. Przetestować zmianę MMR i edycję progu.

## Etap 5 — Silnik rankingowy

### Odtworzenie reguł PZW

Punktem odniesienia jest [Wiking-Kenshin 2.09](https://docs.google.com/spreadsheets/d/1husmUg1hqKjdZwmSeYQtceybBS3pReMdQ8EmnKY377k/edit?gid=1624515474#gid=1624515474) oraz projekt Apps Script „KENSHIN
2.0”.

- [x] Wydzielić moduł obliczeń możliwy do testowania bez bazy danych, serwera HTTP i frontendu.
- [x] Spisać reguły zwykłych meczów ligowych z PZW ranking functions.gs i Run functions.gs. Tryby MAX i mmrFight są poza zakresem pierwszej wersji. Opis i różnice zawiera [dokument silnika](docs/silnik-rankingowy.md).
- [x] Zweryfikować punktację sezonu, progi rang, kolejność przy remisach i zgodność z nowymi zasadami sezonów.
- [x] Prześledzić źródło wartości Lobby!Q2:Q7 używanych do dobierania składów. To MMR z zakładki Gracze.
- [x] Sprawdzić K17 w Kalkulacja. Wzór dla przegranych używa F8, choć ich suma kwadratów dewiacji jest w F15. Porównać wyniki przy różnych dewiacjach drużyn przed decyzją o zmianie. Decyzja: poprawić K17 oraz odwróconą szansę przy wygranej drużyny 2.
- [x] Przenieść wzory MMR i dewiacji z Kalkulacja do testowalnych funkcji Node.js. Sprawdzić stałą 187,5, minimum dewiacji 80 i precyzję obliczeń.
- [x] Przygotować fikcyjne mecze testowe według wzorów z arkusza i oczekiwane wyniki dla całej szóstki. Uwzględnić wygraną faworyta, niespodziankę, równe składy i różne dewiacje.
- [x] Porównać wyniki modułu z arkuszem dla każdego gracza w przygotowanych meczach. Porównanie korzysta ze wzorów arkusza przepisanych do testów.
- [x] Zaprojektować dane do odtworzenia obliczeń po korekcie wyniku, w tym kolejność meczów, wersję reguł i ręczne zmiany profilu.

### Automatyczny podział 3v3 i punktacja

- [x] Porównać 10 unikalnych podziałów 3v3 i zastosować ten z najmniejszą różnicą średnich według arkusza. Ustalić powtarzalny wybór przy remisie.
- [x] Po każdej zmianie przeliczyć przewagę według Kalkulacja!I29:I30 i wyświetlić wyłącznie jeden z komunikatów poniżej.
  - Można grać
  - Drużyna A – lekka przewaga
  - Drużyna B – lekka przewaga
  - Drużyna A – duża przewaga
  - Drużyna B – duża przewaga
- [x] Przetestować granice 55%, 59% i 65% z Lobby!S43 dla obu stron. Każdy wynik musi dawać komunikat. Przy bardzo dużej przewadze nadal wyświetlać „duża przewaga” ze wskazaniem drużyny, bez procentów i bez blokady zatwierdzenia meczu.
- [x] Gdy przed meczem szansa silniejszej drużyny przekracza 65%, słabsza drużyna za wygraną otrzymuje +4 punkty sezonowe zamiast +3. Faworyt za wygraną zawsze otrzymuje +3, a przegrani −1. Przy dokładnie 65% stosować zwykłą punktację.

### Klasyfikacja i dynamiczne TOP 4

- [x] Do TOP 4 wybrać maksymalnie czterech graczy z najwyższym MMR spośród osób spełniających próg sezonu. Przy domyślnych ustawieniach 39 gier nie wystarcza, a 40 pozwala na awans. Sprawdzić też próg zmieniony
      przez streamera.
- [x] Dynamiczne TOP 4 — najpierw umieścić zakwalifikowanych graczy (maksymalnie czterech) według malejącego MMR. Od pierwszego wolnego miejsca klasyfikować wszystkich pozostałych według punktów, również graczy spełniających próg poza czołową czwórką MMR. Bez luk i powtórzeń.
- [x] W TOP 4, także przy wyborze ostatniego miejsca, porównywać kolejno MMR → punkty → liczbę gier → win ratio. W części punktowej porównywać punkty → MMR → liczbę gier → win ratio. Każde kolejne kryterium stosować tylko przy remisie. Wyższa wartość wygrywa. Punkty, gry i win ratio liczyć z bieżącego sezonu.
- [x] Przetestować 0, 1, 2, 3, 4 i więcej kwalifikujących się graczy. Przy 0 cały ranking jest punktowy, przy 2 punkty decydują od miejsca 3, a przy 4 lub więcej od miejsca 5. Po zmianie lub cofnięciu wyniku przeliczyć kolejność.

## Etap 6 — Mapy

- [x] Dodać formularz nazwy mapy i przesyłania zdjęcia z podglądem miniatury. Zdjęcie można dołączyć później.
- [x] Dodać edycję i usuwanie z potwierdzeniem oraz tymczasowy przycisk „Testuj koło” w Mapach. Próbne losowanie nie zapisuje wyniku i nie zużywa mapy.
- [x] Po podłączeniu koła do Lobby usunąć przycisk testowy z biblioteki.
- [x] Zarządzać mapami wyłącznie w zakładce Mapy. Wszystkie dodane mapy automatycznie trafiają do losowania. Usunięcie wyklucza mapę z kolejnych losowań bez zmian w istniejących turach i meczach.
- [x] Przetestować dodanie i usunięcie mapy w trakcie cyklu. Przy pustej bibliotece zablokować losowanie i pokazać link do zakładki Mapy.
- [x] W zakładce Lobby przycisk „Losuj mapę” otwiera dialog z jednym kołem fortuny dla całej tury. Wszystkie lobby tej tury, także dodane później, mają tę samą mapę i miniaturę. Na kartach pokazać nazwę mapy bez dodatkowego oznaczenia wspólnej puli. Wylosowana mapa znika z koła do końca cyklu.
- [x] Po wylosowaniu ostatniej mapy przywrócić przed kolejnym losowaniem wszystkie aktualnie dostępne mapy z zakładki Mapy. Cykl jest wspólny dla wszystkich lobby. Przycisk „Przywróć wszystkie mapy” w oknie koła wypełnia je ponownie w dowolnej chwili. Zachować stan koła między meczami i po odświeżeniu strony.
- [x] Test koła — przy trzech mapach pierwsze trzy losowania dają trzy różne mapy, a czwarte korzysta z pełnej puli. Cofnięcie wyniku zachowuje mapę meczu i stan koła.

## Etap 7 — Lobby

### Zapisy i kolejka

- [x] Najpierw przetestować obsługę tury na ręcznych zgłoszeniach i przykładowych zdarzeniach. Podłączenie czatów przewiduje etap 9.
- [x] „Start zapisów” rozpoczyna nową turę od pustej listy. Usunąć wszystkie poprzednie zgłoszenia, również niewybranych osób. Zachować aktywne lobby, ich składy, rezerwacje i mapy. Po zamknięciu zapisów nowe lobby przypisać do nowej tury.
- [x] Duży zielony przycisk „Start zapisów” nad listą zgłoszeń otwiera zapisy na obu czatach i zmienia się w czerwony przycisk „Zakończ zapisy”. Sam start nie tworzy lobby.
- [x] Podczas nasłuchiwania pokazywać listę !join na żywo. Jedyna dostępna akcja streamera to „Zakończ zapisy”. Zablokować wszystkie inne działania w interfejsie i na serwerze, w tym ręczne zgłoszenia, edycję, reset, tworzenie i obsługę lobby, losowanie oraz wyniki. Zachować istniejące lobby. Zebranie sześciu lub więcej osób nie kończy zapisów automatycznie.
- [x] Po kliknięciu „Zakończ zapisy” zatrzymać przyjmowanie !join na obu platformach. Zachować listę uczestników i dopiero wtedy odblokować „+ Dodaj lobby” oraz wybór graczy z tej listy. Tworzenie kolejnych lobby nie wznawia nasłuchiwania.
- [x] Poza aktywnym nasłuchiwaniem umożliwić ręczne dodawanie do kolejki, żeby można było rozegrać mecz również bez czatu.
- [x] Po zamknięciu zapisów tylko streamer może usunąć pojedyncze zgłoszenie. Nie usuwać profilu ani nie rozbijać aktywnego lobby. Oddzielić tę czynność od resetu całej listy.
- [x] „Reset zgłoszeń” czyści wyłącznie listę zgłoszeń. Nie usuwa profili, aktywnych lobby, składów ani wyników. Nie zwalnia graczy w aktywnych meczach.
- [x] Na liście zgłoszeń na żywo i przy wyborze graczy do lobby pokazać obok nicku liczbę rozegranych gier i procent zwycięstw w bieżącym sezonie (np. „20 gier · 60% wygranych” przy 12 wygranych). Uwzględniać wyłącznie zatwierdzone wyniki i odświeżać statystyki po korekcie.
- [x] Nowy profil oznaczyć „Nowy” zamiast statystyk. Dla powracającego gracza bez gier w bieżącym sezonie pokazać „0 gier · —” zamiast 0% wygranych.
- [x] Lobby — widoczne checkboxy i licznik wyboru. Dla nowego zgłoszenia „Dodaj” otwiera formularz gracza w tym samym widoku. W Graczach „Edytuj” przy każdym wierszu otwiera dialog edycji.

### Równoległe lobby

- [x] Dopiero po zakończeniu nasłuchiwania streamer może tworzyć pierwsze i kolejne lobby przyciskiem „+ Dodaj lobby”, niezależnie zapisywać ich wyniki i przewijać kolejne rzędy. Liczba lobby jest nieograniczona. Cztery jednocześnie widoczne karty to przykład układu. Pokazać nazwę, stan i liczbę graczy każdego lobby.
- [x] Wszystkie lobby danej tury korzystają z jednej zamkniętej listy zgłoszeń ręcznych oraz !join z Twitcha i YouTube. Streamer wybiera zawodników wyłącznie z tej listy.
- [x] Na kartach lobby pokazywać mapę i nazwę lobby, bez numeru tury. Każda nowa tura wymaga nowego losowania. Pozwolić zakręcić ponownie. Zmieniać mapę tylko w lobby bieżącej tury, także dla kolejnych lobby tej tury. Nie modyfikować poprzednich tur ani zapisanych meczów. Każde losowanie zużywa mapę z puli do końca cyklu.
- [x] W lobby pokazać duże komunikaty o balansie i reakcje KroLu przy mapie. Koło fortuny wyłącznie w dialogu przy lobby. Zakładka Mapy służy do dodawania, edycji i usuwania map z nazwą i zdjęciem.
- [x] Zachować osobno zaznaczenia, drużyny, ocenę przewagi i wynik każdego lobby oraz wspólną mapę tury, również po odświeżeniu strony.
- [x] Test — otworzyć zapisy podczas gry poprzednich lobby, sprawdzić pustą listę i zachowane mecze. Po zakończeniu zapisów utworzyć lobby i losować dwukrotnie. Stare lobby zachowują poprzednią mapę.

### Układanie składu na żywo

- [x] Po zakończeniu zapisów „+ Dodaj lobby” otwiera roboczy skład. Po lewej lista zgłoszeń z checkboxami, po prawej stale widoczne drużyny A/B, licznik 0–6, stan balansu i akcje. Bez dialogu podmiany gracza i dodatkowego przycisku obliczania składu.
- [x] Kliknięcie checkboxa lub wiersza przełącza wybór. Nie przesuwać wierszy, nie resetować wyszukiwania ani przewijania. Wyłączone pozycje wyjaśniają powód (inne lobby lub brak profilu). „Dodaj” przy nowym graczu uzupełnia profil, zachowując roboczy skład.
- [x] Po zaznaczeniu gracza zarezerwować go w tym lobby. W pozostałych pokazać np. „Zajęty w Lobby 2” i zablokować wybór również na serwerze. Zwolnić rezerwację roboczą po odznaczeniu. Rezerwację zatwierdzonego składu zwolnić po zapisaniu podmiany, anulowaniu wstrzymanego lobby lub zatwierdzeniu wygranej A albo B.
- [x] Przy 0–5 graczach pokazać zajęte i wolne miejsca, liczbę brakujących osób i nieaktywny przycisk zatwierdzenia. Nie pokazywać starej oceny. Algorytm nie wybiera zawodników.
- [x] W zwykłym lobby 3v3 streamer wybiera uczestników, a serwer proponuje podział na A i B. Po każdej zmianie szóstki wyznaczyć drużyny od nowa. Przy 6/6 streamer może zamienić graczy między drużynami lub wrócić do automatycznego podziału. Po zamianie serwer ponownie ocenia przewagę.
- [x] Szóste zaznaczenie automatycznie wylicza podział i przewagę bez przeładowania. Przy 6/6 umożliwić odznaczenie dowolnej osoby, a siódmy wybór zablokować. Podpowiedzieć, że w celu podmiany wystarczy odznaczyć gracza i wybrać innego.
- [x] Przy zmianie 6 → 5 → 6 zachować pozostałą piątkę, natychmiast zwolnić usunięte miejsce i przeliczyć podział oraz komunikat dla nowej szóstki. Odrzucać spóźnione odpowiedzi dla poprzedniego składu. Nie zmieniać mapy ani pozostałych lobby.
- [x] Przy pełnym składzie pokazać „Utwórz lobby” lub „Zapisz wybór”. Przy bardzo dużej przewadze pozostawić świadomy wybór „Graj mimo przewagi”. Sam wybór szóstki nie rozpoczyna meczu. Przed zapisem ponownie zweryfikować dostępność graczy na serwerze.
- [x] „Zmień graczy” przed rozpoczęciem gry otwiera ten sam widok z zaznaczoną szóstką. Rezerwacje pierwotnego składu zachować do zapisu zmian. „Anuluj zmiany” przywraca poprzedni skład. „Anuluj wybór” porzuca nowy szkic i zwalnia jego rezerwacje.
- [x] W widoku zawodnika pokazywać tylko zatwierdzone składy. Usunięcie istniejącego lobby wymaga potwierdzenia. Nie usuwać rozegranych meczów z historii.
- [x] Test — wybrać sześciu z dużą przewagą B, wymienić jedną osobę checkboxami, zobaczyć „Można grać” i zatwierdzić nowy skład. Sprawdzić również szybkie kliknięcia, konflikt rezerwacji i anulowanie.

### Obsługa pojedynczego meczu

- [x] W publicznym Lobby pokazywać na żywo status zapisów, zgłoszenia, aktywne lobby, składy z rasami i rangami, komunikat o przewadze i wybraną mapę z miniaturą. Zakończone lobby znika, a wynik jest tylko w historii meczów. Ukryć MMR, dewiację oraz procentowe szanse zwycięstwa.
- [x] „Wygrana A” i „Wygrana B” otwierają potwierdzenie z numerem lobby, mapą, składem zwycięzców i punktacją. Dopiero potwierdzenie zapisuje wynik. Anulowanie niczego nie zmienia.
- [x] Zatwierdzenie wygranej A lub B usuwa rozegrane lobby z aktywnych. Przed rozpoczęciem gry, w tym przy wstrzymanym meczu, streamer może kliknąć „Usuń lobby” i potwierdzić anulowanie tego lobby. Zwolnić rezerwacje bez zapisywania wyniku i bez zmiany MMR, dewiacji, punktów, statystyk, mapy i pozostałych lobby. Gracze pozostają dostępni, jeżeli ich zgłoszeń nie zresetowano. W zakładce Mecze zachować przycisk „Cofnij wynik”.

## Etap 8 — Mecze i cofanie wyników

- [x] Pozwolić zatwierdzić zwycięstwo A lub B. Zapisać składy, mapę, rasy, wynik, punkty i stan MMR oraz dewiacji przed i po meczu.
- [x] Liczyć zmiany całej szóstki z jednego stanu sprzed meczu. Zapisać wynik i aktualizacje razem, zabezpieczyć przed podwójnym kliknięciem.
- [x] Po zatwierdzeniu wyniku oznaczyć zgłoszenia całej szóstki jako wykorzystane. Zwolnienie rezerwacji nie przywraca graczy do kolejki. Aby zagrać ponownie, każdy wpisuje !join podczas kolejnych otwartych zapisów. Zgłoszenie z poprzedniej tury nie blokuje nowego !join.
- [x] Wyświetlić historię meczów w panelu streamera. W szczegółach pokazać datę, lobby, składy, mapę, wynik oraz zmiany punktów, MMR i dewiacji.
- [x] Zapisywać wyniki do wspólnego rankingu sezonu. „Cofnij wynik” dotyczy tylko danego meczu i nie może nadpisać zmian z innych lobby.
- [x] „Cofnij wynik” przywraca ten sam mecz z zachowanymi składami, rasami i mapą, bez wskazanego zwycięzcy. Wycofać punkty, zmiany MMR i dewiacji oraz wpływ meczu na ranking, liczniki i statystyki. Zabezpieczyć cofnięcie przed podwójnym kliknięciem.
- [x] Zakładka Mecze jest publiczna, bez MMR, dewiacji i przycisków korekty. Streamer może w niej także trwale usunąć mecz po potwierdzeniu, z przeliczeniem rankingu. Umożliwić cofnięcie dowolnego wyniku bez limitu czasu, także po kolejnych meczach. Zachować historię korekty. Przeliczać zależne wyniki chronologicznie z uwzględnieniem późniejszych ręcznych korekt i obowiązujących wtedy reguł. Zachować niezależne wyniki. Nie zwalniać rezerwacji z innego aktywnego lobby.
- [x] Pozwolić ponownie wskazać zwycięzcę A lub B i zapisać wynik w tym samym meczu.
- [x] Sprawdzić wygraną faworyta i słabszej drużyny oraz cofnięcie i zmianę wyniku. Punktację ustalać z ostatecznych składów i wartości sprzed meczu.
- [x] Test korekty — zapisać wygraną A, kliknąć „Cofnij wynik”, sprawdzić stan sprzed meczu, następnie zapisać wygraną B. Po odświeżeniu porównać ranking, MMR, dewiacje i statystyki z wariantem, w którym od razu wygrała B. Mecz i mapa mają być policzone dokładnie raz.
- [x] Test równoległy — rozdzielić 12 graczy między dwa lobby, sprawdzić blokadę podwójnego wyboru, zapisać oba wyniki i poprawić pierwszy. Drugi mecz pozostaje bez zmian, a ranking obejmuje oba prawidłowe wyniki po jednym razie.

## Etap 9 — Integracje

- [x] Przypisać autoryzację, kanały, stan połączeń, tokeny i nasłuchiwanie Twitcha oraz YouTube do konta prowadzącego. Przetestować izolację dwóch kont, w tym ponowne połączenie i rozłączenie. Sprawdzić również prywatność danych w zdarzeniach Socket.IO.

### Twitch, YouTube i aktualizacje na żywo

- [x] Podłączyć kanał Twitch i aktywną transmisję YouTube. Pokazać stan każdego połączenia.
- [x] Automatycznie ponawiać połączenie z każdym czatem niezależnie. Po wznowieniu sprawdzić, czy zapisy tej tury są nadal otwarte.
- [x] Przesyłać zmiany zapisów, lobby i wyników przez Socket.IO. Po ponownym połączeniu pobrać aktualny stan zgodny z uprawnieniami odbiorcy.
- [x] Przy otwartych zapisach obsługiwać !join oraz !leave na obu czatach. !leave usuwa tylko własne bieżące zgłoszenie. Po zamknięciu ignorować obie komendy i spóźnione wiadomości z poprzedniej tury.
- [x] Wyświetlać zgłoszenia na żywo wraz z platformą i nickiem. Powtórne !join nie tworzy drugiego wpisu.

### Rozpoznawanie graczy i łączenie kont

- [x] Rozpoznawać konta po platformie i identyfikatorze. Umożliwić powiązanie kont Twitch i YouTube z jednym graczem bez automatycznego łączenia po nicku.
- [x] Po pierwszym !join z Twitcha lub YouTube pokazać zgłoszenie na liście. Po zamknięciu zapisów streamer łączy istniejący profil albo tworzy nowy profil, wybiera rasę i ustawia MMR oraz dewiację przed doborem drużyn. Przy kolejnych zgłoszeniach używać istniejącego profilu.
- [x] Dialog „Dodaj” pokazuje platformę, nick i odnośnik do konta zgłaszającego. Domyślnie uzupełnić nick PZW nazwą z czatu, pozwolić wpisać osobną nazwę wyświetlaną w lidze. Zachować link oraz stały identyfikator platformy.
- [x] Odpinanie pojedynczego konta Twitch lub YouTube w Gracze → Edytuj → Powiązane konta, po potwierdzeniu. Gracz może mieć wiele kont, także kilka na jednej platformie. Mecze, punkty i MMR zostają przy graczu.
- [x] Alternatywa „Połącz z graczem” bez opuszczania Lobby — wyszukać istniejący profil po nicku PZW, pokazać dopasowanie i potwierdzić. Obie platformy wskazują ten sam profil, jeden wpis w kolejce, wspólne MMR i historię. Zablokować przypisanie konta do dwóch profili.

### Testy integracji

- [x] Test kolejności — zebrać 12 graczy i sprawdzić, że nadal nie można utworzyć lobby. Zakończyć nasłuchiwanie, zignorować spóźnione !join i utworzyć dwa lobby z zapisanej dwunastki.
- [x] Przetestować utratę połączenia, ponowne dostarczenie wiadomości, niedostępność jednej platformy i spóźnione zgłoszenia po zamknięciu zapisów.

**Pierwszy test od początku do końca** — prowadzący klika „Start zapisów”, czeka na siedem zgłoszeń !join, klika „Zakończ zapisy”, klika „+ Dodaj lobby”, wybiera szóstkę, podmienia jednego uczestnika checkboxami, sprawdza automatyczny podział, losuje mapę i zapisuje wynik. Po odświeżeniu ranking i historia uwzględniają mecz
dokładnie raz.

## Etap 10 — Strona publiczna

### Strona główna i regulamin

- [x] Strona główna pod logo PZW+ dla obu ról pokazuje liczbę graczy, rozegrane mecze i najnowszy film YouTube. Kafelek „Gracze” otwiera ranking odpowiedniej roli. Pominąć liczbę lobby, najczęstszą mapę, czołówkę i popularność ras.
- [x] Wyświetlać najnowszy film z kanału [KroLu](https://www.youtube.com/@KroLuYT) z miniaturą, odtwarzaniem na stronie i linkiem. Shortsy są pomijane. Serwer sprawdza kanał co 10 minut, bez klucza API.
- [x] W zakładce Zasady wyświetlić [Regulamin PZW](regulamin.md).

### Ranking, profile i Tier Lista

- [x] Ranking streamera ma układ widoku gracza i dodatkowo przycisk „Edytuj”. MMR i dewiacja są ukryte, bo ta zakładka bywa pokazywana na streamie.
- [x] Pokazać pozycję, nick, gry, punkty, wygrane, porażki, procent zwycięstw i rangę wynikającą z ukrytego MMR.
- [x] Wyróżnić złotem tylko miejsca przyznane za MMR. Nie ujawniać wartości MMR.
- [x] Kliknięcie nicku w rankingu otwiera publiczny profil zawodnika z rangą, rasą, miejscem, punktami, grami, W/L, win ratio i ostatnimi wynikami. Nie ujawniać MMR ani dewiacji.
- [x] Tier Lista w obu rolach. Gracz ma podgląd, streamer ma przycisk „Zarządzaj rangami” i edycję przy każdym poziomie. Rangi edytuje się tylko tutaj. Gracze są pokazani jako same nicki w kolorze rasy. Po zapisie odświeżyć przydział zawodników do rang.

### Statystyki i historia

- [x] Pokazać liczbę rozegranych meczów na każdej mapie i liczbę graczy w każdej randze.
- [x] Do statystyk TOP N wybierać pierwsze N miejsc aktualnego rankingu. Gracze z TOP 4 MMR, którzy spełnili próg gier, są w nim zawsze. Uwzględniać mecze bieżącego sezonu tych graczy także sprzed ich wejścia do TOP N.
- [x] Pokazać dwa zakresy statystyk ras obok siebie — „Wszyscy gracze” oraz „TOP N”. N odpowiada liczbie finalistów wybranej przez streamera przy tworzeniu sezonu (np. TOP 15). W obu zakresach pokazać liczbę i udział procentowy graczy według ras.
- [x] Pokazać procent zwycięstw każdej rasy dla wszystkich graczy i osobno dla aktualnego TOP N. Każdy gracz w meczu liczy się osobno. Bez opisu liczenia na stronie.
- [x] Obsłużyć brak gier i brak danych o rasie bez przypisywania fikcyjnych wyników.
- [x] Test zmiany rasy — po zmianie orka na nocnego elfa w TOP 15 liczba elfów rośnie o 1, a orków maleje o 1 w obu zestawieniach. Zmiana gracza spoza TOP 15 aktualizuje tylko zestawienie ogólne.
- [x] Po zapisaniu, cofnięciu lub korekcie wyniku przeliczyć skład TOP N i oba zestawy statystyk. Sprawdzić zmianę gracza na granicy TOP N i sezon z mniejszą liczbą graczy niż N.
- [x] Zweryfikować statystyki bieżącego sezonu i zbiorcze poza zakładką historii sezonów.
- [x] Dodać zakładkę „Historia sezonów”. Po wybraniu nazwy pokazać tylko końcowy ranking oraz zwycięską drużynę ze składem i wynikiem BO5. Bez historii pojedynczych meczów i szczegółowych statystyk w
      archiwum.

## Etap 11 — Finały

- [x] Zastąpić ręczne wpisanie mistrzów i wyniku w zamknięciu sezonu automatycznym podsumowaniem BO5. Wymagać zakończenia turnieju.

### Składy i zasady turnieju

- [x] Pobrać z zamkniętego rankingu TOP N według ustawień sezonu. Domyślnie TOP 15 daje pięć drużyn 3v3. Próg gier do TOP 4 MMR dotyczy wyłącznie pierwszych czterech miejsc.
- [x] Streamer może zastąpić nieobecnego finalistę dowolnym zawodnikiem ligi, niezależnie od kolejności rankingu. Zachować liczbę miejsc i wykluczyć duplikaty. Nazwy drużyn nadaje streamer.
- [x] Streamer ręcznie układa trójki z zakwalifikowanych zawodników. Sprawdzić kompletność składów i wykluczyć powtórzenie gracza w dwóch drużynach.
- [x] Streamer wybiera mapę z listy dla BO1, dogrywek i poszczególnych gier BO5, bez koła fortuny. Finały wykluczyć ze statystyk ras i map, sezonowych i zbiorczych. Zachować wyniki w turnieju i zwycięzców w archiwum.
- [x] Mecze fazy grupowej, dogrywki i finał BO5 nie zmieniają MMR ani dewiacji. Sprawdzić, że zapisanie i korekta wyników finałów pozostawiają bieżące MMR i dewiację na profilach bez zmian.

### Faza grupowa, dogrywki i finał BO5

- [x] Wygenerować fazę grupową BO1, każdy z każdym po jednym meczu. Przy pięciu drużynach daje to 10 meczów, po 4 na drużynę.
- [x] Umożliwić streamerowi wpisywanie i poprawianie wyników BO1. Aktualizować tabelę zwycięstw i porażek. Po rozegraniu grupy i rozstrzygnięciu remisów awansują dwie najlepsze drużyny.
- [x] Przy każdym remisie decydującym o awansie wygenerować dogrywkę BO1 wyłącznie dla remisujących drużyn. Każdy gra z każdym raz. Dwie drużyny rozgrywają jeden mecz, trzy drużyny trzy mecze, a cztery drużyny sześć meczów.
- [x] Streamer wpisuje wyniki do osobnej tabeli rundy. Zachować rozstrzygnięte miejsca. Jeśli nadal jest remis na granicy awansu, powtarzać dogrywkę tylko dla drużyn, które wciąż rywalizują o wolne miejsca, bez limitu rund aż do wyłonienia obu finalistów.
- [x] W finale BO5 umożliwić wpisywanie zwycięzcy każdej gry i pokazywać bieżący wynik serii. Zakończyć po trzecim zwycięstwie jednej drużyny.
- [x] Zapisać mistrzów sezonu, skład i wynik serii niezależnie od miejsc w lidze. Pokazać zwycięzców w historii sezonów.
- [x] Przetestować pełny turniej dla 15 graczy, inną liczbę finalistów, remis na granicy awansu i wyniki finału 3–0, 3–1 i 3–2.
- [x] Zmiana wcześniejszego wyniku, która unieważnia dogrywkę lub finał, wymaga potwierdzenia. Składy i nazwy można poprawiać do końca sezonu, a wyniki zostają przy drużynach.
- [x] Gracze widzą drużyny, tabelę, wyniki i finał bez możliwości zmian. Strona odświeża się sama.
- [x] Zakończenie sezonu od razu zapisuje ranking, mistrzów, skład i wynik BO5 w Historii.

## Etap 12 — Przygotowanie produkcyjne

### Testy przed pierwszą transmisją

- [ ] Przejść cały sezon od utworzenia i rejestracji graczy przez mecze ligowe i finały po archiwizację oraz start następnego sezonu.
- [ ] Przetestować równoległe lobby z różnych tur przy jednoczesnym zapisie wyników i ponownym łączeniu klientów.
- [ ] Przeprowadzić próbę z oboma czatami, nowym graczem, zmianą uczestników i automatycznym podziałem i kolejnymi meczami.
- [x] Sprawdzić aktualizację publicznego rankingu po meczu i brak wycieku ukrytych wartości do przeglądarki widza.

### Bezpieczeństwo i wdrożenie

- [x] Sprawdzić bezpieczeństwo logowania, sesji, uprawnień API i Socket.IO oraz przesyłania plików.
- [x] Włączyć logowanie błędów serwera i integracji bez zapisywania haseł, tokenów ani danych sesji.
- [ ] Przygotować wdrożenie, konfigurację sekretów, kopie zapasowe i test odtworzenia danych.
- [ ] Wdrożyć frontend i backend na produkcję. Sprawdzić dostępność API, logowanie i aktualizacje na żywo.
