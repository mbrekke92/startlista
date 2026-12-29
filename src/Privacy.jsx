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
        <div style={{ fontSize: 12, color: T2, marginBottom: 32 }}>Sist oppdatert: desember 2026</div>

        <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
          <section>
            <h2 style={{ fontSize: 16, fontWeight: 700, margin: "0 0 8px" }}>Behandlingsansvarlig</h2>
            <p style={{ fontSize: 14, color: T2, lineHeight: 1.7, margin: 0 }}>
              Martin Brekke er behandlingsansvarlig for personopplysninger på startlista.no.
              Kontakt: hei@startlista.no
            </p>
          </section>

          <section>
            <h2 style={{ fontSize: 16, fontWeight: 700, margin: "0 0 8px" }}>Hvilke opplysninger vi samler inn</h2>
            <p style={{ fontSize: 14, color: T2, lineHeight: 1.7, margin: 0 }}>
              Ved registrering: fornavn, etternavn, e-postadresse og fylke. Gjennom bruk av tjenesten: løp du legger til (løpsnavn, dato, distanse, sted), tidsmål og sluttider, løpsrapporter, gjetninger på andres tider, hvem du følger, rapporter om feil i løpsinformasjon og tilbakemeldinger du sender oss. Vi lagrer også når du godtok denne erklæringen og når du sist var innlogget.
            </p>
          </section>

          <section>
            <h2 style={{ fontSize: 16, fontWeight: 700, margin: "0 0 8px" }}>Formål og behandlingsgrunnlag</h2>
            <p style={{ fontSize: 14, color: T2, lineHeight: 1.7, margin: 0 }}>
              Vi behandler opplysningene for å gi deg en personlig løpsprofil, vise din terminliste til andre brukere, og la deg følge andre løperes planer. Behandlingsgrunnlaget er samtykke (GDPR artikkel 6 nr. 1 bokstav a), som du gir ved registrering. E-postadressen brukes kun til innlogging, kontobekreftelse og passordtilbakestilling.
            </p>
          </section>

          <section>
            <h2 style={{ fontSize: 16, fontWeight: 700, margin: "0 0 8px" }}>Frivillighet</h2>
            <p style={{ fontSize: 14, color: T2, lineHeight: 1.7, margin: 0 }}>
              Det er frivillig å registrere seg på startlista.no. Fornavn, etternavn, e-post og fylke er nødvendig for å opprette en konto. Uten disse opplysningene kan vi ikke tilby tjenesten.
            </p>
          </section>

          <section>
            <h2 style={{ fontSize: 16, fontWeight: 700, margin: "0 0 8px" }}>Synlighet</h2>
            <p style={{ fontSize: 14, color: T2, lineHeight: 1.7, margin: 0 }}>
              Ditt navn, fylke, planlagte løp, tidsmål, sluttider og løpsrapporter er synlig for alle innloggede brukere. Besøkende som ikke er innlogget, ser bare løpene og antall påmeldte, aldri hvem. Du kan gjøre kontoen privat under Innstillinger. Da kan andre innloggede søke opp navnet og fylket ditt, men ikke se løp, tidsmål, sluttider eller løpsrapporter. Tilbakemeldinger du sender oss vises ikke for andre brukere. E-postadressen din er ikke synlig for andre. Hvem du følger er kun synlig for deg selv.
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
              Du har rett til innsyn i hvilke opplysninger vi har om deg, retting av uriktige opplysninger, sletting av din konto og alle tilknyttede data, begrensning av behandlingen, dataportabilitet, og tilbaketrekking av samtykke. Du kan endre navn, e-post og fylke, og slette kontoen din under Innstillinger på Min profil. For andre henvendelser, kontakt oss på hei@startlista.no.
            </p>
          </section>

          <section>
            <h2 style={{ fontSize: 16, fontWeight: 700, margin: "0 0 8px" }}>Klagerett</h2>
            <p style={{ fontSize: 14, color: T2, lineHeight: 1.7, margin: 0 }}>
              Dersom du mener at vår behandling av personopplysninger bryter med regelverket, har du rett til å klage til Datatilsynet. Kontaktinformasjon: Datatilsynet, Postboks 458 Sentrum, 0105 Oslo — postkasse@datatilsynet.no — datatilsynet.no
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
