# Bilde til sorani

Ta bilde av en norsk tekst. Appen lyser opp stedet på bildet og leser det opp på sorani.

- Teksten i bildet leses på telefonen med Tesseract. Bildet forlater ikke telefonen.
- Bare teksten sendes til Google Translate.
- Stemmen (Vekol) kjører på telefonen.
- Krever iPhone med iOS 16.4 eller nyere, eller en nyere Android-telefon.

## Del 1: Test lyden først (gratis, ingen nøkler)

1. Lag et nytt **offentlig** repository på https://github.com, for eksempel `sorani`.
2. Velg **Add file > Upload files** og last opp: `index.html`, `config.js`, `prep.js`, `g2p.js`, `voice.js`, `ikon.png` og `LISENSER.md`.
3. Velg **Settings > Pages > Deploy from a branch > main > / (root) > Save**. Vent et par minutter.
4. Åpne `https://DITTNAVN.github.io/sorani/` på iPhonen, på Wi-Fi.
5. Vent til den gule ringen rundt høyttaleren er ferdig (rundt 100 MB første gang). Trykk på høyttaleren.

Er stemmen god og rask nok? Gå videre. Hvis ikke, stopp her. Du har ikke brukt penger.

## Del 2: Google-nøkkel

1. Lag et prosjekt på https://console.cloud.google.com og slå på **Cloud Translation API**. Google krever trolig et betalingskort.
2. **Quotas** for Cloud Translation API: sett tegn per dag til 15 000. Gjør dette før du deler lenken. Da holder du deg under 500 000 tegn i måneden.
3. **APIs & Services > Credentials > Create credentials > API key**. Begrens nøkkelen til:
   - Websites: `https://shba12s.github.io/*`
   - API: Cloud Translation API

Nøkkelen skal aldri ligge på GitHub.

## Del 3: Gi appen til venner

Send denne lenken privat, med nøkkelen din til slutt:

    https://shba12s.github.io/sorani/#GOOGLE-NØKKELEN

De åpner den i Safari og velger **Del > Legg til på Hjem-skjerm**. Den som har hele lenken, kan bruke av kvoten din. Kommer den på avveie, sletter du nøkkelen og lager en ny.

## Begrensninger

- Best på tydelig, trykt norsk tekst. Håndskrift virker dårlig.
- Uklare steder merkes med ❓, og stemmen sier at stedet er vanskelig å lese. Feil kan likevel slippe gjennom.
- La alltid noen dobbeltsjekke medisin, penger og frister.
