#!/usr/bin/env python3
"""Builds the GTA 6 PC tracker page (/games/gta-6-pc-tracker/). Facts checked 1 January 2027."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from layout import page, write_page, faq_html, faq_ld, related, esc, canonical  # noqa: E402

PATH = "/games/gta-6-pc-tracker/"
UPDATED = "2027-01-01"
UPDATED_LABEL = "1 January 2027"

TITLE = "When Is GTA 6 Coming to PC? PC Release Tracker, Specs and News | Plibli"
DESC = ("GTA 6 PC tracker: no official PC date yet. Status of the PC version and the online mode, "
        "reported windows labelled as reports, estimated PC system requirements, a dated news timeline and FAQ.")
KEYWORDS = ("gta 6 pc, when is gta 6 coming to pc, gta 6 pc release date, gta 6 pc tracker, gta 6 pc system requirements, "
            "gta 6 online release date, gta vi pc")

SRC = {
    "rockstar": ("Rockstar Games: Grand Theft Auto VI", "https://www.rockstargames.com/VI"),
    "ign_pc": ("IGN: GTA 6 PC release date, everything we know (4 Dec 2026)", "https://www.ign.com/articles/gta-6-pc-release-date"),
    "verge": ("The Verge: holding out for the PC version? (26 Dec 2026)", "https://www.theverge.com/games/1061666/enjoying-gta-vi-or-still-holding-out-for-the-pc-version"),
    "beebom": ("Beebom: GTA 6 PC version within Q1 2027, report (13 Oct 2026)", "https://beebom.com/gta-6-pc-reportedly-releasing-in-q1-2027/"),
    "dt": ("Digital Trends: GTA 6 could be coming to PC in early 2027", "https://www.digitaltrends.com/gaming/gta-6-could-be-coming-to-pc-in-early-2027/"),
    "technosports": ("TechnoSports: GTA 6 PC, what is confirmed vs rumoured (29 Dec 2026)", "https://technosports.co.in/gta-6-pc-release-date-what-we-know/"),
    "gta6info_pc": ("GTA6Info: what Take-Two and Rockstar have said about PC (26 Dec 2026)", "https://gta6info.com/pages/gta-6-pc-version-what-take-two-and-rockstar-have-said.html"),
    "talkesport": ("TalkEsport: Take-Two notices point to a commercial PC release", "https://www.talkesport.com/gta-6/gta-6-pc-take-two-dmca-commercial-release/"),
    "dexerto_online": ("Dexerto: GTA 6 Online reportedly not before summer 2027 (9 Dec 2026)", "https://www.dexerto.com/gta/gta-6-online-reportedly-still-in-development-and-wont-arrive-until-at-least-summer-2027-3435476/"),
    "forbes_online": ("Forbes: GTA 6 online mode might not arrive until summer 2027 (15 Dec 2026)", "https://www.forbes.com/sites/brianmazique/2026/12/15/gta-5-got-gta-online-two-weeks-after-launch-sources-say-gta-6s-online-mode-might-not-arrive-until-summer-2027/"),
    "gibiz": ("GamesIndustry.biz: GTA 6 wins Game of the Year at The Game Awards 2026", "https://www.gamesindustry.biz/gta-6-wins-eight-of-nine-nominations-at-the-game-awards-2026-including-goty"),
    "eurogamer_tga": ("Eurogamer: GTA 6 is the big winner of The Game Awards 2026", "https://www.eurogamer.net/the-game-awards-2026-gta-6-award-winners"),
    "techguide": ("TechGuideHQ: GTA 6 PC official status, Steam and system requirements", "https://techguidehq.com/gta-6-pc/"),
    "buffwire": ("Buffwire: GTA 6 PC system requirements estimate (17 Nov 2026)", "https://buffwire.com/hardware/gta-6-pc-system-requirements/"),
    "gtabites": ("GTA Bites: predicted GTA 6 PC system requirements", "https://www.gtabites.com/system-requirements"),
}


def src(*keys):
    return " ".join(f'<a href="{SRC[k][1]}" rel="nofollow noopener" target="_blank">{esc(SRC[k][0].split(":")[0])}</a>' for k in keys)


STATUS = [
    ("Console launch", "Out now", "ok", "19 November 2026 on PlayStation 5 and Xbox Series X|S.", src("rockstar", "ign_pc")),
    ("PC version", "Not announced", "wait", "Rockstar's GTA VI page still lists only PlayStation 5 and Xbox Series X|S.", src("rockstar", "verge")),
    ("Reported PC window", "Q1 2027 (rumour)", "rumor", "GamesBeat, 13 October 2026, citing four unnamed sources. Rockstar has not confirmed it.", src("beebom", "dt")),
    ("History-based estimate", "Late 2027 to mid 2028", "est", "IGN's estimate if Rockstar repeats the PC gaps of GTA 5 (about 19 months) or Red Dead Redemption 2 (about a year).", src("ign_pc", "technosports")),
    ("GTA 6 online mode", "Not announced", "wait", "GTA 6 launched as a single-player game. Kotaku's sources (9 December 2026) say summer 2027 at the earliest, possibly later. Rumour.", src("dexerto_online", "forbes_online")),
    ("PC store listing", "None", "wait", "No Grand Theft Auto VI listing on Steam, the Epic Games Store or the Rockstar Games Launcher.", src("techguide", "technosports")),
    ("Official PC specs", "None published", "wait", "Every GTA 6 PC spec chart online is an estimate.", src("techguide", "buffwire")),
]

TIMELINE = [
    ("2026-05-04", "4 May 2026", "Take-Two CEO Strauss Zelnick tells Bloomberg that Rockstar \"always starts on console\".", "Statement", ["gta6info_pc", "ign_pc"]),
    ("2026-10-13", "13 Oct 2026", "GamesBeat reports, citing four unnamed industry sources, that Rockstar plans the PC version for the first quarter of 2027. Rockstar does not comment. This is a report, not an announcement.", "Rumour", ["beebom", "dt"]),
    ("2026-11-19", "19 Nov 2026", "Grand Theft Auto VI launches worldwide on PlayStation 5 and Xbox Series X|S.", "Confirmed", ["rockstar", "ign_pc"]),
    ("2026-11-24", "24 Nov 2026", "Take-Two starts filing takedown notices against unofficial projects that try to run leaked console builds on PC.", "Confirmed", ["gta6info_pc", "technosports"]),
    ("2026-12-01", "1-3 Dec 2026", "Take-Two's GitHub takedown notices describe unofficial PC builds made \"prior to Take-Two's commercial release\". Legal wording, not a PC announcement or a date.", "Hint", ["talkesport", "gta6info_pc"]),
    ("2026-12-09", "9 Dec 2026", "Kotaku reports, citing multiple sources, that the GTA 6 online mode is still in development and unlikely before summer 2027, possibly later.", "Rumour", ["dexerto_online", "forbes_online"]),
    ("2026-12-10", "10 Dec 2026", "GTA 6 wins Game of the Year at The Game Awards 2026, plus seven more awards.", "Confirmed", ["gibiz", "eurogamer_tga"]),
    ("2026-12-26", "26 Dec 2026", "The Verge notes that no PC launch date has been announced.", "No change", ["verge", "gta6info_pc"]),
    ("2026-12-29", "29 Dec 2026", "Still no official PC version, no PC store listing and no official PC specs.", "No change", ["technosports", "verge"]),
]

SPECS = [
    ("Operating system", "Windows 10/11 64-bit", "Windows 11 64-bit"),
    ("Processor", "6 cores, e.g. Core i5-8400 / Ryzen 5 1600 to Ryzen 5 3600 / Core i5-10400", "8 cores preferred, e.g. Core i5-12400F / Ryzen 5 5600X"),
    ("Graphics card", "GTX 1660 / RX 5500 XT to RTX 2060 / RX 6600 (6 GB)", "RTX 3060 Ti / RX 6700 XT or better (8-12 GB)"),
    ("Memory (RAM)", "16 GB", "16-32 GB"),
    ("Storage", "SSD, about 210-250 GB", "NVMe SSD, about 250 GB free"),
]

FAQS = [
    ("When is GTA 6 coming to PC?",
     "There is no official PC release date. Rockstar has not announced a PC version at all. The most specific report is from GamesBeat (13 October 2026), which cited unnamed sources for the first quarter of 2027. That is a rumour until Rockstar confirms it."),
    ("Is GTA 6 on PC right now?",
     "No. Grand Theft Auto VI is out on PlayStation 5 and Xbox Series X|S only. PC builds made from leaked console files are unofficial and unauthorised, and Take-Two has been removing them."),
    ("Will GTA 6 come to PC at all?",
     "Rockstar has not confirmed it, but it looks likely. Take-Two's CEO has said virtually all of the company's hit titles end up on all platforms over time, and Take-Two's takedown notices mention its own \"commercial release\" of a PC build. Neither is an announcement."),
    ("When does GTA 6 Online come out?",
     "Rockstar has not announced the online mode. Kotaku reported on 9 December 2026, citing sources, that it is unlikely before summer 2027 and could slip later. Treat that as a rumour."),
    ("What are the GTA 6 PC system requirements?",
     "Rockstar has not published any. Estimates from hardware sites suggest roughly a 6-core processor, 16 GB of RAM, a graphics card with 6 GB or more, and an SSD with about 210-250 GB. These are estimates, not official specs."),
    ("Is GTA 6 on Steam?",
     "No. There is no Grand Theft Auto VI listing on Steam, and Rockstar has not named a PC store or launcher. Any \"GTA 6 PC key\" sold today cannot be a genuine PC copy."),
    ("How long did earlier Rockstar games take to reach PC?",
     "GTA 5 reached PC about 19 months after its console launch, and Red Dead Redemption 2 about a year later. IGN notes that a similar gap would put GTA 6 on PC in late 2027 or the first half of 2028."),
]


def status_cards():
    out = []
    for label, value, kind, note, sources in STATUS:
        out.append(f'<li class="gta-card gta-{kind}"><span class="gta-label">{esc(label)}</span><strong>{esc(value)}</strong><span class="gta-note">{esc(note)}</span><span class="gta-src">Sources: {sources}</span></li>')
    return '<ul class="gta-status">' + "".join(out) + "</ul>"


def timeline():
    rows = []
    for iso, label, text, tag, keys in TIMELINE:
        rows.append(f'<li><time datetime="{iso}">{esc(label)}</time><span class="gta-tag gta-tag-{tag.split()[0].lower()}">{esc(tag)}</span><p>{esc(text)}</p><p class="gta-src">Sources: {src(*keys)}</p></li>')
    return '<ol class="gta-timeline">' + "".join(rows) + "</ol>"


def specs_table():
    rows = "".join(f"<tr><th scope=\"row\">{esc(a)}</th><td>{esc(b)}</td><td>{esc(c)}</td></tr>" for a, b, c in SPECS)
    return ('<div class="table-wrap"><table class="gta-specs"><thead><tr><th>Part</th><th>Estimated minimum</th><th>Estimated recommended</th></tr></thead><tbody>'
            + rows + "</tbody></table></div>")


def checker():
    return """<div class="gta-check" id="pc-check">
  <h3>Quick PC check (against the estimates)</h3>
  <p>Pick what your PC has. The result compares it with the unofficial estimates above, not with official specs.</p>
  <div class="gta-fields">
    <label>Processor cores <select id="gta-cpu"><option value="0">4 or fewer</option><option value="1" selected>6</option><option value="2">8 or more</option></select></label>
    <label>RAM <select id="gta-ram"><option value="0">8 GB or less</option><option value="1" selected>16 GB</option><option value="2">32 GB or more</option></select></label>
    <label>Graphics card memory <select id="gta-vram"><option value="0">4 GB or less</option><option value="1" selected>6 GB</option><option value="2">8 GB or more</option></select></label>
    <label>Storage <select id="gta-ssd"><option value="0">Hard drive, or under 250 GB available</option><option value="1" selected>SSD with 250 GB+ available</option></select></label>
  </div>
  <p class="gta-result" id="gta-result" aria-live="polite"></p>
