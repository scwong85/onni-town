# The gameplay plan: one loop for story, animals and rounds (for review)

Status: **M37, M38 and M39 built (2026-12-23) and M41 built without the swing (2026-12-24), waiting for play tests**; the first two moves slices (`R-platformer-moves.md`) are built; **M40 is built (2026-12-25): all six parts of Ronja's story and of the four other couriers' own**, from the title's *Story* button, waiting for play tests (`docs/story-writing.md`); M42 onwards not started. Plan written 2026-12-22. No spoilers. What differs from this plan is listed in `CHANGELOG.md`.

This replaces the gameplay parts and the milestone lists of `S0-story-mode.md` and `R-collect-loop-research.md`. Those two stay as background: the research, the sources and the technical detail. Where they disagree with this file, this file wins.

## 1. The game in three sentences

You are a courier with an animal at your side and a letter in your bag. **The weather decides what is out there, the mail decides what you need, and the letter decides what kind of person you are.** Everything you do in a day opens a new place, a new friend or a new question for tomorrow.

## 2. What was wrong, and what fixes it

| You said | Cause | Fix |
|---|---|---|
| Every day feels the same | Weather and place change the pay, never the job | Seven kinds of day, and animals that only appear in certain places and weather |
| The Stamps feel the same | None of the 201 you can pick costs you anything | Bargains: a new rule, and a price |
| Nothing left to aim for | Only "one more ascension" is open | Goals of every length (section 3) |
| I'd like story, choices, lore | It is there, but only in letters | Story mode |

## 3. The loop

**One day**

1. **Evening before.** Tomorrow's card shows the district, the weather and the kind of day. You choose **which animal comes**.
2. **Out.** You move through town with your skills and the Hook, and meet what this weather brings.
3. **The job.** A round, a climb, a storm... Your animal is the answer to some of the mail, not to all of it.
4. **The letter.** Some days one delivery asks something of you: deliver, hold, return or open.
5. **Evening.** The field book writes down what happened. You cook, teach, talk, and see tomorrow's card.

**Goals that are open at the same time**

| Length | The goal |
|---|---|
| Seconds | The right line, the right throw, the right animal |
| Minutes | "It's foggy. The owl is out." |
| A day | Today's job, today's letter |
| A few days | The next district's challenge, and its postmark |
| Weeks | A full skill branch, a full team, the end of the story |
| Always | The field book, the other origins, ascension |

## 4. Three things grow, and nothing else does

To stay one game, every system must belong to one of these.

| | What grows | How | What it is for |
|---|---|---|---|
| **You** | Skills | A small tree. A point per chapter and per postmark | How you move and hand over |
| **Your friends** | Animals | Met in the world; tricks taught | Which mail and which places you can take on |
| **The town** | Places and people | Your choices and postmarks | Who trusts you, and how it ends |

**Cut from the earlier plans, because these three already do their job:**
- The four "ways" (Heart, Wit, Nerve, Craft). A reply is opened by something real instead: **a fact you know, a person who trusts you, or the animal beside you.**
- The three Stamp slots in story mode. The animal is your preparation.
- The standing dials. The story page says in words where each side stands.
- Levels, XP, random stats, daily streaks.

## 5. The parts

### 5.1 The Mail Hook
- Catches **fixed hooks only** (lamps, masts, cranes, bell frames), 8–15 per district.
- Three steps: pull yourself; pull things to you; swing.
- Each courier uses it differently (`S0-story-mode.md`, section 6).

### 5.2 Animals
- **Meet:** a place, a time, often a weather. Signs and gossip come first.
- **Befriend:** a small hands-on moment, never luck. Walk with the fox; chase the otter; land softly by the puffin.
- **Bring:** one at a time. Wilma brings four; that stays hers.
- **Help:** each is good with one kind of mail and opens one kind of place. A good match is announced and pays a star. A bad match is only slower.
- **Teach:** one animal can learn one trick from another whose page is full.
- **Remember:** you name it, and the field book keeps your days together.

| Seven to start | Good with | Three later | Good with |
|---|---|---|---|
| Corgi | Riddle addresses | Puffin | Fragile mail, ledges |
| Seal | Cold and wet mail, water | Owl | Fog and night |
| Cat | Dropped mail, small gaps | Reindeer | Hot mail, deep snow |
| Pelican | Thrown mail, boats | | |
| Goat | Heavy mail, steep paths | | |
| Fox | Secret mail | | |
| Otter | Urgent mail, canals | | |

### 5.3 Seven kinds of day
| Day | The new thing you do | Animals that shine |
|---|---|---|
| **Round** | Deliver, with a full map of small goals | Any |
| **Climb** | One thing to the top of somewhere | Goat, puffin |
| **Follow** | Keep someone in sight, unseen, over the roofs | Fox, cat |
| **Question** | Work out who, where or when | Corgi, owl |
| **Storm** | Save what you can; you can't save it all | Seal, reindeer |
| **Hand-over** | Place people in a chain across a gap | Pelican, otter |
| **Quiet** | No parcels. Walk, meet, cook, talk | The one you haven't got to know |

In the story, no two days in a row are the same kind, and at most half are rounds.

### 5.4 District challenges
- Eight districts, eight post keepers: Halla, Mrs Pip, Liisa, Meri, Olli, Maja, Brynja and Mei.
- Each sets one hard day, made of **one kind of day and one kind of mail**. Try again whenever you like, with another animal or another route.
- Passing gives a **postmark** for your satchel and a skill point. In the story it is also how a community starts to listen to you.

| First three | Kind of day | Mail |
|---|---|---|
| Meri, the cliffs | Climb | Fragile |
| Olli, the Island | Storm | Wet and urgent |
| Mei, Chinatown | Hand-over | Hot |

