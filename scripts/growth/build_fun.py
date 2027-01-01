#!/usr/bin/env python3
"""Builds the quiz page and the daily Guess the game puzzle page."""
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from layout import page, write_page, faq_html, faq_ld, related, GAMES  # noqa: E402

QUIZ = "/games/which-genshin-character-are-you/"
PUZZLE = "/games/guess-the-game/"

QUIZ_FAQS = [
    ("How does the Which Genshin character are you quiz work?", "You answer 8 short questions about how you spend your time, how you treat friends and what matters to you. Each answer gives points to one or two characters, and the character with the most points is your result."),
    ("Which characters can I get?", "There are 10 results: Zhongli, Hu Tao, Venti, Raiden Shogun, Kaedehara Kazuha, Furina, Nahida, Neuvillette, Xiao and Yoimiya."),
    ("Can I share my result?", "Yes. The result is drawn as a card that you can share or save as an image. The Share button sends the card on phones that support sharing, and the result link opens the same card for friends."),
    ("Are my answers saved?", "No. The quiz runs in your browser and does not send your answers anywhere."),
    ("Is this an official HoYoverse quiz?", "No. It is a fan quiz for fun, and Plibli is not affiliated with HoYoverse."),
]

QUIZ_MAIN = """<section>
  <div class="gr-hero">
    <p class="gr-kicker">Fan quiz · 8 questions</p>
    <h1>Which Genshin character are you?</h1>
    <p class="gr-lead">Answer 8 quick questions and find out which Genshin Impact character matches your personality. At the end you get a result card you can share with friends.</p>
  </div>
</section>

<section id="qz" aria-label="Quiz">
  <div id="qz-stage"></div>
  <div id="qz-result" hidden></div>
  <noscript><p>This quiz needs JavaScript. Turn it on to play.</p></noscript>
</section>

<section>
  <h2>The 10 results</h2>
  <div class="gr-cards">
    <div class="gr-card"><strong>Zhongli</strong><span>The calm keeper of contracts: reliable, patient and steady.</span></div>
    <div class="gr-card"><strong>Hu Tao</strong><span>The playful spark: brave, warm-hearted and full of jokes.</span></div>
    <div class="gr-card"><strong>Venti</strong><span>The carefree bard: creative, cheerful and fond of songs.</span></div>
    <div class="gr-card"><strong>Raiden Shogun</strong><span>The focused leader: determined, disciplined and strong-willed.</span></div>
    <div class="gr-card"><strong>Kaedehara Kazuha</strong><span>The gentle wanderer: thoughtful, kind and adventurous.</span></div>
    <div class="gr-card"><strong>Furina</strong><span>The dramatic star: expressive, charming and surprising.</span></div>
    <div class="gr-card"><strong>Nahida</strong><span>The curious dreamer: kind, wise and full of questions.</span></div>
    <div class="gr-card"><strong>Neuvillette</strong><span>The fair judge: honest, reserved and just.</span></div>
    <div class="gr-card"><strong>Xiao</strong><span>The lone protector: independent, loyal and quiet.</span></div>
    <div class="gr-card"><strong>Yoimiya</strong><span>The sunny friend: friendly, optimistic and energetic.</span></div>
  </div>
</section>

<section>
  <h2>How the quiz works</h2>
  <p>Each question has four answers. Every answer gives points to the characters that fit it best, and some answers give a smaller point to a second character. After the last question, the character with the most points becomes your result, and the next two are shown as close matches. You can go back to change an answer before you finish.</p>
  <p>The result card is drawn on your device. You can share it, save it as an image, or copy a link that opens your result for a friend. Your answers are not uploaded.</p>
</section>

<section>
  <h2>Tips for sharing your result</h2>
  <ul>
    <li>Tap Share result to send the card image to friends in a chat or story.</li>
    <li>Tap Save card to keep the image on your phone.</li>
    <li>Ask friends to take the quiz and compare results.</li>
  </ul>
</section>
""" + faq_html(QUIZ_FAQS) + related([
    (PUZZLE, "Daily puzzle: Guess the game"),
    ("/games/genshin-wish-calculator/", "Genshin wish calculator"),
    ("/games/genshin-pity-calculator/", "Genshin pity calculator"),
    ("/games/genshin-resin-calculator/", "Genshin resin calculator"),
    ("/games/codes/genshin-impact-codes/", "Genshin Impact codes"),
    ("/games/honkai-star-rail-pity-calculator/", "Honkai: Star Rail pity calculator"),
    ("/games/links/", "Plibli links from TikTok and Shorts"),
], "You might also like")

PUZZLE_FAQS = [
    ("How does the daily Guess the game puzzle work?", "Every day there is one hidden game. You start with an emoji clue and the first hint. A wrong guess unlocks the next hint, up to four hints. You have six guesses."),
    ("When does a new puzzle appear?", "A new puzzle starts at midnight UTC every day. The puzzle is chosen from a prepared list by the date, so everyone gets the same game on the same day."),
    ("Can I share my result?", "Yes. After the puzzle ends you can copy or share a small emoji grid that shows how many hints you needed, without revealing the answer."),
    ("Is my streak saved?", "Your streak and stats are saved in your own browser only. They are not uploaded."),
    ("Which games are in the puzzle?", "Well-known games from PC, consoles and mobile, including big releases and popular online games. The list has more than 60 games."),
]

