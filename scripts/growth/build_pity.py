#!/usr/bin/env python3
"""Builds the Honkai: Star Rail and Zenless Zone Zero pity calculators."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from layout import page, write_page, faq_html, faq_ld, related, esc  # noqa: E402

TOOLS = [
    ("/games/genshin-wish-calculator/", "Genshin wish calculator"),
    ("/games/genshin-pity-calculator/", "Genshin pity calculator"),
    ("/games/genshin-primogem-calculator/", "Genshin Primogem calculator"),
    ("/games/genshin-resin-calculator/", "Genshin resin calculator"),
    ("/games/honkai-star-rail-pity-calculator/", "Honkai: Star Rail pity calculator"),
    ("/games/zenless-zone-zero-pity-calculator/", "ZZZ pity calculator"),
    ("/games/which-genshin-character-are-you/", "Quiz: Which Genshin character are you?"),
    ("/games/guess-the-game/", "Daily puzzle: Guess the game"),
]


def tool_form(game_key, cfg):
    cur = cfg["currency"]
    return f"""<section class="gw">
  <div class="gr-hero">
    <p class="gr-kicker">Unofficial fan tool</p>
    <h1>{esc(cfg["h1"])}</h1>
    <p class="gr-lead">{cfg["lead"]}</p>
  </div>

  <form id="pc-form" class="gr-form" data-game="{game_key}" autocomplete="off">
    <div class="gr-seg" role="radiogroup" aria-label="Banner type">
      <label><input type="radio" name="pc-banner" value="character" checked> {esc(cfg["bannerA"])}</label>
      <label><input type="radio" name="pc-banner" value="weapon"> {esc(cfg["bannerB"])}</label>
    </div>
    <div class="gr-grid">
      <label>{esc(cur)} <input id="pc-currency" type="number" inputmode="numeric" min="0" step="1" value="4800"></label>
      <label><span id="pc-tickets-label">{esc(cfg["ticketLabel"])}</span> <input id="pc-tickets" type="number" inputmode="numeric" min="0" step="1" value="5"></label>
      <label>Pity ({esc(cfg["unit"])} since your last {esc(cfg["top"])}) <input id="pc-pity" type="number" inputmode="numeric" min="0" max="89" step="1" value="40"></label>
    </div>
    <label class="gr-check"><input id="pc-guaranteed" type="checkbox"> <span id="pc-guarantee-label">My next {esc(cfg["top"])} is guaranteed to be the featured one</span></label>
    <div class="gr-grid">
      <label>Days left on the banner (optional) <input id="pc-days" type="number" inputmode="numeric" min="0" step="1" placeholder="e.g. 10"></label>
      <label>{esc(cur)} you expect per day (optional) <input id="pc-daily" type="number" inputmode="numeric" min="0" step="1" placeholder="e.g. 150"></label>
    </div>
    <p class="gr-note">1 {esc(cfg["unitOne"])} = 160 {esc(cur)}. Your inputs stay in this browser and are remembered for your next visit. Nothing is uploaded.</p>
  </form>

  <div class="gr-results" aria-live="polite">
    <div class="gr-stats">
      <div class="gr-stat"><span>{esc(cfg["unit"]).capitalize()} now</span><strong id="pc-pulls-now">0</strong><small id="pc-pulls-break"></small></div>
      <div class="gr-stat" id="pc-end-wrap" hidden><span>{esc(cfg["unit"]).capitalize()} by banner end</span><strong id="pc-pulls-end">0</strong><small>Includes {esc(cur)} you still expect to earn</small></div>
      <div class="gr-stat"><span>To hard pity</span><strong id="pc-to-hard">0</strong><small>{esc(cfg["unit"])} until a {esc(cfg["top"])} is guaranteed</small></div>
      <div class="gr-stat"><span>Worst case for the featured one</span><strong id="pc-worst">0</strong><small id="pc-worst-cost"></small></div>
    </div>
    <div><div class="gr-bar" aria-hidden="true"><i id="pc-bar"></i></div><p class="gr-note" id="pc-bar-label"></p></div>
    <p class="gr-sentence" id="pc-sentence"></p>
    <p class="gr-note" id="pc-missing"></p>
    <div class="table-wrap">
      <table class="gr-table">
        <thead><tr><th>Goal</th><th>Chance now</th><th>Chance by end</th><th>50%</th><th>90%</th><th>Certain</th></tr></thead>
        <tbody id="pc-body"></tbody>
      </table>
    </div>
    <p class="gr-note">The 50% and 90% columns show how many {esc(cfg["unit"])} from now give you that chance of the featured item, counting from your current pity.</p>
    <div class="gr-share">
      <label for="pc-share-text">Shareable result</label>
      <textarea id="pc-share-text" readonly></textarea>
      <div class="gr-actions">
        <button type="button" id="pc-copy">Copy result</button>
        <button type="button" class="ghost" id="pc-share">Share</button>
      </div>
    </div>
  </div>
