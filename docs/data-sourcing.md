# Where to get every pilot input

Research note for the San Fernando, Pampanga pilot. Everything below was checked against
live sources; links and phone numbers were verified, not guessed.

Status legend:

- **Public** — downloadable now, no account, no request.
- **Request** — exists but must be asked for, usually by letter, email, or FOI.
- **Optional** — only needed for the nicer version of a feature.

| Input | Status | Where |
|---|---|---|
| BPLO business registry | **Public** (partial) + **Request** (tax fields) | `cityofsanfernando.gov.ph/registered-businesses` |
| Barangay boundaries | **Public** (indicative) + **Request** (official) | HDX, Georisk, CPDCO |
| Zoning map / CLUP | **Request** | CPDCO, FOI |
| Ordinance 2017-033 tax schedule | **Public** | City website PDF |
| Map imagery keys | **Optional** | Mapbox, Google Cloud |
| Accounts | **Request** | City HR / BLPD |

---

## 1. BPLO business registry

**It is already published.** The city posts its business masterlist as a PDF:

- Landing page: <https://cityofsanfernando.gov.ph/registered-businesses>
- Current file (as of 27 February 2026, 185 pages, 5.9 MB):
  <https://cityofsanfernando.gov.ph/wp-content/uploads/2026/03/BUSINESS-MASTERLIST-AS-OF-FEBRUARY-27-2026-1.pdf>

Columns: `BUSINESS NAME`, `BUSINESS PHONE`, `BUSINESS ADDRESS`, `BARANGAY`, `BUSINESS LINE`.
That is enough to replace the synthetic permit set and to test the importer against real
header names and real address strings.

What it does **not** contain: TIN, declared gross sales, capital, assessed tax, coordinates.
Those live in the e-BPLS database and the Treasury's assessment records.

For the tax-bearing fields:

1. **Business License and Permit Division (BLPD)** — owns e-BPLS and the Records Management
   and Information Section that generates reports from it.
   - Email: `blpd@cityofsanfernando.gov.ph`, `blpd.cadmino@cityofsanfernando.gov.ph`
   - Phone: (045) 649-8540 local 162 or 167
   - Office hours: 8am–7pm, Mon–Thu
2. **City Treasurer's Office (CTO)** — its Examination and Review Section examines books of
   accounts and computes the correct tax. Ask here for assessed vs. declared figures.
   - Trunkline (045) 649-8540; CTO local 125 / direct 961-2138, 961-5313
   - Email listed on the city site: `treasury.sanfernando@gmail.com`
3. **FOI** — file at <https://foi.gov.ph> if the offices do not respond. Note that
   taxpayer-level records are personal data under the Data Privacy Act; expect the city to
   release aggregated or anonymized data, or to require a data-sharing agreement rather than
   open publication. The city's privacy manual is public:
   <https://cityofsanfernando.gov.ph/wp-content/uploads/2024/07/DPCC-DATA-PRVACY-MANUAL.pdf>

**Ask for:** a CSV/XLSX export with the same columns as the masterlist plus
`tin`, `gross_sales`, `capital`, `business_code`, `permit_status`, `latitude`, `longitude`
if present. If coordinates are not in the system, ask for the address only — our pipeline
geocodes.

**Practical fallback:** ship the public masterlist through the importer, and treat turnover
as estimated via the ordinance's Presumptive Income Level (see §4). That is defensible and
needs no restricted data.

## 2. Barangay boundaries

The city has **35 barangays** (PSGC `0305416000`), 6,774 ha. Our synthetic 35-cell grid
already matches that count and uses the real names.

Sources, best first:

1. **OCHA / HDX COD-AB Philippines** — admin level 4 is the barangay. SHP, GeoJSON, and
   Geodatabase, CC BY-IGO. <https://data.humdata.org/dataset/cod-ab-phl>
   Filter to Pampanga, then to the San Fernando PSGC prefix `0305416`.
