# Colley – indítás két külön parancssorban

Két külön program van, két külön mappában:

| Mappa | Mi ez? | Cím |
|---|---|---|
| `colley-api` | az API (Laravel) – a közös alap a C#, a webes és a mobil klienshez | http://localhost:8000 |
| `colley-kliens` | tesztkliens a kipróbáláshoz (HTML + JavaScript) | http://localhost:5500 |

## Első alkalommal (egyszer kell)

1. **XAMPP Control Panel** → **MySQL** indítása (az Apache nem kell).
2. http://localhost/phpmyadmin → **Új** → adatbázis neve: `colley_v3`, illesztés: `utf8mb4_hungarian_ci` → **Létrehozás**.
3. Nyiss parancssort a `colley-api` mappában (a mappában a címsorba írd: `cmd`, Enter), és futtasd egymás után:

```
composer install
copy .env.example .env
php artisan key:generate
php artisan migrate:fresh --seed
```

## Minden alkalommal

**1. ablak – az API** (a `colley-api` mappában):

```
php artisan serve
```

Ellenőrzés: http://localhost:8000/api/v1/options → JSON-t kell látnod.

**2. ablak – a kliens** (a `colley-kliens` mappában):

```
php -S localhost:5500
```

Böngésző: **http://localhost:5500** → belépés: `teszt@colley.hu` / `jelszo123`

Mindkét ablakot hagyd nyitva. Leállítás: Ctrl+C.

**3. ablak (nem kötelező)** – értesítések akkor is, ha egy kliens sem fut (a `colley-api` mappában):

```
php artisan schedule:work
```

## Ha valami nem megy

| Hiba | Megoldás |
|---|---|
| A kliens tetején „API: nem elérhető” | Nem fut az 1. ablak (`php artisan serve`), vagy más porton fut |
| `could not find driver` | `C:\xampp\php\php.ini`: a `;extension=pdo_mysql` sor elől töröld a `;`-t |
| `Unknown database 'colley_v3'` | Nem jött létre az adatbázis (2. lépés) |
| `Access denied for user 'root'` | Ha a MySQL-nek van jelszava, írd be a `.env` fájlban: `DB_PASSWORD=` |
| `'php' is not recognized` | Használd a teljes utat: `C:\xampp\php\php.exe artisan serve` |

## További leírás

- `colley-api/API.md` – minden végpont, kérés- és válaszpéldákkal, C# példával
- `colley-api/README.md` – az API felépítése, adatbázis, kapu, generátor, időzítő
- `colley-kliens/README.md` – a tesztkliens
