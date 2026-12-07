/*
 * COLLEY TESZTKLIENS – app.js
 *
 * Ez a fájl mutatja meg, hogyan kell használni az API-t bármelyik kliensből
 * (C# asztali app, webes kliens, mobilapp). A lényeg az api() függvény:
 *   1. HTTP kérés az API címére (JSON-nal),
 *   2. belépés után minden kérésben ott a token: "Authorization: Bearer <token>",
 *   3. a válasz mindig JSON: sikernél {"data": ...}, hibánál {"message": ..., "errors": {...}}.
 */

// Az API címe. Ha a szervert másik porton indítod, itt írd át.
const API_URL = 'http://localhost:8000/api/v1';

let token = tarolobolOlvas('colley_token');
let beallitasok = null;     // a /options válasza (célok, szintek...)
let tervAdat = null;        // az aktív edzésterv
const futoIdozitok = [];    // setInterval azonosítók, hogy oldalváltáskor leállíthassuk

/* ======================================================================
 * 1. AZ API HÍVÁSA
 * ====================================================================== */

async function api(metodus, utvonal, adat) {
    const fejlecek = { 'Accept': 'application/json' };
    if (adat !== undefined) fejlecek['Content-Type'] = 'application/json';
    if (token) fejlecek['Authorization'] = 'Bearer ' + token;

    let valasz, json;
    try {
        valasz = await fetch(API_URL + utvonal, {
            method: metodus,
            headers: fejlecek,
            body: adat !== undefined ? JSON.stringify(adat) : undefined,
        });
        json = valasz.status === 204 ? {} : await valasz.json();
    } catch (e) {
        naploz(metodus, utvonal, adat, 0, { hiba: 'Nem érhető el az API: ' + API_URL + ' (fut a php artisan serve?)' });
        apiAllapot(false);
        throw new Error('Nem érhető el az API. Elindítottad a php artisan serve parancsot?');
    }

    apiAllapot(true);
    naploz(metodus, utvonal, adat, valasz.status, json);

    // Lejárt vagy érvénytelen token → vissza a belépéshez
    if (valasz.status === 401 && token) {
        kijelentkeztet();
        throw new Error('A bejelentkezés lejárt, lépj be újra.');
    }

    if (!valasz.ok) {
        // A hibaüzenetek mezőnként jönnek: {"errors": {"email": ["..."]}}
        const reszletek = json.errors ? Object.values(json.errors).flat() : [];
        const szoveg = reszletek.length ? reszletek.join(' ') : json.message;
        const hiba = new Error(szoveg || 'Ismeretlen hiba (' + valasz.status + ')');
        hiba.status = valasz.status;
        hiba.valasz = json;
        throw hiba;
    }

    return json.data;
}

/* ======================================================================
 * 2. SEGÉDFÜGGVÉNYEK
 * ====================================================================== */

const $ = (id) => document.getElementById(id);

// Szöveg biztonságos beírása HTML-be (ne lehessen HTML-t "becsempészni")
function esc(szoveg) {
    const div = document.createElement('div');
    div.textContent = szoveg ?? '';
    return div.innerHTML;
}

function tarolobolOlvas(kulcs) {
    try { return localStorage.getItem(kulcs); } catch (e) { return null; }
}

function tarolobaIr(kulcs, ertek) {
    try {
        if (ertek === null) localStorage.removeItem(kulcs);
        else localStorage.setItem(kulcs, ertek);
    } catch (e) { /* privát módban nincs tároló, ilyenkor újratöltéskor ki kell lépni */ }
}

function uzenet(szoveg, hiba = false) {
    const doboz = $('uzenet');
    doboz.textContent = szoveg;
    doboz.className = 'uzenet' + (hiba ? ' uzenet-hiba' : '');
    doboz.hidden = false;
    clearTimeout(uzenet.idozito);
    uzenet.idozito = setTimeout(() => { doboz.hidden = true; }, 5000);
}

