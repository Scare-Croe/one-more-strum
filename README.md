# One More Strum

A single-file practice app: a beginner "Basics" course (parts of the guitar, string numbers and names,
frets and the fretboard, guided tuning, holding the guitar, reading chord charts and tab, keeping time,
**first chords with finger numbers and a "check my chord" listener**, **strumming patterns with a timing exercise**,
a quiz), a tuner, a 33-mission lesson path, a public-domain catalog of 52 songs and exercises, scales and chord drills,
staff + tab notation, chord detection, wait mode, loops, metronome and progress tracking.
Everything runs in your browser; audio is analysed locally and never uploaded.
Each player has their own progress, lessons, tab files and recordings, saved in a normal folder on this computer (Documents\PlayAlong data), so clearing the browser cannot erase them.

Tuner tab: a free tuner plus a guided tuner that walks through the strings one at a time (it waits for you to pluck the next one). Listens for the string you expect (no octave jumps), ignores the sharp first moment of a pluck, shows a mic level meter, and
tells you how far and which way to turn (including a "wrong way" warning).

Tab note: guitar tab is automatically placed in the easiest octave (guitar music is written an octave above
where it sounds), and prefers open strings.

## New: teaching course, chord sheets, tab files
- **Lesson 0, Lesson 1, then the course** (Lessons tab): Lesson 0 is a welcome for someone who has never seen a guitar (parts, strings, frets, tuning pegs, how to hold it, a few chords to listen to, no playing). Lesson 1 is the basics (strings, frets, tuning, first notes, chord pictures, keeping time, quiz). In "First notes" the player presses one string at a time while the app listens, says what went wrong and moves on by itself; the last two notes are the two fingers of Em. A task somebody skips (no microphone, no guitar) stops holding them back once they start the chord lessons. Lessons 2 onward are the guided chord course, each lesson made of short steps that add a chord or two and bring the earlier ones back. A "Your next step" card always says what to do next. The Basics quiz asks plain facts at the lowest levels, and note-finding questions only from Beginner + upward.
- **Guided course** (Lessons tab): teach, try with the app listening, quiz, then play. Chords, switching, and strumming.
- **Chord-sheet import** (Catalog): paste a chord sheet; the chords are turned into a piece to play, and the words are kept above the music if you want them.
- **Tab files** (Tab files tab): open a Guitar Pro or MusicXML file, play it with a full-band synth, mute/solo parts, loop, and turn a part into a mic-scored practice piece. Uses alphaTab (MPL-2.0) from the vendor folder.

- **Make a chord drill** (Catalog → Make my own chord drill): tap chord pictures (the ones you have learned come first) or pick a quick start, set how long each chord lasts, the speed and the number of times round, hear it, then play it. It is saved under Mine, opens again with Edit, and is always played exactly as made, never simplified for the level.
- **Text tabs** (Tab files tab → Paste a text tab): paste the six-line tabs from a web page; the app repairs lost line breaks, finds each tab, and turns the ones you tick into a practice piece that keeps the frets you wrote. Chord names written before the tabs can become a chord drill.

- **Real recordings** (Play along → Real recording): attach your own copy of a song to any piece and it plays in step with the notes or chords. Use headphones so the microphone does not hear the recording.
- **Learn a song you love** (top of the Catalog): choose a music file (or drop it on the page). The app finds the chords in any key, suggests a capo when that gives easier chords, and shows which chords are new to you. Play the song to check them: tap a chord that sounds wrong to change it, remove it or add a missing change, and the timing stays right. Then it teaches the song in small steps: the new chords, the hardest change, one part slowly with the recording, the same part at full speed, the whole song. Each step opens by itself after you pass the one before (60%). "Easy version" suits your level, "Every chord" is the full song. The chord finder is a good guess, not perfect.

