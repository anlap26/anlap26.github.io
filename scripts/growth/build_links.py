#!/usr/bin/env python3
"""Builds the /links/ hub: one page that lists the page behind each Plibli clip, plus tracked links per channel."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from layout import page, write_page, faq_html, faq_ld, related  # noqa: E402

PATH = "/games/links/"

CLIPS = [
    ("/games/genshin-wish-calculator/", "Genshin wish calculator", "Wishes, pity, Primogems and your chance of the featured 5-star."),
    ("/games/codes/genshin-impact-codes/", "Genshin Impact codes", "Active Genshin redeem codes, checked daily."),
    ("/games/play/dragon-maze/", "Dragon Maze", "Anna and the Lost Dragon: a browser maze game."),
    ("/games/codes/honkai-star-rail-codes/", "Honkai: Star Rail codes", "Active Star Rail redeem codes, checked daily."),
    ("/games/play/orbit-gap/", "Orbit Gap", "One-tap browser game: can you reach level 10?"),
    ("/games/genshin-pity-calculator/", "Genshin pity calculator", "How far you are from soft pity, hard pity and the featured 5-star."),
    ("/games/codes/zenless-zone-zero-codes/", "Zenless Zone Zero codes", "Active ZZZ redeem codes, checked daily."),
    ("/games/free-games-this-week/", "Games and deals this week", "Current game offers from the big stores, checked weekly."),
    ("/games/roblox-username-generator/", "Roblox username generator", "Username ideas in aesthetic, cute, short and Y2K styles."),
    ("/games/codes/blox-fruits-codes/", "Blox Fruits codes", "Active Blox Fruits codes, checked daily."),
    ("/games/genshin-primogem-calculator/", "Genshin Primogem calculator", "Primogems to wishes and wishes by a date."),
    ("/games/genshin-pull-calculator/", "Genshin pull calculator", "Plan pulls for a character and a weapon."),
    ("/games/cute-roblox-usernames/", "Cute Roblox usernames", "Cute username ideas that follow the Roblox format rules."),
    ("/games/y2k-roblox-usernames/", "Y2K Roblox usernames", "Y2K-style username ideas for Roblox."),
    ("/games/roblox-usernames-for-girls/", "Roblox usernames for girls", "Username ideas for girls, with a generator."),
    ("/games/roblox-usernames-for-boys/", "Roblox usernames for boys", "Username ideas for boys, with a generator."),
    ("/games/aesthetic-roblox-usernames/", "Aesthetic Roblox usernames", "Aesthetic username ideas for Roblox."),
    ("/games/4-letter-roblox-usernames/", "4 and 5 letter Roblox usernames", "Short username ideas, 4 and 5 letters."),
]

NEW = [
    ("/games/honkai-star-rail-pity-calculator/", "Honkai: Star Rail pity calculator", "Warp chances, 50/50 and the worst case."),
    ("/games/zenless-zone-zero-pity-calculator/", "ZZZ pity calculator", "Signal Search chances for Agents and W-Engines."),
    ("/games/genshin-resin-calculator/", "Genshin resin calculator", "Original Resin timer, refill times and claims."),
    ("/games/which-genshin-character-are-you/", "Quiz: Which Genshin character are you?", "8 questions and a result card to share."),
    ("/games/guess-the-game/", "Daily puzzle: Guess the game", "A new emoji puzzle every day."),
    ("/games/codes/roblox/", "Roblox codes for new games", "Codes for newer Roblox games, from the developers' own posts."),
    ("/games/play/pava-frost-rush/", "Pava Frost Rush", "A browser skating game."),
    ("/games/play/pava-run/", "Pava Run", "A browser runner game."),
    ("/games/gta-6-pc-tracker/", "GTA 6 PC tracker", "When is GTA 6 coming to PC? Status, reported dates, estimated PC specs and news."),
]

CHANNELS = [
    ("TikTok bio", "tiktok", "social"),
    ("YouTube Shorts description", "youtube", "shorts"),
    ("Instagram bio", "instagram", "social"),
    ("Facebook posts", "facebook", "social"),
    ("Threads posts", "threads", "social"),
    ("Reddit posts", "reddit", "social"),
    ("Discord (dev servers, communities)", "discord", "community"),
    ("Pinterest pins", "pinterest", "social"),
    ("Game portals (CrazyGames, GamePix, GameDistribution)", "portal", "referral"),
    ("Small-game developers sharing our page", "devshare", "referral"),
]


def tracked(path, source, medium, campaign):
    url = "https://plibli.com" + path[len("/games"):]
    return f"{url}?utm_source={source}&amp;utm_medium={medium}&amp;utm_campaign={campaign}"


def li(items, source):
    return "".join(
        f'<li><a href="{href}?utm_source={source}&amp;utm_medium=hub">{label}</a><span>{desc}</span></li>'
        for href, label, desc in items
    )


rows = ""
for label, src, med in CHANNELS:
    rows += f'<tr><td>{label}</td><td><code>{tracked("/games/links/", src, med, "bio")}</code></td><td><code>{tracked("/games/codes/genshin-impact-codes/", src, med, "genshin-codes")}</code></td></tr>'

FAQS = [
    ("What is this page?", "It is the Plibli links page. It lists the page behind each recent Plibli clip, plus the newest tools, quizzes and games, so you can open the one you saw in a video."),
    ("Where do the links lead?", "Each link opens a page on plibli.com: a codes page, a calculator, a quiz, the daily puzzle or one of our browser games."),
    ("How often is it updated?", "New clips and new pages are added here when they are published."),
]

MAIN = f"""<section>
  <div class="gr-hero">
    <p class="gr-kicker">From TikTok, Shorts and Reels</p>
    <h1>Plibli links</h1>
    <p class="gr-lead">Saw a Plibli clip? Find the page behind it here: codes, calculators, quizzes and our own browser games.</p>
  </div>