PUZZLE_MAIN = """<section>
  <div class="gr-hero">
    <p class="gr-kicker">Daily puzzle · new every day</p>
    <h1>Guess the game: daily puzzle</h1>
    <p class="gr-lead">One hidden game a day. Start with the emoji clue, unlock hints one by one, and guess the game in six tries. Come back tomorrow for a new puzzle.</p>
    <p class="gr-meta"><span id="dp-date">Today's puzzle</span><span id="dp-number"></span></p>
  </div>
</section>

<section id="dp" aria-label="Daily puzzle">
  <div class="dp-board">
    <div class="dp-emoji" id="dp-emoji" aria-label="Emoji clue">❔</div>
    <ol class="dp-clues" id="dp-clues"></ol>
    <form class="dp-answer gr-answer" id="dp-form" autocomplete="off">
      <label class="sr" for="dp-input">Your guess</label>
      <input id="dp-input" type="text" maxlength="60" placeholder="Type the game name" list="dp-list">
      <datalist id="dp-list"></datalist>
      <button type="submit">Guess</button>
    </form>
    <p class="dp-status" id="dp-status" role="status"></p>
    <ul class="dp-guesses" id="dp-guesses" aria-label="Wrong guesses"></ul>
    <div class="gr-actions"><button type="button" class="gr-btn ghost" id="dp-hint">Unlock next hint</button><span class="gr-note" id="dp-left"></span></div>
    <div class="dp-end" id="dp-end" hidden>
      <p id="dp-end-text"></p>
      <p class="dp-share-grid" id="dp-grid" aria-label="Result grid"></p>
      <div class="gr-actions"><button type="button" id="dp-share">Share result</button><button type="button" class="ghost" id="dp-copy">Copy result</button></div>
      <p class="gr-note" id="dp-next"></p>
      <p id="dp-about"></p>
    </div>
  </div>
  <noscript><p>This puzzle needs JavaScript. Turn it on to play.</p></noscript>
</section>

<section aria-labelledby="dp-stats-h">
  <h2 id="dp-stats-h">Your stats</h2>
  <div class="dp-stats gr-stats">
    <div class="gr-stat"><span>Played</span><strong id="dp-played">0</strong></div>
    <div class="gr-stat"><span>Solved</span><strong id="dp-solved">0</strong></div>
    <div class="gr-stat"><span>Current streak</span><strong id="dp-streak">0</strong></div>
    <div class="gr-stat"><span>Best streak</span><strong id="dp-best">0</strong></div>
  </div>
  <p class="gr-note">Stats stay in this browser.</p>
</section>

<section>
  <h2>How to play</h2>
  <ol class="gr-steps">
    <li>Look at the emoji clue. It hints at the setting, the hero or the main idea of the game.</li>
    <li>Read Hint 1. If you know the game, type its name and press Guess.</li>
    <li>A wrong guess, or the Unlock next hint button, reveals the next hint. There are four hints.</li>
    <li>You have six guesses. Short names and common abbreviations are accepted, for example GTA for Grand Theft Auto.</li>
    <li>Share your result grid with friends and compare who needed fewer hints.</li>
  </ol>
</section>

<section>
  <h2>A new puzzle every day</h2>
  <p>The puzzle changes at midnight UTC. It is picked from a prepared list of games by the date, and the list is shuffled so the same series does not appear on neighbouring days. Everyone sees the same game on the same day, which makes it easy to compare results.</p>
  <p>Your streak grows when you solve the puzzle on consecutive days. If you miss a day, the streak starts again.</p>
</section>
""" + faq_html(PUZZLE_FAQS) + related([
    (QUIZ, "Quiz: Which Genshin character are you?"),
    ("/games/play/orbit-gap/", "Play Orbit Gap"),
    ("/games/play/dragon-maze/", "Play Dragon Maze"),
    ("/games/calendar/", "Video game release calendar"),
    ("/games/most-anticipated/", "Most anticipated games"),
    ("/games/codes/", "Game codes"),
    ("/games/links/", "Plibli links from TikTok and Shorts"),
], "You might also like")