</section>
"""


def rates_table(rows):
    body = "".join(
        f'<tr><td>{a}</td><td>{b}</td><td><span class="{"tag-official" if c == "Official" else "tag-community"}">{c}</span></td></tr>'
        for a, b, c in rows
    )
    return f'<div class="table-wrap"><table class="gr-table"><thead><tr><th>Figure</th><th>Value</th><th>Source type</th></tr></thead><tbody>{body}</tbody></table></div>'


def chance_table(game_key, banner, pulls, unit):
    rows = "".join(f'<tr><td>{n}</td><td data-chance="{game_key}:{banner}:{n}"></td></tr>' for n in pulls)
    return f'<div class="table-wrap"><table class="gr-table"><thead><tr><th>{unit.capitalize()} from 0 pity</th><th>Chance of the featured item</th></tr></thead><tbody>{rows}</tbody></table></div>'


def build(game_key, cfg):
    path = cfg["path"]
    faqs = cfg["faqs"]
    main = tool_form(game_key, cfg) + "\n" + cfg["body"] + "\n" + faq_html(faqs) + "\n" + related(
        [(h, l) for h, l in TOOLS if h != path] + cfg["extra_links"], "More tools and quizzes"
    )
    ld = [
        {
            "@type": ["WebApplication", "SoftwareApplication"],
            "@id": "https://plibli.com" + path[len("/games"):] + "#app",
            "name": cfg["appName"],
            "url": "https://plibli.com" + path[len("/games"):],
            "description": cfg["description"],
            "applicationCategory": "GameApplication",
            "operatingSystem": "Web",
            "browserRequirements": "Requires JavaScript",
            "offers": {"@type": "Offer", "price": "0", "priceCurrency": "EUR"},
            "isAccessibleForFree": True,
            "publisher": {"@type": "Organization", "name": "Plibli", "url": "https://plibli.com/"},
        },
        faq_ld(faqs, path),
    ]
    html = page(
        path=path,
        title=cfg["title"],
        description=cfg["description"],
        keywords=cfg["keywords"],
        main=main,
        ld=ld,
        scripts=[
            '<script src="/games/growth/pity-engine.js"></script>',
            '<script src="/games/growth/pity-ui.js"></script>',
            '<script src="/games/growth/chance-tables.js"></script>',
        ],
        crumb_items=[(cfg["crumb"], path)],
    )
    print(write_page(path, html))


HSR = {
    "path": "/games/honkai-star-rail-pity-calculator/",
    "title": "Honkai: Star Rail Pity Calculator: Warp Chances, 50/50, Stellar Jade | Plibli",
    "description": "Honkai: Star Rail pity and warp calculator. Enter your pity, Stellar Jade, Special Passes and guarantee to see the chance of the featured 5-star and the worst case.",
    "keywords": "honkai star rail pity calculator, hsr pity calculator, star rail warp calculator, hsr warp calculator, stellar jade calculator, hsr 50/50 calculator",
    "h1": "Honkai: Star Rail pity calculator",
    "lead": "See how many warps you have, the chance of the featured 5-star character or Light Cone, and how many warps the worst case needs. Works for the Character Event Warp and the Light Cone Event Warp.",
    "bannerA": "Character Event Warp",
    "bannerB": "Light Cone Event Warp",
    "currency": "Stellar Jade",
    "ticketLabel": "Star Rail Special Passes",
    "unit": "warps",
    "unitOne": "warp",
    "top": "5-star",
    "appName": "Honkai: Star Rail pity calculator",
    "crumb": "Honkai: Star Rail pity calculator",
    "extra_links": [("/games/codes/honkai-star-rail-codes/", "Honkai: Star Rail codes")],
    "faqs": [
        ("How does pity work in Honkai: Star Rail?", "On a Character Event Warp, a 5-star character is guaranteed within 90 warps. The base 5-star rate is 0.6%. On a Light Cone Event Warp, a 5-star Light Cone is guaranteed within 80 warps, with a base rate of 0.8%."),
        ("How many warps guarantee the featured character?", "From 0 pity without a guarantee, 180 warps cover two full 90-warp cycles, so the featured character is certain. If your next 5-star is already guaranteed because you lost the last 50/50, 90 warps minus your current pity is enough."),
        ("Does pity carry over between banners in Star Rail?", "Yes. Pity and the guarantee carry over between Character Event Warps, and separately between Light Cone Event Warps. The standard Stellar Warp has its own counter."),
        ("What is the 75/25 on the Light Cone banner?", "When you get a 5-star Light Cone on the Light Cone Event Warp, there is a 75% chance it is the promotional Light Cone. If it is not, your next 5-star Light Cone is guaranteed to be the promotional one."),
        ("How much Stellar Jade is one warp?", "One warp costs 160 Stellar Jade, or one Star Rail Special Pass on the limited banners."),
        ("Is this an official HoYoverse tool?", "No. It is an unofficial fan tool, and Plibli is not affiliated with HoYoverse. Base rates, hard pity and the featured split are published figures; the soft-pity curve is a community estimate."),
    ],
}

HSR["body"] = f"""
<section>
  <h2>How pity works in Honkai: Star Rail</h2>
  <p>Every warp on a limited banner moves a hidden counter up by one. On the Character Event Warp, HoYoverse guarantees a 5-star character within 90 warps. The first 5-star is a 50/50: half the time it is the featured character, and if it is not, the next 5-star is guaranteed to be the featured one. That is why 180 warps is the most you can ever need from 0 pity.</p>
  <p>The Light Cone Event Warp works the same way with shorter limits. A 5-star Light Cone is guaranteed within 80 warps, and a 5-star is the promotional Light Cone 75% of the time. If you miss, the next 5-star Light Cone is the promotional one, so 160 warps is the worst case from 0 pity.</p>
  <p>Pity and the guarantee carry over to the next banner of the same type. Character pity does not carry to Light Cone banners, and neither carries to the standard Stellar Warp.</p>