</section>

<section aria-labelledby="lk-clips-h">
  <div class="section-head"><h2 id="lk-clips-h">Pages from our clips</h2><span>{len(CLIPS)} pages</span></div>
  <ul class="lk-list">{li(CLIPS, "links")}</ul>
</section>

<section aria-labelledby="lk-new-h">
  <div class="section-head"><h2 id="lk-new-h">New tools, quizzes and games</h2><span>{len(NEW)} pages</span></div>
  <ul class="lk-list">{li(NEW, "links")}</ul>
</section>

<section>
  <h2>How to use this page</h2>
  <p>On TikTok, YouTube Shorts and Instagram, the link in the Plibli profile opens this page. Pick the topic from the clip you just watched. Codes pages show the active codes with the date they were checked. Calculators run in your browser, and the quiz and the daily puzzle give you a result you can share.</p>
</section>

{faq_html(FAQS)}
{related([("/games/codes/", "All game codes"), ("/games/genshin-wish-calculator/", "Genshin wish calculator"), ("/games/roblox-username-generator/", "Roblox username generator"), ("/games/play/orbit-gap/", "Play Orbit Gap"), ("/games/about/", "About Plibli")], "More on Plibli")}
"""

if __name__ == "__main__":
    ld = [
        {"@type": "CollectionPage", "@id": "https://plibli.com/links/#collection", "name": "Plibli links", "url": "https://plibli.com/links/"},
        {"@type": "ItemList", "name": "Pages from Plibli clips", "numberOfItems": len(CLIPS) + len(NEW), "itemListElement": [
            {"@type": "ListItem", "position": i + 1, "name": label, "url": "https://plibli.com" + href[len("/games"):]} for i, (href, label, desc) in enumerate(CLIPS + NEW)
        ]},
        faq_ld(FAQS, PATH),
    ]
    html = page(path=PATH, title="Plibli Links: Codes, Calculators, Quizzes and Games from Our Clips | Plibli",
                description="All Plibli links in one place: the codes, calculators, quizzes and browser games from our TikTok, Shorts and Reels clips.",
                keywords="plibli links, plibli tiktok, plibli game codes, plibli calculators, plibli quiz",
                main=MAIN, ld=ld, crumb_items=[("Plibli links", PATH)])
    print(write_page(PATH, html))