- **Levels** (Your level, top of the page): Absolute beginner to Advanced. Each level sets how many chords you get, how often they change, which chords are allowed and the starting speed. Play along simplifies any song to fit, the Catalog shows each song's level and can filter by it, and "Play it as written" ignores your level.

- **Curriculum** (Curriculum tab): five levels (Absolute beginner, Beginner, Advanced beginner, Late beginner, Intermediate+). Each level states what you will learn, gives short guided steps with a "try this" and an "if it is not working yet" tip, and ends with a self-check "ready to move on" list (you tick the boxes; each has a gentler version and a speed ladder). Nothing is locked or scored; you can skip ahead or go back, and a button sets the app level to match. Ticks are saved with the player. Content lives in `CURRICULUM` in the core block of playalong.html.

## From first chord to playing at a party
The guided lessons listen to the player all the way through:
- **Lessons 2 to 12** (guitar): first chords, a first whole song (one chord) in Lesson 2, chords for songs, keeping the rhythm while chords change, waltz time and Happy Birthday, colourful chords and an easy F, picking, fingerpicking, capo and singing, and getting ready for a party. Any step can be skipped to.
- **One-minute changes**: every "Switching" lesson counts how many times you change chord in a minute and keeps your best.
- **Keep the rhythm**: strum a pattern through eight bars of changing chords. Timing and chords are scored separately.
- **Sing and strum**: 13 traditional songs with words (`SING` in the core block). The text `[G:4]words` holds both the chord timing and the lyrics.
- **Party songs** (Lesson 12): "Perform it" hides the chords. Five measured goals make somebody "party ready".
- **Today**: a 15 minute session built only from chords the player already knows. It ends with music: a party song that has not been played for a week, else the song being learned from a file, else a song that fits.
- **Advice names the player's own mistake** (core block, all tested): `changeMove` (what each finger does between two chords), `playedInstead` (a different chord was played, or a string was dead), `minuteAdvice` (which side of a change is slow), `strumWhy` (missed strums caused by a chord change), `runReport` (which chord went wrong in a run). After a weak run the main button is an easier go: half speed, then waiting, then back to the lesson.
- **Nothing is forgotten**: `comeBack` lists lessons that were finished before they worked. They never block anybody. Today brings them back, and the lesson list says "not passed yet".
- **How the parts connect**: the app opens on Lessons. A song from a music file shows up in Lessons, Today, Play along, the Catalog card and the party songs. Chords played right in a piece count as practice for those chords. The Curriculum ticks what the app has heard (`currHeard`), and the chord library opens the lesson for each chord.
- **Play along** draws one block for each bar and one arrow for each strum, in step with the sound (the lane allows for the speaker delay). Songs fit the player: `fitSong` uses the chords they have learned and their best chord changes, `easierKey` moves a song to a key where they know the chords, and the app strums the chords they cannot play yet. It never asks for a chord that is not in the song. In a recording the beats are found with `beatTrack`. There is also a capo setting. The level moves up with the lessons unless the player picks one by hand.

- **Guitar only.** There is no instrument menu. Some shape and tuning tables still hold other instruments for a possible later version.
- **Left-handed players**: Lesson 0 asks, Settings can change it, and every chord picture turns round.
- **Tuner**: strings up to an octave or so out of tune (new guitars) get plain directions instead of silence.

## Listening tests
- `node tests/sound-test.js`: chord, string and tuning checks against a realistic pretend guitar (`tests/guitar-model.js`). Run it after any change to the listening code: plain sine tones hide the problems real strings cause.
- `node tests/playalong-test.js`: do the written chords fit the tunes, does every song fit every kind of player, do strums land on the beat, is the beat found in a recording. In the browser: scenarios playbeat, playphone and playrec.
- `node tests/tour-test.js`: takes both tours on seven phone, tablet and computer screens and checks that every box stays on the screen.
- `node tests/student/student.js <scenario>`: a virtual student in headless Chrome that clicks the real buttons and plays into the real microphone code. Scenarios: human1 to human8 (a clumsy person who follows the lessons strictly, always pressing the main button, and only improves by practice and by advice that names the real mistake; see `tests/student/human.js`; several minutes each, run at most four at once), fallsapart (what is offered after a bad run, and what Today brings back), connected (do the parts know about each other), players (removing a player), course, auto, tune, minute, groove, song, perform, first2 (the first evening), song1 (first song, left-handed), bad1 (messy playing and room noise), bad2 (a new guitar far out of tune), notes (first notes with every likely mistake), nring (talking in the room, plucking over a ringing string), strings (Check each string without a click), learnsong (a song file learned from start to finish), drill (make, play, change and reload a chord drill).

