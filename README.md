# My Little Zombieland

A cozy zombie survival game made to play on iPhone (Add to Home Screen) or any browser. It's a sister game to My Little Promise Land and uses the same look and controls.

The title screen has three modes: **Campaign** (50 levels), **Shooting Range** and **Town Rounds**. (The original camp/farming mode has been removed from the menu; its code is still in game.js because the other modes share its engine.)

## Town Rounds
Pick **Town Rounds** on the title screen for an endless, round-based mode in the walled town of Hollow Creek, in the spirit of classic "zombies" modes:
- You start in the **Town Square** with a pistol, your bat and 500 points. Zombies tear boards off the windows to get in. Hold the button at a window to board it back up (+10 each).
- The town is cluttered with crates, barrels, boulders, carts and bushes, so you can't just run in circles.
- Points: +10 per hit, +50 per kill, +120 for a melee kill. Spend them on **doors** to open the Market Street, Old Inn and Smithy Yard; a few **wall buys** (lit boards: Pistol ammo, Double-Barrel, Tommy Gun, Lever Rifle, and the Machete, which replaces your bat; buy a gun again for ammo); the **Mystery Box** (950) for everything else: Six-Shooter, Pump Shotgun, Nail Gun, Blunderbuss, Burst Rifle, Ranger AR and Warhawk assault rifles, Big Bertha, Long Tom sniper, Crossbow, Ray Blaster, Torch Spitter, Frost Blower (freezes zombies), Boom Tube, Grinder minigun and the Zapper; it never starts in the Town Square, and it flies off to another spot when a teddy bear appears or when you take a wonder weapon out of it (Zapper, Ray Blaster, Grinder or Boom Tube); and **perk machines**: Tough Tonic (twice the health), Quick Cola (faster reload), Double Fizz (faster, harder shots), Second Wind (get back up once; you can only buy it twice per game, and going down costs you all your perks).
- Turn on the **power** in the Old Inn to wake up the perk machines (Second Wind works without it). The street lamps flicker on one by one across town, the houses light up, and the whole town gets brighter.
- Power-ups drop now and then: Max Ammo, Insta-Kill, Double Points, Kaboom and Carpenter.
- Each round has more zombies (6 in round 1, then 5 more each round after round 5, up to 80), and they get a little faster every round. Their health grows slowly and stops growing at round 11, so the late rounds are about crowds and speed, not bullet sponges. Max Ammo refills upgraded guns to their full upgraded ammo; from round 2 some jog and from round 4 some sprint. Zombies take a little over a second to tear off each window board. The bat has a short cooldown between swings. It takes 2 bites to go down (4 with Tough Tonic), and every zombie around you can bite at the same time, so running through a horde is deadly. Health comes back when you haven't been bitten for a few seconds. Your best round is saved.
- You carry two guns (the two slots on the bar) and your melee weapon has its own button: swing the bat or Machete any time without putting your gun away (F on a keyboard).
- Guns aim for you at the nearest zombie you're facing toward. Hold the button to keep firing. Guns only reload on their own when empty; tap ↻ (or R on a keyboard) to reload early.
- You get 10 seconds before round 1, and 20-second breaks after rounds 1 and 2. Early rounds spawn slowly.
- Wall guns are lit-up boards with their name and price showing when you're near. Better ones unlock in later rounds: Pistol and Double-Barrel from the start; Tommy Gun and Machete in round 3; Lever Rifle in round 5. The Mystery Box can give any of its guns in any round, even round 1 (the strongest ones are a little rarer).
- Every gun fires while you hold the button. Pressing the button to buy something or board a window never fires your gun.
- **Upgrade Anvil** (Smithy Yard, needs power): upgrade the gun you're holding twice: 5,000 for level 2 (about twice the damage, 50% more ammo, new name) and 8,000 for level 3 (★, much stronger, double ammo).

Controls: drag on the left side of the screen to walk. The big button swings your bat or uses what you're holding (hold it to keep swinging), and opens gates and fixes fences when a ! shows. The small button switches items. 🔨 opens the Build menu. On a keyboard: WASD, Space, 1–8, Q to switch, B to build, I for the bag.

## Driftwood Bay (second Town Rounds map)
Tap **Town Rounds**, then pick **Driftwood Bay**: a seaside town where a river runs into the ocean. Every building, path and prop is placed by hand.
- **Five areas:** the Boardwalk (start), the Fishing Village (through the gate, 750), Lighthouse Cliffs (across the drawbridge), Boathouse Cove (through the rockslide, 1250, or by raft) and Gull Island.
- **Water:** you can never walk in it, but zombies swim (slowly) and climb out of the river and the ocean next to every area you've opened.
- **Raft:** ring the bell to call it; ride it across the river between the two landings (250). It only ever runs that one crossing.
- **Drawbridge:** lower it to reach the cliffs (1000). Raise it for 25 seconds (500) to make zombies swim.
- **Rope bridge** to Gull Island (1500), or walk the sandbar at low tide. The tide turns every 3 rounds, and the sea washes you back to shore if you're still on the bar.
- **Zap trap** on the pier (needs power, 750, lasts 20s, 45s to recharge). Fishing nets (the buoy lines) keep zombies from swimming near the pier, so stand at the end of the pier and every zombie has to walk down it, through the trap. There is a switch at both ends. Plus **fuel barrels** you can shoot (they chain-react), and the power switch at the lighthouse.
- **Escape:** there is a hidden way off the map. No signs point to it.

