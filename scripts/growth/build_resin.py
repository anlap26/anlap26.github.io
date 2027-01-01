#!/usr/bin/env python3
"""Builds the Genshin Impact Original Resin calculator."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from layout import page, write_page, faq_html, faq_ld, related  # noqa: E402

PATH = "/games/genshin-resin-calculator/"

FAQS = [
    ("How fast does Original Resin regenerate?", "Original Resin regenerates at 1 resin every 8 minutes while it is below the cap of 200. That is 180 resin per day if you never let it sit at the cap."),
    ("How long does it take to refill all Original Resin?", "From 0 to 200 resin takes 200 × 8 minutes = 1,600 minutes, which is 26 hours and 40 minutes. From 160 to 200 takes 5 hours and 20 minutes."),
    ("How much resin does a domain cost?", "Claiming rewards in a Domain of Blessing, Forgery or Mastery, or at a Ley Line Outcrop, costs 20 Original Resin. One Condensed Resin costs 40 Original Resin to craft and claims double rewards for 40."),
    ("How much resin do bosses cost?", "A normal boss costs 40 Original Resin. The first three weekly Trounce Domain claims each week cost 30 Original Resin, and later claims that week cost 60."),
    ("What does Fragile Resin do?", "One Fragile Resin restores 60 Original Resin. The calculator adds your Fragile Resin only if you tick the box to count it."),
    ("Does resin keep regenerating past 200?", "No. Regeneration stops at 200, so resin is wasted while you are at the cap. Spending resin before you reach 200 keeps it regenerating."),
]

MAIN = """<section>
  <div class="gr-hero">
    <p class="gr-kicker">Unofficial fan tool</p>
    <h1>Genshin Impact resin calculator</h1>
    <p class="gr-lead">Enter your current Original Resin to see when it will be full, when it reaches 20, 40, 60 or 160, and how many domain, boss and weekly boss runs you can claim now and later today. Add a target time to plan around it.</p>
  </div>

  <form id="rs-form" class="gr-form" autocomplete="off">
    <div class="gr-grid">
      <label>Current Original Resin <input id="rs-current" type="number" inputmode="numeric" min="0" max="200" step="1" value="60"></label>
      <label>Fragile Resin you have (optional) <input id="rs-fragile" type="number" inputmode="numeric" min="0" step="1" value="0"></label>
      <label>Condensed Resin you have (optional) <input id="rs-condensed" type="number" inputmode="numeric" min="0" max="5" step="1" value="0"></label>
      <label>Target resin <input id="rs-target" type="number" inputmode="numeric" min="1" max="200" step="1" value="160"></label>
    </div>
    <label class="gr-check"><input id="rs-use-fragile" type="checkbox"> <span>Count my Fragile Resin as available resin (60 each)</span></label>
    <p class="gr-note">1 Original Resin every 8 minutes, cap 200. The timer uses your device clock and runs in your browser.</p>
  </form>

  <div class="gr-results" aria-live="polite">
    <div class="gr-stats">
      <div class="gr-stat"><span>Full (200) at</span><strong id="rs-full-at">—</strong><small id="rs-full-in"></small></div>
      <div class="gr-stat"><span>Target reached at</span><strong id="rs-target-at">—</strong><small id="rs-target-in"></small></div>
      <div class="gr-stat"><span>Resin available now</span><strong id="rs-avail">0</strong><small id="rs-avail-note"></small></div>
      <div class="gr-stat"><span>Resin in 24 hours</span><strong id="rs-day">0</strong><small>If you spend nothing, capped at 200</small></div>
    </div>
    <div><div class="gr-bar" aria-hidden="true"><i id="rs-bar"></i></div><p class="gr-note" id="rs-bar-label"></p></div>
    <p class="gr-sentence" id="rs-sentence"></p>
    <div class="table-wrap">
      <table class="gr-table">
        <thead><tr><th>Milestone</th><th>Time left</th><th>Reached at</th></tr></thead>
        <tbody id="rs-milestones"></tbody>
      </table>
    </div>
    <div class="table-wrap">
      <table class="gr-table">
        <thead><tr><th>Activity</th><th>Resin each</th><th>Claims now</th><th>Claims in 8 hours</th><th>Claims in 24 hours</th></tr></thead>
        <tbody id="rs-runs"></tbody>
      </table>
    </div>
    <div class="gr-share">
      <label for="rs-share-text">Shareable result</label>
      <textarea id="rs-share-text" readonly></textarea>
      <div class="gr-actions">
        <button type="button" id="rs-copy">Copy result</button>
        <button type="button" class="ghost" id="rs-share">Share</button>
      </div>
    </div>
  </div>
</section>