## Run it
Double-click the **One More Strum** icon on your Desktop (made by `Create Desktop Icon.ps1`; run that once). It starts the server in the background and opens the app in its own window. When you close the window the server stops by itself a few seconds later.
`Start One More Strum.bat` does the same thing. For development: `PLAYALONG_KEEP=1 node serve.js` keeps the server running, and `PLAYALONG_DATA` changes the data folder.
(Node.js is bundled in the `node` folder (`node/node.exe`), so nothing needs to be installed; if that folder is missing, install Node.js and the launcher will use it. Use `localhost`, because browsers only allow the microphone on secure origins. The server only answers requests addressed to localhost or 127.0.0.1.)

## Files
- `playalong.html` - the whole app (pitch detector, chord detector, catalog, lessons, UI)
- `serve.js` - tiny local web server
- `tests/test.js` - checks the catalog, lessons, daily plan, achievements, song validation, tab pitches, the
  guitar facts taught in Basics (string pitches, the 5th-fret tuning method, fret math), chord finger numbers and
  strum-timing scoring: `node tests/test.js`

## Adding songs
To learn a song from a music file, use "Learn a song you love" at the top of the Catalog. To type a tune in, use "Type in a tune, note by note" under "Other ways to add music" at the bottom of the Catalog. Notes are `name+octave:beats` (e.g. `F#4:.5`, `R:1` for a rest);
chords are `symbol:beats` (e.g. `Am:4`). Melody and chords must be the same length.

## The One More Strum mantra

> You will get things wrong in this app, a lot. Every guitarist you have ever heard did too. Here, getting it wrong is part of the plan: the app tells you what went wrong, shows you how to fix it, and lets you try again as many times as you like. **The only way to lose is to stop.**

Every feature has to keep this promise:

1. **Tell what went wrong.** A failed try, quiz answer or drill says specifically what happened, in plain words for a beginner. Never just "wrong".
2. **Show how to fix it.** Every failure comes with the next thing to try: a diagram, a tip, a slower speed, a step back to the lesson.
3. **Try again, unlimited.** No lock-outs, no lost lives, no penalty for retrying. Failing never costs XP or progress.
4. **Never punish or shame.** Wording is warm. Mistakes are called normal. Nothing implies the learner is bad at this.
5. **Only stopping loses.** Progress only moves forward, and the app always says what to do next.

## Players and data
- The first screen asks who is playing (no passwords). **Remove a player** on that screen removes any of them, with an Undo (a copy stays in `removed-players` in the data folder). Settings has: rename, switch or remove the player you are, open the data folder, export or import a player file, and **Reset my progress** (a backup copy is saved first).
- Data folder: `players/<player>/progress.json`, `players/<player>/files/` (tab files and recordings), `shared/` (files marked Share with everyone), `removed-players/`.
- A real installer (one .exe) is planned for later.
- A new player gets a welcome and a short tour of the tabs, which ends by pointing at Lesson 0. Settings has Take the tour again.
- Tuner: **Strum check** listens to all the open strings strummed together and says which are out of tune and which way to turn each peg, or "Sounds great!". It finds each string's overtone family in one long spectrum, so a weak bass note can still be measured. It adapts to room noise and gets more sensitive if it hears nothing.