// Egy űrlap mezői objektumként; a jelölőnégyzetek true/false értéket kapnak
function urlapAdat(urlap) {
    const adat = {};
    for (const mezo of urlap.elements) {
        if (!mezo.name) continue;
        if (mezo.type === 'checkbox') adat[mezo.name] = mezo.checked;
        else if (mezo.type === 'radio') { if (mezo.checked) adat[mezo.name] = mezo.value; }
        else adat[mezo.name] = mezo.value;
    }
    return adat;
}

// Űrlap beküldése: hiba esetén üzenet, siker esetén a megadott függvény fut
function urlapra(id, fuggveny) {
    $(id).addEventListener('submit', async (e) => {
        e.preventDefault();
        try {
            await fuggveny(urlapAdat(e.target), e.target);
        } catch (hiba) {
            uzenet(hiba.message, true);
        }
    });
}

function opciok(select, lista, ertek = (x) => x.kulcs, felirat = (x) => x.nev) {
    select.innerHTML = lista.map((x) => `<option value="${esc(String(ertek(x)))}">${esc(String(felirat(x)))}</option>`).join('');
}

function formazIdo(mp) {
    return String(Math.floor(mp / 60)).padStart(2, '0') + ':' + String(mp % 60).padStart(2, '0');
}

function naploz(metodus, utvonal, adat, status, valasz) {
    const sor = document.createElement('div');
    sor.className = 'naplo-sor ' + (status >= 200 && status < 300 ? 'ok' : 'rossz');
    sor.innerHTML = `<b>${esc(metodus)} ${esc(utvonal)}</b> → ${status || 'nincs kapcsolat'}`
        + (adat !== undefined ? `<pre>Küldött: ${esc(JSON.stringify(adat))}</pre>` : '')
        + `<pre>Válasz: ${esc(JSON.stringify(valasz, null, 1)).slice(0, 1500)}</pre>`;
    $('naplo').prepend(sor);
    while ($('naplo').children.length > 15) $('naplo').lastChild.remove();
}

function apiAllapot(elerheto) {
    $('api-allapot').textContent = elerheto ? 'API: elérhető' : 'API: nem elérhető';
    $('api-allapot').className = 'api-allapot ' + (elerheto ? 'ok' : 'rossz');
}

/* ======================================================================
 * 3. OLDALAK KÖZÖTTI VÁLTÁS
 * ====================================================================== */

function mutat(oldal) {
    futoIdozitok.forEach(clearInterval);
    futoIdozitok.length = 0;

    document.querySelectorAll('.oldal').forEach((s) => { s.hidden = s.id !== 'oldal-' + oldal; });
    document.querySelectorAll('#menu button[data-oldal]').forEach((g) => g.classList.toggle('aktiv', g.dataset.oldal === oldal));

    const betoltok = { profil: profilBetolt, terv: tervBetolt, naptar: naptarBetolt, ertesitesek: ertesitesekBetolt };
    if (betoltok[oldal]) betoltok[oldal]().catch((h) => uzenet(h.message, true));
}

document.querySelectorAll('#menu button[data-oldal]').forEach((gomb) => {
    gomb.addEventListener('click', () => mutat(gomb.dataset.oldal));
});

/* ======================================================================
 * 4. BELÉPÉS, REGISZTRÁCIÓ, KIJELENTKEZÉS
 * ====================================================================== */

function belepett(adat) {
    token = adat.token;
    tarolobaIr('colley_token', token);
    $('menu').hidden = false;
    uzenet('Szia, ' + adat.user.nev + '!');
    mutat(adat.user.szint ? 'terv' : 'profil'); // ha nincs kitöltve a profil, oda visszük
}

function kijelentkeztet() {
    token = null;
    tarolobaIr('colley_token', null);
    $('menu').hidden = true;
    mutat('belepes');
}

urlapra('belepes-urlap', async (adat) => {
    belepett(await api('POST', '/auth/login', adat));
});

urlapra('regisztracio-urlap', async (adat) => {
    belepett(await api('POST', '/auth/register', adat));
});

