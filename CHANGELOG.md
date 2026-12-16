# Changelog

## 1.8.3 — 2026-12-16

- Ongeldige sessie: terug naar **Inloggen** i.p.v. vastlopen
- **Aanmeldingen**: zoeken en bladeren via serverpaginering
- **Machtigingen**: tabs met serverpaginering en zoeken

## 1.8.2 — 2026-12-16

- **Leeftijdstarief**: mid-jaar overstap naar volwassenenprijs vanaf de 1e van de maand na de verjaardagsgrens
- **Na rato berekenen**: ander tarfief bij start midden in de maand (gemiste lessen)
- **Betaallink**: duidelijkere **berekening**
- Fix: veiliger markdown in template-e-mails

## 1.8.1 — 2026-12-15

- Fix: **Machtigingen** laadt weer bij veel openstaande overeenkomsten

## 1.8.0 — 2026-12-15

- **Geboortedatum** verplicht bij openbare aanmelding en bij los inplannen van een proefles
- Overeenkomst: tab **Beheer** met **Opzeggen** (opzegtermijn + minimale looptijd) en **Verwijderen**
- Overeenkomst: periode, lesoptie en docent/tijdslot later wijzigen; periode synct met Stripe
- Overeenkomstenoverzicht: kolom **Betaling** toegevoegd
- Leerling-dashboard: **Openstaande betalingen** met directe betaallink
- **Mijn profiel** verplaatst naar **Mijn account** (gegevens en adres)
- Overal **lestype** i.p.v. lessoort
- Docent: **Lestypen** en **Beschikbaarheid** onder Beheer in de zijbalk
- Lesoptieprijzen volgen leeftijdstarief (jeugd/volwassen)
- Machtigingen **In afwachting**: overeenkomst sneller inzien via dialoog
- Lesgeld berekend op lesweken in het schooljaar

## 1.7.2 — 2026-12-08

- **Aanmelding**/**Proefles**: tabs, verbeterde UI
- **Docenten**: tab **Beschikbaarheid** i.p.v. apart menu
- Changelog voor alle staff

## 1.7.1 — 2026-12-07

- Docent: menu **Proeflessen** met eigen ingedeelde proeflessen; alleen als gegeven markeren (geen inplannen, annuleren of afwijzen)
- Proeflesdetail toont **Locatie**
- Geannuleerde proefles: oud-docent ziet geen aanmeldgegevens meer

## 1.7.0 — 2026-12-07

- **Aanmeldingen** en **Proeflessen** één flow: status van in afwachting tot overeenkomst, met filters en acties in één detailvenster
- Aanmelding overzicht verduidelijkt
- Datum/tijd van een proefles opent de agenda gericht op die afspraak
- Klik op naam/avatar: snelle persoonsweergave (alleen lezen) zonder de pagina te verlaten
- Verwijderen van leerlingen, docenten en gebruikers alleen nog via **Gevarenzone** op de detailpagina
- **Voornaam** en **achternaam** zijn verplicht
- Leerling ziet contactgegevens van de toegewezen docent bij een actieve proefles (en omgekeerd zichtbaar voor de docent)
- Proefles niet meer annuleerbaar nadat die als gegeven is gemarkeerd
- Fix: afspraken verslepen in de agenda werkt weer betrouwbaar

## 1.6.1 — 2026-11-24

- **Geboortedatum** na invullen alleen nog door admin te wijzigen
- Docent: **VOG** alleen nog door admin te wijzigen
- **Betaallink**: ander ontvangeradres alleen door admin
- **Duo-overeenkomst** aanmaken: door staff (niet meer door docent)
- Aanmelding goedkeuren: fout als het e-mailadres al bij een niet-leerling-account hoort

## 1.6.0 — 2026-11-24

- Aanmelden: eerst e-mail bevestigen via link; daarna pas zichtbaar voor de school
- Aanmelden: Cloudflare-controle (“geen robot”) op het overzicht + rate limit op e-mail en IP
- Eigen **Profiel** onder `/profile` (niet meer via Account → Profiel of aparte mijn-profiel-pagina’s)
- Docent: **Beschikbaarheid** als tab op de docentpagina; menu **Mijn beschikbaarheid** weg
- E-mailadres en telefoonnummer zijn direct klikbaar gemaakt (mailen of whatsapp/signal chat openen)

## 1.5.0 — 2026-11-17

- Agenda: filter afspraken op lestype (@Cas)
- Fix: Geen Engelse tekst in mails meer.

## 1.4.0 — 2026-11-13

- Stripe integratie
- Nieuw menu **Lokalen**: lokalen beheren met zichtbaarheid en detailpagina
- **Beschikbaarheid**: lokaal kiezen per tijdblok (naam en kleur in het rooster)
- Fix: Zoekbalken triggeren geen wachtwoordmanager meer

## 1.3.0 — 2026-11-09

- Inloggen met **passkey**; beheer onder Account → **Beveiliging**
- Gebruikersmenu: één knop **Instellingen** (profiel, weergave, beveiliging)

## 1.2.0 — 2026-10-24

- **Tips** in de topbalk: geel lampje bij ongezien tips, klik toont de volgende tip
- Tips voor o.a. snelzoeken, thema, zijbalk, snelle filters en agenda

## 1.1.6 — 2026-10-24

- Zoeken bovenaan: leerlingen, docenten en gebruikers; openen met **/**
- **Gebruikersdetail** met tabbladen Profiel, Adres en Agenda
- **E-mailtemplates** verplaatst naar Instellingen
- E-mailtemplates: Markdown-editor i.p.v. HTML met live voorbeeld