<details><summary>Spoiler: how to escape</summary>

1. Turn on the power. Three glowing green message bottles appear: in the river near the cove, behind the blue house in the village, and in the water beside the pier. Shoot all three.
2. The lighthouse light turns green. Every so often the beam stops and lights up a patch of sand (west beach, east beach below the cliffs, or Gull Island). Hit the glowing patch 3 times with your melee weapon to dig up the **Captain's Key**.
3. Use the key on the padlocked boathouse door in the cove. The **Engine** rolls out.
4. Kill 15 zombies with the zap trap. The **Ship's Wheel** washes up next to the pier.
5. Start the next round: **the Captain** (a big gold zombie in a captain's hat) walks out of the sea. Insta-kill and Kaboom don't work on him. He drops the **Propeller**.
6. Fix the boat at the end of the pier, hold out for 90 seconds, then get in.
</details>

## Dead Mall (third Town Rounds map)
Tap **Town Rounds**, then pick **Dead Mall**: an abandoned shopping mall about 3 times the size of the other maps (90 × 64 tiles), seen from above with rooftops between the shops.
- **Shaped rooms:** a round Grand Rotunda with a fountain and clock tower, a half-moon Food Court (start) with six food stands, an L-shaped Department Store with cut corners, an octagon Arcade, a round Toy Store, a fan-shaped movie theater behind the Cinema lobby, a Sports Shop with a round basketball court, and the Loading Dock.
- **Doors:** security shutters you buy open (750–1250). The outer shops connect in a ring around the rotunda, so you can run big loops.
- **Zombies** break in through the boarded glass doors on the outside walls, and drop out of the ceiling vents inside.
- **The Mall Express:** a little train on an oval track around the fountain with four stops. Call it to your stop, or ride to the next one (250). It runs over any zombie on the track.
- **Three traps** in the corridors, each with a switch at both ends (they need the power on): the **Turnstile Zapper** (Rotunda ↔ Food Court, 750), the **Popcorn Furnace** (Rotunda ↔ Cinema, 1000) and the **Revolving Blades** (Rotunda ↔ Department Store, 750).
- **The Mall Cop:** a big boss zombie in a security cap with lots of health. Insta-Kill and Kaboom don't work on him. He shows up in round 6 and every 4 rounds after that, and drops a Max Ammo (+500 points).
- The power switch is in the Cinema lobby; the Upgrade Anvil is in the Toy Store.
- **Escape:** there is a hidden way out. No signs point to it.

<details><summary>Spoiler: how to escape the mall</summary>

1. Turn on the power. Then shoot the heads off the three mannequins (Department Store, Sports Shop, Toy Store). A clock starts chiming: the clock on the rotunda fountain turns green.
2. The prize counter in the Arcade opens. Run over 20 zombies with the Mall Express to earn 20 tickets, then trade them for the **Security Keycard**.
3. Use the keycard on the locked Security Office door in the Loading Dock. The **Truck Keys** are inside.
4. Start the next round: a Mall Cop with a car battery on his back comes for you. He drops the **Truck Battery**.
5. Start the delivery truck in the Loading Dock, hold out for 90 seconds while the dock door opens, then get in.
</details>

**Mystery Box odds (all maps):** wonder weapons (Zapper, Ray Gun, Minigun, Boom Tube) only come out about 4% of the time per spin.

## Atomic Acres (fourth Town Rounds map)

An original map: a tiny 1950s test town out on a desert bomb range. Pick it from the map list in Town Rounds.

- **The layout:** three big pastel houses (Yellow, Mint and Pink) curve around a round cul-de-sac. Each house has three rooms and a fenced back yard, and the Pink House has a garage. The Rocket Diner sits on the road out of town, the road itself is closed off, and nearby are a bus stop, a fenced playground (slide, merry-go-round, sandbox, seesaw) and the water tower.
- **Zombies** claw up out of the sand in the desert and the back yards, and break in through boarded windows.
- **You start in the Mint House back yard** and buy your way through town: the back door into the Mint House (750), then the Mint House front door out to the cul-de-sac (1000), then the Yellow House (1000), the Pink House (1000) and the Rocket Diner (1250).
- **The Upgrade Anvil is a challenge here:** turn on the power in the diner kitchen, then charge three fuse boxes, one in the far bedroom of each house. Each one takes about 22 seconds, and you have to stay close while zombies pour in; walk away and it stops charging. Once all three are charged, the fallout shelter hatch in the middle of the cul-de-sac opens and the anvil rises out of it. Upgrades on this map cost double (10,000 / 16,000).
- **Perks:**
  - Second Wind: in the starting back yard.
  - Tough Tonic: in the Yellow House living room.
  - Quick Cola: in the Mint House kitchen.
  - Double Fizz: in the garage.
- **Mystery Box:** starts in the back yard, then moves between eight spots. There's only ever one box.
- **Wall guns:**
  - SMG: on the Mint House front.
  - Shotgun: in the Yellow House kitchen.
  - Rifle: in the Pink House bedroom.
  - Machete: in the diner.
  - Pistol ammo: on the back yard fence.
  - Shotgun: in the garage.
- **Ice Cream Truck** (750): it plays a jingle, every zombie runs to the truck, and after 10 seconds the freezer blows and wipes out everything nearby.
- **Boss:** Major Meltdown, a glowing zombie in a radiation suit. He first shows up around round 8, then about every 5 rounds.
- **Hidden:** shoot all six plastic flamingos hidden around town for a free perk, Max Ammo and 2000 points.

## Campaign (50 levels)
Tap **Campaign · 50 levels** on the title screen. Each level is a short fight in one of five small arenas: **Maple Street** (levels 1–10), **Gas Station** (11–20), **Schoolyard** (21–30), **Junkyard** (31–40) and **Hospital** (41–50).
- **Every level:** kill a set number of zombies. Every 10th level is a boss fight.
- **It gets harder through numbers:** zombie health stays low (10 on level 1, slowly rising to a cap of 32 around level 38), but each level sends a lot more of them: 29 on level 1, 70 by level 10, about 160 by level 30 and about 250 by level 49. More can be on screen at once (15 at the start, up to 64), they spawn faster and in bigger groups, and more of them sprint. To keep up you need guns with bigger mags, faster fire and reloads, and guns that hit several zombies at once.
- **Bosses:** each of the five bosses has its own outfit (Big Bertie's chef hat, apron and cleaver; Grease Monkey's overalls, goggles and wrench; Coach Krunch's cap, track jacket and whistle; Scrap King's scrap crown, cape and scepter; Patient Zero's glowing spines and hospital gown), glowing eyes and a pulsing aura.
- **Special zombies:** a few purple **Spitters** (only 1 at a time early on, up to 3 later) stop at a distance and lob acid that leaves burning puddles (from level 3). Yellow **Boomers** run at you and explode, so shoot them from far away; the blast hurts other zombies too (from level 5).
- **It gets harder:** zombies get tougher, faster and more numerous, runners show up from level 2, zombies come in groups, and big slow **tank** zombies show up from level 4. Your health only heals slowly, and power-ups are rare. You probably won't beat every level on the first try: that's what the shop is for.
- **Restart:** the "Restart campaign" button under the level grid wipes your levels, coins and upgrades so you can start fresh (tap twice to confirm).
- **Coins:** every zombie, survivor and crate gives coins, and you **keep them even when you lose**. Winning adds a level bonus (×1.5 the first time).
- **The shop** (between levels): 
  - **Guns:** buy 20 guns and upgrade each one 5 times (more damage, bigger mags, faster reloads). Choose the 2 you take into a level.
  - **Perks:** Quick Hands, Trigger Finger, Scavenger (more coins), Lucky Charm, Medic, Second Wind.
  - **Gadgets:** grenades, turrets, barricades and airstrikes. You carry them into a level and use them with the round buttons next to your gun buttons.
  - **You:** Max Health, Armor, Running Shoes, Heavy Hitter (bat damage).
- Progress and coins are saved on your device.

## Shooting Range (third mode)
Pick **Shooting Range** on the title screen to try every weapon. All 21 weapons hang on a gun rack along the back wall and are free to take; the Upgrade Anvil is free too and cycles a gun through level 2, level 3 and back. Spare ammo never runs out. Fifteen practice zombies stand in lanes at different distances and pop back up 1.5 seconds after you drop them. The big red button sends a wave of 10 real zombies that chase you (each wave is tougher than the last), and nothing can hurt you here.

## Files
- `public/index.html` — the page
- `public/css/style.css` — shared look (from Promise Land); `public/css/zombie.css` — Zombieland additions
- `public/js/core.js` — art loading, sound
- `public/js/character.js` — character look + creator (shared)
- `public/js/world.js` — the homestead map, terrain, fences and object drawing
- `public/js/game.js` — player, bat, zombies and their path-finding, building, crops, rain barrels, day & night, HUD, saving
- `public/js/bay.js` — Driftwood Bay: the hand-built beach/river map, raft, bridges, tide, trap, fuel barrels and the hidden escape quest
- `public/js/rounds.js` — Town Rounds: the town map, guns, points, doors, Mystery Box, perks, power-ups and rounds
- `public/art/` — sprite sheet (shared with Promise Land) and logo; `tools/make_logo.py` builds the logo and app icons

Each player's camp is saved on their own device. Hosted on Cloudflare Workers (static assets), deployed automatically on push to `main`.

Art: Sunnyside World by danieldiggle (danieldiggle.itch.io/sunnyside). Pixelify Sans font (SIL Open Font License).
