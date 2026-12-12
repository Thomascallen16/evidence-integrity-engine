# EIE Weekly Intelligence-Source Research Report

**Research date:** December 11, 2026  
**Prepared for:** Evidence Integrity Engine (EIE)  
**Scope:** Government and court sources, legislation/regulation, cybersecurity advisories and vulnerability disclosures, and reputable news.  
**Change boundary:** Research and documentation only. No repository code, accounts, subscriptions, or paid services changed.

> **Evidence note:** This is a research report, not a claim that every endpoint was live-probed from the EIE runtime. Where endpoint health or current access behavior was not directly established, it is explicitly marked unknown. A feed notification is a discovery signal, never verification.

## Executive assessment

The strongest candidates for EIE expansion are Congress.gov API, Regulations.gov API, SEC EDGAR APIs, PACER RSS, and Missouri Case.net. CVE List V5 was identified as a useful structured vulnerability source. The research snapshot reported a December 11, 2026 release with 447 changed records (158 new and 289 updated). These are repository change counts, not independently verified vulnerabilities or incidents.

## 1. Cybersecurity and vulnerability sources

### CISA Known Exploited Vulnerabilities (KEV)
- Catalog: https://www.cisa.gov/known-exploited-vulnerabilities-catalog
- JSON: https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json
- Alerts RSS: https://www.cisa.gov/cybersecurity-advisories/alerts.xml
- Advisories: https://www.cisa.gov/cybersecurity-advisories
- All advisories RSS: https://www.cisa.gov/cybersecurity-advisories/all.xml
- **Authority/status:** U.S. government primary catalog and advisories.
- **Access/cadence:** Public JSON and RSS; event-driven. Hourly polling is a reasonable initial monitoring interval, not a publisher SLA.
- **Limitations:** KEV inclusion reflects CISA's catalog determination of known exploitation; it does not prove a particular system is vulnerable or compromised. RSS only signals possible changes.
- **Feasibility:** High for JSON. Preserve full response, retrieval timestamp, HTTP metadata, and SHA-256; retrieve canonical advisories after discovery.
- **Unknown:** Live endpoint health and completeness of the EIE archive were not tested in this run.

### CVE List V5
- Repository: https://github.com/CVEProject/cvelistV5
- Releases: https://github.com/CVEProject/cvelistV5/releases
- **Authority/status:** CVE Program structured record repository; primary for its own record contents and publication history, not independent proof of every underlying claim.
- **Access/cadence:** Git, JSON records, release/Atom notifications; changes may occur multiple times daily.
- **Reported update:** December 11, 2026 release entry reported 447 changed records: 158 new and 289 updated.
- **Limitations:** Records can be revised, disputed, rejected, or incomplete. A CVE identifier does not establish exploitation or impact on a particular asset.
- **Feasibility:** High. Preserve repository URL, commit SHA, release/tag, record ID, original JSON bytes, retrieval timestamp, and hash.

## 2. Legislation and regulatory sources

| Source | Authority and record type | Access / cadence | Constraints and limitations | Feasibility |
|---|---|---|---|---|
| Congress.gov API — https://api.congress.gov/ | Primary congressional bills, actions, amendments, summaries, texts, public laws | JSON API; legislative-event driven | API key required; preserve Congress/session and bill identifiers | High |
| GovInfo feeds — https://www.govinfo.gov/feeds | Official U.S. government publications | RSS, bulk XML, APIs; custom search feeds described as hourly | Feed is discovery; preserve actual document and metadata | High |
| Regulations.gov API — https://open.gsa.gov/api/regulationsgov/ | Agency regulatory documents, dockets, public comments | JSON API; docket/document activity | API key; attachments may require separate retrieval; comments are submissions, not facts | High |
| FederalRegister.gov API — https://www.federalregister.gov/developers/documentation/api/v1 | Structured Federal Register publication data | JSON/CSV API | Its XML rendition is not the official legal edition; verify legal publication against GovInfo | High |

A bill introduction, proposed rule, public comment, final rule, and enacted public law are different event types. Do not normalize them into one generic “law” event. GovInfo feed documentation describes feeds generally including the 100 most recent documents and custom search feeds that update hourly; confirm each feed's scope and retention before relying on it for completeness.

## 3. Financial and corporate records

### SEC EDGAR
- Documentation: https://www.sec.gov/edgar/sec-api-documentation
- Submissions: `https://data.sec.gov/submissions/CIK##########.json`
- Company facts: `https://data.sec.gov/api/xbrl/companyfacts/CIK##########.json`
- **Authority/status:** Official SEC filing repository; primary for what was filed and when.
- **Access/cadence:** Public JSON, no API key; submissions data updated throughout the day as filings are disseminated; bulk JSON republished nightly (per SEC documentation).
- **Limitations:** XBRL facts require filing context; custom taxonomies and differing reporting periods complicate comparisons. A filing is a registrant submission, not automatic validation of its statements.
- **Feasibility:** High. Respect SEC fair-access guidance; preserve CIK, accession number, form, filing date, source URL, raw bytes, and hash.

