# Model danych PZW+

[Schematy Mongoose](../backend/src/modules/league/schemas.ts) opisują ligę. Rejestrację modeli i zapis do MongoDB wprowadzamy wraz z modułami. Testy walidacji nie wymagają serwera MongoDB.

## Tożsamość i sezon

- Gracz ma stały identyfikator, nick PZW, rasę i jeden globalny zestaw MMR oraz dewiacji. Konto zewnętrzne wskazuje gracza. Para platforma i identyfikator jest unikalna. Nick służy wyłącznie do wyświetlania.
- Sezon przechodzi od szkicu przez ligę i finały do zamknięcia. Stała wartość activeSlot objęta częściowym indeksem unikalnym pozwala na jeden sezon w fazie ligi lub finałów. Przy starcie blokujemy próg gier i liczbę finalistów.
- Udział gracza w sezonie przechowuje liczniki i punkty. Przejście do finałów wymaga co najmniej tylu różnych graczy, ilu przewidziano finalistów. W tej samej operacji sezon zapisuje klasyfikację z nazwami rang i wersją reguł. Wynik BO5 i mistrzów zapisujemy przy zamknięciu. Nowy sezon dostaje osobne rekordy. Usunięcie po potwierdzeniu dokładnej nazwy zmienia fazę na deleted. Do historii trafiają wyłącznie sezony zamknięte. Statystyki zbiorcze muszą pomijać usunięte sezony. Zachowujemy globalne profile i dziennik zmian potrzebny do przeliczeń.

## Ustawienia ligi

Każdy zapis tworzy nową wersję ustawień. Identyfikator wersji chroni przed nadpisaniem zmian innego administratora. Nowy mecz przechowuje wartości punktacji i wersję reguł. Rangi mają unikalne, malejące progi MMR. Panel zapisuje miniatury rang jako PNG do 128 × 128 px.

## Kolejka i mecze

- Tura należy do sezonu. Zgłoszenie jest odrębne od udziału w sezonie. Przed powiązaniem profilu wystarcza tożsamość z czatu. Po powiązaniu scalanie zgłoszeń odbywa się w obrębie jednej tury.
- Sezon nie przechowuje listy map. Koło korzysta ze wszystkich map z zakładki Mapy (`archivedAt: null`), pomijając identyfikatory wylosowane w bieżącym cyklu. Nowa mapa wchodzi do gry od następnego losowania, a usunięta wypada z puli. Tura przechowuje kopię wybranej mapy, a mecz zachowuje własną kopię. Zmiana nazwy lub archiwizacja mapy nie może usuwać używanego zdjęcia.
- Lobby wskazuje turę. Zaznaczenia robocze są oddzielone od zatwierdzonych składów. Jedna rezerwacja na zawodnika obowiązuje we wszystkich turach. Podczas edycji utrzymujemy rezerwacje składu i szkicu aż do zatwierdzenia lub anulowania.
- Jeden mecz ligowy na lobby. Zapis wyniku, aktualizacja profili i udziałów, zużycie zgłoszeń oraz zwolnienie rezerwacji muszą być atomowe. Przed wdrożeniem sprawdzić obsługę transakcji i indeksów częściowych na docelowym MongoDB.
- Cofnięcie usuwa wskazanie zwycięzcy i zachowuje mecz. Przeliczenia korzystają z zapisanych reguł i dziennika zmian gracza. Zmiany ręczne, wyniki, cofnięcia i ponowne przeliczenia dopisujemy w kolejności z identyfikatorem administratora. Finały mają oddzielne wyniki bez wpisów rankingowych.
- Dokumenty bazy są prywatne. Publiczne odpowiedzi i zdarzenia budujemy z jawnie wybranych pól. MMR, dewiacja, konta zewnętrzne i dokładne szanse pozostają po stronie serwera.

## Prowadzący i integracje

Konto skonfigurowane w środowisku ma stały identyfikator niezależny od loginu. Dla kolejnego administratora trzeba nadać osobny identyfikator. Para `ownerId` i `platform` jest unikalna. API pobiera właściciela z sesji i zwraca jedynie platformę i identyfikator kanału. Powiązania graczy z czatem są niezależne od integracji prowadzącego. Sekrety dostawców mają być przechowywane oddzielnie, a dokument integracji zawiera wyłącznie referencję do nich.
