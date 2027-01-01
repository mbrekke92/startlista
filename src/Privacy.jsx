import { Backdrop, FONT, T1, T2, glass, secondary } from "./theme.jsx";

export default function Privacy({ onBack }) {
  return (
    <div style={{ minHeight: "100vh", fontFamily: FONT, color: T1 }}>
      <Backdrop />
      <div style={{ maxWidth: 680, margin: "0 auto", padding: "calc(18px + env(safe-area-inset-top)) 16px 48px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "0 4px 26px" }}>
          <span style={{ fontWeight: 700, fontSize: 18, letterSpacing: "-0.5px" }}>startlista</span>
          <button onClick={onBack} style={{ ...secondary, fontSize: 13, padding: "8px 17px" }}>‹ Tilbake</button>
        </div>
      <div style={{ ...glass, borderRadius: 24, padding: "28px 24px 32px" }}>
        <h1 style={{ fontSize: 30, fontWeight: 500, letterSpacing: "-0.03em", margin: "0 0 8px" }}>Personvernerklæring</h1>
        <div style={{ fontSize: 12, color: T2, marginBottom: 32 }}>Sist oppdatert: januar 2027</div>

        <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
          <section>
            <h2 style={{ fontSize: 16, fontWeight: 700, margin: "0 0 8px" }}>Behandlingsansvarlig</h2>
            <p style={{ fontSize: 14, color: T2, lineHeight: 1.7, margin: 0 }}>
              Martin Brekke er behandlingsansvarlig for personopplysninger på startlista.no.
              Kontakt: martin.brekke@hotmail.com
            </p>
          </section>

          <section>
            <h2 style={{ fontSize: 16, fontWeight: 700, margin: "0 0 8px" }}>Hvilke opplysninger vi samler inn</h2>
            <p style={{ fontSize: 14, color: T2, lineHeight: 1.7, margin: 0 }}>
              Ved registrering: fornavn, etternavn og e-postadresse. Fylke er frivillig, og kan legges inn når du er logget inn. Gjennom bruk av tjenesten: løp du legger til (løpsnavn, dato, distanse, sted), tidsmål og sluttider, løpsrapporter, gjetninger på andres tider, hvem du følger, løp du inviterer andre til og svaret du gir på slike invitasjoner, rapporter om feil i løpsinformasjon og tilbakemeldinger du sender oss. Vi lagrer også når du godtok denne erklæringen, når du sist endret profilen og når du sist var innlogget.
            </p>
          </section>

          <section>
            <h2 style={{ fontSize: 16, fontWeight: 700, margin: "0 0 8px" }}>Formål og behandlingsgrunnlag</h2>
            <p style={{ fontSize: 14, color: T2, lineHeight: 1.7, margin: 0 }}>
              Vi behandler opplysningene for å gi deg en personlig løpsprofil, vise din terminliste til andre brukere, og la deg følge andre løperes planer. Behandlingsgrunnlaget er samtykke (GDPR artikkel 6 nr. 1 bokstav a), som du gir ved registrering. E-postadressen brukes til innlogging, kontobekreftelse, passordtilbakestilling og viktige meldinger om tjenesten, for eksempel større endringer. Vi sender ikke reklame på e-post uten at du har sagt ja til det.
            </p>
          </section>

          <section>
            <h2 style={{ fontSize: 16, fontWeight: 700, margin: "0 0 8px" }}>Frivillighet</h2>
            <p style={{ fontSize: 14, color: T2, lineHeight: 1.7, margin: 0 }}>
              Det er frivillig å registrere seg på startlista.no. Fornavn, etternavn og e-post er nødvendig for å opprette en konto. Uten disse opplysningene kan vi ikke tilby tjenesten. Fylke er frivillig.
            </p>
          </section>

          <section>
            <h2 style={{ fontSize: 16, fontWeight: 700, margin: "0 0 8px" }}>Synlighet</h2>
            <p style={{ fontSize: 14, color: T2, lineHeight: 1.7, margin: 0 }}>
              Ditt navn, fylke, planlagte løp, tidsmål, sluttider, løpsrapporter og når du sist endret profilen er synlig for alle innloggede brukere. Besøkende som ikke er innlogget, ser bare løpene og antall påmeldte, ikke hvem, med mindre du selv deler en lenke. Sender du noen lenken til et løp, ser de som åpner den, fornavnet ditt og om du selv skal løpe. Tilbakemeldinger du sender oss vises ikke for andre brukere. E-postadressen din er ikke synlig for andre. Hvem du følger er kun synlig for deg selv. Foreslår du et løp for noen, ser bare den personen at det kom fra deg. Takker du nei til et forslag, får ikke avsenderen vite det.
            </p>
          </section>

          <section>
            <h2 style={{ fontSize: 16, fontWeight: 700, margin: "0 0 8px" }}>Privat konto</h2>
            <p style={{ fontSize: 14, color: T2, lineHeight: 1.7, margin: 0 }}>
              Du kan når som helst gjøre kontoen privat under Innstillinger på profilen din. Da kan andre innloggede bare finne navnet og fylket ditt i søk. De ser ikke løp, tidsmål, sluttider, løpsrapporter eller når profilen sist ble endret, og du vises ikke i oversikter. Du kan gjøre kontoen synlig igjen når du vil.
            </p>
          </section>

          <section>
            <h2 style={{ fontSize: 16, fontWeight: 700, margin: "0 0 8px" }}>Når du deler sesongen din</h2>
            <p style={{ fontSize: 14, color: T2, lineHeight: 1.7, margin: 0 }}>
              Du kan slå på en lenke til planen din, og velge en egen adresse, som startlista.no/navn. Da kan alle som har lenken, se navnet ditt og de kommende løpene dine, også uten konto. Tidsmål vises bare hvis du velger det. Lenken er av til du slår den på, og slutter å virke når du slår den av, gjør kontoen privat eller sletter den. Bildene du deler, lages på din egen enhet og lagres ikke hos oss. Et bilde du har delt et annet sted, kan vi ikke trekke tilbake.
            </p>
          </section>

          <section>
            <h2 style={{ fontSize: 16, fontWeight: 700, margin: "0 0 8px" }}>Deling med tredjeparter</h2>
            <p style={{ fontSize: 14, color: T2, lineHeight: 1.7, margin: 0 }}>
              Vi selger eller deler ikke dine personopplysninger med tredjeparter. Følgende tjenesteleverandører brukes for drift: Supabase (database og autentisering, EU/Irland), Vercel (hosting) og Resend (e-postutsending). Disse har kun tilgang til data som er nødvendig for å levere tjenesten.
            </p>
          </section>

          <section>
            <h2 style={{ fontSize: 16, fontWeight: 700, margin: "0 0 8px" }}>Informasjonskapsler</h2>
            <p style={{ fontSize: 14, color: T2, lineHeight: 1.7, margin: 0 }}>
              Vi bruker kun nødvendige informasjonskapsler, som holder deg innlogget til du selv logger ut (inntil 400 dager uten besøk). Vi bruker ingen sporings- eller analyseverktøy.
            </p>
          </section>

          <section>
            <h2 style={{ fontSize: 16, fontWeight: 700, margin: "0 0 8px" }}>Lagring og sletting</h2>
            <p style={{ fontSize: 14, color: T2, lineHeight: 1.7, margin: 0 }}>
              Dine opplysninger lagres så lenge du har en aktiv konto. Ved sletting av kontoen fjernes alle dine data permanent og umiddelbart. Data lagres hos Supabase i EU (Irland). All kommunikasjon er kryptert med HTTPS, og passord lagres aldri i klartekst.
            </p>
          </section>

          <section>
            <h2 style={{ fontSize: 16, fontWeight: 700, margin: "0 0 8px" }}>Dine rettigheter</h2>
            <p style={{ fontSize: 14, color: T2, lineHeight: 1.7, margin: 0 }}>
              Du har rett til innsyn i hvilke opplysninger vi har om deg, retting av uriktige opplysninger, sletting av din konto og alle tilknyttede data, begrensning av behandlingen, dataportabilitet, og tilbaketrekking av samtykke. Du kan endre navn, e-post og fylke, og slette kontoen din under Innstillinger på Min profil. For andre henvendelser, kontakt oss på martin.brekke@hotmail.com. Du kan også klage til Datatilsynet.
            </p>
          </section>

          <section>
            <h2 style={{ fontSize: 16, fontWeight: 700, margin: "0 0 8px" }}>Endringer</h2>
            <p style={{ fontSize: 14, color: T2, lineHeight: 1.7, margin: 0 }}>
              Ved vesentlige endringer i denne erklæringen publiseres oppdatert versjon på denne siden med ny dato.
            </p>
          </section>
        </div>
      </div>

      <footer style={{ padding: "24px", textAlign: "center", fontSize: 11, color: T2, borderTop: "1px solid rgba(255,255,255,0.1)" }}>
        <div>startlista.no – Hva er ditt neste løp?</div>
      </footer>
      </div>
    </div>
  );
}