</section>

<section>
  <h2>How to use this warp calculator</h2>
  <ol class="gr-steps">
    <li>Pick the Character Event Warp or the Light Cone Event Warp.</li>
    <li>Enter your Stellar Jade and your Star Rail Special Passes. The calculator turns them into warps at 160 Stellar Jade each.</li>
    <li>Enter your pity: the number of warps since your last 5-star on that banner type. You can count it in the warp history in game.</li>
    <li>Tick the guarantee box if your last 5-star was not the featured character or Light Cone.</li>
    <li>Optionally add the days left on the banner and the Stellar Jade you expect to earn per day, to see your chance by the end of the banner.</li>
  </ol>
  <p>The result shows your chance now, your chance by the end of the banner, how many warps give you a 50% or 90% chance, and the worst case. Need more warps? Check the <a href="/games/codes/honkai-star-rail-codes/">Honkai: Star Rail codes</a> for Stellar Jade.</p>
</section>

<section>
  <h2>Stellar Jade to warps</h2>
  <div class="table-wrap"><table class="gr-table"><thead><tr><th>Stellar Jade</th><th>Warps</th></tr></thead><tbody>
    <tr><td>1,600</td><td>10</td></tr><tr><td>8,000</td><td>50</td></tr><tr><td>12,800</td><td>80</td></tr><tr><td>14,400</td><td>90</td></tr><tr><td>25,600</td><td>160</td></tr><tr><td>28,800</td><td>180</td></tr>
  </tbody></table></div>
</section>

<section>
  <h2>Chance of the featured character from 0 pity</h2>
  <p>These chances start at 0 pity on the Character Event Warp with the 50/50 still live. They use the same calculation as the tool above.</p>
  {chance_table("hsr", "character", [10, 20, 40, 60, 75, 90, 120, 150, 180], "warps")}
</section>