2. **Georisk PH ArcGIS REST** — PSA barangay boundaries, queryable directly as GeoJSON:
   <https://portal.georisk.gov.ph/arcgis/rest/services/PSA/Barangay/MapServer>
   `.../MapServer/4/query?where=...&f=geojson`
3. **PSA PSGC** — official names and codes, no geometry:
   <https://psa.gov.ph/classification/psgc/barangays/0305416000>
4. **City Planning and Development Coordinator's Office (CPDCO)** — holds the city's
   authoritative boundary map. Email `cpdco@cityofsanfernando.gov.ph`. Ask for a certified
   shapefile or CAD export. This is the version to use once the pilot is approved.
5. **OSM** — usable as a last resort, ODbL attribution required.

The first two are *indicative* boundaries (2016-era PSA), not survey-grade. Label them as
such, exactly as the app already does for synthetic polygons. Do not use them for legal
determinations.

## 3. Zoning map and CLUP

Not published as data. The city is currently updating its CLUP and zoning ordinance
(Palafox Associates consultancy, procured 2024), so the 2016–2026 CLUP is the operative one
and may be superseded.

- **CPDCO**: `cpdco@cityofsanfernando.gov.ph`, city trunkline (045) 649-8540 local 203
- **FOI**: city LGU requests go through <https://foi.gov.ph>. Requests for exactly this
  ("CLUP and Zoning Ordinance of San Fernando, Pampanga") already exist on the portal, so
  the agency has a known handling path.
- Ask for: zoning shapefile/GeoJSON, the zoning ordinance text, and the CLUP land-use map
  (PDF or image is acceptable for a first pass).

Interim: the app's 4 synthetic zones are fine for demo. The zoning layer only affects
context, not the tax math.

## 4. Ordinance 2017-033 business tax schedule

**Public and complete.** 119+ pages, includes the market code:

<https://cityofsanfernando.gov.ph/wp-content/uploads/2023/06/2017-Revised-Revenue-Code-and-Market-Code_Ord.-No.2017-033.pdf>

Also public: schedule of market values,
<https://cityofsanfernando.gov.ph/wp-content/uploads/2023/06/schedule-of-market-values.pdf>

Confirmed rates (Section 51), which differ from the provisional continuous schedule now in
`services/geo/app/tax.py`:

| Category | Basis |
|---|---|
| Retailers, essential commodities | 1.65% up to ₱400k, 0.83% on excess |
| Retailers, all other commodities | 3.30% up to ₱400k, 1.65% on excess |
| Wholesalers / distributors | fixed bracket table, ₱280.50 up to ₱1,331,250 + 0.2625% of excess over ₱500M |
| Manufacturers (non-essential) | bracket table, top bracket ₱40,218.75 + 0.4125% of excess over ₱6.5M |
| Manufacturers of essential commodities | bracket table, top bracket ₱20,109.50 + 0.2063% of excess over ₱6.5M |
| Services / restaurants / lessors | bracket table, top bracket ₱18,975 + 0.6875% of excess over ₱2M |
| Contractors | bracket table, top bracket ₱18,975 + 0.825% of excess over ₱2M |
| Banks and financial institutions | 82.5% of 1% of gross receipts |
| Peddlers | ₱82.50 per peddler per year |
| Newly started business | ₱750 minimum or 0.25% of capital, whichever is higher |

Two provisions matter for the product:

- **Section 52, Presumptive Income Level (PIL).** The Treasurer's Office is *required* to
  publish a stratified schedule of presumptive gross receipts per business classification,
  used precisely to validate declared receipts or to establish taxable receipts when no
  valid data exists. This is the legal basis for the estimated-turnover model. Request the
  current PIL schedule from CTO — it makes estimates defensible instead of heuristic.
- **Section 54, Newly Started Business.** Different rule for first-year businesses; the
  current engine does not model it.

Implemented in this change: the provisional continuous schedule was replaced with the
Section 51 bracket tables, keyed by `tax_category`. A retailer at ₱1M turnover now owes
₱23,100 (₱13,200 + 1.65% of ₱600,000), where the placeholder produced ~₱7,600. The
published masterlist is also importable as registry-only rows (no turnover), guarded by a
checkbox in the staff portal.

