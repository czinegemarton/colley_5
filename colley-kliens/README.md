# Colley tesztkliens

Egy egyszerű webes kliens (HTML + JavaScript), amivel az API minden funkciója kipróbálható. **Teljesen külön program:** nem tud semmit az adatbázisról, csak HTTP kérésekkel beszél az API-val, ugyanúgy, ahogy a C# és a mobilapp fog.

Nem kell hozzá telepíteni semmit: a XAMPP-ban lévő PHP beépített webszerverével indul.

## Indítás (második parancssor ablakban)

Előtte az API-nak futnia kell (`php artisan serve` az első ablakban).

1. Nyisd meg a `colley-kliens` mappát, a címsorba írd: `cmd`, Enter.
2. Írd be:

```
php -S localhost:5500
```

3. Böngészőben: **http://localhost:5500**
4. Belépés: `teszt@colley.hu` / `jelszo123` (vagy regisztrálj újat).

Leállítás: Ctrl+C az ablakban.

> Ha a `php` parancsot nem ismeri fel: `C:\xampp\php\php.exe -S localhost:5500`

## Mit tud?

- Belépés, regisztráció, kijelentkezés
- Profil, szűrőkérdések, fájdalmak (hely + erősség)
- Az orvosi kapu döntése színes dobozban
- Edzésterv készítése, minden gyakorlatnál **visszaszámláló** (Indítás, Szünet/Folytatás, Újrakezdés, Kész csak lejárt idő után, Kihagyás)
- Naptár: edzés beírása időponttal és értesítéssel
- Értesítések (percenként lekérdezi, felugró értesítést is tud)
- **API napló** az oldal alján: minden kérés és a válasz, hogy lássátok, mit küld és mit kap

## Fájlok

```
index.html   az oldal felépítése
app.js       a logika – az api() függvény mutatja, hogyan kell hívni az API-t
style.css    kinézet
```

Ha az API más címen fut, az `app.js` elején írd át: `const API_URL = 'http://localhost:8000/api/v1';`