$('kilepes').addEventListener('click', async () => {
    try { await api('POST', '/auth/logout'); } catch (e) { /* a token lehet, hogy már lejárt */ }
    kijelentkeztet();
    uzenet('Sikeresen kijelentkeztél.');
});

/* ======================================================================
 * 5. PROFIL ÉS EGÉSZSÉG
 * ====================================================================== */

async function profilBetolt() {
    const [en, kerdesek, valaszaim, panasztipusok] = await Promise.all([
        api('GET', '/me'),
        api('GET', '/screening-questions'),
        api('GET', '/me/screening-answers'),
        api('GET', '/complaint-types'),
    ]);

    // Profil űrlap kitöltése
    const urlap = $('profil-urlap');
    urlap.cel.value = en.cel;
    urlap.szint.value = en.szint ?? 'kezdo';
    urlap.heti_edzesszam.value = en.heti_edzesszam ?? 3;
    urlap.otthon_edz.checked = en.otthon_edz;
    urlap.orvosi_engedely.checked = en.orvosi_engedely;

    // Szűrőkérdések rádiógombokkal, a korábbi válasz bejelölve
    $('kerdesek').innerHTML = kerdesek.map((k) => `
        <fieldset class="kerdes">
            <legend>${k.sorrend}. ${esc(k.szoveg)}</legend>
            ${k.options.map((v) => `
                <label class="jelolo">
                    <input type="radio" name="k${k.szuro_kerdes_id}" value="${v.szuro_valasz_id}"
                        ${valaszaim.valaszok[k.szuro_kerdes_id] === v.szuro_valasz_id ? 'checked' : ''}>
                    ${esc(v.szoveg)}
                </label>`).join('')}
        </fieldset>`).join('');

    const hozzajarulas = $('szures-urlap').egeszsegugyi_hozzajarulas;
    hozzajarulas.checked = valaszaim.egeszsegugyi_hozzajarulas;
    hozzajarulas.parentElement.hidden = valaszaim.egeszsegugyi_hozzajarulas; // csak egyszer kell

    opciok($('panasztipusok'), panasztipusok, (p) => p.panasztipus_id, (p) => p.nev);
    await panaszokBetolt();
}

async function panaszokBetolt() {
    const panaszok = await api('GET', '/me/complaints');
    $('panaszaim').innerHTML = panaszok.length
        ? panaszok.map((p) => `
            <div class="sor">
                <span>${esc(p.nev)} – <b>${p.fajdalom_szint}/10</b></span>
                <button class="gomb-link" data-torol-panasz="${p.id}">Törlés</button>
            </div>`).join('')
        : '<p class="tipp">Nincs rögzített fájdalmad.</p>';
}

$('panaszaim').addEventListener('click', async (e) => {
    const id = e.target.dataset.torolPanasz;
    if (!id) return;
    try {
        await api('DELETE', '/me/complaints/' + id);
        await panaszokBetolt();
    } catch (h) { uzenet(h.message, true); }
});

urlapra('profil-urlap', async (adat) => {
    adat.heti_edzesszam = Number(adat.heti_edzesszam);
    await api('PUT', '/me/profile', adat);
    uzenet('Profil elmentve.');
});

urlapra('szures-urlap', async (adat) => {
    // A rádiógombok neve "k1", "k2"... → {"valaszok": {"1": 2, "2": 4, ...}}
    const valaszok = {};
    for (const [nev, ertek] of Object.entries(adat)) {
        if (nev.startsWith('k')) valaszok[nev.slice(1)] = Number(ertek);
    }
    const eredmeny = await api('PUT', '/me/screening-answers', {
        valaszok,
        egeszsegugyi_hozzajarulas: adat.egeszsegugyi_hozzajarulas,
    });
    uzenet('Válaszok elmentve. Kapu döntés: ' + eredmeny.kapu.dontes);
});

urlapra('panasz-urlap', async (adat) => {
    const eredmeny = await api('POST', '/me/complaints', {
        panasztipus_id: Number(adat.panasztipus_id),
        fajdalom_szint: Number(adat.fajdalom_szint),
    });
    uzenet('Fájdalom rögzítve. Kapu döntés: ' + eredmeny.kapu.dontes);
    await panaszokBetolt();
});