</div>"""


CHECK_JS = """<script>
(function () {
  var ids = ["gta-cpu", "gta-ram", "gta-vram", "gta-ssd"];
  var out = document.getElementById("gta-result");
  if (!out) return;
  function run() {
    var v = ids.map(function (id) { return Number(document.getElementById(id).value); });
    var weak = [];
    if (v[0] === 0) weak.push("processor cores");
    if (v[1] === 0) weak.push("RAM");
    if (v[2] === 0) weak.push("graphics memory");
    if (v[3] === 0) weak.push("storage");
    var msg;
    if (weak.length) msg = "Below the estimated minimum for: " + weak.join(", ") + ". An upgrade there would help most.";
    else if (v[0] === 2 && v[2] === 2) msg = "Meets or beats the estimated recommended specs. Good shape for the PC version, whenever it is announced.";
    else msg = "Around the estimated minimum. Playable at modest settings is the likely outcome, but official specs may differ.";
    out.textContent = msg + " (Estimate only: Rockstar has not published PC requirements.)";
  }
  ids.forEach(function (id) { document.getElementById(id).addEventListener("change", run); });
  run();
})();
</script>"""

STYLE = """<style>
.gta-status { list-style: none; padding: 0; margin: 0.8rem 0 0; display: grid; gap: 0.8rem; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); }
.gta-card { display: grid; gap: 0.3rem; padding: 0.9rem 1rem; border-radius: 1rem; border: 1px solid #39405a; background: rgba(12, 16, 34, 0.88); border-top: 4px solid #6ee7ff; }
.gta-card.gta-ok { border-top-color: #5ee39a; }
.gta-card.gta-rumor { border-top-color: #ffd15a; }
.gta-card.gta-est { border-top-color: #c39bff; }
.gta-card.gta-wait { border-top-color: #ff7ab8; }
.gta-label { color: var(--muted); font-size: 0.78rem; letter-spacing: 0.06em; text-transform: uppercase; font-weight: 700; }
.gta-card strong { font-family: var(--display); font-size: 1.35rem; letter-spacing: -0.02em; }
.gta-note { color: #c5d2f4; font-size: 0.95rem; }
.gta-src { font-size: 0.82rem; color: var(--muted); }
.gta-src a { margin-right: 0.5rem; }
.gta-updated { display: inline-block; padding: 0.25rem 0.7rem; border-radius: 999px; background: rgba(110, 231, 255, 0.12); border: 1px solid rgba(110, 231, 255, 0.35); font-weight: 700; }
.gta-timeline { list-style: none; padding: 0; margin: 0.8rem 0 0; border-left: 2px solid #39405a; }
.gta-timeline li { position: relative; padding: 0 0 1.1rem 1.2rem; }
.gta-timeline li::before { content: ""; position: absolute; left: -7px; top: 0.35rem; width: 12px; height: 12px; border-radius: 50%; background: #6ee7ff; }
.gta-timeline time { font-weight: 800; margin-right: 0.5rem; }
.gta-timeline p { margin: 0.3rem 0 0; }
.gta-tag { font-size: 0.75rem; font-weight: 800; padding: 0.1rem 0.5rem; border-radius: 999px; background: #1b2036; border: 1px solid #39405a; }
.gta-tag-rumour { color: #ffd98a; }
.gta-tag-confirmed { color: #8ff0b8; }
.gta-specs th, .gta-specs td { text-align: left !important; white-space: normal; }
.gta-fields { display: grid; gap: 0.6rem; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); margin: 0.6rem 0; }
.gta-fields label { display: grid; gap: 0.25rem; font-weight: 700; }
.gta-fields select { font: inherit; padding: 0.5rem; border-radius: 0.6rem; background: #151829; color: inherit; border: 1px solid #39405a; }
.gta-check { padding: 1rem; border-radius: 1rem; border: 1px solid #39405a; background: rgba(12, 16, 34, 0.6); margin-top: 1rem; }
.gta-result { margin: 0.4rem 0 0; padding: 0.75rem 0.9rem; border-radius: 0.8rem; background: rgba(255, 209, 90, 0.08); border: 1px solid rgba(255, 209, 90, 0.28); font-weight: 700; }
.gta-warn { padding: 0.75rem 0.9rem; border-radius: 0.8rem; background: rgba(255, 122, 184, 0.08); border: 1px solid rgba(255, 122, 184, 0.3); }
</style>"""

main = f"""<section>
  <div class="gr-hero">
    <p class="gr-kicker">PC release tracker</p>
    <h1>When is GTA 6 coming to PC?</h1>
    <p class="gr-lead">Grand Theft Auto VI launched on 19 November 2026 for PlayStation 5 and Xbox Series X|S. Rockstar has not announced a PC version or a PC date. This tracker separates what is confirmed from what is only reported.</p>
    <p><span class="gta-updated">Last updated: {UPDATED_LABEL}</span></p>
  </div>
</section>

<section aria-labelledby="gta-status-h">
  <h2 id="gta-status-h">Current status</h2>
  {status_cards()}
</section>

<section aria-labelledby="gta-specs-h">
  <h2 id="gta-specs-h">Expected PC system requirements (estimates)</h2>
  <p class="gta-warn"><strong>Unofficial estimates.</strong> Rockstar has not published PC system requirements for GTA 6. The ranges below combine estimates published by hardware sites, which do not fully agree with each other. Sources: {src("buffwire", "gtabites", "techguide")}.</p>
  {specs_table()}
  <p>On consoles, GTA 6 needs up to about 212 GB of storage, which is why PC estimates plan for roughly 210-250 GB on an SSD. A city full of traffic leans on the processor, so 6 cores is the usual estimated floor and 8 cores the comfortable choice.</p>
  {checker()}
</section>

<section aria-labelledby="gta-time-h">
  <h2 id="gta-time-h">News timeline</h2>
  {timeline()}
</section>

{faq_html(FAQS, "GTA 6 PC FAQ")}

<section aria-labelledby="gta-sources-h">
  <h2 id="gta-sources-h">Sources</h2>
  <ul class="sources">{"".join(f'<li><a href="{u}" rel="nofollow noopener" target="_blank">{esc(t)}</a></li>' for t, u in SRC.values())}</ul>
  <p>Plibli is not affiliated with Rockstar Games or Take-Two Interactive. Grand Theft Auto is a trademark of its owner.</p>
</section>

{related([
  ("/games/games/gta-6/", "Grand Theft Auto VI release date"),
  ("/games/platforms/pc/", "PC release schedule"),
  ("/games/game-awards-2026/", "The Game Awards 2026 winners"),
  ("/games/path-of-exile-2-release-time/", "Path of Exile 2 1.0 release time"),
  ("/games/links/", "Plibli links"),
], "Related pages")}
"""

canon = canonical(PATH)
ld = [
    {
        "@type": "WebApplication",
        "@id": canon + "#tracker",
        "name": "GTA 6 PC release tracker",
        "url": canon,
        "applicationCategory": "UtilitiesApplication",
        "operatingSystem": "Any",
        "description": DESC,
        "dateModified": UPDATED,
        "publisher": {"@type": "Organization", "name": "Plibli", "url": "https://plibli.com/"},
        "about": {"@type": "VideoGame", "name": "Grand Theft Auto VI", "alternateName": ["GTA 6", "GTA VI"], "gamePlatform": ["PlayStation 5", "Xbox Series X|S"], "publisher": {"@type": "Organization", "name": "Rockstar Games"}, "datePublished": "2026-11-19"},
    },
    faq_ld(FAQS, PATH),
]

html = page(
    path=PATH,
    title=TITLE,
    description=DESC,
    keywords=KEYWORDS,
    main=main,
    ld=ld,
    scripts=[CHECK_JS],
    crumb_items=[("PC", "/games/platforms/pc/"), ("GTA 6 PC tracker", PATH)],
    footer_note=f"GTA 6 PC tracker last updated {UPDATED_LABEL}.",
)
html = html.replace('<link rel="stylesheet" href="/games/growth/growth.css">', '<link rel="stylesheet" href="/games/growth/growth.css">\n' + STYLE, 1)
html = html.replace('"dateModified": "2027-01-01"', f'"dateModified": "{UPDATED}"')
print(write_page(PATH, html))