<section>
  <h2>How Original Resin works</h2>
  <p>Original Resin is the stamina you spend to claim rewards from domains, Ley Lines and bosses in Genshin Impact. It regenerates by 1 every 8 minutes until it reaches 200. Once it is full, regeneration stops, so resin you leave sitting at the cap is lost. Spending it before it fills keeps the timer running.</p>
  <p>Condensed Resin lets you store resin. Crafting one costs 40 Original Resin and a Crystal Core, you can hold up to 5, and using one claims double rewards from a domain or Ley Line for the price of 40 resin. Fragile Resin restores 60 Original Resin when used.</p>
</section>

<section>
  <h2>Resin costs</h2>
  <div class="table-wrap"><table class="gr-table"><thead><tr><th>Activity</th><th>Original Resin</th></tr></thead><tbody>
    <tr><td>Domain of Blessing, Forgery or Mastery</td><td>20</td></tr>
    <tr><td>Ley Line Outcrop (Mora or EXP)</td><td>20</td></tr>
    <tr><td>Normal boss</td><td>40</td></tr>
    <tr><td>Weekly boss (Trounce Domain), first 3 claims each week</td><td>30</td></tr>
    <tr><td>Weekly boss, later claims that week</td><td>60</td></tr>
    <tr><td>Crafting 1 Condensed Resin</td><td>40</td></tr>
  </tbody></table></div>
</section>

<section>
  <h2>Resin refill times</h2>
  <div class="table-wrap"><table class="gr-table"><thead><tr><th>From</th><th>To</th><th>Time</th></tr></thead><tbody>
    <tr><td>0</td><td>20</td><td>2 h 40 min</td></tr>
    <tr><td>0</td><td>40</td><td>5 h 20 min</td></tr>
    <tr><td>0</td><td>160</td><td>21 h 20 min</td></tr>
    <tr><td>0</td><td>200</td><td>26 h 40 min</td></tr>
    <tr><td>160</td><td>200</td><td>5 h 20 min</td></tr>
    <tr><td>Any</td><td>+60</td><td>1 Fragile Resin</td></tr>
  </tbody></table></div>
</section>

<section>
  <h2>How to use this resin calculator</h2>
  <ol class="gr-steps">
    <li>Open the map or the menu in Genshin Impact and read your Original Resin, shown as a number out of 200.</li>
    <li>Type it into Current Original Resin. The calculator works out the time to full and to each milestone.</li>
    <li>Change Target resin if you are waiting for a specific amount, for example 40 for a boss or 60 for a weekly boss claim.</li>
    <li>Add Fragile Resin and Condensed Resin if you want them counted in the claims table.</li>
  </ol>
  <p>Planning wishes instead? Use the <a href="/games/genshin-wish-calculator/">Genshin wish calculator</a> or the <a href="/games/genshin-primogem-calculator/">Primogem calculator</a>.</p>
</section>
""" + faq_html(FAQS) + related([
    ("/games/genshin-wish-calculator/", "Genshin wish calculator"),
    ("/games/genshin-pity-calculator/", "Genshin pity calculator"),
    ("/games/genshin-primogem-calculator/", "Genshin Primogem calculator"),
    ("/games/genshin-pull-calculator/", "Genshin pull calculator"),
    ("/games/honkai-star-rail-pity-calculator/", "Honkai: Star Rail pity calculator"),
    ("/games/zenless-zone-zero-pity-calculator/", "ZZZ pity calculator"),
    ("/games/codes/genshin-impact-codes/", "Genshin Impact codes"),
    ("/games/which-genshin-character-are-you/", "Quiz: Which Genshin character are you?"),
], "More Genshin tools")

if __name__ == "__main__":
    ld = [
        {
            "@type": ["WebApplication", "SoftwareApplication"],
            "@id": "https://plibli.com/genshin-resin-calculator/#app",
            "name": "Genshin Impact resin calculator",
            "url": "https://plibli.com/genshin-resin-calculator/",
            "description": "Original Resin refill timer and planner for Genshin Impact.",
            "applicationCategory": "GameApplication",
            "operatingSystem": "Web",
            "browserRequirements": "Requires JavaScript",
            "offers": {"@type": "Offer", "price": "0", "priceCurrency": "EUR"},
            "isAccessibleForFree": True,
            "publisher": {"@type": "Organization", "name": "Plibli", "url": "https://plibli.com/"},
        },
        faq_ld(FAQS, PATH),
    ]
    html = page(
        path=PATH,
        title="Genshin Resin Calculator: Original Resin Timer, Full Refill, Domain Runs | Plibli",
        description="Genshin Impact resin calculator. Enter your Original Resin to see when it is full, when it reaches 160 or 200, and how many domain and boss claims you can make.",
        keywords="genshin resin calculator, genshin impact resin calculator, original resin timer, genshin resin timer, resin refill time, condensed resin",
        main=MAIN,
        ld=ld,
        scripts=['<script src="/games/genshin-resin-calculator/resin.js"></script>'],
        crumb_items=[("Genshin resin calculator", PATH)],
    )
    print(write_page(PATH, html))