/* ======================================================================
 * 6. EDZÉSTERV, KAPU, IDŐZÍTŐ
 * ====================================================================== */

async function tervBetolt() {
    const [kapu, izmok, terv] = await Promise.all([
        api('GET', '/me/health-gate'),
        api('GET', '/muscle-groups'),
        api('GET', '/plans/current'),
    ]);

    const nevek = { SZABAD: 'Szabad edzés', REHAB: 'Rehabilitációs mód', TILTVA: 'Most nem edzhetsz' };
    $('kapu').className = 'kapu kapu-' + (kapu.dontes ?? 'NINCS');
    $('kapu').innerHTML = `<b>${esc(nevek[kapu.dontes] ?? 'Hiányzó adatok')}</b>
        <ul>${kapu.indoklas.map((ok) => `<li>${esc(ok)}</li>`).join('')}</ul>`;

    $('izmok').innerHTML = izmok.map((i) => `
        <label class="jelolo"><input type="checkbox" name="i${i.izomcsoport_id}"> ${esc(i.nev)}</label>`).join('');

    tervAdat = terv.plan;
    tervRajzol();
}

urlapra('terv-urlap', async (adat) => {
    const fokusz = Object.entries(adat).filter(([n, be]) => n.startsWith('i') && be).map(([n]) => Number(n.slice(1)));
    await api('POST', '/plans/generate', { focus_muscle_ids: fokusz });
    uzenet('Elkészült az új edzésterved!');
    await tervBetolt();
});

function tervRajzol() {
    futoIdozitok.forEach(clearInterval);
    futoIdozitok.length = 0;

    if (!tervAdat) {
        $('terv').innerHTML = '<p class="tipp">Még nincs edzésterved.</p>';
        return;
    }

    $('terv').innerHTML = `<h2>${esc(tervAdat.nev)}</h2>` + tervAdat.days.map((nap) => `
        <div class="kartya">
            <h3>${nap.nap_sorszam}. nap – ${esc(nap.nev)}</h3>
            ${nap.exercises.map((g) => gyakorlatHtml(g)).join('')}
        </div>`).join('');

    document.querySelectorAll('.idozito').forEach(idozitoBekapcsol);
}

function gyakorlatHtml(g) {
    const b = g.beallitasok;
    const mennyi = b.ido_mp ? b.ido_mp + ' mp' : (b.ism_min === b.ism_max ? b.ism_min : b.ism_min + '–' + b.ism_max) + ' ismétlés';

    let allapot;
    if (g.mai_allapot === 'kesz') {
        allapot = '<p class="allapot kesz">✓ Ma kész</p>';
    } else if (g.mai_allapot === 'kihagyva') {
        allapot = '<p class="allapot kihagyva">Ma kihagyva</p>';
    } else {
        allapot = `
            <div class="idozito" data-id="${g.edzesnap_gyakorlat_id}" data-osszes="${g.idotartam_mp}"
                 data-elinditva="${g.mai_allapot === 'folyamatban' ? 1 : 0}">
                <span class="ido">${formazIdo(g.idotartam_mp)}</span>
                <button class="gomb-kicsi js-indit">Indítás</button>
                <button class="gomb-kicsi js-szunet" hidden>Szünet</button>
                <button class="gomb-kicsi js-ujra">Újrakezdés</button>
                <button class="gomb-kicsi zold js-kesz" disabled>Kész</button>
                <button class="gomb-kicsi szurke js-kihagy">Kihagyás</button>
            </div>`;
    }

    return `
        <div class="gyakorlat ${b.rehab ? 'rehab' : ''}">
            <div><b>${esc(g.nev)}</b> ${b.rehab ? '<span class="cimke">rehab</span>' : ''}
                <span class="tipp">${b.szett_szam} × ${esc(String(mennyi))}, pihenő ${b.piheno_mp} mp</span></div>
            <div class="tipp">${esc(g.leiras)}</div>
            ${allapot}
        </div>`;
}