## 4. Court records

### PACER / federal courts
- RSS case-alert guidance: https://pacer.uscourts.gov/help/faqs/how-can-i-receive-case-alerts-using-rss-feed
- **Authority/status:** Official federal court docket system.
- **Access/cadence:** Some courts provide RSS case alerts; linked docket reports and documents require PACER access.
- **Constraints:** Document access may incur fees; sealed records are unavailable. PACER displayed scheduled maintenance for December 13, 2026 in the research snapshot.
- **Limitations:** RSS event does not replace the docket entry or filed document.
- **Feasibility:** Moderate for discovery; conditional for document acquisition and cost controls.

### Missouri Case.net
- Portal: https://www.courts.mo.gov/casenet
- **Authority/status:** Official Missouri judiciary case-management portal.
- **Access/cadence:** Interactive public search; Track This Case email/text notifications are event-driven.
- **Constraints:** No public API or supported automated ingestion endpoint was confirmed in this research. Missouri guidance warns notifications are not official court notices.
- **Limitations:** Notifications are leads; check actual docket. 
- **Feasibility:** Human-assisted discovery is practical; automated access unknown. Do not bypass access controls or assume scraping is authorized.

## 5. Reputable news sources

### Reuters
- Main site: https://www.reuters.com/
- Terms: https://www.reutersconnect.com/general-terms
- **Authority/status:** Established secondary reporting; not primary evidence for underlying events.
- **Access/cadence:** Continuous publication; commercial platform and licensing arrangements.
- **Constraints:** Automated collection, archiving, reuse, and redistribution may be restricted by terms and licensing.
- **Limitations:** Treat reporting as a claim or lead; corroborate against primary records.
- **Feasibility:** Store permitted metadata and references. Do not scrape or archive full article bodies without appropriate rights.

## 6. Changes, stale feeds, and integration risks

| Item | Finding | EIE consequence |
|---|---|---|
| CVE List V5 | December 11 release identified; reported record-change counts | Preserve release/tag, commit, record IDs, raw JSON |
| Congress.gov | Useful primary legislative API | Add candidate source; account for API key |
| Regulations.gov | Useful docket/document API | Keep public comments distinct from agency findings |
| SEC EDGAR | Useful official filing APIs | Preserve accession numbers and filing context |
| PACER | RSS discovery exists in some courts | Separate alert discovery from paid document retrieval |
| Missouri Case.net | Public portal and notifications | Do not assume API or treat notifications as official |
| CISA KEV/advisory feeds | Useful official sources; live EIE probe not performed | Mark health unknown until actual probe |
| Reuters | Licensing and reuse constraints | Metadata-only discovery unless rights permit more |

**Broken/stale-feed conclusion:** No candidate feed was conclusively proven broken in this snapshot. No claim is made that every endpoint is currently healthy. Probe from the EIE runtime before marking operational health verified.

## 7. Recommended next small implementation step

Implement and test a narrow separation between **discovery** and **acquisition**. Do not add agent-based classification yet.

```typescript
type DiscoveryEvent = {
  discovery_id: string;
  source_id: string;
  discovery_url: string;
  discovered_at: string;
  upstream_item_id: string | null;
  upstream_published_at: string | null;
  item_url: string | null;
  raw_event_sha256: string;
};

type AcquisitionRecord = {
  acquisition_id: string;
  source_id: string;
  discovery_id: string | null;
  requested_url: string;
  final_url: string;
  retrieved_at: string;
  http_status: number;
  content_type: string | null;
  body_sha256: string;
  preserved_body_path: string;
  capture_representation: string;
};
```

A discovery event says only that a source may have changed. An acquisition record says what EIE actually retrieved and preserved. Later verification must independently assess what the preserved source supports. One discovery event may lead to multiple acquired documents, and one document may be discovered through multiple feeds. Preserve those relationships rather than deduplicating away provenance.

## 8. Evidence classification and run disposition

- **FACT — VERIFIED WITHIN THE RESEARCH SNAPSHOT:** Official documentation and the cited repository/publication records were inspected for the source descriptions and access models summarized above.
- **PUBLISHER ASSERTION / CLAIM:** CVE descriptions, KEV inclusion, agency submissions, public comments, SEC filings, court-notification messages, and news reporting may contain claims requiring further examination.
- **INFERENCE:** Congress.gov, Regulations.gov, SEC EDGAR, and PACER would broaden EIE coverage using documented access paths, subject to keys, fees, terms, and retrieval limits.
- **UNKNOWN:** Live CISA feed health; whether the December 11 CVE release has been captured by EIE; actual EIE runtime probe results; automated Case.net access feasibility; completeness of any local archive.
- **NOT DONE:** No repository code changed; no account created; no subscription started; no paid service used.

**Bottom line:** The next improvement is not more feeds or more agents. It is proving that every discovery event can be linked to a preserved original publication, with a verifiable hash and an honest record of anything that could not be retrieved.
