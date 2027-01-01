# PZW+

Monorepo npm workspaces. Frontend używa Vue 3, Vite i TypeScript. Backend korzysta z Node.js, TypeScript i Mongoose. Obie aplikacje mają testy Vitest.

## Uruchomienie lokalne

W katalogu głównym wybierz Node przez `nvm use 24.22.3`. Przy pierwszej instalacji zależności wykonaj `npm ci`. Jeżeli plik `.env` jeszcze nie istnieje, utwórz go według `.env.example`. Nie zastępuj istniejącego pliku.

- `DB_SERV` — host MongoDB bez protokołu, opcjonalnie z portem.
- `DB_NAME` — baza danych używana również do uwierzytelniania.
- `DB_USER` i `DB_PASS` — dane dostępu do MongoDB.
- `PORT` — opcjonalny port API, domyślnie 3000.
- `YOUTUBE_API_KEY` — opcjonalny klucz YouTube Data API v3 do czytania czatu transmisji. W Google Cloud utwórz projekt, włącz „YouTube Data API v3” i utwórz klucz API ograniczony do tej usługi.

`npm run dev` uruchamia obie aplikacje. Otwórz [lokalny frontend](http://127.0.0.1:5173). Vite przekazuje żądania `/api` do backendu. Zatrzymaj serwery przez Ctrl+C. Po zmianie pliku `.env` uruchom je ponownie.

`GET /api/health` zwraca HTTP 200 po połączeniu z bazą lub 503, kiedy baza nie jest gotowa. Lewe menu pokazuje komunikat tylko wtedy, gdy serwer jest niedostępny. Otwarte strony łączą się z serwerem przez Socket.IO pod `/api/live` i po każdej zmianie pobierają aktualne dane. Na produkcji serwer pośredniczący musi przepuszczać WebSocket dla `/api`. Przełącznik w `/ui` zmienia tylko podgląd komponentów. [Katalog komponentów](http://127.0.0.1:5173/ui) oraz [model danych](docs/model-danych.md) opisują fundament aplikacji. Zakres dalszych prac opisuje [todo.md](todo.md).

## Dostęp do panelu

W głównym pliku `.env` ustaw `ADMIN_LOGIN` i `ADMIN_PASS`. Serwer wymaga obu wartości. Jedno konto superadministratora korzysta z konfiguracji serwera. Zmiana danych wymaga ponownego uruchomienia backendu.

W lewym menu wybierz „Zaloguj jako streamer”. Po zalogowaniu otworzą się Sezony. Sesja trwa do 8 godzin. Serwer przechowuje sesje w pamięci jednego procesu, więc restart API je kończy. Pinia przechowuje token w pamięci strony. Ciasteczko HttpOnly z SameSite=Strict pozwala odtworzyć sesję po odświeżeniu. W produkcji ustaw `NODE_ENV=production` i hasło `ADMIN_PASS` mające co najmniej 12 znaków, inne niż login. Bez tego serwer się nie uruchomi. Błędy serwera i integracji trafiają do kolekcji `errors` w bazie na 90 dni, bez haseł, kluczy i treści żądań. Udostępniaj aplikację oraz API pod jednym adresem HTTPS. Limit to pięć nieudanych prób na minutę na adres widziany przez API. Przy wdrożeniu sprawdź konfigurację reverse proxy.

## Wdrożenie

Strona działa pod `https://2fejs.com` na MyDevil (domena typu nodejs, Node.js 24, jeden proces, wymuszone HTTPS). Jeden proces jest konieczny, bo sesje i kolejka zapisów są w jego pamięci. Ustawienia są w pliku `public_nodejs/.env` na serwerze.

1. `npm run bundle` tworzy katalog `dist/` z serwerem w jednym pliku i gotową stroną.
2. Skopiuj zawartość `dist/` do `~/domains/2fejs.com/public_nodejs`. Nie usuwaj tam pliku `.env`.
3. Na serwerze uruchom `devil www restart 2fejs.com`. Restart wylogowuje streamera.

Lokalny `npm run dev` korzysta z bazy podanej w lokalnym `.env`. Nie uruchamiaj go na bazie produkcyjnej, bo oba serwery czytałyby czat i zapisywały zmiany jednocześnie.

## Kontrola projektu

| Polecenie              | Działanie                               |
| ---------------------- | --------------------------------------- |
| `npm run check`        | Typy, testy i kompilacja obu aplikacji  |
| `npm test`             | Vitest bez połączenia z bazą            |
| `npm test -w frontend` | Testy komponentów Vue                   |
| `npm test -w backend`  | Testy HTTP i konfiguracji               |
| `npm run build`        | Pliki produkcyjne w obu katalogach dist |
| `npm start -w backend` | Uruchomienie skompilowanego API         |

Testy piszemy po angielsku. Tytuł każdego testu zaczyna się od `it should`.

## Formatowanie

Polecenie **npm run format** formatuje całe monorepo. **npm run format:check** sprawdza format bez zapisu. Używamy średników, szerokości 100 znaków, jednej pustej linii między funkcjami i znaku nowej linii na końcu pliku.