<section>
  <h2>Chance of the featured Light Cone from 0 pity</h2>
  {chance_table("hsr", "weapon", [10, 20, 40, 60, 70, 80, 110, 140, 160], "warps")}
</section>

<section>
  <h2>Rates used here</h2>
  {rates_table([
      ("Character 5-star base rate", "0.6%", "Official"),
      ("Character 5-star average rate including pity", "1.6%", "Official"),
      ("Character hard pity", "90 warps", "Official"),
      ("Featured character on a 5-star", "50%", "Official"),
      ("Light Cone 5-star base rate", "0.8%", "Official"),
      ("Light Cone 5-star average rate including pity", "1.87%", "Official"),
      ("Light Cone hard pity", "80 warps", "Official"),
      ("Promotional Light Cone on a 5-star", "75%", "Official"),
      ("One warp", "160 Stellar Jade", "Official"),
      ("Character soft pity", "Rate climbs from warp 74", "Community estimate"),
      ("Light Cone soft pity", "Rate climbs from warp 63", "Community estimate"),
  ])}
  <p class="note">HoYoverse publishes the base rates, the average rates including pity, hard pity and the featured split in the warp details. Soft pity is not published; the calculator uses the community curve so results stay close to the published averages. Source: <a href="https://honkai-star-rail.fandom.com/wiki/Warp" rel="nofollow noopener" target="_blank">Honkai: Star Rail wiki, Warp</a>.</p>
</section>
"""

ZZZ = {
    "path": "/games/zenless-zone-zero-pity-calculator/",
    "title": "Zenless Zone Zero Pity Calculator: Signal Search Odds, 50/50, Polychrome | Plibli",
    "description": "Zenless Zone Zero pity and Signal Search calculator. Enter pity, Polychrome, Encrypted Master Tapes and your guarantee to see the chance of the featured S-Rank Agent or W-Engine.",
    "keywords": "zenless zone zero pity calculator, zzz pity calculator, zzz signal search calculator, zzz pull calculator, polychrome calculator, zzz 50/50",
    "h1": "Zenless Zone Zero pity calculator",
    "lead": "See how many Signal Searches you have, the chance of the featured S-Rank Agent or W-Engine, and how many signals the worst case needs. Works for the Exclusive Channel and the W-Engine Channel.",
    "bannerA": "Exclusive Channel (Agent)",
    "bannerB": "W-Engine Channel",
    "currency": "Polychrome",
    "ticketLabel": "Encrypted Master Tapes",
    "unit": "signals",
    "unitOne": "signal search",
    "top": "S-Rank",
    "appName": "Zenless Zone Zero pity calculator",
    "crumb": "ZZZ pity calculator",
    "extra_links": [("/games/codes/zenless-zone-zero-codes/", "Zenless Zone Zero codes")],
    "faqs": [
        ("How does pity work in Zenless Zone Zero?", "On the Exclusive Channel, an S-Rank Agent is guaranteed within 90 Signal Searches, and the base S-Rank rate is 0.6%. On the W-Engine Channel, an S-Rank W-Engine is guaranteed within 80 searches, with a base rate of 1%."),
        ("How many pulls guarantee the featured Agent?", "From 0 pity without a guarantee, 180 Signal Searches cover two full 90-search cycles. If your next S-Rank is already guaranteed because you lost the last 50/50, 90 searches minus your current pity is enough."),
        ("Does pity carry over between ZZZ banners?", "Yes. Pity and the guarantee carry over between Exclusive Channels, and separately between W-Engine Channels. The Stable Channel and the Bangboo Channel have their own counters."),
        ("What is the 75/25 on the W-Engine Channel?", "When you get an S-Rank W-Engine, there is a 75% chance it is the featured W-Engine. If it is not, your next S-Rank W-Engine is guaranteed to be the featured one, so 160 searches is the worst case from 0 pity."),
        ("How much Polychrome is one Signal Search?", "One Signal Search costs 160 Polychrome, or one Encrypted Master Tape on the Exclusive and W-Engine Channels."),
        ("Is this an official HoYoverse tool?", "No. It is an unofficial fan tool, and Plibli is not affiliated with HoYoverse. Hard pity and the featured split follow the published rules; the soft-pity curve is a community estimate."),
    ],
}

ZZZ["body"] = f"""
<section>
  <h2>How pity works in Zenless Zone Zero</h2>
  <p>Each Signal Search on a limited channel moves your pity counter up by one. On the Exclusive Channel, an S-Rank Agent is guaranteed within 90 searches. The first S-Rank is a 50/50: half the time it is the featured Agent, and if it is not, the next S-Rank is guaranteed to be the featured Agent. From 0 pity, 180 searches is the most you can need.</p>
  <p>On the W-Engine Channel an S-Rank W-Engine is guaranteed within 80 searches, and an S-Rank is the featured W-Engine 75% of the time. If you miss, the next S-Rank W-Engine is the featured one, so 160 searches is the worst case from 0 pity.</p>
  <p>Pity and the guarantee carry over to the next channel of the same type. Exclusive Channel pity does not carry to the W-Engine Channel, the Stable Channel or the Bangboo Channel.</p>