## 5. Map imagery keys (optional)

The app already works keyless. If embedded imagery is wanted:

**Mapbox** — <https://account.mapbox.com/auth/signup/>
- Free tier: 50,000 Static Images requests/month, 50,000 map loads/month. No card required
  to start; pay-as-you-go after.
- Static Images then $1.00 per 1,000.
- Put the token in `MAPBOX_TOKEN`. One token covers both the satellite thumbnails and any
  static map snapshots.

**Google Maps Platform** — <https://console.cloud.google.com/>
- The old blanket $200 monthly credit is gone; each SKU now has its own free cap.
- Static Maps: 10,000 free/month, then $2.00 per 1,000.
- Street View Static: 10,000 free/month, then $7.00 per 1,000.
- Maps Embed: unlimited and free — but still needs a key and a billing account.
- Requires a credit card even for the free tier.

**Recommendation:** stay keyless (`MAPBOX_TOKEN` empty, `GOOGLE_MAPS_KEY` empty). The
Google Maps and Street View links already open in a new tab and cost nothing. Add a Mapbox
token only if satellite thumbnails on the case page are judged worth a free account.

## 6. Accounts

Demo accounts are already seeded and are enough for tomorrow's review:

| Role | Email | Password |
|---|---|---|
| BPLO | `bplo@csfp.gov.ph` | `TaxTraceDev!2026` |
| Auditor | `auditor@csfp.gov.ph` | `TaxTraceDev!2026` |
| Executive | `exec@csfp.gov.ph` | `TaxTraceDev!2026` |

For real accounts, ask BLPD for names and official email addresses per role, and ask the
city IT office (CICTO) whether they want SSO/LDAP later. No real city accounts are needed
now.

---

## What this means for the build

Ready to swap in without waiting on anyone:

1. Import the public masterlist and check alias coverage against real headers. **Done** —
   `tools/pdf_masterlist_to_csv.py` converts the PDF, and the portal accepts it in
   registry-only mode.
2. Replace synthetic barangay polygons with HDX/Georisk geometry for `0305416`.
3. Replace the provisional tax schedule with the ordinance tables in §4. **Done** —
   `config/tax-schedule-2017-033.json`.
4. Add `business_category` and the Section 52 PIL lookup to the assessment path. **Partly
   done** — `tax_category` is wired through; the PIL schedule still needs the CTO.

Waiting on the city:

1. Tax-bearing registry fields and the current PIL schedule (CTO/BLPD).
2. Official boundary and zoning files (CPDCO).
3. Real staff accounts (BLPD/CICTO).
4. Deployment target (deferred to tomorrow).

## Sources

- Registered businesses: <https://cityofsanfernando.gov.ph/registered-businesses>
- BLPD: <https://cityofsanfernando.gov.ph/business-license-and-permit-division>
- CPDCO: <https://cityofsanfernando.gov.ph/city-planning-and-development-coordinators-office>
- CTO: <https://cityofsanfernando.gov.ph/city-treasurers-office>
- Ordinance 2017-033: <https://cityofsanfernando.gov.ph/wp-content/uploads/2023/06/2017-Revised-Revenue-Code-and-Market-Code_Ord.-No.2017-033.pdf>
- HDX COD-AB: <https://data.humdata.org/dataset/cod-ab-phl>
- Georisk barangay service: <https://portal.georisk.gov.ph/arcgis/rest/services/PSA/Barangay/MapServer>
- PSA PSGC: <https://psa.gov.ph/classification/psgc/barangays/0305416000>
- e-BPLS: <https://cicto-csfp.com/onlinebusinessapp>
- FOI: <https://foi.gov.ph>
- Mapbox pricing: <https://www.mapbox.com/pricing>
- Google Maps pricing: <https://developers.google.com/maps/billing-and-pricing/pricing>
