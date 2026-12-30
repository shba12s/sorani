# Bilde til sorani

Ta bilde av en norsk tekst. Appen lyser opp stedet på bildet og leser det opp på sorani.

- Teksten i bildet leses på telefonen med Tesseract. Med blå knapp forlater bildet ikke telefonen.
- Med blå knapp sendes bare teksten via Cloudflare til Google Translate.
- **Blå knapp (G) = Google**, standard. **Oransje knapp (C) = Claude**, til sammenligning. Med oransje sendes **hele bildet** til Anthropic, og hvert nytt bilde koster litt.
- Stemmen (Vekol) kjører på telefonen.
- Krever iPhone med iOS 16.4 eller nyere, eller en nyere Android-telefon.

## Del 1: Test lyden først (gratis, ingen nøkler)

1. Lag et nytt **offentlig** repository på https://github.com, for eksempel `sorani`.
2. Velg **Add file > Upload files** og last opp: `index.html`, `config.js`, `prep.js`, `g2p.js`, `voice.js`, `ikon.png` og `LISENSER.md`.
3. Velg **Settings > Pages > Deploy from a branch > main > / (root) > Save**. Vent et par minutter.
4. Åpne `https://DITTNAVN.github.io/sorani/` på iPhonen, på Wi-Fi.
5. Vent til den gule ringen rundt høyttaleren er ferdig (rundt 100 MB første gang). Trykk på høyttaleren.

Er stemmen god og rask nok? Gå videre. Hvis ikke, stopp her. Du har ikke brukt penger.

## Del 2: Google Translate

1. Lag et prosjekt på https://console.cloud.google.com og slå på **Cloud Translation API**. Google kan be om betalingskort.
2. Under **APIs & Services > Credentials**: lag en API-nøkkel og begrens den til Cloud Translation API.
3. Under **Quotas** for Cloud Translation API: sett en lav grense for tegn per dag, for eksempel 15 000. Da holder du deg under 500 000 tegn i måneden.

## Del 3: Server hos Cloudflare

1. Lag en gratis konto på https://dash.cloudflare.com og lag en ny **Worker**.
2. Åpne kodeeditoren, slett alt, lim inn `server/worker.js` og trykk **Deploy**.
3. Legg inn under **Settings > Variables and Secrets**:

| Navn | Type | Verdi |
|---|---|---|
| `GOOGLE_KEY` | Secret | Google-nøkkelen |
| `ANTHROPIC_KEY` | Secret | Valgfri. Nøkkel fra https://platform.claude.com, bare for oransje knapp. Sett en lav månedlig grense. |
| `ACCESS_CODE` | Secret | En lang kode du finner på, minst 20 bokstaver og tall |
| `ALLOWED_ORIGIN` | Text | `https://DITTNAVN.github.io` (uten skråstrek til slutt) |

4. Lim Worker-adressen inn i `config.js` på GitHub, der det står `BYTT-MEG`.

Nøklene og koden skal aldri ligge på GitHub.

## Del 4: Gi den til venner

Send denne lenken, med din egen kode til slutt:

    https://DITTNAVN.github.io/sorani/#DIN-KODE

De åpner den i Safari og velger **Del > Legg til på Hjem-skjerm**. Stemmen lastes ned én gang til for ikonet. Den som har hele lenken, bruker av kvoten din. Bytt `ACCESS_CODE` hvis lenken kommer på avveie.

## Sammenligne Claude og Google

Ta bilde av et brev. Trykk på **C** eller **G** øverst for å høre det samme bildet med den andre. Svarene huskes til du tar et nytt bilde, så du betaler ikke på nytt når du bytter fram og tilbake.

## Begrensninger

- Best på tydelig, trykt norsk tekst. Håndskrift virker dårlig.
- Uklare steder merkes med ❓, og stemmen sier at stedet er vanskelig å lese. Feil kan likevel slippe gjennom.
- La alltid noen dobbeltsjekke medisin, penger og frister.