/*
 * Egy gyakorlat visszaszámlálója.
 * A szerver az indítás idejét tárolja, és a "Kész"-t csak akkor fogadja el, ha letelt az idő.
 */
function idozitoBekapcsol(doboz) {
    const id = doboz.dataset.id;
    const osszes = Number(doboz.dataset.osszes);
    let hatra = osszes;
    let elinditva = doboz.dataset.elinditva === '1';
    let orajel = null;

    const g = (osztaly) => doboz.querySelector(osztaly);

    function frissit() {
        g('.ido').textContent = formazIdo(hatra);
        g('.js-kesz').disabled = !(elinditva && hatra === 0);
        g('.js-indit').hidden = orajel !== null;
        g('.js-szunet').hidden = orajel === null;
        g('.js-indit').textContent = elinditva && hatra < osszes ? 'Folytatás' : 'Indítás';
    }

    function fut() {
        orajel = setInterval(() => {
            hatra = Math.max(0, hatra - 1);
            if (hatra === 0) megall();
            frissit();
        }, 1000);
        futoIdozitok.push(orajel);
        frissit();
    }

    function megall() {
        clearInterval(orajel);
        orajel = null;
        frissit();
    }

    async function lezar(muvelet, szoveg) {
        try {
            megall();
            const eredmeny = await api('POST', `/plan-exercises/${id}/${muvelet}`);
            uzenet(szoveg);
            // Csak ezt az egy gyakorlatot cseréljük le, a többi időzítő tovább fut.
            doboz.outerHTML = eredmeny.allapot === 'kesz'
                ? '<p class="allapot kesz">✓ Ma kész</p>'
                : '<p class="allapot kihagyva">Ma kihagyva</p>';
        } catch (h) { uzenet(h.message, true); }
    }

    g('.js-indit').addEventListener('click', async () => {
        if (hatra === 0) return;
        try {
            if (!elinditva) {
                await api('POST', `/plan-exercises/${id}/start`); // a szerver feljegyzi az indítást
                elinditva = true;
            }
            fut();
        } catch (h) { uzenet(h.message, true); }
    });

    g('.js-szunet').addEventListener('click', megall);

    g('.js-ujra').addEventListener('click', async () => {
        try {
            megall();
            await api('POST', `/plan-exercises/${id}/start`); // a szerveren is elölről indul
            elinditva = true;
            hatra = osszes;
            fut();
        } catch (h) { uzenet(h.message, true); }
    });

    g('.js-kesz').addEventListener('click', () => lezar('complete', 'Szép munka, a gyakorlat kész!'));
    g('.js-kihagy').addEventListener('click', () => lezar('skip', 'Gyakorlat kihagyva.'));

    frissit();
}

/* ======================================================================
 * 7. NAPTÁR
 * ====================================================================== */

async function naptarBetolt() {
    const [terv, idopontok] = await Promise.all([api('GET', '/plans/current'), api('GET', '/me/schedule')]);

    const napok = terv.plan ? terv.plan.days : [];
    opciok($('edzesnapok'), napok, (n) => n.id, (n) => n.nap_sorszam + '. nap – ' + n.nev);
    $('naptar-urlap').querySelector('button').disabled = napok.length === 0;

    const most = new Date();
    $('idopontok').innerHTML = idopontok.length
        ? idopontok.map((i) => `
            <div class="sor ${new Date(i.idopont.replace(' ', 'T')) < most ? 'mult' : ''}">
                <span><b>${esc(i.idopont)}</b> – ${esc(i.edzesnap_nev)}
                    <span class="tipp">(értesítés ${i.ertesites_perc} perccel előtte${i.ertesitve ? ', elküldve' : ''})</span></span>
                <button class="gomb-link" data-torol-idopont="${i.id}">Törlés</button>
            </div>`).join('')
        : '<p class="tipp">' + (napok.length ? 'Még nincs beírt edzésed.' : 'Előbb készíts edzéstervet.') + '</p>';
}