### 5.5 Skills (story)
Built 2026-12-24 as a tree with ranks, prerequisites, experience and levels: see the note in `S0-story-mode.md`, 5.2b.
- Three branches: the courier's two subclasses, and shared moves (glide, double jump, dash, Hook).
- About 12 skills, about 8 points in one origin, every one a new thing you can do.
- Moves are taught by people. Points can be moved freely on a quiet day.

### 5.6 The letter
- About 25 in the story. **Deliver, hold, return or open.** A held letter takes a satchel slot until you decide.
- This is the one choice that reaches everything: who trusts you, what you know, how districts vote, and which ending you get.

### 5.7 People
- The other four couriers live in town with their own origins, opinions and secrets.
- **An animal comes every day; a person comes on challenge days.** You choose who, and they bring their own move.
- Trust is shown in words. It decides who stands by you at the end, and who leaves.

### 5.8 Bargains (rounds)
- Ten Stamps that change a rule and take something away. At most two in a book. The shop always shows one.

## 6. How the parts feed each other

| This... | ...gives you |
|---|---|
| Weather | An animal you can't meet on other days |
| An animal | A way into a place, and an answer to one kind of mail |
| A place | Hooks, people and signs of the next animal |
| A district challenge | A postmark, a skill point, a community that listens |
| A skill | A line through town, and a gentler way to reach an animal |
| A letter | A fact, or someone's trust |
| A fact or trust | A reply, an ally, a different ending |

**The test for anything added later: if it doesn't feed at least two others, leave it out.**

## 7. Two ways to play, not three

Today there are rounds and free play, and story would make three. I suggest two:

| | **The Town** (story, then free play) | **Rounds** (the roguelite you play now) |
|---|---|---|
| For | A long journey with one courier | A session with a new build each time |
| Lasts | About 25 days, then goes on as free play with the town you shaped | 5 days |
| You grow by | Skill tree | Stamps and Bargains, drawn by luck |
| Animals | Met and befriended here | Bring one you have befriended |
| Hook, matchups | Yes | Yes |
| Kinds of day | All seven | Rounds, plus one climb, storm or hand-over on day 3 |
| Clock | Only on rounds and storms | Always |
| Can you lose? | No. It is remembered instead | Yes |

- **Shared between them:** the animals you know, the field book and outfits. **Not shared:** skills, Stamps, coins, ascension. So your A9 stays fair.
- Free play already keeps your things from day to day and lets you hire couriers; that is most of what the Town needs. **Your free-play save stays as it is** until the story's end can flow into it.

## 8. A first week in the Town (Ronja)

| Day | Kind | What happens |
|---|---|---|
| 1 | Quiet | Another place, another life. You choose one of three animals: cat, corgi or seal |
| 2 | Round | Onni, the harbour. Your first letter that doesn't fit |
| 3 | Question | An address that no longer exists. The corgi would help; did you choose it? |
| 4 | Climb | Henrik teaches the Hook, to get something down from the cliffs. Something is watching from a ledge |
| 5 | Quiet, fog | Nobody needs mail. Tracks lead to the Hill. In the evening you must decide about the letter |

By day 5 you have moved in a new way, made one friend, missed another, and done one thing you can't take back.

## 9. Milestones

One per session. After each, **you play it and answer one question.** A no means we fix it before going on.

| | What | The question |
|---|---|---|
| **M37** (built) | Hook steps 1 and 2; ten Bargains; both in rounds | Does moving feel new, and did a Bargain change how you played? |
| **M38** (built) | Seven animals to meet, matchups, naming, the field book; in free play, and one along in rounds | Did you go out *because of* the weather? |
| **M39** (built) | Climb, storm and hand-over; three district challenges; one such day in each round | Do days differ now? |
| **M40** | Story slice: the week above, with the letter, the first skills and the story checker | Do you want to know what happens next? |
| **Gate** | **Go on, change it, or stop.** Everything up to here stands without the rest | |
| M41 | Puffin, owl, reindeer; teaching; the other five challenges (built 2026-12-24, before M40 was finished: it doesn't depend on the story). **The swing is put off by the owner** | |
| M42 | Rest of Act 1; follow days; couriers as companions; the full skill tree | |
| M43–M46 | One outer community each, with two outcomes | |
| M47 | The vote, the last round, the endings, and on into free play | |
| M48–M51 | One more origin each | |

**Existing work feeds this:** the five pets, bonds, the evening at home, gossip, routines, subclasses, the weather and the Album are all used, not replaced.

## 10. Risks
- **Size.** This is the largest plan so far. The gate at M40 is real: M37 to M39 are worth having on their own.
- **Animals as chores.** If you bring the "right" one without thinking, the matchup has failed. The mail each day is mixed on purpose, so no animal answers all of it.
- **Animals taking over from the couriers.** An animal helps with one kind of mail; it never delivers for you, except in Wilma's pack.
- **Balance.** Each step gets a bot run, and rounds stay within 5 points of today's win rate.
- **Free play loses extra pets.** You can bring three or four there today. One makes the choice matter, but it is a loss.

## 11. What I assumed, for you to check
You hadn't answered these, so I took my own recommendations. Tell me which to change.

1. **Animals and challenges come before the story.**
2. **One animal at a time,** except for Wilma.
3. **New saves meet animals in the world;** the shop sells coats and collars instead. Pets you own stay yours.
4. **A skill tree** in the story, Stamps in rounds.
5. **Two modes:** the story ends in free play. *(New in this plan.)*
6. **No personality stats:** facts, people and animals open replies. *(New in this plan.)*

Already decided by you: M37 first; Ronja first; several endings; no clock on story days except rounds and storms; you stay unspoiled.