## 1.1.5 — 2026-10-22

- Nieuw menu **Instellingen**: schooljaar, lesvrije periodes, agenda, tarieven, huisstijl, proeflessen en overeenkomsten
- Scherm **Tijdelijk niet beschikbaar** bij onderhoud of storing
- Fix: sorteren op naam in overzichten van leerlingen, docenten en gebruikers

## 1.1.4 — 2026-10-21

- Menu-item **Data-import** verwijderd (Excel-import van historische gegevens)

## 1.1.3 — 2026-10-18

- Agenda: volledig scherm supoprt (knop of toets **F**)
- Agenda: datum kiezen via de titel in de agendakop
- Agenda: scrollt automatisch naar de vroegste afspraak
- Agenda: pijltjestoetsen voor snel wisselen tussen weken
- Agenda: huidige view deelbaar via url
- Data-tabel: kruisje en Esc toets wissen de zoektermen
- Import: lestijden van overeenkomsten in Nederlandse tijd

## 1.1.2 — 2026-10-16

- Tabbladen op leerling- en docentdetail deelbaar via de URL
- **Adres**-tab bij leerlingen en docenten (land met zoeken en vlag)
- Agenda: lessen op hetzelfde tijdstip samengevoegd tot één afspraak
- Gebruikerskiezer zoekt over alle gebruikers (niet alleen leerlingen)
- Zoeken in facturen, mandaten en incassobatches
- Groepsafspraken bij import als één agenda-afspraak

## 1.1.1 — 2026-10-06

- Leerlingdetail met tabbladen
- Namen en contactgegevens automatisch opgeschoond
- Meerdere UI verbeteringen

## 1.1.0 — 2026-09-29

- Nieuwe **Mplifi**-huisstijl: logo, favicon en gouden merkkleur
- Overzichtspagina's met vaste kop, korte toelichting

## 1.0.1 — 2026-09-15

- Dashboard voor **docenten** en **leerlingen**
- Verschillende kleine UI aanpassingen

## 1.0.0 — 2026-09-15

- Eerste live versie voor gebruikers

## 0.8.0 — 2026-07-25

- Versienummer zichtbaar in het gebruikersmenu; klik opent dit changelog

## 0.7.0 — 2026-07-02

- Legacy-import voor bestaande leerling- en lesgegevens
- Accountpagina en heringericht instellingenmenu
- VOG-verloopdatum bijhouden
- Nieuwsectie op het dashboard
- Boekhoudingsrapport en verbeterde rapportagelabels

## 0.6.0 — 2026-06-22

- Factuurgeneratie met bijbehorende instellingen
- SEPA-incasso: batches, mandaten en geautomatiseerde verwerking
- Submenu **Financiën** (facturatie en gerelateerde flows)
- Overeenkomsten per e-mail versturen
- Betaalmethode bevestigen in de wizard; opslag voor factuurbijlagen

## 0.5.0 — 2026-06-08

- Lesvrije periodes plannen en zichtbaar in de agenda
- Proeflessen: aanvraag, planning en status
- Duo-lessen (flow, badges in de agenda, correcte totalen)
- Abonnementsoverzicht, prijzen per lesfase en midjaar-prijsaanpassing
- Vakantieverschuiving van lessen

## 0.4.0 — 2026-05-12

- Online betalen en abonnementen via Stripe
- SEPA-incasso (automatische afschrijving) als betaalmethode
- Abonnementen koppelen en beheren vanuit overeenkomsten
- Inloggen via magic link (link per e-mail, geen wachtwoord)
- Incasso-flow van uitnodiging tot afronding

## 0.3.0 — 2026-05-06

- Groepsbeheer en groepsles-wizard
- Aanmeldingen: inbox, koppeling aan leerlingen en zichtbaarheid in het portal
- Indicatoren en leerlingbadges bij groepslessen
- Profielmenu voor leerlingen; dashboard voor leerlingen aangepast
- Docent- en leerlingfilters op lestype in de wizards

## 0.2.0 — 2026-03-30

- Annuleren van lessen (typen, dialoog en agenda-acties), ook per deelnemer
- Agenda: soepeler slepen/plaatsen, bredere rechten voor admins
- Dashboard met echte cijfers voor admin en staf
- Beschikbaarheidsslots bewerken

## 0.1.0 — 2026-03-20

- Inloggen en gebruikersbeheer (rollen)
- Overzichten voor gebruikers, docenten en leerlingen (paginering en sortering)
- Lestypen met opties (duur, frequentie, prijs)
- Lesovereenkomsten
- Agenda voor docenten (afspraken, leerlinginfo)
- Projecten (eerste versie)
- Rapportages (eerste versie)