urlapra('naptar-urlap', async (adat) => {
    await api('POST', '/me/schedule', {
        edzesnap_id: Number(adat.edzesnap_id),
        idopont: adat.idopont.replace('T', ' '),  // "2026-12-10T18:00" → "2026-12-10 18:00"
        ertesites_perc: Number(adat.ertesites_perc),
    });
    uzenet('Edzés beírva a naptárba.');
    await naptarBetolt();
});

$('idopontok').addEventListener('click', async (e) => {
    const id = e.target.dataset.torolIdopont;
    if (!id) return;
    try {
        await api('DELETE', '/me/schedule/' + id);
        await naptarBetolt();
    } catch (h) { uzenet(h.message, true); }
});

/* ======================================================================
 * 8. ÉRTESÍTÉSEK (percenkénti lekérdezés)
 * ====================================================================== */

const megmutatott = new Set(JSON.parse(tarolobolOlvas('colley_megmutatott') || '[]'));

async function ertesitesekLeker() {
    if (!token) return null;
    const adat = await api('GET', '/me/notifications');

    $('jelveny').textContent = adat.olvasatlan;
    $('jelveny').hidden = adat.olvasatlan === 0;

    // Felugró értesítés az újakról (ha engedélyezte)
    for (const e of adat.ertesitesek) {
        if (e.olvasva || megmutatott.has(e.id)) continue;
        megmutatott.add(e.id);
        if ('Notification' in window && Notification.permission === 'granted') {
            new Notification(e.cim, { body: e.szoveg });
        } else {
            uzenet('🔔 ' + e.cim + ' ' + e.szoveg);
        }
    }
    tarolobaIr('colley_megmutatott', JSON.stringify([...megmutatott].slice(-100)));
    return adat;
}

async function ertesitesekBetolt() {
    const adat = await ertesitesekLeker();
    $('ertesites-lista').innerHTML = adat.ertesitesek.length
        ? adat.ertesitesek.map((e) => `
            <div class="sor ${e.olvasva ? '' : 'olvasatlan'}">
                <span><b>${esc(e.cim)}</b> ${esc(e.szoveg)}</span><span class="tipp">${esc(e.letrehozva)}</span>
            </div>`).join('')
        : '<p class="tipp">Nincs értesítésed. Írj be egy edzést a naptárba, és előtte szólunk.</p>';
}

$('mind-olvasott').addEventListener('click', async () => {
    try {
        await api('POST', '/me/notifications/read');
        await ertesitesekBetolt();
    } catch (h) { uzenet(h.message, true); }
});

$('bongeszo-ertesites').addEventListener('click', async (e) => {
    if (!('Notification' in window)) { e.target.textContent = 'A böngésző nem támogatja'; return; }
    const valasz = await Notification.requestPermission();
    e.target.textContent = valasz === 'granted' ? 'Engedélyezve ✓' : 'Nincs engedélyezve';
});

setInterval(() => ertesitesekLeker().catch(() => {}), 60 * 1000);

/* ======================================================================
 * 9. INDULÁS
 * ====================================================================== */

(async function indul() {
    try {
        // A legördülő listák értékei az API-ból jönnek
        beallitasok = await api('GET', '/options');
        document.querySelectorAll('select.celok').forEach((s) => opciok(s, beallitasok.celok));
        opciok($('szintek'), beallitasok.szintek);
        opciok($('heti'), beallitasok.heti_edzesszam, (x) => x, (x) => x);
        opciok($('ertesites-perc'), beallitasok.ertesites_perc, (x) => x, (x) => x);
        $('ertesites-perc').value = 30;
    } catch (h) {
        uzenet(h.message, true);
    }

    if (token) {
        // Van elmentett token: megnézzük, érvényes-e még
        try {
            await api('GET', '/me');
            $('menu').hidden = false;
            mutat('terv');
            ertesitesekLeker().catch(() => {});
            return;
        } catch (h) { /* lejárt → belépés */ }
    }
    mutat('belepes');
})();