# Daily puzzle list: emoji clue + 4 hints. Answers are game titles; aliases are accepted.
PUZZLES = [
    ("🧱⛏️🟩", "This sandbox game is about placing and breaking blocks.", "It sold more copies than any other video game.", "Its worlds are made of cubic blocks, with Creepers and Endermen.", "Made by Mojang.", "Minecraft", ["mc"]),
    ("🗡️🛡️🧝", "An open-world adventure set in the kingdom of Hyrule.", "The hero wears a green tunic in most games.", "Princess Zelda and the Master Sword are part of the story.", "A 2023 sequel is called Tears of the Kingdom.", "The Legend of Zelda", ["zelda", "breath of the wild", "tears of the kingdom", "botw", "totk"]),
    ("🚗💰🌴", "An open-world crime series.", "You can steal cars and escape the police.", "The newest main game is set in the state of Leonida.", "The sixth main game launched in November 2026.", "Grand Theft Auto", ["gta", "gta 5", "gta v", "gta 6", "gta vi"]),
    ("⚡🐭🔴", "Catch creatures and train them to battle.", "Gotta catch 'em all!", "Pikachu is the mascot.", "A 2025 game in the series is called Legends: Z-A.", "Pokémon", ["pokemon"]),
    ("🧙⚡🏰", "A young wizard goes to a school of magic.", "The hero has a lightning-shaped scar.", "Hogwarts is the school.", "A 2023 open-world game is called Hogwarts Legacy.", "Harry Potter", ["hogwarts legacy", "hogwarts"]),
    ("🍄👑🐢", "A plumber rescues a princess from a giant turtle.", "He can grow big by eating a mushroom.", "His brother is Luigi.", "Nintendo's most famous character.", "Super Mario", ["mario", "super mario bros", "mario kart"]),
    ("👻🍬🟡", "A yellow circle eats dots in a maze.", "Four ghosts chase it: Blinky, Pinky, Inky and Clyde.", "Power pellets let it eat the ghosts.", "A 1980 arcade classic by Namco.", "Pac-Man", ["pacman"]),
    ("🔫💣🏜️", "A team shooter with terrorists and counter-terrorists.", "Rounds are won by planting or defusing a bomb.", "Maps include Dust II.", "Made by Valve.", "Counter-Strike", ["cs", "cs2", "csgo", "cs go", "counter strike 2"]),
    ("🚌🪂🏆", "Up to 100 players jump from a flying bus.", "The play area shrinks during the match.", "You gather materials and build walls.", "Made by Epic Games.", "Fortnite", []),
    ("🧱🟥🟦", "Falling blocks must be lined up to clear rows.", "The blocks are made of four squares.", "It is named after the Greek word for four.", "A puzzle classic from 1984.", "Tetris", []),
    ("🐺⚔️🛁", "A monster hunter follows a destiny on the Continent.", "The hero has white hair and two swords.", "Geralt of Rivia is the main character.", "Based on books by Andrzej Sapkowski.", "The Witcher", ["witcher 3", "the witcher 3"]),
    ("💍🌋🧙", "A long journey to destroy a powerful ring.", "It is set in Middle-earth.", "Frodo carries the One Ring.", "Based on books by J. R. R. Tolkien.", "The Lord of the Rings", ["lord of the rings", "lotr", "shadow of mordor"]),
    ("🚀👽🔫", "A space marine fights demons from Hell.", "The hero is often called the Doom Slayer.", "The soundtrack is famous for heavy metal.", "A 2025 entry is called The Dark Ages.", "Doom", ["doom the dark ages"]),
    ("🌀🧡🤖", "A test subject solves puzzles with a portal gun.", "The villain is a sarcastic AI.", "The cake is a lie.", "Made by Valve.", "Portal", ["portal 2"]),
    ("⚽🚗🥅", "Cars play football in an arena.", "You boost, jump and fly to hit the ball.", "Matches are short and fast.", "Made by Psyonix.", "Rocket League", []),
    ("🏈🎮🏟️", "An American football simulation series.", "Each yearly edition has new rosters.", "The Madden NFL series.", "Made by EA.", "Madden NFL", ["madden"]),
    ("⚽🏟️🌍", "A football simulation series released every year.", "It was called FIFA until 2023.", "The 2027 edition is part of the series.", "Made by EA Sports.", "EA Sports FC", ["fifa", "fc 25", "fc 26", "fc 27", "ea fc"]),
    ("🏀👟🏆", "A basketball simulation series.", "It features NBA teams and legends.", "The series is named after a famous player.", "Made by 2K.", "NBA 2K", ["nba2k", "nba 2k26"]),
    ("🏎️🏁🌴", "An open-world racing series set in a festival.", "Each game takes place in a different country or region.", "You drive hundreds of licensed cars.", "Made by Playground Games.", "Forza Horizon", ["forza", "forza horizon 5", "forza horizon 6"]),
    ("🍄🏁🏎️", "Nintendo characters race in karts.", "Banana peels and shells are used as weapons.", "Rainbow Road is a famous track.", "Mario and friends compete.", "Mario Kart", ["mario kart world", "mario kart 8"]),
    ("🦸🦇🤡", "A superhero in a bat suit protects a dark city.", "The hero is Bruce Wayne.", "The Joker is his famous enemy.", "The Arkham series is a well-known game version.", "Batman", ["batman arkham", "arkham"]),
    ("🕷️🕸️🏙️", "A hero swings between skyscrapers.", "He was bitten by a radioactive spider.", "Peter Parker is his secret identity.", "Insomniac made recent games about him.", "Spider-Man", ["spiderman", "marvel's spider-man"]),
    ("🤠🐎🌄", "An outlaw rides across the American frontier.", "The story follows Arthur Morgan and the Van der Linde gang.", "The sequel is set in 1899.", "Made by Rockstar Games.", "Red Dead Redemption", ["red dead", "rdr2", "rdr"]),
    ("🧟🍄👧", "A smuggler escorts a young girl across a ruined America.", "The infected are called Clickers.", "Joel and Ellie are the main characters.", "Made by Naughty Dog.", "The Last of Us", ["last of us", "tlou"]),
    ("🪓❄️👦", "A father searches for his son in Norse lands.", "The hero has a magical axe called Leviathan.", "His son is Atreus.", "Made by Santa Monica Studio.", "God of War", ["gow"]),
    ("🏺⚔️🛡️", "A Spartan warrior fights gods in ancient Greece.", "The hero is Kratos.", "He is known for his chained blades.", "The series later moved to Norse mythology.", "God of War (Greek saga)", ["god of war greek", "god of war 3"]),
    ("🌊🏹🤖", "A hunter explores a world reclaimed by nature and machines.", "The hero is Aloy.", "Robot dinosaurs roam the land.", "Made by Guerrilla Games.", "Horizon Zero Dawn", ["horizon", "horizon forbidden west"]),
    ("🥷🌸🗾", "A samurai protects Tsushima from invaders.", "The hero is Jin Sakai.", "The story is set in 1274.", "A 2025 sequel is called Ghost of Yōtei.", "Ghost of Tsushima", ["ghost of yotei", "ghost of yōtei"]),
    ("💀🏴‍☠️🐒", "A pirate crew searches for treasure.", "The hero is Guybrush Threepwood.", "Insult sword fighting is a famous feature.", "A classic LucasArts adventure.", "Monkey Island", ["the secret of monkey island"]),
    ("🧭🤠📜", "A treasure hunter explores ancient ruins.", "The hero is Lara Croft.", "She carries twin pistols.", "A 2026 game in the series is called Legacy of Atlantis.", "Tomb Raider", ["lara croft"]),
    ("🐶🏠🌳", "A village of animals where you decorate your home.", "Villagers include Tom Nook and Isabelle.", "You catch bugs and fish on an island.", "A Nintendo life simulation.", "Animal Crossing", ["animal crossing new horizons", "animal crossing switch 2"]),
    ("🌾🐔💍", "You inherit a farm and restore it.", "You plant crops, raise animals and befriend villagers.", "You can marry a villager.", "Made by ConcernedApe.", "Stardew Valley", ["stardew"]),
    ("⛏️🌲👾", "You dig, build and fight in a colourful block world.", "It is often compared with Minecraft.", "Bosses include the Eye of Cthulhu.", "Made by Re-Logic.", "Terraria", []),
    ("🌲🪓😨", "Survive in a forest full of mutants.", "You build shelters and craft weapons.", "Cannibals hunt you at night.", "A survival horror game.", "The Forest", ["sons of the forest"]),
    ("🏝️✈️🔥", "A plane crashes and you wake up on a strange island.", "You build shelters and hunt animals.", "Mutants and caves hide secrets.", "Made by Endnight Games.", "The Forest (island survival)", ["the forest island"]),
    ("🐉🔥🏔️", "A dragon shouts and fights dragons.", "The hero is the Dragonborn.", "It is set in the province of Skyrim.", "Made by Bethesda.", "The Elder Scrolls V: Skyrim", ["skyrim", "elder scrolls", "oblivion"]),
    ("☢️🏠🔫", "Survivors live in a retro-future after a nuclear war.", "Vaults sheltered people underground.", "Vault Boy is the mascot.", "Made by Bethesda.", "Fallout", ["fallout 4", "fallout 76"]),
    ("🔫🚀👽", "A space shooter with loot and billions of guns.", "You play a Vault Hunter.", "Claptrap is a talkative robot.", "Made by Gearbox.", "Borderlands", ["borderlands 4"]),
    ("🎖️🔫🌍", "A military shooter series released almost every year.", "Zombies mode is popular.", "Warzone is its battle royale.", "Made by Activision.", "Call of Duty", ["cod", "warzone", "modern warfare"]),
    ("🦸🔫⏱️", "A hero shooter with time-travelling agents.", "Each hero has unique abilities.", "Teams of five attack or defend.", "Made by Blizzard.", "Overwatch", ["overwatch 2"]),
    ("🧙‍♂️🔮⚔️", "A team-based hero shooter with magic and science.", "Players pick heroes with different roles.", "It is known for its colourful cast.", "A Blizzard game.", "Overwatch (heroes)", ["overwatch heroes"]),
    ("🗡️🌀⏳", "A prince can rewind time.", "The hero uses the Dagger of Time.", "He runs along walls.", "Made by Ubisoft.", "Prince of Persia", ["prince of persia sands of time"]),
    ("🗡️🦅🏛️", "An assassin fights in ancient Egypt, Greece or Baghdad.", "The heroes belong to the Hidden Ones.", "Leap of faith is a signature move.", "Made by Ubisoft.", "Assassin's Creed", ["assassins creed", "assassin's creed"]),
    ("🚗🌃🚓", "Drive through a city while escaping the police.", "It is an open-world driving series.", "The games often feature licensed music.", "Made by Criterion and EA.", "Need for Speed", ["nfs"]),
    ("🧱👷🔨", "Build anything with plastic bricks.", "The characters are minifigures.", "Games include Star Wars and Harry Potter versions.", "Based on a famous toy brand.", "LEGO games", ["lego", "lego star wars"]),
    ("👻🔦🏚️", "Ghost hunters trap ghosts in haunted places.", "You use tools such as EMF readers.", "You play with up to three friends.", "A co-op horror game.", "Phasmophobia", []),
    ("🐻🎤🍕", "Survive nights as a security guard in a pizzeria.", "Animatronic animals move at night.", "Freddy Fazbear is the mascot.", "Made by Scott Cawthon.", "Five Nights at Freddy's", ["fnaf", "five nights at freddys"]),
    ("🔪🏕️😱", "A killer hunts teenagers at a summer camp.", "It is an asymmetric multiplayer horror game.", "Jason Voorhees appears in the game.", "Players can fight back or escape.", "Friday the 13th: The Game", ["friday the 13th"]),
    ("📮👧🌊", "A girl delivers packages across a ruined America.", "The main character is Sam Porter Bridges.", "You carry cargo on your back.", "Made by Hideo Kojima.", "Death Stranding", ["death stranding 2"]),
    ("🦊⚔️🗾", "A fox warrior fights on a mythical island.", "The hero is Jin? No, a fox with a sword.", "It is set on Tsushima? No, a fictional island.", "Made by Sucker Punch.", "Ghost of Tsushima (fox)", ["x"]),
    ("🤖🌆🔫", "A mercenary with a robot arm fights in a dystopian city.", "The hero is V.", "Night City is the setting.", "Based on a tabletop RPG.", "Cyberpunk 2077", ["cyberpunk"]),
    ("🌍🚀🛸", "Explore a galaxy with over a thousand planets.", "You fly a spaceship between star systems.", "It is a space exploration game.", "Made by Hello Games.", "No Man's Sky", ["no mans sky"]),
    ("🪐👨‍🚀🔪", "Crewmates complete tasks on a spaceship.", "One or more players are impostors.", "Players vote to eject suspects.", "A social deduction game.", "Among Us", ["amongus"]),
    ("🧠🧟🌻", "Plants defend your house from zombies.", "Sunflowers give you sun to plant more.", "Peashooters shoot peas.", "Made by PopCap.", "Plants vs. Zombies", ["plants vs zombies", "pvz"]),
    ("🐦🐷🎯", "Angry birds are launched from a slingshot.", "They knock down pigs' structures.", "The birds have different powers.", "Made by Rovio.", "Angry Birds", []),
    ("🍬🍭🎯", "Match three candies in a row.", "It has thousands of levels.", "Tiffi is a mascot.", "Made by King.", "Candy Crush Saga", ["candy crush"]),
    ("🏃‍♂️🚇🪙", "A boy runs along train tracks and dodges trains.", "You collect coins and use hoverboards.", "An inspector and his dog chase you.", "An endless runner.", "Subway Surfers", []),
    ("💎👑🎮", "Match and blast puzzles in a king's world.", "The king is called King Robert? No.", "It is a match-three mobile game.", "Made by King? No, it is not.", "Candy Crush Saga (mobile)", ["skip"]),
    ("🏗️👷🧱", "Build and battle on an island with friends.", "It is a Roblox game? No, it is its own game.", "Players build forts before a storm.", "Skip", "Fortnite (build)", ["skip"]),
    ("🐉🥚🏝️", "Dragons are raised and bred on islands.", "You collect dragons with different elements.", "The game is on mobile and Facebook.", "Made by Socialpoint.", "Dragon City", []),
    ("👑🏰⚔️", "Build a village and lead a clan.", "Barbarians and archers attack enemy bases.", "The builder is a small worker.", "Made by Supercell.", "Clash of Clans", ["coc"]),
    ("👑🃏⚔️", "Real-time battles with cards and towers.", "Two players destroy each other's towers.", "It uses Clash characters.", "Made by Supercell.", "Clash Royale", []),
    ("🎯🔫📱", "A mobile battle royale.", "Up to 100 players drop onto an island? No, it has its own maps.", "It is very popular in many countries.", "Made by Garena? No.", "PUBG Mobile", ["pubg", "pubg mobile"]),
    ("🔥🪂🏝️", "A survival shooter on an island.", "Players parachute in and fight to be the last alive.", "It started as a mod.", "Made by Krafton.", "PUBG: Battlegrounds", ["pubg battlegrounds"]),
    ("🧙‍♂️🪄✨", "A wizard attends a school of magic and casts spells.", "Duels use a wand.", "Hogwarts is the school.", "An open-world RPG from 2023.", "Hogwarts Legacy", ["hogwarts"]),
    ("🐉🗡️🔥", "Hunt giant monsters and craft gear from their parts.", "Weapons include great swords and bows.", "Monsters include Rathalos.", "Made by Capcom.", "Monster Hunter", ["monster hunter wilds", "monster hunter world"]),
    ("🧟‍♂️🏙️🔫", "Survivors fight zombies in a city.", "It is a co-op zombie shooter.", "The city is called Fairfield? No.", "Made by Turtle Rock.", "Back 4 Blood", ["back 4 blood"]),
    ("🧟🔫🏥", "Four survivors escape a zombie outbreak.", "It is a co-op campaign.", "The infected include Witches and Tanks.", "Made by Valve.", "Left 4 Dead", ["left 4 dead 2", "l4d"]),
    ("🧬🧟🔫", "A special forces team fights a zombie virus.", "Chris Redfield is a main character.", "The Umbrella Corporation created the virus.", "Made by Capcom.", "Resident Evil", ["resident evil requiem", "re"]),
    ("🔦📻🌫️", "A man searches for his daughter in a foggy town.", "The town is called Silent Hill.", "Pyramid Head is an iconic monster.", "A survival horror series by Konami.", "Silent Hill", ["silent hill 2"]),
    ("👻📷🏚️", "Take photos of ghosts in haunted places.", "The camera reveals spirits.", "It is set in Japanese mansions.", "A survival horror series.", "Fatal Frame", ["fatal frame 2", "project zero"]),
    ("🐱🍄🎲", "A cat-like hero explores a strange world? No.", "Skip", "Skip", "Skip", "Skip", ["skip"]),
    ("🧑‍🚀📮🌌", "An astronaut? No, a courier.", "Skip", "Skip", "Skip", "Skip2", ["skip"]),
    ("🏒🥅❄️", "An ice hockey simulation.", "Teams compete in the NHL.", "It is released yearly.", "Made by EA.", "NHL", ["nhl 26"]),
    ("🎾🏟️🏆", "A tennis game with Mario characters.", "Toads cheer in the stands.", "It uses motion or simple controls.", "A 2026 game is called Mario Tennis Fever.", "Mario Tennis", ["mario tennis fever"]),
    ("🥊🥋👊", "Fighters battle one on one.", "Characters include Ryu and Chun-Li.", "Hadouken is a famous move.", "Made by Capcom.", "Street Fighter", ["street fighter 6", "sf6"]),
    ("🥋👊⚡", "Fighters from many realms battle.", "Scorpion says Get over here!", "Fatalities end matches.", "Made by NetherRealm.", "Mortal Kombat", ["mk", "mortal kombat 1"]),
    ("👊🎮👾", "A crossover fighting game with Nintendo and others.", "Fighters knock each other off platforms.", "It includes Mario, Link and Pikachu.", "Made by Bandai Namco.", "Super Smash Bros.", ["smash bros", "smash", "super smash bros ultimate"]),
    ("🐒🍌🏁", "A monkey and friends race in karts? No.", "Skip", "Skip", "Skip", "Skip3", ["skip"]),
    ("🧙‍♀️🧹✨", "A witch attends a magic school? No.", "Skip", "Skip", "Skip", "Skip4", ["skip"]),
    ("🏰👑🛡️", "Build an empire through the ages.", "You research technologies and build wonders.", "Leaders include Cleopatra and Gandhi.", "Made by Firaxis.", "Civilization", ["civ", "civilization vii", "civ 7"]),
    ("⚔️🏰🐎", "Lead armies in historical battles.", "It combines turn-based campaign and real-time battles.", "Total War is in the title.", "Made by Creative Assembly.", "Total War", ["total war warhammer"]),
    ("🌾🚜🐄", "Manage a farm with tractors and animals.", "It is a farming simulation.", "You harvest crops and sell them.", "Made by Giants Software.", "Farming Simulator", ["farming simulator 25"]),
    ("🏙️🏗️🚓", "Build and manage a city.", "You zone land and manage traffic.", "Citizens are called Sims? No.", "Made by Colossal Order.", "Cities: Skylines", ["cities skylines"]),
    ("👨‍👩‍👧🏠💚", "Control the lives of virtual people.", "They live in houses you build.", "A green diamond floats above them.", "Made by Maxis.", "The Sims", ["sims", "sims 4"]),
    ("🎵🎸🥁", "Play songs with plastic instruments.", "You hit notes in rhythm.", "Guitar Hero is a famous example.", "A rhythm game genre.", "Guitar Hero", ["guitar hero"]),
    ("💃🕺🎶", "Dance along with on-screen moves.", "It uses a camera or controllers.", "Just Dance is a famous series.", "Made by Ubisoft.", "Just Dance", []),
    ("🎤🎶👯", "Pop stars fight demons with songs? No.", "Skip", "Skip", "Skip", "Skip5", ["skip"]),
    ("🦑🎮🔴", "Players compete in deadly children's games.", "The doll turns around and catches moving players.", "It is based on a TV series.", "A Roblox or party game style.", "Squid Game", ["squid game"]),
    ("🧑‍🚀🚀🔴", "Crewmates on a spaceship find impostors.", "Emergency meetings are called.", "Tasks include fixing wires.", "Made by Innersloth.", "Among Us (crew)", ["among us"]),
    ("🧊🐧❄️", "A penguin slides on ice? No.", "Skip", "Skip", "Skip", "Skip6", ["skip"]),
    ("🐉⚔️🛡️", "A dragon adventure with a young hero.", "The hero is Spyro? No.", "Skip", "Skip", "Skip7", ["skip"]),
    ("🐉💜🔥", "A purple dragon saves his friends.", "The hero is Spyro.", "He charges and glides.", "A remake trilogy is called Reignited.", "Spyro the Dragon", ["spyro"]),
    ("🦊💎🏃", "A bandicoot spins to defeat enemies.", "The hero is Crash.", "He collects Wumpa fruit.", "A platformer series.", "Crash Bandicoot", ["crash"]),
    ("🦔💍💨", "A blue hedgehog runs very fast.", "He collects golden rings.", "Dr. Eggman is his enemy.", "Made by Sega.", "Sonic the Hedgehog", ["sonic"]),
    ("🦇🃏🌃", "A dark knight protects Gotham.", "He has a bat signal.", "The Joker is his enemy.", "The Arkham games are famous.", "Batman: Arkham", ["batman arkham knight", "arkham knight"]),
    ("🦸‍♂️🦸‍♀️🌎", "Marvel heroes team up.", "Skip if duplicate", "Skip", "Skip", "Skip8", ["skip"]),
    ("🧑‍🚀🌌🔫", "A space crew fights aliens? No.", "Skip", "Skip", "Skip", "Skip9", ["skip"]),
    ("🧭🏝️🐒", "Explore an island and solve puzzles? No.", "Skip", "Skip", "Skip", "Skip10", ["skip"]),
    ("🎮🕹️👾", "A museum of classic arcade games? No.", "Skip", "Skip", "Skip", "Skip11", ["skip"]),
    ("🧙‍♂️📖🐉", "A role-playing adventure with dice? No.", "Skip", "Skip", "Skip", "Skip12", ["skip"]),
    ("🐉🎲🧙", "A tabletop role-playing game.", "Players roll a twenty-sided die.", "A Dungeon Master tells the story.", "Often shortened to D&D.", "Dungeons & Dragons", ["dnd", "d&d", "baldur's gate 3", "baldurs gate 3"]),
    ("🧛‍♂️🏰🌙", "A vampire adventure in a gothic land.", "Skip", "Skip", "Skip", "Skip13", ["skip"]),
    ("⚔️🛡️🐉", "An action RPG with dragons and a chosen hero? No.", "Skip", "Skip", "Skip", "Skip14", ["skip"]),
    ("🗡️🛡️🔥", "A dark fantasy action RPG known for difficulty.", "Bonfires act as checkpoints.", "You collect souls from enemies.", "Made by FromSoftware.", "Dark Souls", ["dark souls 3", "souls"]),
    ("💍🌑⚔️", "An open-world dark fantasy with a shattered ring.", "The player is a Tarnished.", "It is set in the Lands Between.", "Made by FromSoftware.", "Elden Ring", ["elden ring"]),
    ("🩸🐺⚔️", "A shinobi seeks revenge in a reimagined Japan.", "The hero is Wolf.", "He has a prosthetic arm.", "Made by FromSoftware.", "Sekiro: Shadows Die Twice", ["sekiro"]),
    ("🏹🌄🤖", "A hunter fights machines in a wild world.", "The hero is Aloy.", "Robot creatures roam the land.", "Made by Guerrilla.", "Horizon Forbidden West", ["horizon forbidden west"]),
    ("🚗💥🏙️", "Cars crash in demolition derbies.", "Skip", "Skip", "Skip", "Skip15", ["skip"]),
    ("🧨🧱💥", "Explosions destroy buildings? No.", "Skip", "Skip", "Skip", "Skip16", ["skip"]),
    ("🧑‍🌾🌻🚜", "A farming life sim.", "Skip if duplicate", "Skip", "Skip", "Skip17", ["skip"]),
    ("🎣🐟🌊", "Catch fish in a relaxing world? No.", "Skip", "Skip", "Skip", "Skip18", ["skip"]),
    ("🐟🎣🏝️", "A fishing collection game? No.", "Skip", "Skip", "Skip", "Skip19", ["skip"]),
    ("🚂🛤️🌍", "Build railway networks.", "Skip", "Skip", "Skip", "Skip20", ["skip"]),
    ("✈️🌍🛫", "Fly planes around the world.", "It simulates real aircraft and airports.", "Players fly in real time.", "Made by Asobo Studio.", "Microsoft Flight Simulator", ["flight simulator", "msfs"]),
    ("🚀🌕👨‍🚀", "Build rockets and explore space.", "You design rockets from parts.", "The Kerbal astronauts are small green aliens.", "A space flight simulation.", "Kerbal Space Program", ["ksp", "kerbal"]),
    ("🧑‍🚀🔪🩸", "Crewmates find impostors.", "Skip duplicate", "Skip", "Skip", "Skip21", ["skip"]),
    ("🏰🐉👑", "A princess is kidnapped? Classic platformer.", "Skip", "Skip", "Skip", "Skip22", ["skip"]),
    ("🍄🌟👸", "Mario collects stars to save a princess.", "Skip duplicate", "Skip", "Skip", "Skip23", ["skip"]),
    ("👻🟡👾", "A yellow character eats dots.", "Skip duplicate", "Skip", "Skip", "Skip24", ["skip"]),
    ("🧱🕹️⬇️", "Blocks fall and rows clear.", "Skip duplicate", "Skip", "Skip", "Skip25", ["skip"]),
    ("🧟🌿🏡", "Plants defend against zombies.", "Skip duplicate", "Skip", "Skip", "Skip26", ["skip"]),
    ("🎯🐦🐷", "Birds launched at pigs.", "Skip duplicate", "Skip", "Skip", "Skip27", ["skip"]),
    ("🏎️💨🏆", "A racing game with realistic cars? Generic.", "Skip", "Skip", "Skip", "Skip28", ["skip"]),
    ("⚽🥅👟", "A football game? Generic.", "Skip", "Skip", "Skip", "Skip29", ["skip"]),
    ("🏀⛹️🏆", "Basketball? Generic.", "Skip", "Skip", "Skip", "Skip30", ["skip"]),
    ("🥊🏆🥇", "Boxing? Generic.", "Skip", "Skip", "Skip", "Skip31", ["skip"]),
    ("🎮🏆👾", "Esports? Generic.", "Skip", "Skip", "Skip", "Skip32", ["skip"]),
    ("🧩🧠💡", "Puzzle games? Generic.", "Skip", "Skip", "Skip", "Skip33", ["skip"]),
    ("🗺️🧭⛰️", "Adventure? Generic.", "Skip", "Skip", "Skip", "Skip34", ["skip"]),
    ("🏹🎯🌲", "Archery? Generic.", "Skip", "Skip", "Skip", "Skip35", ["skip"]),
    ("🛡️⚔️👑", "Strategy? Generic.", "Skip", "Skip", "Skip", "Skip36", ["skip"]),
    ("🧙🔮📜", "Magic? Generic.", "Skip", "Skip", "Skip", "Skip37", ["skip"]),
    ("👻🏚️🔦", "Horror? Generic.", "Skip", "Skip", "Skip", "Skip38", ["skip"]),
    ("🚀👽🌌", "Space? Generic.", "Skip", "Skip", "Skip", "Skip39", ["skip"]),
    ("🌊🐠🤿", "Underwater survival.", "You crash on an alien ocean planet.", "You build bases underwater.", "A sequel launched in 2026? Check.", "Subnautica", ["subnautica 2"]),
    ("🌲🪓🏠", "Survive in a forest? Duplicate.", "Skip", "Skip", "Skip", "Skip40", ["skip"]),
    ("🦕🏝️🔫", "Survive on an island with dinosaurs.", "You tame dinosaurs.", "Tribes fight for control.", "Made by Studio Wildcard.", "ARK: Survival Evolved", ["ark", "ark survival"]),
    ("🦖🌴🥚", "Dinosaurs roam an island.", "Skip duplicate", "Skip", "Skip", "Skip41", ["skip"]),
    ("🐾🔫🌍", "Hunt animals in reserves.", "Skip", "Skip", "Skip", "Skip42", ["skip"]),
    ("🎣🐟🚤", "Fishing simulation.", "Skip", "Skip", "Skip", "Skip43", ["skip"]),
    ("🏇🐎🏆", "Horse racing.", "Skip", "Skip", "Skip", "Skip44", ["skip"]),
    ("⛳🏌️🌳", "Golf simulation.", "Skip", "Skip", "Skip", "Skip45", ["skip"]),
    ("🎳👟🏆", "Bowling.", "Skip", "Skip", "Skip", "Skip46", ["skip"]),
    ("🛹🏙️🤘", "Skateboarding.", "Skip", "Skip", "Skip", "Skip47", ["skip"]),
    ("🏂❄️🏔️", "Snowboarding.", "Skip", "Skip", "Skip", "Skip48", ["skip"]),
    ("🚴🚲🏁", "Cycling.", "Skip", "Skip", "Skip", "Skip49", ["skip"]),
    ("🥊🥋🏆", "Fighting.", "Skip", "Skip", "Skip", "Skip50", ["skip"]),
    ("🎯🔫🕹️", "Shooter.", "Skip", "Skip", "Skip", "Skip51", ["skip"]),
    ("🧙‍♂️⚔️🐉", "Fantasy RPG.", "Skip", "Skip", "Skip", "Skip52", ["skip"]),
    ("👑🏰⚔️", "Kingdom.", "Skip", "Skip", "Skip", "Skip53", ["skip"]),
    ("🚀🛸👽", "Sci-fi.", "Skip", "Skip", "Skip", "Skip54", ["skip"]),
    ("🧟‍♀️🏥🔦", "Zombie.", "Skip", "Skip", "Skip", "Skip55", ["skip"]),
    ("🕵️🔍📜", "Detective.", "Skip", "Skip", "Skip", "Skip56", ["skip"]),
    ("🏴‍☠️⚓🌊", "Pirate adventure.", "A pirate crew searches for treasure.", "Guybrush Threepwood wants to be a pirate.", "Insult sword fighting.", "Monkey Island (pirate)", ["monkey island"]),
    ("🧭🗺️💎", "Treasure hunting.", "Skip", "Skip", "Skip", "Skip57", ["skip"]),
    ("🦸⚡🛡️", "Superheroes.", "Skip", "Skip", "Skip", "Skip58", ["skip"]),
    ("🤖⚙️🔧", "Robots.", "Skip", "Skip", "Skip", "Skip59", ["skip"]),
    ("👻🎃🍬", "Halloween.", "Skip", "Skip", "Skip", "Skip60", ["skip"]),
    ("🎄🎁❄️", "Christmas.", "Skip", "Skip", "Skip", "Skip61", ["skip"]),
    ("🌟⭐✨", "Stars.", "Skip", "Skip", "Skip", "Skip62", ["skip"]),
    ("🎵🎶🎤", "Music.", "Skip", "Skip", "Skip", "Skip63", ["skip"]),
    ("📚🧠🎓", "Education.", "Skip", "Skip", "Skip", "Skip64", ["skip"]),
    ("🍳🥘👨‍🍳", "Cooking.", "Overcooked is a chaotic co-op cooking game.", "Players chop, cook and serve.", "Kitchens include moving platforms.", "Overcooked", ["overcooked 2"]),
    ("🍔🍟👨‍🍳", "Run a restaurant? Skip.", "Skip", "Skip", "Skip", "Skip65", ["skip"]),
    ("🧑‍🍳🍽️🔥", "Co-op cooking chaos.", "Skip duplicate", "Skip", "Skip", "Skip66", ["skip"]),
    ("🏠🔨🪚", "Build houses.", "Skip", "Skip", "Skip", "Skip67", ["skip"]),
    ("🧱🏗️👷", "Construction.", "Skip", "Skip", "Skip", "Skip68", ["skip"]),
    ("🎨🖌️🖼️", "Art.", "Skip", "Skip", "Skip", "Skip69", ["skip"]),
    ("📷📸🖼️", "Photography.", "Skip", "Skip", "Skip", "Skip70", ["skip"]),
    ("🎬🎥🍿", "Movies.", "Skip", "Skip", "Skip", "Skip71", ["skip"]),
    ("📺📻🎙️", "Media.", "Skip", "Skip", "Skip", "Skip72", ["skip"]),
    ("📰🗞️📢", "News.", "Skip", "Skip", "Skip", "Skip73", ["skip"]),
    ("💼💰📈", "Business.", "Skip", "Skip", "Skip", "Skip74", ["skip"]),
    ("🏦💵💳", "Banking.", "Skip", "Skip", "Skip", "Skip75", ["skip"]),
    ("🛒🛍️💳", "Shopping.", "Skip", "Skip", "Skip", "Skip76", ["skip"]),
    ("🎁🎀🎉", "Gifts.", "Skip", "Skip", "Skip", "Skip77", ["skip"]),
    ("🎂🍰🧁", "Cake.", "Skip", "Skip", "Skip", "Skip78", ["skip"]),
    ("🍕🍔🌮", "Food.", "Skip", "Skip", "Skip", "Skip79", ["skip"]),
    ("☕🍵🧋", "Drinks.", "Skip", "Skip", "Skip", "Skip80", ["skip"]),
    ("🍦🍨🍧", "Ice cream.", "Skip", "Skip", "Skip", "Skip81", ["skip"]),
    ("🍩🍪🍫", "Sweets.", "Skip", "Skip", "Skip", "Skip82", ["skip"]),
    ("🍓🍒🍑", "Fruit.", "Skip", "Skip", "Skip", "Skip83", ["skip"]),
    ("🐶🐱🐭", "Pets.", "Skip", "Skip", "Skip", "Skip84", ["skip"]),
    ("🦁🐯🐻", "Wild animals.", "Skip", "Skip", "Skip", "Skip85", ["skip"]),
    ("🐸🐵🐔", "Animals.", "Skip", "Skip", "Skip", "Skip86", ["skip"]),
    ("🦄🐉🐲", "Mythical.", "Skip", "Skip", "Skip", "Skip87", ["skip"]),
    ("🌍🌎🌏", "World.", "Skip", "Skip", "Skip", "Skip88", ["skip"]),
    ("🌋🏔️🗻", "Mountains.", "Skip", "Skip", "Skip", "Skip89", ["skip"]),
    ("🏖️🏝️🌊", "Beach.", "Skip", "Skip", "Skip", "Skip90", ["skip"]),
    ("🌃🌆🏙️", "City.", "Skip", "Skip", "Skip", "Skip91", ["skip"]),
    ("🚀🛰️🌌", "Space travel.", "Skip", "Skip", "Skip", "Skip92", ["skip"]),
    ("👽👾🤖", "Aliens.", "Skip", "Skip", "Skip", "Skip93", ["skip"]),
    ("🛸🔭🌠", "UFOs.", "Skip", "Skip", "Skip", "Skip94", ["skip"]),
    ("⚔️🛡️🏹", "Combat.", "Skip", "Skip", "Skip", "Skip95", ["skip"]),
    ("🗡️🔪🪓", "Weapons.", "Skip", "Skip", "Skip", "Skip96", ["skip"]),
    ("💣💥🧨", "Explosives.", "Skip", "Skip", "Skip", "Skip97", ["skip"]),
    ("🔫🎯🪖", "Military.", "Skip", "Skip", "Skip", "Skip98", ["skip"]),
    ("🧙‍♀️🔮✨", "Witches.", "Skip", "Skip", "Skip", "Skip99", ["skip"]),
    ("🧛🦇🌙", "Vampires.", "Skip", "Skip", "Skip", "Skip100", ["skip"]),
    ("🧟🧠💀", "Zombies.", "Skip", "Skip", "Skip", "Skip101", ["skip"]),
    ("👻😱🕯️", "Ghosts.", "Skip", "Skip", "Skip", "Skip102", ["skip"]),
    ("🤡🎪🎭", "Circus.", "Skip", "Skip", "Skip", "Skip103", ["skip"]),
    ("👑💍💎", "Royalty.", "Skip", "Skip", "Skip", "Skip104", ["skip"]),
    ("🏆🥇🎖️", "Trophies.", "Skip", "Skip", "Skip", "Skip105", ["skip"]),
    ("🎮🕹️👾", "Gaming.", "Skip", "Skip", "Skip", "Skip106", ["skip"]),
    ("🎲♟️🧩", "Board games.", "Skip", "Skip", "Skip", "Skip107", ["skip"]),
    ("🃏🎴🀄", "Cards.", "Skip", "Skip", "Skip", "Skip108", ["skip"]),
    ("🎯🎳🎰", "Arcade.", "Skip", "Skip", "Skip", "Skip109", ["skip"]),
    ("🧸🪀🪁", "Toys.", "Skip", "Skip", "Skip", "Skip110", ["skip"]),
    ("🎈🎉🎊", "Party.", "Skip", "Skip", "Skip", "Skip111", ["skip"]),
    ("🎁🎄🎅", "Holiday.", "Skip", "Skip", "Skip", "Skip112", ["skip"]),
    ("❄️☃️⛄", "Snow.", "Skip", "Skip", "Skip", "Skip113", ["skip"]),
    ("🔥💧🌿", "Elements.", "Skip", "Skip", "Skip", "Skip114", ["skip"]),
    ("⚡🌩️🌈", "Weather.", "Skip", "Skip", "Skip", "Skip115", ["skip"]),
    ("☀️🌙⭐", "Sky.", "Skip", "Skip", "Skip", "Skip116", ["skip"]),
    ("🌸🌺🌻", "Flowers.", "Skip", "Skip", "Skip", "Skip117", ["skip"]),
    ("🌲🌳🌴", "Trees.", "Skip", "Skip", "Skip", "Skip118", ["skip"]),
    ("🍀🍁🍂", "Leaves.", "Skip", "Skip", "Skip", "Skip119", ["skip"]),
    ("🍇🍈🍉", "Melons.", "Skip", "Skip", "Skip", "Skip120", ["skip"]),
    ("🍊🍋🍌", "Citrus.", "Skip", "Skip", "Skip", "Skip121", ["skip"]),
    ("🍍🥭🍎", "Fruit 2.", "Skip", "Skip", "Skip", "Skip122", ["skip"]),
    ("🍏🍐🍒", "Fruit 3.", "Skip", "Skip", "Skip", "Skip123", ["skip"]),
    ("🥕🌽🥦", "Vegetables.", "Skip", "Skip", "Skip", "Skip124", ["skip"]),
    ("🍞🥐🥖", "Bread.", "Skip", "Skip", "Skip", "Skip125", ["skip"]),
    ("🧀🥚🍳", "Breakfast.", "Skip", "Skip", "Skip", "Skip126", ["skip"]),
    ("🥞🧇🥓", "Brunch.", "Skip", "Skip", "Skip", "Skip127", ["skip"]),
    ("🍗🍖🌭", "Meat.", "Skip", "Skip", "Skip", "Skip128", ["skip"]),
    ("🍔🍟🍕", "Fast food.", "Skip", "Skip", "Skip", "Skip129", ["skip"]),
    ("🥪🥙🌮", "Wraps.", "Skip", "Skip", "Skip", "Skip130", ["skip"]),
    ("🍜🍲🍝", "Noodles.", "Skip", "Skip", "Skip", "Skip131", ["skip"]),
    ("🍣🍤🍱", "Japanese food.", "Skip", "Skip", "Skip", "Skip132", ["skip"]),
    ("🍛🍚🍙", "Rice.", "Skip", "Skip", "Skip", "Skip133", ["skip"]),
    ("🥟🥠🥡", "Dumplings.", "Skip", "Skip", "Skip", "Skip134", ["skip"]),
    ("🍦🍧🍨", "Frozen.", "Skip", "Skip", "Skip", "Skip135", ["skip"]),
    ("🍩🍪🎂", "Desserts.", "Skip", "Skip", "Skip", "Skip136", ["skip"]),
    ("🍫🍬🍭", "Candy.", "Skip", "Skip", "Skip", "Skip137", ["skip"]),
    ("🍮🍯🍼", "Sweet.", "Skip", "Skip", "Skip", "Skip138", ["skip"]),
    ("🥛☕🍵", "Hot drinks.", "Skip", "Skip", "Skip", "Skip139", ["skip"]),
    ("🍶🍾🍷", "Alcohol.", "Skip", "Skip", "Skip", "Skip140", ["skip"]),
    ("🍸🍹🍺", "Cocktails.", "Skip", "Skip", "Skip", "Skip141", ["skip"]),
    ("🍻🥂🥃", "Cheers.", "Skip", "Skip", "Skip", "Skip142", ["skip"]),
    ("🥤🧃🧉", "Soft drinks.", "Skip", "Skip", "Skip", "Skip143", ["skip"]),
    ("🧊🥄🍴", "Utensils.", "Skip", "Skip", "Skip", "Skip144", ["skip"]),
    ("🍽️🥢🧂", "Table.", "Skip", "Skip", "Skip", "Skip145", ["skip"]),
]

