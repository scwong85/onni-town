# L4: Doors to go in at, and things to make

**Asked for:** many more things to do; far more crafting, with things that are of use in daily life; town restoration; people from the other districts and what they can teach; and buildings you can enter. **Status: built, to be play-tested** (the last section says what is left for later).

## 1. Crafting

One bench, six drawers, about seventy things. Everything has a use:

| Drawer | What it is for | For example |
|---|---|---|
| Materials | what the rest is made from | planks, nettle twine, yarn, felt, dye, paper, paint |
| Tools and wear | made once, in use from then on | landing net, crab pot, garden gloves, apron, cold frame, rain barrel, insoles |
| For the day | used up, and good until tonight | foot salve, bait balls, candles, ink, a packed lunch, wrapping paper |
| For the room | makes it cosier: suppers earn more hearts | lanterns, paintings, a music box, a ship in a bottle |
| To give or sell | for the crate and for people | spoons, bowls, hats, soap, kites |
| The larder | what you catch and grow is worth more, and keeps | smoked herring, jam, pickles, cordial |

What a thing does is a small **perk** in JSON (`bites`, `pots`, `pick`, `talk`…). Tools, wear, today's goods, menus and town projects all use the same list, so new ones need no code (`bonus` in `sim/living.ts`).

## 2. New teachers

Making (Lumi, four lessons) and knitting (Kaisu, three) live here. **Five people from other districts** come to Noora's café, one each weekday, and teach two lessons each. The lessons are true, like all the others.

| Day | Who | From | Skill | What you learn about the world |
|---|---|---|---|---|
| Monday | Veikko, woodcarver | the Hill | Carving | the grain of wood; what the rings of a tree tell |
| Tuesday | Greta, smokehouse | Fog Point | Smoking and keeping | how salt keeps food; what smoke does, and which wood |
| Wednesday | Kerttu, herb gatherer | the Lighthouse Cliffs | Herbs | why nettles sting; how to be sure of a plant |
| Thursday | Wei, lantern maker | Chinatown | Paper | how paper holds together; why a fold is strong |
| Friday | Meri, painter | the Lighthouse Cliffs | Painting | where blue came from; why shadows have a colour |

## 3. Doors

Six buildings: the café, the bakery, the post office, the clock tower, the school library and Elsa's honey kitchen. Stand on the doorstep and press Interact. Inside is a room to look into, like your own (you don't walk about in it), with whoever is there just now, something to buy or use, and an hour's work. New jobs: sorting letters, serving tables, mending clockwork.

## 4. Town projects

Ten, on Halla's list in the post office. Materials and coins go in bit by bit; what is paid for stands the next morning, in the town, and helps you every day (Eino's jetty: one more bite; a glasshouse: pots a night quicker). They are what coins are for once the tools are bought.

What the bots say (`sim/livingcheck.ts`): somebody who does a bit of everything builds the first around day 5, then one about every four days, and the last ones in the second month. The night boat pays half from the fourth of a kind on, so that one crop is not the answer to everything. A bot still ends up with more coins than it can spend from about the fifth week; *a parcel for yourself* (250 coins, four surprises) is the first thing without an end to spend them on. Whether a person gets that rich is a question for the play test.

## 5. Later

All of this has since been built, see `L5-beyond-the-canal.md`. Teachers planned but not built: Liisa (goats and cheese), Lin (tea, the long way), Ole (boats), Henrik (knots), Arvo (reading the sky), Rolf (sea angling), Ning (drums). Visiting their districts yourself in Town life. Rooms you can walk about in.
