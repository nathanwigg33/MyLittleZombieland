# My Little Zombieland

A cozy zombie survival game made to play on iPhone (Add to Home Screen) or any browser. It's a sister game to My Little Promise Land and uses the same look and controls.

**Version 1 (now):** You start at a run-down camp with little food and supplies: an old tent, a campfire, a storage crate, a rain barrel and a fence with 10 holes and several cracked posts. Chop trees, break rocks and clear weeds for wood, stone and fiber. Build fences, gates, stone walls and torches (Bag → Build) and place them with the big button. Dig soil with the hoe and plant seeds. Crops and the rain barrel work in **real time, even while the game is closed**, and watered crops grow twice as fast. Eat crops to keep your food up.

Zombies roam the woods all day in little groups (up to 6 at a time on day 1, more as the days go on) and charge you from 9 tiles away. At **9 pm every night a horde comes**: 11 zombies on night 1, then 3 more each night. From night 2 some are red **runners**: fast but fragile. Zombies get tougher from day 3. They walk to you and chew through any fence in the way. Bonk them with your bat, fix cracked fences with wood, and once the horde is gone, sleep in your tent. If you get knocked out you wake up in your tent the next morning, minus some of what you were carrying (never your tools).

Goals at the top of the screen walk new players through it all.

Controls: drag on the left side of the screen to walk. The big button swings your bat or uses what you're holding (hold it to keep swinging), and opens gates and fixes fences when a ! shows. The small button switches items. 🔨 opens the Build menu. On a keyboard: WASD, Space, 1–8, Q to switch, B to build, I for the bag.

## Files
- `public/index.html` — the page
- `public/css/style.css` — shared look (from Promise Land); `public/css/zombie.css` — Zombieland additions
- `public/js/core.js` — art loading, sound
- `public/js/character.js` — character look + creator (shared)
- `public/js/world.js` — the homestead map, terrain, fences and object drawing
- `public/js/game.js` — player, bat, zombies and their path-finding, building, crops, rain barrels, day & night, HUD, saving
- `public/art/` — sprite sheet (shared with Promise Land) and logo; `tools/make_logo.py` builds the logo and app icons

Each player's camp is saved on their own device. Hosted on Cloudflare Workers (static assets), deployed automatically on push to `main`.

Art: Sunnyside World by danieldiggle (danieldiggle.itch.io/sunnyside). Pixelify Sans font (SIL Open Font License).