- Chord lessons: **Check each string** (Try step) asks for one string at a time and says whether it rings clearly, is muted or dull, is a fret or two off, or may buzz, with the finger and fret to fix. Pitch, muting and wrong-fret checks are tested on synthetic notes. The buzz check is a guess calibrated on synthetic noise, so it is worded gently.
- Check my chord: when a try does not match, the app also looks at the recording string by string and says which string is probably muted or on the wrong fret (octave pairs are harder to judge, so a muted one can be missed).
- Check my chord no longer says yes just because the chord's notes are present: it also looks string by string, and if a string seems muted or on the wrong fret it says so and does not count the try. An I am sure button counts it anyway.
- Microphone: each player is asked once whether to turn it on automatically (changeable in Settings). The top-bar button is Enable microphone, Mute mic or Unmute mic. Whenever something needs the mic and it is off or muted, a popup explains and the button wiggles.
- Tuner flow needs no clicks while you hold the guitar: guided tuning starts when chosen, listens for the strum when the last string is in tune, and if the strum shows strings still off, takes you back to just those strings, then listens again until it sounds great.

## The online version
The same app as a private website: sign in, and your players, progress and songs follow you to any computer, tablet or phone. The desktop version keeps working on its own and does not share data with it (use Export and Import to move a player).

- `build.js` makes the website in `dist/` from `playalong.html` and `picker.html` (`node build.js`, nothing to install). It swaps the sentences that are only true for the desktop version and stops if one of them has changed.
- `online/cloud.js` signs in and answers the app's `/api/...` requests from Supabase, the way `serve.js` does on the desktop. The page only starts once the progress has really loaded. A change is kept in the browser until Supabase confirms it. `online/merge.js` combines the progress when two devices played at the same time.
- `online/config.json` holds the Supabase address and the **publishable** key. Both are public by design: the row level security rules protect the data. Never put a secret or service key there (the build refuses it).
- **Who gets in:** anybody can press "Ask to join" and choose a password, but a new account can do nothing until the administrator presses "Let in" (People, on the "Who is playing?" screen). The administrator can also turn somebody off (their practice is kept) and never sees what others have saved. The lock is in the database (`strum_members`, `strum_ok()`, `strum_decide()`), not in the page. Typed emails are not checked, and nobody is emailed about a request.
- `supabase/migrations/` is the database setup (run them in order), `supabase/tests/privacy_check.sql` proves on the real database that one account cannot see another's data. Run it after every database change.
- Tests: `node tests/online/merge-test.js` and `node tests/online/online-test.js` (a pretend Supabase and a real headless Chrome; no internet or account needed).

Putting it online, once:
1. Supabase: a new project just for this app. Run the migrations in order, then the privacy check.
2. Supabase, Authentication: keep public sign-ups off, add yourself as a user, then run `supabase/make_admin.sql` once. Set the Site URL to the website's address (needed for the "forgot my password" email). Then allow new sign-ups and turn "Confirm email" off (the built-in email service only reaches the project's own team, and the administrator approves everybody anyway).
3. Put the project's address and publishable key in `online/config.json`.
4. GitHub Pages: in this repo, Settings > Pages > Source: "GitHub Actions". After that every upload to `main` rebuilds the site by itself (`.github/workflows/website.yml`) at <https://scare-croe.github.io/one-more-strum/>. GitHub only does this for free when the repo is public. The code is then readable by anyone; players, progress and songs are not in it.

Another host: build command `node build.js`, output folder `dist`, over https (the microphone needs it). `basePath` in `online/config.json` is the folder part of the address: "/one-more-strum" on GitHub Pages, "" when the site has an address of its own. Cloudflare Pages and Netlify also read the extra security rules in `dist/_headers`.

Good to know: song files can be up to 50 MB each and 1 GB in total on the free plan, and a free Supabase project goes to sleep after about a week without use (wake it from the Supabase dashboard).