</section>

<section>
  <h2>How to use this ZZZ pity calculator</h2>
  <ol class="gr-steps">
    <li>Pick the Exclusive Channel or the W-Engine Channel.</li>
    <li>Enter your Polychrome and Encrypted Master Tapes. One search costs 160 Polychrome.</li>
    <li>Enter your pity: the number of Signal Searches since your last S-Rank on that channel. The signal search history in game lists your past results.</li>
    <li>Tick the guarantee box if your last S-Rank was not the featured Agent or W-Engine.</li>
    <li>Optionally add the days left on the channel and the Polychrome you expect per day.</li>
  </ol>
  <p>The result shows your chance now, your chance by the end of the channel, how many signals give you a 50% or 90% chance, and the worst case. For more Polychrome, see the <a href="/games/codes/zenless-zone-zero-codes/">Zenless Zone Zero codes</a>.</p>
</section>

<section>
  <h2>Polychrome to Signal Searches</h2>
  <div class="table-wrap"><table class="gr-table"><thead><tr><th>Polychrome</th><th>Signal Searches</th></tr></thead><tbody>
    <tr><td>1,600</td><td>10</td></tr><tr><td>8,000</td><td>50</td></tr><tr><td>12,800</td><td>80</td></tr><tr><td>14,400</td><td>90</td></tr><tr><td>25,600</td><td>160</td></tr><tr><td>28,800</td><td>180</td></tr>
  </tbody></table></div>
</section>

<section>
  <h2>Chance of the featured Agent from 0 pity</h2>
  <p>These chances start at 0 pity on the Exclusive Channel with the 50/50 still live. They use the same calculation as the tool above.</p>
  {chance_table("zzz", "character", [10, 20, 40, 60, 75, 90, 120, 150, 180], "signals")}
</section>

<section>
  <h2>Chance of the featured W-Engine from 0 pity</h2>
  {chance_table("zzz", "weapon", [10, 20, 40, 60, 70, 80, 110, 140, 160], "signals")}
</section>

<section>
  <h2>Rates used here</h2>
  {rates_table([
      ("Exclusive Channel S-Rank base rate", "0.6%", "Official"),
      ("Exclusive Channel hard pity", "90 searches", "Official"),
      ("Featured Agent on an S-Rank", "50%", "Official"),
      ("W-Engine Channel S-Rank base rate", "1%", "Official"),
      ("W-Engine Channel hard pity", "80 searches", "Official"),
      ("Featured W-Engine on an S-Rank", "75%", "Official"),
      ("One Signal Search", "160 Polychrome", "Official"),
      ("Agent soft pity", "Rate climbs from search 74", "Community estimate"),
      ("W-Engine soft pity", "Rate climbs from the mid-60s; modelled from search 65", "Community estimate"),
  ])}
  <p class="note">Hard pity and the featured split come from the in-game channel rules. Soft pity is not published; the calculator uses the community curve. Sources: <a href="https://zenless-zone-zero.fandom.com/wiki/Exclusive_Channel" rel="nofollow noopener" target="_blank">ZZZ wiki, Exclusive Channel</a>, <a href="https://zenless-zone-zero.fandom.com/wiki/W-Engine_Channel" rel="nofollow noopener" target="_blank">ZZZ wiki, W-Engine Channel</a>.</p>
</section>
"""

if __name__ == "__main__":
    build("hsr", HSR)
    build("zzz", ZZZ)
