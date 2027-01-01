# Model danych PZW+

[Schematy Mongoose](../backend/src/modules/league/schemas.ts) opisują ligę. Rejestrację modeli i zapis do MongoDB wprowadzamy wraz z modułami. Testy walidacji nie wymagają serwera MongoDB.

## Tożsamość i sezon

- Gracz ma stały identyfikator, nick PZW, rasę i jeden globalny zestaw MMR oraz dewiacji. Konto zewnętrzne wskazuje gracza. Para platforma i identyfikator jest unikalna. Gracz może mieć wiele kont, także kilka na jednej platformie. Odpięcie usuwa tylko powiązanie, a czekające zgłoszenie z tego konta w bieżącej turze wraca do nowych. Konta, którego zgłoszenie gra w aktywnym lobby, nie można odpiąć. Nick służy wyłącznie do wyświetlania.
- Sezon przechodzi od szkicu przez ligę i finały do zamknięcia. Stała wartość activeSlot objęta częściowym indeksem unikalnym pozwala na jeden sezon w fazie ligi lub finałów. Przy starcie blokujemy próg gier i liczbę finalistów.
- Udział gracza w sezonie przechowuje liczniki i punkty. Przejście do finałów wymaga co najmniej tylu różnych graczy, ilu przewidziano finalistów. W tej samej operacji sezon zapisuje klasyfikację z nazwami rang i wersją reguł. Wynik BO5 i mistrzów zapisujemy przy zamknięciu. Nowy sezon dostaje osobne rekordy. Usunięcie po potwierdzeniu dokładnej nazwy zmienia fazę na deleted. Do historii trafiają wyłącznie sezony zamknięte. Statystyki zbiorcze muszą pomijać usunięte sezony. Zachowujemy globalne profile i dziennik zmian potrzebny do przeliczeń.

## Ustawienia ligi

Każdy zapis tworzy nową wersję ustawień. Identyfikator wersji chroni przed nadpisaniem zmian innego administratora. Nowy mecz przechowuje wartości punktacji i wersję reguł. Rangi mają unikalne, malejące progi MMR. Panel zapisuje miniatury rang jako PNG do 128 × 128 px.

## Kolejka i mecze

- Tura należy do sezonu. Zgłoszenie jest odrębne od udziału w sezonie. Przed powiązaniem profilu wystarcza tożsamość z czatu. Po powiązaniu scalanie zgłoszeń odbywa się w obrębie jednej tury. Zgłoszenie z czatu przechowuje stały identyfikator konta (`externalId`) i login (`handle`), z którego powstaje link. Profil utworzony z takiego zgłoszenia od razu dostaje powiązane konto.
- Otwarta tura nie ma `closedAt`. W tym czasie API przyjmuje od streamera tylko zamknięcie zapisów. Pierwsze ręczne zgłoszenie bez tury tworzy turę 1 jako zamkniętą. Zgłoszenie nie tworzy udziału w sezonie. Ręczna zmiana rasy, MMR lub dewiacji zapisuje wpis `manual` z wartościami przed i po.
- Sezon nie przechowuje listy map. Koło korzysta ze wszystkich map z zakładki Mapy (`archivedAt: null`), pomijając identyfikatory wylosowane w bieżącym cyklu. Nowa mapa wchodzi do gry od następnego losowania, a usunięta wypada z puli. Tura przechowuje kopię wybranej mapy, a mecz zachowuje własną kopię. Zmiana nazwy lub archiwizacja mapy nie może usuwać używanego zdjęcia.
- Lobby wskazuje turę. Zaznaczenia robocze są oddzielone od zatwierdzonych składów. Jedna rezerwacja na zawodnika obowiązuje we wszystkich turach. Podczas edycji utrzymujemy rezerwacje składu i szkicu aż do zatwierdzenia lub anulowania.
- Jeden mecz ligowy na lobby. Zapis wyniku, aktualizacja profili i udziałów, zużycie zgłoszeń oraz zwolnienie rezerwacji tworzą jedną operację opisaną w sekcji „Dziennik operacji”. Przed wdrożeniem sprawdzić działanie dziennika i indeksów częściowych na docelowym MongoDB.
- Cofnięcie usuwa wskazanie zwycięzcy i zachowuje mecz. Usunięcie wycofuje wynik i kasuje mecz na stałe, a wpisy w dzienniku zmian graczy pozostają. Przeliczenia korzystają z zapisanych reguł i dziennika zmian gracza. Zmiany ręczne, wyniki, cofnięcia i ponowne przeliczenia dopisujemy w kolejności z identyfikatorem administratora. Finały mają oddzielne wyniki bez wpisów rankingowych.
- Dokumenty bazy są prywatne. Publiczne odpowiedzi i zdarzenia budujemy z jawnie wybranych pól. MMR, dewiacja, konta zewnętrzne i dokładne szanse pozostają po stronie serwera.