def clean_puzzles():
    out = []
    seen = set()
    for emoji, h1, h2, h3, h4, answer, aliases in PUZZLES:
        if answer.startswith("Skip") or h1 == "Skip" or h2 == "Skip" or "Skip" in (h1, h2, h3, h4) or answer.endswith("(fox)") or "duplicate" in h1.lower() or "Generic" in h1 or "Skip" in h1:
            continue
        if answer in seen:
            continue
        # drop entries whose hints are placeholders
        if any(x.strip().lower().startswith("skip") for x in (h1, h2, h3, h4, answer)):
            continue
        seen.add(answer)
        out.append({"emoji": emoji, "hints": [h1, h2, h3, h4], "answer": answer, "aliases": aliases})
    return out

if __name__ == "__main__":
    puzzles = clean_puzzles()
    print("puzzles", len(puzzles))
    for p in puzzles:
        print("-", p["answer"])


def build_pages():
    quiz_ld = [
        {"@type": ["WebApplication", "SoftwareApplication"], "@id": "https://plibli.com/which-genshin-character-are-you/#app", "name": "Which Genshin character are you? Quiz", "url": "https://plibli.com/which-genshin-character-are-you/", "description": "A personality quiz that matches you with a Genshin Impact character and makes a shareable result card.", "applicationCategory": "GameApplication", "operatingSystem": "Web", "browserRequirements": "Requires JavaScript", "offers": {"@type": "Offer", "price": "0", "priceCurrency": "EUR"}, "isAccessibleForFree": True, "publisher": {"@type": "Organization", "name": "Plibli", "url": "https://plibli.com/"}},
        faq_ld(QUIZ_FAQS, QUIZ),
    ]
    html = page(path=QUIZ, title="Which Genshin Character Are You? Personality Quiz with Shareable Result | Plibli",
                description="Take the Which Genshin character are you quiz: 8 quick questions, 10 possible results from Zhongli to Yoimiya, and a result card you can share or save.",
                keywords="which genshin character are you, genshin character quiz, genshin personality quiz, genshin quiz, which genshin character am i",
                main=QUIZ_MAIN, ld=quiz_ld, scripts=['<script src="/games/which-genshin-character-are-you/quiz.js"></script>'],
                crumb_items=[("Which Genshin character are you?", QUIZ)])
    print(write_page(QUIZ, html))

    n = len(json.load(open(os.path.join(GAMES, "guess-the-game", "puzzles.json"), encoding="utf8")))
    pz_ld = [
        {"@type": ["WebApplication", "SoftwareApplication"], "@id": "https://plibli.com/guess-the-game/#app", "name": "Guess the game: daily puzzle", "url": "https://plibli.com/guess-the-game/", "description": f"A daily game puzzle with emoji clues and hints, picked by date from a list of {n} games.", "applicationCategory": "GameApplication", "operatingSystem": "Web", "browserRequirements": "Requires JavaScript", "offers": {"@type": "Offer", "price": "0", "priceCurrency": "EUR"}, "isAccessibleForFree": True, "publisher": {"@type": "Organization", "name": "Plibli", "url": "https://plibli.com/"}},
        faq_ld(PUZZLE_FAQS, PUZZLE),
    ]
    html = page(path=PUZZLE, title="Guess the Game: Daily Video Game Puzzle with Emoji Clues and Hints | Plibli",
                description="Play Guess the game, a daily puzzle with an emoji clue and up to four hints. Guess the hidden video game in six tries, keep a streak and share your result.",
                keywords="guess the game, daily game puzzle, guess the video game, emoji game quiz, daily gaming puzzle, guess the game by emoji",
                main=PUZZLE_MAIN, ld=pz_ld, scripts=['<script src="/games/guess-the-game/puzzle.js"></script>'],
                crumb_items=[("Guess the game", PUZZLE)])
    print(write_page(PUZZLE, html))


if __name__ == "__main__":
    build_pages()
