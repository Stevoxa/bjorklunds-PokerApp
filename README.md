# Björklunds PokerApp

[![CI](https://github.com/Stevoxa/bjorklunds-PokerApp/actions/workflows/ci.yml/badge.svg)](https://github.com/Stevoxa/bjorklunds-PokerApp/actions/workflows/ci.yml)
[![Licens: MIT](https://img.shields.io/badge/licens-MIT-blue.svg)](LICENSE)

App för pokerkvällen som körs helt i webbläsaren och kan installeras på hemskärmen.
Den håller reda på deltagarna, pizzabeställningen från Nyboda Inn, övriga utlägg och
markerna — och räknar till slut ut vem som ska betala vem, med så få överföringar som möjligt.

Det här är alltså en utläggsdelare med pokertema, inte ett pokerspel.
All data ligger i webbläsarens `localStorage`: ingen server, inget konto, ingen inloggning.

**[Öppna appen →](https://stevoxa.github.io/bjorklunds-PokerApp/)**

<p align="center">
  <img src="docs/screenshots/deltagare.png" width="260" alt="Deltagarlistan med växlar för vilka som är med på pizza respektive poker">
  <img src="docs/screenshots/pizza.png" width="260" alt="Pizzavalet med Nyboda Inns meny, valda pizzor och pris per person">
  <img src="docs/screenshots/utrakning.png" width="260" alt="Uträkningen som visar vem som betalar till vem och en färdig WhatsApp-text">
</p>

## Så räknas kvällen ihop

Varje post delas på rätt grupp, inte på alla:

- **Pizzan** delas bara av dem som står på pizza, och den som betalade kvittot krediteras hela beloppet.
- **Övriga utlägg** (dricka, snacks, taxi) delas av samtliga deltagare.
- **Pokern** är ett nollsummespel: insatser in, marker ut. Appen vägrar räkna om summorna inte går ihop.

Nettona slås sedan ihop till en enda avräkning. Innan betalningarna föreslås kontrolleras att
alla netton summerar till noll, så ett inmatningsfel inte kan gömma sig i slutsumman.

Själva avräkningen räknar i **ören** för att slippa flyttalsfel, och håller nere antalet
överföringar: först paras skulder ihop med exakt lika stora fordringar, därefter betas resten
av från största skuld mot största fordran. Fyra personer som är skyldiga varandra kors och tvärs
slutar typiskt på två eller tre Swish-betalningar i stället för sex.

Logiken ligger i [`lib/settle.js`](lib/settle.js) och har enhetstester i [`test/settle.test.mjs`](test/settle.test.mjs).

## Funktioner

- **Deltagare:** namn och telefon, med växlar per person för om hen är med på pizzan, pokern eller båda
- **Pizza:** hela Nyboda Inns meny inläst i appen, med sökning, storlekar, pålägg och pris per person
- **Övriga utlägg:** fri text och belopp, med val av vem som lade ut
- **Poker:** insatser och påfyllningar per spelare, marker kvar vid kvällens slut och ranking
- **Uträkning:** vem betalar till vem, en beräkningslogg som visar hela uträkningen, och en färdig text att klistra in i WhatsApp
- **Offline:** installerbar på hemskärmen och fungerar utan nät via service worker

## Kom igång

1. Öppna [appen](https://stevoxa.github.io/bjorklunds-PokerApp/) i mobilens webbläsare.
2. Lägg till den på hemskärmen.
3. Lägg in deltagarna och kryssa för vilka som är med på pizza respektive poker.
4. Lägg in pizzorna och utläggen under kvällen.
5. Kör **Beräkna poker** på Poker-fliken, och därefter **Beräkna** på Uträkning.

## Utveckling

Appen har ingen byggprocess. Filerna i repot är exakt det som publiceras på GitHub Pages.

```bash
npm ci          # utvecklingsverktyg (ESLint, Vitest)
npx serve .     # valfri statisk server; service worker kräver http(s), inte file://
npm test        # Vitest
npm run lint    # ESLint
```

## Teknik

- Vanilla JavaScript utan ramverk eller bundler; appen är en enda `index.html`
- `localStorage` för all data, inga externa anrop utöver typsnitt från Google Fonts
- Service worker (`sw.js`) med versionerad cache för app-skalet
- Avräkningslogiken utbruten till `lib/settle.js` som ES-modul, så den kan enhetstestas
- Vitest för enhetstester, ESLint för lint
- GitHub Actions kör lint och tester vid varje push och pull request

### Vad som ligger i `scripts/`

Två hjälpverktyg som användes för att ta fram grafiken, inte en del av appen:

- `color_to_alpha.py` — gör pixlar nära en bakgrundsfärg genomskinliga i en PNG, för att frilägga loggan
- `gen-icons.ps1` — genererar `icons/icon-192.png` och `icons/icon-512.png` ur källbilden

De körs för hand vid behov och är märkta som `linguist-vendored` i [`.gitattributes`](.gitattributes),
så att språkstatistiken på GitHub speglar appen och inte verktygen.

## Om pizzamenyn

Menyn och priserna är en ögonblicksbild av [nybodainn.se/meny](https://www.nybodainn.se/meny).
De ligger inlästa i appen för att fungera offline och uppdateras för hand i `MENU_RAW` i `index.html`
när Nyboda Inn ändrar prislistan. Appen har inget samband med restaurangen.

Samtliga 61 pizzor stämde med restaurangens meny vid kontroll 21 oktober 2026, både i namn,
pris och pålägg. Undantaget är familjepizza för nr 50–52, där menyn inte anger något pris alls —
appen räknar med 450 kr, samma som för nr 31–44 och 45–49.

Appen känner inte till tilläggen under *Extra för pizza* (15–35 kr per ingrediens, glutenfri botten 35 kr,
gånger tre på familjepizza). Beställer någon extra pålägg får mellanskillnaden läggas in under **Övriga utlägg**.

## Licens

[MIT](LICENSE)