## Finały

- Turniej to jeden dokument na sezon (`Tournament`), oddzielony od meczów ligowych. Dlatego finały nie zmieniają MMR, dewiacji, punktów ani statystyk. Drużyny przechowują identyfikatory graczy, a mecze wskazują drużyny po ich pozycji. Zmiana nazwy lub zastępstwo nie narusza wyników.
- Grupa i każda dogrywka to runda „każdy z każdym” z liczbą wolnych miejsc w finale. Po wpisaniu ostatniego wyniku serwer sam tworzy dogrywkę dla remisujących drużyn albo finał BO5. Kolejność wewnątrz pary finalistów nie wymaga dogrywki.
- Po korekcie serwer przelicza kolejne etapy. Etap z tymi samymi drużynami zostaje. Jeśli zmiana usuwa późniejsze wyniki, API odpowiada `later_results` i czeka na zgodę streamera.
- Mapę meczu finałowego streamer wybiera z biblioteki. Finały nie używają koła ani cyklu map ligi. Mecz zachowuje nazwę mapy także po jej usunięciu z biblioteki.
- Zamknięcie sezonu wymaga trzech zwycięstw w finale. Mistrzów, skład i wynik serwer bierze z turnieju i zapisuje razem ze zmianą fazy, więc sezon od razu jest w historii. Widok finałów pokazuje ostatni zamknięty sezon do startu następnego.

## Dziennik operacji

Docelowy serwer MongoDB działa bez repliki, więc nie obsługuje transakcji. Operacja na kilku dokumentach najpierw zapisuje w dzienniku pełny opis zmian, a potem wykonuje zapisy, które można bezpiecznie powtórzyć. Przerwana operacja jest dokańczana z dziennika. Zmiany wykonuje po kolei jedna kolejka w procesie serwera, dlatego API musi działać w jednej instancji.

## Czat Twitcha

Serwer czyta publiczny czat anonimowo. Wystarcza nazwa kanału, bez klucza transmisji, hasła i tokenu. `!join` i `!leave` działają wyłącznie przy otwartych zapisach.

## Czat YouTube

- Streamer podaje tylko kanał. Serwer sam znajduje trwającą publiczną transmisję wśród najnowszych filmów kanału i czyta jej czat przez oficjalne YouTube Data API v3.
- API wymaga darmowego klucza `YOUTUBE_API_KEY` w `.env`. Klucz zostaje na serwerze i jest wysyłany w nagłówku. Bez niego działa wszystko oprócz czatu YouTube.
- Dzienny limit Google to 10 000 jednostek, a odczyt czatu kosztuje 5. Dlatego serwer czyta czat co 6 sekund i tylko przy otwartych zapisach. Limit wystarcza na około 3 godziny otwartych zapisów dziennie.
- Liczą się wiadomości napisane po starcie zapisów. Powtórnie odebrana wiadomość nie tworzy drugiego zgłoszenia.
- Konto rozpoznaje stały identyfikator kanału widza, nigdy nick.

## Statystyki i film z YouTube

Statystyki nie mają własnej kolekcji. Serwer liczy je przy każdym odczycie z udziałów w sezonie i meczów ze wskazanym zwycięzcą, więc cofnięcie, korekta i zmiana rasy działają od razu. Liczba graczy według ras korzysta z rasy w profilu, a win ratio z rasy zapisanej w meczu. Każdy uczestnik liczy się osobno. TOP N to pierwsze N miejsc rankingu, więc zawsze obejmuje TOP 4 MMR po spełnieniu progu gier. Zakres „Wszystkie sezony” pomija usunięte sezony.

Najnowszy film pochodzi z publicznej listy RSS kanału KroLu. Serwer trzyma odpowiedź w pamięci przez 10 minut. Przy awarii YouTube pokazuje ostatni znany film i ponawia próbę po minucie.

## Prowadzący i integracje

Konto skonfigurowane w środowisku ma stały identyfikator niezależny od loginu. Dla kolejnego administratora trzeba nadać osobny identyfikator. Para `ownerId` i `platform` jest unikalna. API pobiera właściciela z sesji i zwraca jedynie platformę i identyfikator kanału. Powiązania graczy z czatem są niezależne od integracji prowadzącego. Sekrety dostawców mają być przechowywane oddzielnie, a dokument integracji zawiera wyłącznie referencję do nich.
