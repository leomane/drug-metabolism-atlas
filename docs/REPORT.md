# After the retro

Drug Metabolism Atlas, between the retro after Step 3 and Step 4. Branch
`claude/project-thread-moqpn3`, 20 to 23 December 2026.

Step 3 and the changes before Step 4 were merged into `main` on 20 December,
on Tony's word (pull request 3, `efee511`). He then answered the retro's
five decisions, one at a time. The answers are recorded in the retro's tab
of the plan document
(<https://claude.ai/artifact/TYTXweXVXeN8hkYXEuxAo5#6d26661d-dabc>). Two of
them called for a change to the page. One is kept. The other was built,
shown to him before and after, and taken out again on his word. This is the
report of both.

| Decision | His answer | What follows |
| --- | --- | --- |
| A date and three people for Gate A | No formal showing | Nothing to build. Step 4 waits on his word and on nothing else |
| The journey's one sentence on screen | "From the start, heading the journey" | Built, below |
| Two thioridazine molecules in the close-up, or one | "Keep both, as built" | Nothing |
| The reading pace | "Keep the pace as it is" | Nothing. (The first step is longer by the sentence's own words: below) |
| The lit organ | "A little stronger still", and on seeing it, "Go back to how it was" | One more notch was built and shown on two previews. It is out again, and the lit organ is as it was |
| The scene file's licence | "Keep CC BY 4.0" | Nothing. The line in Step 3's report that left it open is corrected |
| Stops between tasks | "Run on through Step 4 only" | Through Step 4, a task with nothing to look at or choose runs into the next. Every preview, choice, deploy and merge still stops |

The live site is untouched (last released on 10 December). Two previews
were deployed from Tony's PC on 22 December, on his tap, and both expire on
29 December:

- The sentence, with the lit organ as it was (`f7259b2`):
  <https://drug-metabolism-atlas--retro-before-eu9xff2h.web.app>. This is
  the page as this pull request leaves it. The one difference is a line of
  the `?stats` overlay, below.
- The sentence, with the lit organ one notch stronger (`68736e1`):
  <https://drug-metabolism-atlas--retro-after-ts5iaabx.web.app>.

## The journey's point heads its panel

- **What was asked.** The data file has had a one-sentence point since
  Step 2 (`thesis.headline`), and no screen showed it. Tony chose to put
  it at the head of the journey, from the first screen, so that a visitor
  reads the point before pressing Play.
- **The sentence was checked again before it went on screen, and one word
  was added.** It read "Only 5 to 10% of a codeine dose becomes morphine".
  Both of its sources give that share as approximate: the NCBI summary
  (NBK100662, read again on 21 December) says "Only approximately 5–10% of
  codeine is metabolized in this pathway", and the FDA label says about 5
  to 10% (as read on 11 December). So the sentence now says "Only about 5
  to 10%". Its second half, that the pain relief depends on that branch,
  is the NCBI summary's own claim ("Its analgesic properties depend upon
  its conversion to morphine"). The file's `reviewed_by` line records this.
- **Where it shows.** Under the row of step marks and over the step's own
  words, in the title's typeface so that it is not read as a caption, with
  its two sources under it.
  - In a window 800 px tall or more, and wider than 720 px, it stays there
    at every step.
  - In a shorter window, and on a phone held sideways, it is on the first
    screen only, and gives its lines back to the steps after that.
  - On a phone held upright it is on the first screen, and at the head of
    any opened sheet (the fork's figure, a step's notes).
- **Why not at every step everywhere.** It was built that way first and
  measured. Pinned, it takes 98 px of the panel. At 1280 by 720 the eighth
  step's words then no longer fit and the panel scrolls, at 1366 by 650
  four steps scroll, and a phone's sheet is left 45 px for a step's words.
  The first step has the fewest words of any, so the first screen has the
  room. Tony can ask for it at every step: the cost is those lines.
- **The phone's first screen.** The sheet is as much taller as the sentence
  needs, up to 3 rem, and rises over the foot of the model's area, where
  the picture is already fading out. The model's area keeps its size, so
  nothing in the picture moves when the second step takes the sentence's
  place. The organ list stays clear of the taller sheet.
- **The first step stays up six seconds longer.** The journey plays by
  itself from the moment the body is in, so the first screen used to last
  5.5 seconds. The sentence's twenty words are now counted into the first
  step's time at the same 200 words a minute as everything else: 11.5
  seconds. The whole journey plays in 103.9 seconds where it took 97.9, and
  the fork is reached 42.0 seconds after the start where it was 36.0. The
  pace itself is unchanged, as Tony chose.
- **A journey must now have its sentence.** `validateJourney` refuses a
  file whose thesis has no words or no source, so the build does too. The
  view is handed the sentence like everything else it shows
  (`thesisOf(journey)`); the made-up second drug of the tests has its own.

Room for a step's words, in px, measured in the Chrome that GitHub's
runners use (the first number is what the longest step needs, the second
what the panel has):

| Window | First screen | The other steps |
| --- | --- | --- |
| 1280 by 720 | 116 of 228 | as before the change (330 to give) |
| 1280 by 800, sentence at every step | fits | longest 246 of 302 |
| 1440 by 900, sentence at every step | fits | 336 to give |
| 768 by 1024, sentence at every step | fits | all fit |
| 390 by 844, 390 by 664, 360 by 640, 430 by 932 | 99 of 105 | as before (143 to give) |
| 320 by 568 | 99 of 105 | as before (159 to give) |
| 844 by 390, a phone on its side | 99 of 179 | as before |
| 568 by 320, the smallest phone on its side | 116 of 92: it scrolls | as before (four steps already scroll there) |

## The lit organ: one more notch, tried and taken out

- **What was asked.** On 12 December Tony asked for the lit organ to be a
  little more obvious without spoiling the look, and it was made so. At the
  retro he chose "a little stronger still": one more notch, shown to him
  before and after, and his eyes decide.
- **What was built.** Two things, both small.
  - The lit glass a little fuller: its face 0.25 where it is 0.2, its even
    fill 0.45 where it is 0.35.
  - A soft glow round the lit organ or vessel: the part's own shape again,
    pushed out along its surface by 12 mm (4 mm for a vessel) and drawn
    from behind in the colour the part was showing. It was laid on like
    paint and not added like light, because a glow added like light
    bleached the small intestine's coils and the brain's folds. It was
    drawn only while its part was lit, and a pointer never picked it.
- **What he saw.** The two previews above, and before and after at steps 3,
  5, 8 and 9 in the project's files
  (`atlas/retro/lit-organ-before-after.png` and
  `lit-organ-before-after-close.png`).
- **His answer, on 23 December: "Go back to how it was".** The glow and the
  fuller glass are out of the page, its unit tests and its browser checks.
  `src/scene/bodyLook.ts` and its tests are as they were before the trial,
  to the letter. `src/scene/GlassScene.ts` differs only by the stats line
  below. The lit organ is as it has been since 12 December.
- **It was not taken out for what it cost.** `npm run frames` on Tony's PC
  timed both previews, and the glow cost nothing that ruler could see
  (below). The choice was his, on seeing the two pages.
- **Where the trial is, if it is wanted again.** In this pull request's
  history: `4bfdb46` (the fuller glass and the glow) and `4e8a06c` (the
  glow held to its part, and its checks).

## What stays from the trial

Two things the trial's checks turned up. Neither is about the glow.

- **The `?stats` overlay's count of draws was wrong, a fault of 19
  December.** The overlay took the renderer's own counts, which start again
  with every frame whether or not the body is drawn in it. Since the body
  is drawn only when its picture changes, the overlay has said "0 draw
  calls 0k triangles" whenever the body rests. It now keeps the counts of
  the frame last drawn: 37 draws and 574k triangles at the first step, with
  a part lit or with none. The check "draws the body when its picture
  changes" reads them and holds two things: that they are not nought while
  the body rests, and that a frame with the brain lit takes just what the
  frame before it took. A light is a change to a material and never one
  more thing to draw.
- **No check ran a phone 800 px tall or more.** The sentence's rule knows a
  phone by its width and a tall window by its height, and every phone in
  the checks was shorter than 800 px, so nothing held the half of the rule
  that keeps the sentence off a tall phone's later steps. "heads the
  journey with its point" now runs a tablet upright (768 by 1024, where the
  sentence stays at every step) and a tall phone (430 by 932, where it is
  on the first screen only).

## On Tony's PC: the timings, and one stall

Everything measured there is in the project's files
(`atlas/retro/frames-enceladus-68736e1.txt`).

- **The glow cost nothing the ruler could see.** `npm run frames` (a
  Qualcomm Adreno X1-85, WebGPU, Chrome 159, 1920 by 1080) against both
  previews. On the second pass down the way and back, where nothing is
  being set up for the first time, both pages drew 56 to 57 frames a second
  with a middle gap of 17.6 to 17.9 ms on every leg.
- **Every leg has a middle gap of 17.7 ms where it had 16.7 on 14
  December, and that is not explained.** It is so on both pages, and on the
  legs where the body is not drawn at all, so it is not this pull request's
  and not the glow's. The PC was on mains with Battery saver off, on the
  Balanced plan, its display at 60 Hz.
- **The first pass.** Between the stops, the page with the glow had one
  long gap, 123 ms on the first move from the liver to the cell: the
  first-time gap already reported (133 ms on 14 December). The other page's first pass, in a later
  run, was rougher on every leg (its longest gap 316 ms). Its second pass
  was as smooth as the other page's.
- **Checks against the deployed page with the glow, from the PC.** The
  budget check passed (2.24 MB of the 5.00 MB budget, in 10 requests), and
  so did "heads the journey with its point".
- **One stall, and its cause is not found.** The first `npm run frames`
  against the "as it was" preview failed. The first move down the way,
  from the liver to one liver cell, never ended: the picture stood part-way
  for the 120 seconds the ruler waits (a span of 8.47e-5 m, where the cell
  rests at 4.17e-5 m, about 2.2 seconds into a move of 2.97), and the page
  was still answering.
  - It was seen once in 19 runs on the PC: three runs of the ruler, and
    sixteen of a diagnostic that goes down the way and back twice over (192
    moves, all of which ended). It has never been seen in the cloud's
    software drawing.
  - The code of that move is the same in both previews and in `main`, so
    the stall is not something this pull request brought.
  - What is known: a move is a chain of animation frames, each asking for
    the next once it has set where the picture stands
    (`go()` in `src/waydown/WayDownView.tsx`). It can stop early only if
    something throws while the picture is being set, or if the browser
    stops handing out frames.
  - Ruled out: the scale bar changing its length at that moment (in that
    window it changes at spans of 7.23e-5 and 1.45e-4 m), and the scale
    bar's arithmetic failing (it cannot, for a finite span).
  - A reader who met it could press Next or Back again: a move starts from
    where the picture stands.
  - Offered to Tony and not started: the ruler printing the page's errors
    and whether frames still come when a move never ends, and a move that
    asks for its next frame even if one frame's work fails.

## Checks

- **Unit tests: 306, where there were 303.** Three new tests: the sentence
  as the file has it, as hedged as its sources, with the two it leans on;
  the first step's time, and only the first step's; the panel showing the
  sentence over the step's words and marking its first screen. Added to
  tests that were there: the rule that a journey has its sentence and a
  source, and the second drug showing its own sentence. (The trial had four
  more, for the glow. They went with it.)
- **Browser checks: 46, where there were 45**, all passing in the Chrome
  GitHub's runners use, in 8.1 minutes here.
  - New: "heads the journey with its point". At 1280 by 720 the sentence
    is on the first screen and gone at the second step and at the longest;
    the row of marks and the buttons do not move. At 1280 by 800 it is
    there at every step, and no step but the fork scrolls. At 1280 by 799
    it is first-screen again. A tablet upright keeps it at every step, and
    a tall phone (430 by 932) has it on the first screen only.
  - The phone checks hold the first screen to its allowance: the sheet
    rises by no more than 3 rem, the model's area has one size at every
    step, and the lit oesophagus is in the picture above the sheet. An
    opened sheet shows the sentence and a closed one after the first step
    does not. A phone on its side shows it on the first step only.
  - "draws the body when its picture changes" now also reads what the
    overlay says a frame took, as above.
  - "lights the organ each step is about" is as it was before the trial.
- **The suite is no slower for the page, and this report's first word on
  that was wrong.** The suite took 5.8 minutes on 19 December and 7.5 with
  the glow on 21 December, and the first version of this section put three
  to nine seconds a check at the liver's close view down to the glow being
  more to draw in software. Taking the glow out did not give the time back.
  So two checks of the way down were run on 23 December against the page
  as it is in `main`: 14.9 and 45.4 seconds, where the same two took 9.2
  and 35.1 on 19 December, and 13.0 and 41.6 against this pull request's
  page the same day. The machine the checks run on here is slower than it
  was on 19 December. The page is not. On GitHub the browser job took 7.1
  minutes with the glow, inside the 6.4 to 8.4 it took before.
  - What the pull request does add to the suite: the first step is six
    seconds longer in the two checks that play through it, each of the
    three phone checks now waits for the body and reads a picture of it
    (about five seconds each), and the new check takes about four seconds.
- **Deliberate faults.** Each was put in alone, run against the checks
  that should notice, and taken out again.
  - *The sentence, 33 faults on 21 December, all caught.* The sentence's
    code and checks have not changed since, so these stand.
    - Eighteen against the unit tests. The view writing the sentence itself
      (the old one, or codeine's word for word), not showing it, showing no
      source or one of the two, and marking no step, every step or the
      second step as the first screen. The first step given no time for the
      sentence, every step given it, its words not counted. Each part of
      the rule dropped, and the sentence's sources cut to one. The file's
      sentence losing its "about", citing a source the file does not have,
      citing nothing.
    - Fifteen against the browser checks, each in a build of its own. A
      short window keeping the sentence at every step, a window needing 900
      px to keep it, a tall phone keeping it, an opened phone sheet not
      showing it. The phone's first screen not rising for it, rising
      without a cap under a sentence set large, the same with the cap kept,
      and taking its room from the model instead. The organ list not making
      way for the taller first screen. The sentence above the row of marks,
      or among the step's words, or in a caption's face and size. No step
      or every step marked as the first screen. The first step given no
      time for it.
  - *The check of what a frame takes, 2 faults on 23 December, each in a
    build of its own, both caught.* The overlay giving the renderer's
    counts as they stand: the check fails at "the overlay says how many
    draws the frame last drawn took", reading nought. The glow put back,
    so that a lit part is one more thing to draw: the check fails at "a
    lit part costs the frame no more than an unlit one", with 39 draws and
    670k triangles against 38 and 596k.
  - *The glow, 29 faults on 21 December, 25 caught.* They went with the
    glow. What they found is under "What stays from the trial".

## Limits

- **The lit organ is as it was, so what Tony asked for on 12 December has
  had one notch and no more.** A second was tried, and he chose to go
  back.
- **The stall on the way down is open.** Seen once, on a real graphics
  card, with no cause found. It is in `main` as much as here.
- **The 17.7 ms between frames on Tony's PC is not explained.**
- **The smallest phone on its side (568 by 320) scrolls on the first
  screen.** Four later steps already scroll there.
- **The first screen's taller sheet covers 3 rem of the model's foot.**
  Codeine's first step lights the oesophagus, well above it, and the check
  holds that. Another drug whose first step lit something low in the body
  would need a look.
- **The sentence stays at every step only in a window 800 px tall or
  more.** Most laptops' browser windows are shorter than that, so most
  visitors on a laptop see it on the first screen only, for 11.5 seconds
  unless they pause.
- **Still open, as before:** a look on a real phone, and the 133 ms gap the
  first time the way down is taken.

# Before Step 4

Drug Metabolism Atlas, between Step 3 and Step 4. Branch
`claude/project-thread-moqpn3`, from 14 December 2026.

The retro after Step 3, a tab of the plan document
(<https://claude.ai/artifact/TYTXweXVXeN8hkYXEuxAo5#6d26661d-dabc>), lists
five changes to make before Step 4 adds a second source of data: four to the
code and one to how a preview is looked at. Tony said "continue" on 14
December, after the retro went up. That was read as his word to start on
them and as his word for nothing else. The deploy of the page as decided
waited for his own word, which came the same afternoon, and the merge of
Step 3 still waits for it. The changes were made a task at a time, stopping
after each: task 2 on his "Continue" of 19 December, and task 3 on his "ok
continue" later that evening. All three are done.

| Task | What | State |
| --- | --- | --- |
| 1 | GitHub runs the checks once for each push, and the build checks the data file | Done, below |
| 2 | The browser suite in under ten minutes | Done, below: 5.8 minutes here, where it was 19.2, and 5.8 and 7.8 on GitHub, where it was 13 to 27 |
| 3 | The views are handed a journey, so that a second drug can be shown | Done, below: the page is the same, and a made-up second drug goes through the same views in the tests |

The fifth change, timing every preview on a real graphics card and on a
phone, is a habit and not code. Its ruler exists (`npm run frames`).

These commits sit on Step 3's branch, so they are part of its pull request
until that is merged.

## Task 1: how the checks run

### GitHub runs the checks once for each push

- **What was wrong.** The workflow ran on every push and on every pull
  request. A push to a branch with a pull request open is both, so each of
  the three jobs ran twice, on two runners, to the same result. On the last
  push of Step 3 the two browser jobs took 19.4 and 22.3 minutes.
- **What changed.** A branch is now checked through its pull request, and
  `main` when something lands on it (`.github/workflows/ci.yml`, one line
  and a comment). A branch with no pull request is not checked until one
  is opened. Each step so far has gone through a pull request.
- **What it is worth.** About 20 minutes of a runner for each push, and one
  result to read where there were two. The wait is no shorter, since the
  two runs were side by side. Task 2 is for the wait.
- **How it was checked.** It can only be seen on GitHub. The push that
  carried it (`5dc329e`) started one run, for the pull request, with three
  jobs. The push before it (`5da968a`) started two runs and six jobs.

### The build checks the data file

- **What was wrong.** The data file's rule is that the app shows a claim
  only if the file holds it with a source. `validateJourney` holds the file
  to that and to its other rules, and only the tests ran it. A preview is
  deployed from a build, and a build does not run the tests. A file with a
  claim that had lost its source would have built, and could have gone out.
  Step 2's report listed this among its limits.
- **What changed.** The build runs the same check before anything else and
  builds nothing from a file that fails it (`tools/journeyCheck.ts`, a
  plugin of fifty lines, used in `vite.config.ts`). It names the file and
  prints a line for each problem, the lines the tests print. It runs for a
  build only. While developing, the tests still say it.
- **What a person sees**, here with one source key misspelt:

  ```
  [atlas:journey-check] [plugin atlas:journey-check] data/codeine.json breaks its own rules, so nothing is built from it:
    - thesis.src: unknown source "no_such_source"
  ```

  The bundler's own trace follows, and the build ends with an error. The
  folder of the last good build is left as it was, as after any failed
  build.
- **It checks a list of files.** Today the list holds `data/codeine.json`.
  A second drug's file is added to it (`JOURNEY_FILES`) and is then held to
  the same rules before anything is built.
- **A file that is not JSON at all** stops the build a step sooner. The
  build's settings load the rules' code, that code reads the file, and the
  build ends naming the line. Task 3 changes how the app reads its data.
  If the file then reaches the check, the check says "could not be
  checked" and stops the build, which a unit test holds. Since task 3 it
  does reach the check: see below.
- **Not covered.** What the pipeline checks against the crystal entry and
  its coordinates (`pipeline/enzyme_closeup.py`) is not run by the build.
  It needs the pinned downloads, and runs with the pipeline and its tests.

### Checks

- **277 Vitest** (271 before). Six new, on the build's check: the files as
  they stand pass; a file that breaks a rule stops the build, with its name
  and every problem; the files are read under the folder the build was
  given; a file that cannot be read stops the build; every file in the list
  is checked; and the build's settings use the check, for a build only.
- **The built page is byte for byte what it was.** The 16 files of `dist/`
  have the same SHA-256 before and after. So the 44 browser checks were not
  run again here: they passed in Chrome 160 on these same files. GitHub
  runs them on the push.
- **Deliberate faults**: 12, all caught. Three were in the data file and
  went through `npm run build`: a source key the file does not hold, a line
  of the fork without its source, and the file cut off half-way. Nine were
  in the check and in the build's settings, and the unit tests caught each:
  the check left out of the build; run when serving and not when building;
  problems that do not stop the build; problems printed while the build
  goes on; a file that cannot be read passing; files read under the wrong
  folder; only the first file checked; a message that names no problem;
  and the body's parts read from the wrong file.

## Task 2: the browser suite, from 19 minutes to 6

The 44 browser checks took 19.2 minutes here, in the Chrome that GitHub's
runners use, and from 13.7 to 27.4 minutes on the runners. The retro's aim
was ten. There are now 45, and they take 5.8 minutes here, and took 5.8
and 7.8 on the two runners that have run them. Two changes did it, one in
the page and one in the checks, and the second of them found a fault in
the page.

### Where the time went

- **Measured first.** A reporter summed each kind of step in each check
  (a scratch file, not in the repository). In two of the three slowest
  checks, taking a picture of the page was 34 of 47 seconds and 73 of 144.
  One screenshot took up to 18 seconds.
- **Not where the retro looked.** Its first thing to try was to read the
  pictures outside the page. Reading them was already quick: Step 3 had
  moved it to a canvas kept in memory. The wait was for the picture to be
  taken.
- **Why a picture took so long.** The page drew the body again on every
  frame, sixty times a second on a graphics card, whether or not anything
  in the picture had changed. A runner has no card and draws in software:
  two to four frames of the body a second. The browser went on handing the
  page frames all the same, the drawing fell seconds behind, and a
  screenshot waits until the drawing has caught up.

### The page draws the body only when its picture changes

- **What changed.** The scene lists the numbers its picture is drawn from:
  where the camera is, which way it looks and how it projects; each part's
  light, fade, accent and place in the draw order; how far the dose has
  gone along each path, and where the dose is
  (`GlassScene.pictureState`). Its loop still runs on every frame, since
  that is where the camera eases, the journey keeps time and the pointer
  is followed. But it draws only when one of those numbers has moved by
  more than a millionth since the frame last drawn (`src/scene/picture.ts`,
  fifty lines). A canvas that is given a new size is cleared, so that is
  drawn whatever the numbers say, and so is a page that comes back into
  view.
- **What it is worth to a reader.** Most of the time on this page is spent
  reading, with nothing moving. A phone's graphics chip then has nothing
  to do, where it was drawing the same picture sixty times a second. What
  that saves in battery and heat was not measured: there is no phone here.
  Nothing a reader sees changes.
- **What it is worth to the checks.** 19.2 minutes became 10.5, with the
  same 44 checks passing and nothing in them changed. A screenshot of the
  page at rest takes 0.07 seconds.
- **`?stats` says it.** The overlay's first line now ends with how many of
  the last half second's frames were drawn: `60 fps  16.7 ms (worst 16.8)
  0 drawn` while the body rests.
- **Still drawn on every frame:** whatever moves. The dose on its way, the
  camera on its way, and the slow turn of the body once a played journey
  has run out, which goes on until the reader touches it.

### The checks give the page its frames in step with the drawing

- **What was still wrong.** With the body in motion the queue built up as
  before. After some ten seconds of the journey in motion, the first
  screenshot took 12.0 seconds and the next 0.07. Every press and every
  look at the layout waited the same way.
- **What changed.** The checks' own set-up now gives the page its next
  frame only once everything it drew in the frame before has been drawn
  (`framesInStep` in `e2e/helpers.ts`). It leaves a marker in each
  picture's work after a frame and holds the next frame until the marker
  is passed. Nothing the page does in a frame changes and no frame is
  dropped. A graphics card does the same by itself: a browser gives a page
  a frame when the card is ready for one.
- **Why in the checks and not in the page.** In the page it would guard
  against a queue that a card does not build, and a marker's news can
  arrive a frame late, which on a card could cost frames. That cannot be
  measured from here. `npm run frames`, which times a real card, is not
  given the pacer.
- **What it is worth.** 10.5 minutes became 5.8. The slowest check,
  down the way from the fork and back with motion on, went from 96 seconds
  to 33.
- **What it cost, and how that was found.** Paced frames of software
  drawing are most of a second apart. The check that the camera "takes its
  time" on its travel asked for more than 0.8 seconds by the page's clock,
  and at this pace a travel shown in two frames takes that long. A
  deliberate fault from Step 3 (the travel counted by the clock, however
  long a frame took) passed. The check now also counts frames: a travel of
  0.9 seconds that adds a tenth of a second a frame at most shows nine or
  more on any machine. With that the fault is caught, at five frames.

### A fault the old pace hid: a tap between two frames

- **How it showed.** In the first whole run with the pacer, the check that
  a finger's wobbly tap selects the liver failed, and then two times in
  four by itself.
- **What was wrong.** A drag turns the camera on the pointer's own event.
  The camera's matrix, which a tap is aimed with, was brought up to date
  only when a frame was drawn. Between the two it had the new place and
  the old direction. A finger that rolled eight pixels and lifted before
  the next frame was aimed 5 degrees off, missed the liver, and selected
  nothing. The page had this before the task: frames came so often that a
  check never landed in the gap, and a reader on a phone that draws sixty
  frames a second has 16 milliseconds to. On a slow phone the gap is wider.
- **What changed.** A tap now reads the camera as it is, not as it was
  last drawn (one line in `GlassScene.partAt`). The check holds the page's
  frames back from the finger's touch to its lift, so the tap always falls
  in the gap: without the fix it fails three times in three, and with it
  passes four in four.

### Checks

- **286 Vitest** (277 before). Eight on the drawing rule: drawn the first
  time and not again; drawn when any one number moves; a rounding error
  passes, either way; a slow drift adds up from the frame last drawn; the
  numbers are remembered as they were; more numbers or fewer is a new
  picture; a spoiled canvas is drawn once more; and a number that is not
  one is drawn every time. One on the meter, which counts frames drawn
  apart from frames there were. The overlay's test reads the new line.
- **45 Playwright** (44 before), in 5.8 minutes in Chrome 160 here.
  The new one holds the drawing rule in the real page, by what `?stats`
  says and by the picture. The body rests once it has arrived, and for two
  seconds no frame is drawn. Then one case for each thing that can change
  the picture by itself: a step, a light (the brain, from the organ list),
  the page coming back into view, the box changing shape, the box changing
  size and keeping its shape, the dose (a step shown a second time), and
  the camera (a drag). Each has to be drawn, and the body has to rest
  again after it.
- **pytest** was not run: nothing in the pipeline changed.
- **Deliberate faults against the unit tests: 18, all caught.** Twelve in
  the rule's arithmetic, three in the meter, two in the overlay's line,
  and one handing the scene a dose that is not the one drawn. Seventeen
  were caught by a test. The eighteenth, keeping the list of numbers and
  not what it held, is refused by the type check before any test runs.
- **Deliberate faults against the browser checks: 23, of which 19 are
  caught.** Thirteen are new. Nine of those are caught: nothing drawn
  after the first frame; the body
  drawn on every frame as it was; the camera, the lights, or the line and
  the dose left out of the list; a canvas of a new size not drawn again;
  a page back in view not drawn again; a tolerance ten thousand times too
  large; a tap aimed with the camera as last drawn. The other four are
  below. Ten are old faults run again at the new pace, and all ten are
  caught: nine from Step 3's camera and its way down, and one from Step 2
  (the journey at four times its pace).
- **The first round caught 14 of 22, and four of the eight misses
  mattered.** A camera left out of the list and a dose left out of it were hidden,
  because in every check something else changed in the same frames and
  the frame was drawn for that. The new check got its cases where each
  moves alone. My first camera case then passed with the fault still in:
  its drag began on the organ list, which lies over that corner of the
  canvas, and what changed in the picture was a part the list had lit. It
  now starts where nothing lies over the canvas, and says the body was
  turned before it looks at the picture. The third miss was the travel
  shown in two frames, above. The fourth was mine: the tolerance ten
  thousand times too large had been run only against checks where the
  camera cuts. The way down's check, which compares the journey's picture
  before a travel and after it, catches it.
- **Four are not caught, and cannot be by a picture.** The draw order,
  the line, and the dose, each left out alone: none of them ever changes
  by itself (a part comes to the front as its light changes, and the line
  grows as the dose moves). And a tolerance of nothing: a resting body
  still rests, since its numbers come out the same every frame. What the
  tolerance saves is the tail of a glide or of a light's ease, which is a
  matter of how long, and that is held by the unit tests' arithmetic only.

### What is not known, and what was left

- **No graphics card and no phone were used.** That the page still glides
  at sixty frames a second where it did is expected, since a frame in
  which something moves is drawn as before, and is not measured.
  `npm run frames` at the next deploy will say.
- **On GitHub** the 45 checks took 5.8 minutes and then 7.8 (the runs on
  `a3d939b` and `f46f242`), and the job with its setup 6.4 and 8.4, where
  the job took from 13.7 to 27.4. That is two runs. Runners used to
  differ by a factor of two, so a slow one may take about thirteen
  minutes. The job's limit, which guards against a hang, is down from 45
  minutes to 25.
- **A reader whose browser draws in software** still gets the queue while
  something moves, as before. At rest they no longer do.
- **A light still eases by frames**, a tenth of a second a frame at most.
  Where frames are slow it takes fourteen of them, some six seconds in the
  checks, to settle. Counting it by the clock would be the page's gain on
  a slow phone. It is not what makes the checks slow now, so it was left.
- **The pacer knows WebGL 2 only**, which is what the checks draw with.
- **Splitting GitHub's run across machines** was the fallback and was not
  needed. **Skipping the run for a push that changes only documents** was
  weighed and left: a rule that skips checks by path is one more thing
  that can be wrong, and the run is short now.

## Task 3: the views are handed a journey

The atlas holds one drug. Until now every view knew which: the scene, the
fork's figure, the way down and the close-up each read codeine's file for
themselves as they loaded, and a second drug would have meant changing
each of them. Now the app's shell reads the file and hands the journey
down, and a view shows what it is handed. The page a reader meets has not
changed by one element.

### What was wrong

- **Five places read codeine by themselves.** `SceneView`, `ForkView`,
  `WayDownView` and `PocketView` built their words from the file when the
  module loaded, through functions whose argument defaulted to codeine
  (`journeySteps()`, `forkBands()`, `wayDownOf()`, `closeupOf()`) or
  through constants made from it (`WAY_DOWN`, `WAY_LEADS`, `CLOSEUP`). The
  3D scene did the same for its steps, its accents and its line.
- **Three phrases about codeine were written in the code**, not in the
  data file, against the file's own rule: the three names of what travels
  ("Codeine", "Morphine", "Codeine and its metabolites"), the sentence
  that says the fork's bar to a reader who cannot see it, and the name of
  the aside on CYP2D6.
- **The build's check could not report a half-written file.** The build's
  own settings pulled the data file in on the way to the check, so a file
  that was not JSON stopped the build with "failed to load config" before
  the check could name it. Task 1's report said so.

### What changed

- **One module holds the journey, and one module reads it.**
  `src/journey/codeine.ts` is the only place the two files are imported
  (`data/codeine.json` and the path drawn for it). `App.tsx` reads it and
  hands `journey` and `path` to the scene, and `journey` to the close-up
  at `/?pocket`. The scene hands the journey on to the fork, to the way
  down and to the body model.
- **No function falls back on codeine.** `journeySteps`, `accentsOf`,
  `forkBands`, `heroChange`, `forkCitations`, `wayDownOf`, `closeupOf` and
  `buildRouteLine` each take the journey, or its path, and have no
  default. The constants made from codeine are gone. `GlassScene.create`
  has to be given a journey and a path.
- **The three phrases are in the data file, word for word.** `agents`
  names what travels at each step; `fork.bar_label` holds the bar's
  sentence with its source (the NCBI chapter on codeine, whose entry
  already says it supports the liver and the shares); `variation.label`
  names the aside. The file's rules hold them: a step whose agent has no
  name, a bar's sentence with no words or no source, and an aside with no
  name each fail the tests and stop the build.
- **A view reads what it is handed once, when it is made.** A second
  journey is a second view, not a change to one that is on screen. Each
  view's comment says so.
- **A half-written data file is now named by the build's check.** The
  settings no longer reach the file, so the check reads it first. Cut off
  at 20,000 bytes, the build stops with `[atlas:journey-check]
  data/codeine.json breaks its own rules`, and the JSON error under it.

### The page is the same

- **32 states, element for element.** Before the change and after it, a
  script walked the built page on a wide screen and on a phone: the
  start, each of the nine steps, the four stops of the way down, the way
  back, and the two test addresses (`/?pocket`, `/?descent`). It wrote
  down the page's elements and words at each, less the canvas and what
  the molecule viewer adds for itself. The two sets are the same file for
  file. The three moved phrases are in them, as they were.
- **The canvas is not in that comparison.** What is drawn on it is held
  by the browser checks, which compare pictures and passed unchanged.
- **The download grew by 0.7 kB.** The script every visit starts with is
  97.57 kB where it was 96.83 (36.66 kB compressed, from 36.25). The data
  file is in that script, and it now holds the three phrases and a note
  on how to read each new entry. The way down's script grew by 0.09 kB
  and the body model's by 0.04.

### What a second drug needs now

- Its data file in `data/`, listed in `JOURNEY_FILES`
  (`tools/journeyCheck.ts`) so that the build checks it. A test fails
  while a file in `data/` is not on that list.
- Its path, from the pipeline, and a module beside `codeine.ts` that
  reads the two.
- A way for the shell to choose it. There is none yet: the address and
  the list of drugs are Step 5's and Step 6's.

### Checks

- **303 Vitest** (286 before), type check and lint clean.
- **A made-up second drug goes through the same views**
  (`src/secondDrug.test.tsx`, four tests). The stand-in is codeine's
  journey with every name changed: the drug, its metabolite, the enzyme,
  the molecule in the crystal, the crystal's entry, and, in sentences, the
  liver. Nothing in it is true of any drug and only tests read it. The
  test walks codeine and the stand-in through fifteen states each (every
  step, the way down's four stops, the way back, the close-up) and holds
  that the stand-in's page is codeine's page with the same names changed,
  and that none of codeine's names is left on it. A view that kept a word
  of its own, or read codeine's file, would say the same thing of both.
- **A journey of another shape.** The stand-in has codeine's nine steps
  and its fork at step 5, so it cannot show a "9" or a "5" written into a
  view. A third journey has eight steps, its fork at step 4, and other
  titles for the fork and for the way down. The page counts and names it
  by that journey.
- **Who may read codeine** (`src/journey/codeine.test.ts`, five tests,
  read from the source files). Only `App.tsx` and the stand-in import the
  codeine module; only that module imports a file from `data/` or a path
  file; only tests import the stand-in; and the build's list is the
  `.json` files in `data/`.
- **The rest**: the three phrases and their rules (two tests), the bar's
  sentence and its source (two), the names of what travels (one), that
  the shell hands the body model the journey and the path it holds (one),
  and that the accents and the line come from what is handed (two).
- **117 pytest**, with the changed data file.
- **45 Playwright** in 5.8 minutes in Chrome 160 here. Not one of
  the browser checks' files was changed.
- **Deliberate faults against the unit tests: 43, all caught.**
  Twenty-two put something of codeine's back into a view: a view reading
  the file by itself, a phrase, the organ, a branch, a drawing, the
  enzyme's names, the crystal's entry, the count of steps, a title, or a
  child handed codeine whatever the parent was handed. Two had the 3D
  scene and its line read codeine's file, and three wrote codeine's
  organs, or the names of its paths, into the functions those two call.
  Nine broke the other functions and the rules. Three changed the moved
  phrases in the data file. One emptied the build's list. Two weakened
  the stand-in, and one handed the body model a copy of the journey. All
  43 were caught by a test, none by the type check alone.
- **What the first round of tests could not see.** The four faults that
  wrote a count or a title into a view pass against the stand-in, since
  it shares codeine's shape. That was plain before they were run, and the
  journey of another shape was written for them. All four are caught by
  it.

### Known limits

- **The 3D scene with a second journey is not drawn by any check.** The
  unit tests cannot draw, and the browser checks show codeine, the only
  drug there is. What holds the scene is that it cannot import codeine,
  that it is handed the journey the view was handed, and that its steps,
  accents and line are made by functions tested with other journeys.
- **Every journey must have what codeine has:** a fork, an aside on a
  gene, a close-up and a way down. The types and the rules require them.
  A drug with no crystal structure to go down to, or with no fork, needs
  them made optional, and the views taught to do without. That is Step
  5's, when the drugs are known.
- **The way down's first stop is called `liver` in the file's layout.**
  Its words come from the journey, but a drug met in another organ needs
  the key renamed.
- **The stand-in is codeine renamed.** It shows that the words come from
  what a view is handed. It does not show that a journey through other
  organs, with other figures, reads well or fits the phone's sheet.
- **A drug cannot be changed on a page that is open.** Each view reads
  its journey once. Switching without making the views again is later
  work, if the design wants it.
- **The pipeline's scripts still name codeine's file** (`route_path.py`,
  `structures.py`, `enzyme_closeup.py`). Step 4 rebuilds the pipeline, so
  they were left.

# Step 3 report

Drug Metabolism Atlas, Step 3 (the enzyme close-up, a zoom spike). Branch
`claude/project-thread-moqpn3`, from 12 December 2026.

Step 3 answers one question from the build plan: when the view goes from the
liver down to the pocket of CYP2D6, is a matched crossfade worth keeping, or
is a clean cut better? It is built in five tasks, stopping after each for
Tony's word.

**The answer, 14 December 2026: the crossfade is kept.** Tony chose it with
a preview of both ways to hand and both timed on his PC's graphics card. The
clean cut is taken out of the page, and stays only where the browser asks
for reduced motion. The record is under Task 5, "The decision: the crossfade
is kept".

| Task | What | State |
| --- | --- | --- |
| 1 | The facts and the structure file | Done, below |
| 2 | The pocket alone in Mol\*, loaded only when asked for, with its download size and a phone check | Done, below |
| 3 | The way down: liver, hepatocyte, ER membrane, pocket, with a scale readout; crossfade and clean cut both built | Done, below |
| 4 | Wired into the journey at the morphine branch, with captions, keyboard, screen reader and browser checks | Done, below |
| 5 | The decision, the report, the tidy, a preview on Tony's word, then the retro before Gate A | Done, below: a second way in at the fork, a preview, its frames timed on a real graphics card, the one fault that showed, the decision, the tidy and the retro. The page as decided went to the preview on 14 December and was timed there |

## Task 1: the facts and the structure file

Nothing on screen has changed. This task settled what the close-up may say
and made the file it will load.

### What the check found

`data/codeine.json` had carried a draft `enzyme_closeup` block since Step 0,
written before anyone opened the crystal entry. Before Step 3 shows any of
it, every statement in it was read again against PDB entry 3TBG's own file
and its paper (Fable 5.2, 12 December). Three were wrong.

| The draft said | What the entry and the paper say |
| --- | --- |
| The entry is "Human cytochrome P450 2D6 with thioridazine", and the close-up should "show one thioridazine". | The entry's title is "Human cytochrome P450 2D6 with two thioridazines bound in active site". Every one of its four chains holds two: one in the active site and one in the antechamber of the channel that leads to it. Showing one would hide half of what the crystal found. |
| "Even here the sites of metabolism sit about 7 angstroms from the heme iron." | That sentence in Wang 2015 describes the other, closed crystal form (PDB 4WNW). In 3TBG the paper says the drug's ring system is rotated away from the iron, and the coordinates agree: the sulfur CYP2D6 oxidises is 13.8 Å from the iron (13.7 to 13.9 across the four chains). |
| 3TBG is "the only true substrate complex among the published set". | The PDB holds 14 CYP2D6 entries, not six. Thioridazine is also the ligand of 4WNW and of 6CSB (a mutant enzyme), and four entries hold compounds this check did not classify. What is true: 3TBG has the highest resolution of the 14, and its ligand is a drug the enzyme metabolises. |

The first mattered most, and it changes the plan's own wording ("showing one
chain with one thioridazine"). **The close-up now keeps both molecules and
says so.** Tony was told on 12 December and can still choose otherwise: the
viewer can hide the second molecule, but the caption would then have to say
that it has.

### What the close-up may now say

All of it is in `data/codeine.json` under `enzyme_closeup`, each line with
its sources.

- **The label that must be on screen:** "The drug in this pocket is
  thioridazine, an antipsychotic that CYP2D6 also metabolises. The Protein
  Data Bank holds no structure of codeine in CYP2D6."
- **The caption:** "Thioridazine sits in the active site, held by its charged
  nitrogen, which pairs with aspartate 301 of the enzyme. The sulfur that
  CYP2D6 oxidises is turned away from the heme iron, about 14 Å from it: this
  crystal shows how the enzyme holds a drug, not the moment it changes one. A
  second thioridazine sits in the channel that leads into the pocket."

| Statement | Read from |
| --- | --- |
| X-ray structure at 2.10 Å; four chains; residues 34 to 497 of human CYP2D6 with a short tag at each end | The entry's own file |
| Each chain holds one heme and two thioridazine molecules; glycerol, phosphate and zinc are in the mix the crystal grew from | The entry's own file |
| The charged nitrogen pairs with Asp-301 in the active site, and the second molecule's with Glu-222 | Wang 2015 (according to PubMed, [doi:10.1074/jbc.M114.627661](https://doi.org/10.1074/jbc.M114.627661)); measured in chain A at 2.6 Å and 3.0 Å |
| CYP2D6 oxidises thioridazine at the sulfur of its methylthio group, not the ring sulfur | Wójcikowski 2006 (according to PubMed, [doi:10.1124/dmd.105.006445](https://doi.org/10.1124/dmd.105.006445)) and Wang 2015 |
| That sulfur is 13.8 Å from the heme iron; the nearest atom to the iron is the ring sulfur, at 8.3 Å | Measured from chain A's coordinates |
| No PDB entry holds codeine in CYP2D6; 3TBG has the highest resolution of the 14 | The PDB's index of entries, and the SWISS-MODEL Repository's page for the enzyme |

Wójcikowski 2006 was read as an abstract only. Wang 2015 was read in full,
through a reader that summarises, so its wording here is paraphrase and no
sentence of it is quoted as exact.

### The file the app will load

`public/structures/cyp2d6-3tbg.cif` (349 kB as text, 87 kB gzipped) is chain
A of the entry with its heme and both thioridazine molecules: 3,783 atoms.
The other three chains, the glycerol, phosphate and zinc, and the 504 waters
are left out. Every atom line is a line of the entry, unchanged.

`pipeline/enzyme_closeup.py` makes it, and is built so that a hand-typed
fact cannot drift from the crystal:

- The entry is downloaded once from RCSB's snapshot of the archive of
  1 January 2026 and pinned by its SHA-256, as the anatomy is.
- **The build stops if the data file and the entry disagree**: on the title,
  the method, the resolution, the number of chains, the DOI, the stretch of
  protein, or any ligand measurement (to 0.05 Å). The draft's "7" would have
  stopped it.
- **Nothing is left out by accident.** Every component bound to the chain
  must be named in the data file as kept or as left out, and each additive
  must be found in the entry's own list of what the crystal grew from.
- **Nobody types an atom name.** The oxidised sulfur is found as the sulfur
  that carries a methyl group, from the bonds the coordinates imply.

### Checks

- 81 pytest checks, 39 of them new (146 Vitest unchanged; the app's code is
  untouched). The new ones cover the file's contents, each way the data file
  can disagree with the entry, a changed download, and the caption's one
  figure, which must be the measured distance rounded.
- **28 deliberate faults** were put into the build and the download code, one
  at a time. The first 26 found three gaps: a measurement that depended on
  the order of atoms in the file, a pairing residue that was never checked
  by number, and a stale cached download that was trusted. Each has a test
  now, and all 28 are caught.
- The download step the anatomy build used is now shared
  (`pipeline/pinned.py`), with its own three tests.

### Decisions

- **Both thioridazine molecules are kept**, for the reason above.
- **Chain A**, the first of four copies. They agree to within 0.2 Å on the
  active-site molecule's distances and to within 0.5 Å on the second
  molecule's.
- **No new dependency.** A small reader for the entry's format is in the
  build script. The usual library for it (gemmi, MPL-2.0) would be one more
  thing to install and keep, for about 70 lines' work.
- **The structure file is CC0 1.0**, as PDB data are, and no rights are
  claimed in the cut. `public/structures/LICENSE` now says so beside the
  CC BY 4.0 that covers the drawings.
- **The 4WNW distance is not used anywhere.** Its thioridazine is modelled in
  two positions, so one number would mislead.

### Known limits

- **Not yet tried in Mol\*.** The file carries coordinates only, with none of
  the entry's tables of bonds or helices. (Answered in Task 2: Mol\* works
  both out by itself and draws the file as it is.)
- **A water lies over the heme iron** in every chain (2.6 to 3.1 Å from it)
  and is left out with the other waters. The close-up will show nothing
  there.
- **The caption gives one distance and a reading of it.** "Not the moment it
  changes one" is the atlas's inference from a 14 Å gap, supported by the
  paper's remark that even the closed form would need the sulfur to come
  closer. It is not a sentence from the paper.
- **The "no codeine structure" statement is dated.** It was true of the PDB
  on 12 December 2026.
- **The app does not yet type or show `enzyme_closeup`.** Its sources are
  checked (an unknown source fails Vitest), but nothing yet requires the
  label to be on screen. (Task 2 typed it, put the label on the close-up's
  own page and checks it there. Task 4 does the same where the journey
  shows it.)

## Task 2: the pocket in Mol\*

The close-up now exists as a page of its own, at `/?pocket`. Nothing links to
it and the journey is unchanged: Task 4 brings the reader to it from the
fork. Pictures: `/mnt/project-files/atlas/step3/` (a wide window, a phone
upright and on its side, a tablet upright).

### What is on screen

- **The picture.** The enzyme as a gold ribbon, one fifth opaque, so the
  pocket shows through it. Inside: the heme in teal, both thioridazine
  molecules in lavender, and the two residues that hold them (Asp-301 and
  Glu-222) in the page's ink. A dashed line runs from the sulfur CYP2D6
  oxidises to the heme iron, with "13.8 Å" beside it. Each thing is named in
  the picture, in its own colour. A drag or a swipe turns the molecule, and
  a wheel or a pinch zooms.
- **The words**, beside the picture in a wide window and under it on a
  phone: the label first ("The drug in this pocket is thioridazine..."),
  then the caption, then their four sources. The label is on the page before
  the viewer has loaded, and it stays if the picture cannot be drawn.
- **The credit:** "Structure: PDB 3TBG, CC0 1.0 · cut down · Mol\*", each
  part a link.

### How it is made

- **Mol\* draws the cut file as it is.** It works out the helices, the
  sheets and the bonds from the coordinates. Task 1's open question is
  closed, and the file needed no change.
- **The picture is a file, not code.** `pipeline/enzyme_closeup.py` now
  writes a second file beside the atoms, `public/structures/cyp2d6-3tbg.mvsj`
  (13 kB): a MolViewSpec scene that says what is drawn, in which colour and
  from where. The dashed line is drawn between the two atoms the caption's
  distance was measured between, and the number beside it is that
  measurement, so the picture cannot say one thing and the caption another.
  The app holds no fact about the enzyme. It hands Mol\* a box and the
  scene's address (`src/closeup/PocketScene.ts`, about 120 lines).
- **The camera and the names are worked out, not placed by hand.** The
  camera looks square on to the plane of the heme iron and the two drug
  molecules, with the drug above the heme. Each name goes above or below
  what it names, on the side with more room, and the view is widened until
  every name is inside it. The build knows that Mol\* draws distant things
  smaller and allows for it.
- **Mol\* is loaded only when the close-up is opened.** One module imports
  it, and that module is fetched after the close-up's words are on screen. A
  first visit to the body downloads none of it, and a visit to the close-up
  downloads none of the body.
- **The colours are the page's own** (`--gold`, `--teal`, `--lavender`,
  `--ink`, on `--bg`), and a test holds the scene to the stylesheet.
- **Mol\*'s own hover labels, selection and click-to-focus are left out.**
  The page's words say what is in the picture.

### Measurements

| What the close-up downloads | As a file | Gzipped | Brotli |
| --- | ---: | ---: | ---: |
| Mol\*, with what it needs to read a scene | 3,340 kB | 947 kB | 744 kB |
| The atoms (`cyp2d6-3tbg.cif`) | 349 kB | 87 kB | 55 kB |
| The scene (`cyp2d6-3tbg.mvsj`) | 13 kB | 1 kB | 1 kB |
| **All of it** | 3,702 kB | **1.04 MB** | **0.80 MB** |

- **A first visit is unchanged**: 2.23 MB on the preview, none of it the
  close-up's. A reader who opens the close-up downloads about another 0.8 to
  1.0 MB, depending on which compression their browser is sent. Both
  together are about 3.1 MB of the 5 MB budget.
- **Time to the first picture, on this machine**: 2.6 to 4.3 s from opening
  the page in a 1280 by 720 window, and 1.3 to 1.9 s at phone sizes. This
  machine has no graphics card and draws in software, and the files came
  from the same machine, so these are neither a laptop's time nor a phone's.
  **No real phone has drawn it yet.**
- **Four ways of loading Mol\* were measured** before choosing. The one in
  the plan (Mol\*'s plugin reading a MolViewSpec scene) is 948 kB gzipped.
  The plugin with a scene built in code is 877 kB, and Mol\*'s renderer with
  no plugin at all is 699 kB. The plan's way costs 70 to 250 kB more, and
  buys a scene the build writes and checks. Most of Mol\* is needed
  whichever way it is loaded.
- **Mol\* brought 198 packages with it** into `node_modules` (it ships a
  server and command-line tools the atlas does not use). Seven reach the
  browser. All their licences were read: see `ATTRIBUTION.md`.

### The phone check

Emulated, not on a phone.

| Screen | Arrangement | The picture's share of the screen |
| --- | --- | --- |
| 390 by 664 (an iPhone) | Picture above, words in the sheet under it | 57% of the height |
| 360 by 640 | The same | 55% |
| 320 by 568 | The same, the sheet a line taller | 47% |
| 844 by 390 (on its side) | Picture beside the words | 56% of the width |
| 568 by 320 (on its side) | The same | 52% |
| 768 by 1024 (a tablet upright) | Picture beside the words, as in a wide window | 61% of the width |

- The label is in view on every one of these without scrolling.
- On a phone upright the caption is longer than the sheet: its last lines
  and the sources are a scroll away, inside the sheet. Task 4 gives the
  close-up the journey's own way of opening the sheet.
- A swipe on the picture turns the molecule and does not move the page.
- **A tablet held upright cut the pocket off at both sides.** The scene's
  camera fits the pocket to the picture's height, and there the picture is
  nearly twice as tall as wide. The page now stands the camera further back
  in a tall picture, and moves it again when a phone or tablet is turned,
  keeping whatever turn or zoom the reader has made.

### Checks

- **100 pytest** (81 before): what the scene draws, that its line is the
  measured one, its colours, its camera, and that no name lies over an atom,
  the line or another name.
- **162 Vitest** (146 before): the close-up's words and sources, the page's
  three states (loading, ready, unavailable), the label's place before the
  caption, and the data rules below. One reads the scene with Mol\*'s own
  validator.
- **25 browser checks** (14 before), about a minute more per run: the
  picture is drawn in all three colours beside its label at seven screen
  sizes, a drag and a swipe turn it, a turned phone and tablet are followed,
  and the page keeps its words when the scene, the atoms or the viewer
  cannot be fetched. The first-visit check now fails if any of the
  close-up's files are fetched early.
- **New rules on the data file** (`src/journey/validate.ts`): when the drug
  in the crystal is not the journey's own, the label must be marked as
  required on screen and must name both drugs; the label and the caption
  each need a source; the picture's files must be the atlas's own.
- **95 deliberate faults**, one at a time: 47 in the build, 31 in the page's
  code and 17 that only a browser can see. They found eight gaps, each
  now closed. Nothing held the scene's colours one by one, the dashes of the
  line, the edge each name hangs by, or the lens the layout assumes Mol\*
  has. A build that wrote no scene passed for one that wrote the same scene.
  A picture kept narrow on a phone passed. The page could say "ready" before
  anything was drawn. And a rule that sized the canvas turned out to do
  nothing (Mol\* sizes it), and was removed. Four faults are still not
  caught, and are listed under the limits.

### Decisions

- **The scene is written by the build and read by Mol\*'s MolViewSpec
  loader**, as the plan says, for the reason under Measurements.
- **Glu-222 is drawn and named** although the caption does not mention it.
  It is what holds the second molecule, and the data file gives it a source.
- **The protein wears the liver's gold**, because the liver is where the
  view will come down from. The drug is lavender and not the dose's cream,
  because it is not the journey's drug. Teal for the heme is a choice for
  contrast against the gold; on the body teal means clearance, and the
  close-up does not use it to mean that.
- **The names are part of the scene**, so they turn and zoom with the
  molecule and the file is whole wherever it is opened. The cost is that
  they shrink with the picture: see the limits.
- **`/?pocket` is a way in for now**, for looking and for the checks.
- **A renderer of the atlas's own in three.js was considered and not
  built.** It would save most of the download, and would mean writing what
  Mol\* already does well: finding helices and sheets, and drawing ribbons.
- **The scene file is CC BY 4.0**, like the drawings beside it, since it is
  the atlas's own work. The atoms stay CC0. Tony confirmed CC BY 4.0 on 20
  December 2026, at the retro.
- **`firebase.json` now serves `.cif` as text and `.mvsj` as JSON**, so that
  Hosting compresses them. This takes effect at the next deploy.

### Known limits

- **No real phone has drawn it.** How smooth it is under a finger, how long
  the first picture takes on a phone's processor, and whether a phone has
  the memory for Mol\* and the body at once (which Task 4 will ask of it)
  are all unknown.
- **The names are small on the narrowest phones.** They are sized in
  ångströms, so they shrink with the picture: capitals about 10 px tall at
  390 px wide, about 7 px at 320 px, and the residues' names smaller still.
- **The names are placed for the opening view.** Turned far enough, a name
  can pass in front of an atom or another name.
- **Where Mol\* will draw a name is worked out from three figures read from
  its source** (how tall its capitals are, how wide a letter, how much air it
  leaves around a word) and checked by eye. No test measures them, so two
  faults in them were not caught. A test does stop the build of the page if
  Mol\* is updated, with a note to look at the picture again.
- **Two more faults are not caught because, for this crystal, they change
  nothing**: ignoring the dashed line when placing names, and preferring the
  other side for the heme's name.
- **The camera looks from the side with less protein in the way, but the
  pocket is buried**: 594 atoms in front against 633 from behind. The ribbon
  is in front of the drug either way, which is why it is see-through.
- **No keyboard control of the picture yet**, and the picture is one image
  to a screen reader, described in a sentence. Task 4 covers both.
- **The first-visit figure of 2.23 MB is the preview's.** The close-up is
  not on the preview, so its sizes above are measured from the build, not
  from Hosting.

## Task 3: the way down

The way from the liver to the pocket now exists, as a page of its own at
`/?descent`. Nothing links to it and the journey is unchanged: Task 4 brings
the reader to it from the fork. It is built both ways, as a matched crossfade
and as a clean cut, with a switch between the two on the page, because
choosing one is what Step 3 is for (Task 5). Pictures:
`/mnt/project-files/atlas/step3/` (`way-*.png`).

### What is on screen

- **Four stops**, reached with Back and Next or the left and right arrow
  keys:
  1. **The liver**, in the body model, lit as the fork lights it.
  2. **One liver cell**, a drawing: 25 µm across, with its nucleus and its
     endoplasmic reticulum named.
  3. **The membrane** of the reticulum, a drawing: a double layer of lipids
     3.75 nm thick, with CYP2D6 standing on it as a plain disc 7 nm wide and
     a dashed line for the anchor that holds it.
  4. **The pocket**: Task 2's close-up in Mol\*, its label first.
- **A scale bar at the foot of every picture**: a bracket with its length
  written over it, always 1, 2 or 5 times a power of ten. In a wide window
  it reads "5 cm" at the liver, "5 µm" at the cell, "2 nm (20 Å)" at the
  membrane and "0.5 nm (5 Å)" at the pocket. Under 10 nm it gives ångströms
  as well, because the close-up's own words use them. From the first stop to
  the last the view narrows by eight powers of ten.
- **What kind of picture each is**, beside "Stop 2 of 4": "Body model",
  "Drawing", "Drawing", "Crystal structure". Under each drawing's caption a
  line says what in it is to scale, for example "A drawing. Only the cell's
  width is to scale: it is drawn 25 µm across."
- **Crossfade or clean cut**, by a switch between Back and Next.
  Crossfading, the view narrows steadily and each picture gives way to the
  next at the moment the two show the same thing. The three legs take 2.9 s,
  2.5 s and 1.6 s. Cutting, the next picture is there at once. A browser
  that asks for reduced motion always gets cuts, and the page says so.
  (Task 5 kept the crossfade and took the switch out.)
- **The words change as soon as the picture sets off**, with one exception.
  While any of the crystal is on screen the words are the pocket's, so the
  crystal is never seen without the line that says the drug in it is
  thioridazine.
- **At rest on the pocket** the crystal turns and zooms as in Task 2, and
  the bar follows the zoom. On the way down no picture answers the pointer.

### How it is made

- **One number drives everything: how many metres lie across the shorter
  side of the picture.** Each stop has its own (34 cm, 42 µm, 22 nm,
  3.4 nm). Between stops the number falls by equal ratios in equal times.
  All four pictures are drawn to it and the bar is worked out from it, so
  two pictures that share the screen are at one scale and the bar is true
  of both (`src/waydown/course.ts`, `scale.ts`).
- **Each hand-over is placed where both pictures show the same thing in the
  same place.**
  - *Liver to cell.* The body model gives way to a plain glow in the
    liver's gold while the view is between 29 and 14 cm wide. The cell
    appears in the glow once it is big enough to see. In between there is
    only the glow: see the limits.
  - *Cell to membrane.* The view closes on one strand of the cell's
    reticulum, which the drawing makes level there. By the time the view is
    3 µm wide that strand is one level gold line through the middle of the
    picture, and the membrane's drawing begins as the same line. It then
    gains its thickness, and then its lipids.
  - *Membrane to crystal.* The drawing first lets go of the membrane, the
    anchor and the names, leaving only the disc. The crystal then comes in
    over the disc, at the same scale and about the same middle. The disc is
    as wide as the enzyme's widest measure, so the whole chain lies in it.
    Last, the view closes from the whole chain onto the pocket. The crystal
    is never shown lying on a membrane, because that would claim an
    orientation that no source here gives.
- **The two drawings are SVG, worked out from the data file's sizes**
  (`src/waydown/drawings.ts`). The cell's width, the membrane's thickness
  and the enzyme's width are to scale. The rest is a sketch, and the page
  says so.
- **The body model and Mol\* can each be held at a given scale**
  (`GlassScene.lookInto`, `PocketScene.lookAt`). Both see in perspective,
  so in those two pictures the bar is true at the depth of the picture's
  middle.
- **The width of the close-up's opening view is now a figure in the data
  file** (34.16 Å). The page has to know where the way down ends before
  Mol\* has loaded, and the build stops if the figure disagrees with the
  camera it writes.
- **The body loads first and Mol\* after it**, so the first stop needs only
  the body.

### What the page says, and where it comes from

Every sentence is in `data/codeine.json` with its sources, and was checked
against them (by Claude Fable 5.2, on 12 December 2026) before it was shown.

| Stop | What the page says | What is drawn to scale | Sources |
| --- | --- | --- | --- |
| The liver | Codeine becomes morphine in the liver. Most of the liver's volume is one kind of cell, the hepatocyte. | The body model's own liver, 21 cm across | Vaja 2020, Trefts 2017 |
| One liver cell | A hepatocyte is 20 to 30 µm across. The endoplasmic reticulum, an extensive network of membrane, runs through it, and CYP2D6 sits on that membrane. | The cell's width: 25 µm | AASLD histology, Baumann 2001, NCBI Gene, Cojocaru 2011 |
| The membrane | A double layer of lipids about 4 nm thick. CYP2D6 is held in it by a helix at one end of its chain. The rest, about 7 nm at its widest, stands on the side that faces the cytosol, partly sunk in. | The membrane: 3.75 nm. The enzyme: 69.5 Å | Mitra 2004, Cojocaru 2011, Fischer 2018, Berka 2013, PDB 3TBG |
| The pocket | Task 1's label and caption, unchanged. | The crystal structure itself | As in Task 1 |

- **Eight sources are new** to the data file. How each was read is recorded
  beside it (`read_via`), and three of those notes matter: see the limits.
- **The enzyme's width is measured, not quoted.** It is the largest distance
  between two atoms of the protein in chain A of the crystal, 69.5 Å. The
  build measures it again every time and stops if the data file is off by
  more than 0.05 Å.
- **The membrane's thickness is a measurement in rat liver**: 37.5 ± 0.4 Å
  between the phosphate groups of the two layers (Mitra 2004). The caption
  says "about 4 nm".

### Measurements

- **A first visit to the body is 2.97 MB here, against 2.96 MB before**, of
  the 5 MB budget. The page's own script grew from 28.2 to 40.6 kB gzipped,
  because the way down's page and its drawings are part of it. Mol\* is
  still fetched only when a page that shows the crystal is opened.
- **Opening `/?descent` cold transfers 4.01 MB here**: the body (2.97 MB),
  then Mol\*, the atoms and the scene (1.04 MB). In the journey the body is
  already there when the reader reaches the fork, so the way down will add
  the close-up's 1.04 MB and no more.
- **Times on this machine**, which has no graphics card and draws in
  software: opened cold in a 1280 by 720 window, the body was ready after
  3.3 to 3.4 s and the crystal after 8.8 to 10.7 s. At an iPhone's size it
  was 2.5 to 2.8 s and 6.7 to 7.2 s. These are not a laptop's times or a
  phone's.
- **Software draws the liver slowly when it fills the picture**: about five
  frames a second in a 1280 by 720 window, against sixty for the drawings
  and for Mol\*. So the first leg of the crossfade was a slideshow here,
  and whether it is smooth on a real graphics card is not known. This is
  the main thing a preview has to show before Task 5 decides.

### The phone check

Emulated, not on a phone.

| Screen | The picture's share of the screen | Letters in the drawings |
| --- | --- | --- |
| 390 by 664 (an iPhone) | 57% of the height | 10.6 px |
| 360 by 640 | 55% | 9.9 px |
| 320 by 568 | 47% | 7.4 px |
| 844 by 390 (on its side) | 56% of the width | 10.0 px |
| 568 by 320 (on its side) | 52% | 8.1 px |

- At all five the bar reads "10 cm", "10 µm", "5 nm (50 Å)" and
  "1 nm (10 Å)" at the four stops.
- At every size the picture and the words do not overlap, the bar lies over
  the picture and clear of the credit, and Back, the switch and Next are in
  one row inside the panel.
- On a phone the pocket's label is in view without scrolling. The line that
  says what is to scale in a drawing is one scroll down, inside the sheet.
  The word "Drawing" stays in view.
- The cell's longer name is written in two lines in a picture under 480 px,
  where one line touched both of the cell's walls.
- **Drawing the checks the way GitHub's runner draws text found a real
  fault.** On a phone 568 px wide on its side, the row of four buttons was
  17 px wider than its panel, and Next ran 5 px past the panel's edge. With
  GitHub's wider letters it ran off the screen. The check passed here
  because it only asked whether Next was on the screen. The row is now
  drawn closer at that size, takes a second line where it still does not
  fit, and the check holds every button inside the panel.
- A turned phone keeps every picture true to its bar, at all four stops.

### Checks

- **115 pytest** (100 before): the enzyme's width, the scene's width, and
  that the build stops when the data file disagrees with either.
- **250 Vitest** (162 before): the scale bar, the course between
  stops, the drawings' geometry, the page (its words, its two ways, its
  three loading states, what a screen reader hears), the two cameras, and
  the new rules on the data file.
- **37 browser checks** (25 before), about three minutes more per run.
  Eleven of the twelve new ones are on the way down, and they measure the
  pictures themselves and not the numbers the page was given: the lit liver
  against the bar and in the middle of the picture, the cell at 25 µm, the
  membrane at 3.75 nm, the disc at 69.5 Å, the two level lines of the
  second hand-over within a pixel of the middle, and the whole chain inside
  its disc at the third. They follow a crossfade frame by frame, down and
  back, and hold that the crystal never shows without its label. They run
  at five phone sizes, change the window's shape at every stop and part-way
  through a hand-over (a phone upright, on its side, and a tablet upright),
  try a drag and a wheel on pictures that should not answer them, and cut
  off the scene's download. Two of the twelve came after GitHub's first run
  (below). All pass drawn here and drawn the way GitHub's runner draws
  text.
- **New rules on the data file** (`src/journey/validate.ts`): the way down
  leaves from the fork's organ and follows the highlighted branch to the
  close-up's enzyme; every stop says what kind of picture it is; every
  drawing says what in it is to scale, with a source; and the figures in
  the captions are the figures the drawings are made to.
- **163 deliberate faults**, one at a time: 9 in the build, 131 in the
  page's code and 23 that only a browser can see.
  - *In the build*, all 9 were caught.
  - *In the page's code*, 12 of the 131 slipped through at first. The unit
    tests held the geometry of the drawings but not the two components that
    draw them, nor the easing of a leg, a liver taller than it is wide, or
    an address that asks for a place off the way. Six tests were added and
    one tightened, and all 131 are now caught. (One fault sent the tests
    into an endless loop, which counts.)
  - *In the browser*, 9 of the 23 were not properly caught at first: six
    passed, and three were caught only by the check that fails by chance
    (below). The checks were tightened as listed above and 18 are now
    caught. One showed a line of the page that did nothing, which is
    removed. Four are not caught: see the limits.
- **The fault runs found three faults in the new checks themselves**, before
  anything was pushed (GitHub's own runs then found two more: see below):
  - one measured the drawing's gold disc where it meant to measure the
    enzyme inside it, and so proved nothing;
  - one failed two runs in six by chance. A browser writes how strongly a
    layer shows to six decimal places, and the check asked two of them to
    add up to one more exactly than that;
  - up close the liver takes software seconds to draw, so a check that read
    its picture four times is cut to two, and the two slowest checks are
    given five minutes.
- **The line that did nothing** placed the crystal again when the window
  changed shape on the way. Mol\*'s wrapper already does that by itself.

### What GitHub's first run found

GitHub runs the checks twice for each push. Of the 35 browser checks one
failed in both runs and a second in one of them. Both were faults in the
checks, and chasing the first found a fault in the page.

- **One check read Mol\*'s picture one frame before it was finished.**
  Mol\* sharpens a still picture over its next four frames: it draws the
  scene again, each time a part of a pixel aside, and adds the frames up.
  In those frames the picture stays where it is, but the faintest pixels of
  the see-through ribbon come and go, as many as one in twelve. The check
  compared a reading taken straight after the crystal was ready with one
  taken later, and asked that they agree to one part in a hundred. Here the
  four frames were over before the first reading. On the runner, which
  draws more slowly, the first reading was the fourth frame, both times:
  26,730 gold pixels against 28,187 in the finished picture. Slowed down
  here, the fourth frame reads 26,746 and the finished picture 28,207.
- **That check now reads until three readings running are the same**, each
  taken two of the page's frames or more after the last. Mol\* adds one of
  its four frames at each frame the page draws and no two of them count
  alike, so this is a count of frames and holds at any speed. With Mol\*
  made to draw on every twelfth frame only, the old check fails as it did
  on the runner, three times in three, and the new one passes three times
  in three.
- **The other check asked for more than four frames in every leg of the
  crossfade**, as its proof that the picture travels and does not jump.
  That is a speed, and the checks are not meant to ask for one. On the way
  back up from the pocket, where Mol\* fills the picture, the runner drew
  three frames in 1.6 s. The check now asks what holds at any speed: by the
  page's own clock a leg takes at least 1.4 s, down and back. Where each
  frame of a leg lies is held by the unit tests, which run the clock by
  hand. Drawn here at about one frame a second, the old check fails as it
  did on the runner ("Expected: > 4, Received: 3") and the new one passes.
  Four waits on a picture being drawn also had five seconds where the
  others have ninety, and now have ninety.
- **Slowing Mol\* down showed a fault in the page, there since Task 2.**
  Mol\*'s canvas is white until its scene gives it the page's colour. So
  while the viewer loaded, the close-up's box was plain white: for about
  three seconds on this machine, on `/?pocket` and at the last stop of the
  way down. Part-way through the last hand-over it was a grey veil over the
  drawing. And if the crystal arrived while the view was part-way, its
  first frame was the scene's own view, the pocket up close, at the wrong
  scale for the disc under it.
- **Nothing of Mol\* is shown now until its picture is whole.** The canvas
  stays hidden until Mol\* has drawn everything in the scene. The way down
  is handed the scene before that and stands the camera at the course's
  width, so the first picture shown is already the right one
  (`mountPocket`'s third argument). While it loads the reader sees the dark
  page and "Loading the molecule viewer…".
- **Two browser checks and two unit tests hold it.** One check holds the
  atoms back on `/?pocket` and asks that the canvas is hidden and the box
  dark. The other does the same part-way down, with the page's own frames
  slowed so that a wrong first picture would stay long enough to be read,
  and reads the first picture shown. Six deliberate faults against the fix
  were all caught: five only by these two checks, since no unit test
  drives Mol\* itself.
- **The browser run has outgrown its 15-minute limit on GitHub.** With the
  fixes pushed, 36 of the 37 checks passed in both runs and the job's own
  limit cut off the last one while it was running. On a runner the 37
  checks take 13 to 17 minutes with their setup (11 to 13 for the 35
  before), and a runner's speed varies by a fifth from one run to the next.
  The limit is there against a hang, so it is now 30 minutes. If Task 4's
  checks make the run much longer, it can be split into three jobs that
  run side by side.

### Decisions

- **Both ways are on the page, behind a switch**, until Task 5 keeps one.
  Two more words in the address are for looking closely: `way=cut` opens it
  cutting, and `at=1.5` opens it held half-way between the second stop and
  the third. (Since Task 5 the switch and `way=cut` are gone. `at=` stays.)
- **The enzyme on the membrane is a disc, not the crystal.** The crystal
  holds residues 34 to 497. It has neither the anchor nor any record of how
  the enzyme sits on a membrane.
- **Between the liver and the cell there is a glow, not a made-up
  tissue.** Nothing sourced was to hand for the scales in between
  (lobules, sinusoids), and a drawing of them would be new claims.
- **The cell is drawn 25 µm across**, the middle of the range its source
  gives, and the validator holds it inside that range.
- **The body model leaves early**, by the time the view is 14 cm wide. Up
  close the route's line and the dose fill the screen.
- **A leg's time follows the powers of ten it crosses**, three quarters of
  a second for each, and never less than 1.6 s or more than 3.2 s.
- **Mol\*'s picture has a background of its own**, so the membrane's drawing
  stays whole under it while it comes in. A see-through Mol\* was considered
  and not used.
- **The page's code is in the main script for now** (12.5 kB gzipped on
  every first visit). Task 4 decides when it is fetched, since Task 4
  decides how the reader gets here.
- **The credits moved into components of their own** (`AnatomyCredit`,
  `StructureCredit`), because two pages now show each.

### Known limits

- **No real phone has drawn it, and no real graphics card either.** How
  smooth the crossfade is, above all on the first leg, is the open question
  for Task 5.
- **Between about 14 cm and 2 mm the picture is only a glow.** Then one
  small cell appears and grows. The crossfade's first leg is the weakest of
  the three for this reason.
- **Much of each drawing is a sketch**: the cell's outline, its nucleus and
  strands, the lipids, and how far the enzyme is sunk in the membrane
  (0.5 nm, a guess that the caption's "partly sunk" allows). The page says
  which parts are to scale. A sheet of reticulum is two membranes with a
  space between, and the drawing follows one.
- **Three figures rest on less than a full reading.** The cell's 20 to
  30 µm is from a page read through a tool that summarises. The membrane's
  thickness is from rat liver. That the enzyme is partly sunk, facing the
  cytosol, is from two simulations read as abstracts (Berka 2013, Fischer
  2018). Each note is in the data file.
- **In the two 3D pictures the bar is true at the depth of the picture's
  middle.** The liver's outline is nearer the eye than its middle and reads
  up to a tenth large against the bar. The checks allow for that.
- **On a phone the line that says what is to scale is one scroll down**,
  inside the sheet.
- **The body's picture here is in the narrower box the close-up uses.** In
  the journey the body has the whole stage. Task 4 has to bring the two
  together.
- **Whether a phone has the memory for the body and Mol\* at once** is
  still unknown. This page asks it of the browser, and here it worked.
- **The names in the drawings are small on the narrowest phones**: 7.4 px
  letters at 320 px wide, against 11 px in a wide window.
- **No keyboard control of the crystal yet**, as in Task 2. The stops
  themselves take the arrow keys, and a screen reader is told each stop's
  words and what the bar stands for.
- **After a window changes shape, Mol\*'s picture follows a few tenths of a
  second late.** Mol\* sizes its own canvas, and until it has, the old
  picture sits in the new box. The same is true of Task 2's close-up.
- **Four deliberate faults are not caught.** Two change nothing a reader
  could see here: letting the body's own camera controls run while the view
  is held (nothing reaches them, since the body's picture does not answer
  the pointer), and leaving the drawings to the browser's own sizing (it
  sizes them the same). One is a matter of taste: the bar sits 8 px lower
  on a phone on its side, and clears the credit either way. One is real and
  small: in a window taller than the checks' own 720 px, the words get a
  taller box so that the longest stop's sources show without scrolling, and
  no check holds that.

## Task 4: wired into the journey

The way down is now part of the journey. At the fork, the branch that makes
morphine carries a button, and pressing it takes the reader down to the
enzyme without leaving the page they are on: the same body model moves in on
its liver, and the four stops follow as Task 3 built them. Escape, or a
button over the picture, brings the journey back as it was. Pictures:
`/mnt/project-files/atlas/step3/` (`journey-*.png`).

### What the reader meets

- **At the fork, on the morphine branch's row**, a button reads "The way
  down ↓" and under that names its four stops: "The liver › One liver cell ›
  The membrane › Inside CYP2D6". Every word of it is from
  `data/codeine.json`. No other branch has one, and no other step.
- **Going down**, the organ list and the step's panel leave the stage and
  the way down's own panel stands where the step's was, at "Stop 1 of 4".
  The body model stays. Its camera travels for 0.9 s, the same ease the
  journey uses for a selected organ, until the liver is held in the middle
  of the picture at the scale the bar gives.
- **Coming back**: a small button at the picture's top corner, named for
  where it goes ("‹ The fork"), or Escape. From the liver the camera travels
  back out. From any other stop the body is not on screen, so the journey is
  simply there. Either way the journey is at the fork as it was left, with
  the dose in the liver and the focus on the button that led down.
- **Under reduced motion** the camera cuts both ways, as the pictures do.
- **`/?descent` still opens the atlas inside the way down**, now at the
  fork's step, and the way back from there lands on the journey at the
  fork. Going back also takes `descent`, `at` and `way` out of the address,
  so a reload opens what is on screen.

### How it is made

- **One stage and one body model.** Task 3's page had a body model of its
  own, in a box narrower than the journey's. The way down is now a state of
  the journey's stage (`SceneView`) and borrows the journey's `GlassScene`,
  so the body is never loaded or drawn twice.
- **The canvas keeps its size and the view is slid across it.** In a wide
  window the way down's picture is the part of the stage beside the words,
  which is narrower than the body's canvas. Resizing the canvas would have
  made the body jump. Instead `lookInto()` is given the picture's box, and
  holds the liver in the middle of that box at that box's scale: the
  distance comes from the box's shorter side, and the camera's view is slid
  sideways by the difference between the two middles (`viewWithin()` in
  `cameraMath.ts`). The canvas is masked to the picture's shape, so none of
  the body shows under the words.
- **The camera reads where it is going on every frame of its way in**, so
  a window that changes shape during those 0.9 seconds still ends with the
  liver in the middle of the picture as it then is, at the bar's scale. At
  rest, the way down asks for the view again whenever its picture's box
  changes. The scene itself no longer re-places a held view on a resize:
  that line did the same job a second time and is gone.
- **The camera's travel is counted in the frames drawn.** Each frame adds
  the time since the last one, and never more than a tenth of a second,
  which is the clock the dose's flight already ran on. A page that is busy
  for a moment as the camera sets off then holds the camera where it is,
  and the travel is always shown in ten frames or more. Where frames come
  slower than ten a second it takes longer than 0.9 s. It was first
  counted by the clock alone: see what GitHub's run found, below.
- **The scene says what its camera is doing** on its canvas's box
  (`data-view`: `home`, `moving`, `held` or `free`), on the frame it
  happens. The browser checks wait on that and never read a moving picture.
- **The way down is a file of its own**, fetched when the journey reaches
  the fork (or at once for `/?descent`). Mol\* is still fetched only when
  the reader has gone down, and after the body is in.
- **If that file cannot be fetched**, nothing leaves the stage: from the
  fork the journey stays as it was and a screen reader is told, and by the
  address the atlas opens on the journey.

### Keyboard and screen reader

| Where the focus is | Key | What it does |
| --- | --- | --- |
| The fork's button | Enter or Space | Goes down |
| Anywhere on the way down | Escape | Back to the journey at the fork |
| Anywhere but a button or the crystal | Left and right arrows | The stop before, the stop after |
| The crystal's picture, at rest on the pocket | Arrows | Turn the molecule, 10° a press |
| | `+` (or `=`) and `-` | Nearer and further, a fifth a press, between 6 Å across and twice the chain's width |
| | `0` or Home | The view it opened on |

- **The crystal's picture takes the focus by Tab**, straight after the way
  back, and shows an outline when it has it. The note under Back and Next
  then says what the keys do, and the picture is described by that note.
  Only at rest on the pocket: on the way there is nothing to turn.
- **The focus follows the reader.** Going down it moves to the way down's
  panel, since the button that had it has left the page, so a screen reader
  starts from the stop's words. Coming back it returns to the button.
- **One live region speaks**, the journey's own. On arrival: "The way down.
  Stop 1 of 4. The liver. Body model.", the caption, what the scale bar
  stands for, and "Escape goes back to the journey." At each stop: its
  number, title, kind of picture, label, caption, what is to scale and the
  bar. On return: "Back on the journey. Step 5 of 9. The fork." and the
  fork's caption.
- **While the reader is down, the journey's own keys are off** (Space to
  play, the arrows to step, Escape to reset the view), and the body's
  picture is described by the way down, stop by stop.

### The phone

- **Upright**, the way in is in the fork's figure, which opens by itself as
  before. The way back takes the Organs button's place in the title's row.
  The way down's words are in the journey's sheet, at the journey's closed
  height, so the picture has the same room the body has on the journey.
- **What in a drawing is to scale is behind "Notes"**, the button a step's
  notes are behind, at the cell and the membrane. The sheet opens only as
  far as its words need and every stop starts closed. In Task 3 that line
  was one scroll down inside the sheet.
- **On its side**, the sheet stands beside the picture with everything in
  it and nothing to open, as on the journey.

### Measurements

- **A first visit is unchanged at 2.97 MB here**, of the 5 MB budget. The
  page's own script is 36.1 kB gzipped. It was 40.6 kB after Task 3 and
  28.2 kB before it. The way down's code is now a file of its own, 9.6 kB
  gzipped, and what stays in the page's script is the data file's new
  blocks, which the fork's button takes its words from.
- **Going down costs what Task 3 said it would**: that 9.6 kB file at the
  fork, then the close-up's 1.04 MB when the button is pressed.
- **The 43 browser checks take about 16 minutes here in the Chrome
  that GitHub's runners use**, and took about 13 in the older Chrome this
  container has (the 37 took about 9). On the runners the 37 took 12.8 and
  16.5 minutes with their setup. The 43 as first pushed took 21.8 minutes
  there with three failures, ten of those minutes spent in two checks that
  stalled. What they take now is in the pull request's description, since
  it is only known after this is pushed. The job's limit is 30 minutes.

### Checks

- **266 Vitest** (250 before). The new ones mount the whole app, go to the
  fork, press the button and come back: what leaves the stage and what
  stays, the one body model, what the camera is asked for, the focus, every
  spoken sentence, the address, a body model lost and replaced on the way,
  the crystal's keys, and the phone's Notes button. `viewWithin()` and the
  crystal's turn are tested on their own, the turn against Mol\*'s own
  camera.
- **43 browser checks** (37 before). The six new ones:
  - down from the fork by keyboard and by mouse in a wide window, with the
    camera's travel read from the page and timed by the page's clock, the
    liver measured against the bar after the travel, the focus, the spoken
    words, what is fetched and when, and the journey's picture the same
    afterwards as before;
  - the same on a phone upright and on its side, under reduced motion,
    with the Notes button and the height of the open sheet;
  - the keyboard on the crystal: a turn and its undoing read from the
    picture, nearer and further against the bar, both limits, and back;
  - a way down that cannot be fetched, from the fork and by the address;
  - a window that changes shape while the camera is on its way in. The
    check holds the page's own frames back, presses the button, changes the
    window to an upright tablet's, and lets the frames go, so the change is
    sure to land before the camera's first step on any machine.

  The earlier checks of the way down now read the body in the journey's own
  canvas. All 43 pass here in the Chrome that GitHub's runners install
  (160), and the five checks rewritten after GitHub's run also pass in the
  older Chrome this container has (158). As first pushed, the phone checks
  also passed drawn the way the runner draws text, and the checks that read
  a picture passed with the page's frames slowed to a twelfth of their
  speed.
- **132 deliberate faults, one at a time**: 94 against the unit tests and
  38 against the browser checks, each of those with a build and a browser
  run.
  - Of the 94, ten were not caught at first. Eight tests were added. One
    fault was not a fault as written and was caught when redone. One showed
    a guard in the way back that could never be reached, which was removed.
  - Of the 38, ten were not caught at first. What they led to:
    - the sixth new check above. Without the camera's re-reading, every
      earlier check still passed;
    - the keyboard check now takes the crystal half a turn over the top and
      compares the heme with half a turn sideways (each is the other turned
      about the picture's middle, to within 6 px here), and presses `-` in
      a picture taller than it is wide. A turn that left the camera's
      upright behind, and a distance worked out from the picture's width
      alone, had both passed;
    - on an upright tablet the body's arm and flank lie where the words
      are. The check takes the canvas's cut off, finds tens of thousands of
      pixels of the model under the words, puts the cut back and finds
      none. The same assertion in a wide window was true with or without
      the cut, since nothing of the body reaches the words there. How the
      check reads this was rewritten after GitHub's run: see below;
    - on phones, a touch 6 px under the way back's pill still lands on the
      button, and a step name too long for the row is cut short of the
      title;
    - two lines did nothing and are gone. The body canvas's
      `pointer-events: none` is one: the way down's own layer lies over all
      of the canvas, and with that line and the scene's own guard both
      taken away a drag and a wheel still changed nothing. The scene
      re-placing a held view on a resize is the other;
    - one fault was not a fault as written (a "thin" button that was still
      24 px tall) and was caught when redone;
    - one is not caught: see the limits.

    Run again after those changes, with one more fault for the line that
    now does the removed one's job alone, all are caught but that one.
- **What the work on the checks found in the page itself:**
  - Opened by its address, the way down said what the liver's scale bar
    stood for before the model was there to measure. It now says nothing of
    a bar until there is one.
  - The up arrow first turned the crystal down. The turn was rewritten as a
    plain function and is now proven against Mol\*'s own projection.
  - Pressing the fork's button emptied the stage before the way down's file
    had arrived, which would have flickered on a slow line and left nothing
    on a failed one. Nothing leaves now until the file is there.
  - By the address, the molecule viewer started while the body was still
    loading, two renderers at once. It waits its turn again.
  - On a phone the opened Notes sheet was 160 px taller than its words and
    covered most of the drawing it was describing. No check saw it: it was
    found by looking at the final pictures. A check holds it now.

### What GitHub's run found

GitHub's first run of Task 4 failed three of the 43 browser checks, and its
second copy of the run was cut off by the job's 30-minute limit. None of the
three failed here, on this container's Chrome, even held to one processor.
Two were faults in the checks. The third was a fault in the page.

- **The runners draw in a newer Chrome than this container has.**
  Playwright 1.66 installs Chrome 160 on a runner. This container holds
  Chrome 158, and the checks here ran in that. With Chrome 160 fetched and
  run here, all three failures happen as they did on the runner. Drawing in
  software, Chrome 160 is much slower at one thing, the liver's close view,
  where glass fills the picture:
  - it starts at 4.3 frames a second, as Chrome 158 does, and falls to 2.2
    after six seconds;
  - its graphics process stands about 13 seconds behind the page there. A
    screenshot takes 13 seconds (2 in Chrome 158), and reading a picture
    back inside the page, on a canvas of the usual kind, takes 12 more.

  Task 3's build behaves the same in Chrome 160, so Task 4 did not make the
  liver heavier. Its new checks leaned harder on pictures of it.
- **Two checks stalled while reading how much of the body shows under the
  words.** They took a picture, hid the body's canvas, took another and
  showed the canvas again. In Chrome 160, while that canvas is hidden and
  its scene goes on drawing, the page's frames run at fifty a second and
  each one queues a picture. Once the canvas shows again nothing more is
  drawn for minutes, and each check's five minutes ran out. A reader never
  meets this: the app rests the scene whenever it hides the canvas.
- **That reading is now taken with the page's frames held back, and no
  check hides a canvas that is drawing.** On an upright tablet the check
  takes three pictures of the strip the words stand in: with the canvas's
  cut taken off, with the page's own cut, and with all of the canvas cut
  away. Between the first and the last, 42,637 pixels differ in Chrome
  160: that is the model under the words, were it not cut. Between the
  second and the last, none. Held, the three pictures take 16 seconds in
  Chrome 160. Not held, they took 51. The same reading in a wide window is
  gone: nothing of the body reaches the words there, so it held whether
  the cut was on or off.
- **Every picture a check reads is now read back on a canvas kept in
  memory.** That takes a twentieth of a second in Chrome 160, where the
  usual kind of canvas took 12 seconds at the liver.
- **The third failure was the page's own.** "Expected: > 800, Received: 7":
  the camera's travel back out from the liver, which is meant to take
  0.9 s, was over in 7 ms. Leaving the way down shuts the molecule viewer
  down inside the click. In Chrome 160 drawing in software that takes four
  and a half seconds, since the viewer's shut-down waits for the graphics
  process. The first frame after a busy spell carries a time from before
  it: here it was stamped at 25.0 s and ran at 30.0 s. The camera counted
  its travel from the first frame's stamp, so by the second frame the whole
  0.9 s had gone by and the camera was simply at its end. A reader would
  see the same wherever the page is busy as the camera sets off: a jump
  where a glide was meant. In Chrome 158 the shut-down is quick, the travel
  took 915 ms, and the check passed.
- **The camera now counts its travel in the frames drawn**, as described
  under how it is made. Drawn in software, where a frame takes longer than
  a tenth of a second, the way back now takes 2.0 s in Chrome 158 and 2.8 s
  in Chrome 160.
- **The check now keeps the page busy itself**, for 1.2 s at the click that
  leaves, so that the fault shows on any machine. With the old clock put
  back, the way back takes 232 ms in Chrome 158 and 6 ms in Chrome 160, and
  the check fails in both. With the new one it passes in both.
- **Four more deliberate faults, all caught in the end.** The old clock put
  back. A long frame counted in full. The canvas's cut taken off. And the
  way down's layer no longer laid over the stage, which at first slipped
  past. Looked at, that fault moves nothing: every box on the page is where
  it was and the picture is the same but for one pixel. Its one effect is that
  a pointer in the gaps round the words reaches the body's canvas. The
  reading that caught it in the first round, the one in a wide window that
  is now gone, read pixels and no pointer, so it did not fail for what the
  fault does, and why it failed then was not chased. A new assertion holds
  what the layer is for: on the way down, no point of the stage reaches
  the body's canvas. With the fault, 702 of the points tried do.
- **One other check failed once here, in the first full run in Chrome
  160, and not again.** "Leaves the journey as it was when the way down
  cannot be fetched" waited five seconds for the page to say that the way
  down could not be loaded, and the page still held the fork's own
  sentence. The check had passed on GitHub, and it passed here in 20
  further runs: six alone, twelve after the checks that come before it,
  once in a second full run, and once in the older Chrome. Probes in those
  runs showed two things. Timed inside the page, the sentence comes 10 to
  18 ms after the button is pressed. And in suite order Chrome 160 shows
  that page no frame at all for its first 10.5 to 11 seconds, with nothing
  long-running in the page itself: the graphics side is still busy with
  what the checks before it left. How that gap held the sentence back in
  the one run is not known. It was not caught a second time.
- **That wait now has the long limit, and every wait's own limit is 30
  seconds** where Playwright's is five (`playwright.config.ts`). The wait
  that failed had Playwright's five, in a suite whose rule is that no wait
  is a claim about speed. If the sentence never comes, the failure now says
  when the button was pressed, when the file was refused and what the page
  logged. So if this is a fault and not a late answer, the next failure
  will say more than this one did.
- **One rule for the checks from here on**: before a push, the browser
  checks run here in the Chrome the runners use. How to fetch that build is
  in the commands below.

### Decisions

- **The way down is a state of the journey's stage, not a page.** It keeps
  the body, the dose and the step where they were, which is what makes the
  way back cheap.
- **The button is on the morphine branch's row**, where the plan put it,
  and its words are the data file's titles. See the first limit below.
- **The way back always goes to the fork**, also for a reader who came by
  the address.
- **The browser's Back button does not leave the way down.** Going down
  adds no entry to the history, as stepping through the journey adds none.
- **The crystal's keys work only while its picture has the focus.** The
  arrows mean "the next stop" everywhere else, and a key that did two
  things depending on the stop would surprise.
- **On a phone, what is to scale is one tap away and not one scroll away.**
  This follows the journey's own rule for a step's notes.
- **Both ways between stops are still on the page**, behind their switch,
  until Task 5 keeps one.
- **Four of Task 3's limits are closed**: the body is no longer in a
  narrower box of its own, the crystal can be turned from the keyboard, the
  way down's code is no longer in the page's first script, and the line
  that says what is to scale is no longer a scroll down on a phone.

### Known limits

- **The way in is below the fold of the fork's panel in every window
  measured.** The fork's figure is long: the bar, its note, the two
  molecules, then the branches. The button is on the first branch's row,
  about 600 px down the panel, and the panel shows 265 to 545 px of its
  figure in windows from 1366 by 650 to 1920 by 950. On a phone upright the
  morphine row's name shows at the foot of the sheet and the button is
  45 px further. A reader who does not scroll the figure will not find the
  way down. The plan asked for it at the morphine branch and that is where
  it is. A second way in beside Play, which never scrolls, would fix it,
  and is a change to the fork's panel for Tony to decide.
  **Closed in Task 5**, which built that second way in: see "A second way
  in at the fork" below.
- **No real graphics card or phone has drawn any of it.** The camera's
  travel in to the liver joins the crossfade's first leg as the thing a
  preview has to show: software draws the liver up close at two to five
  frames a second.
- **The molecule viewer starts up while the camera travels in, and shuts
  down inside the click that leaves.** Drawn in software in Chrome 160 the
  travel in takes 16 seconds for that reason (3.4 in Chrome 158), and the
  click that leaves holds the page for four and a half. Neither has been
  timed on a real graphics card, where both should be a fraction of a
  second; a preview will show. If either can be felt there, the viewer can
  start once the camera is held and shut down after the camera is home.
  Not built: a change to Task 2's loading order, for Task 5 to weigh.
  **Measured in Task 5 on a real graphics card.** The start-up can be felt
  and is fixed there. The shut-down cannot, and is left as it is.
- **The crossfade between stops still counts its time from its first
  frame's stamp**, as the camera did. A page that is busy as a leg begins
  would shorten that leg by as much. The legs last 1.6 to 2.9 s and nothing
  is shut down as one begins, so no check has seen it, and Task 5 decides
  whether the crossfade stays at all.
- **The body is drawn again on every frame, also when nothing in it has
  changed.** That is what keeps software drawing seconds behind at the
  liver. Drawing only when something has changed would end it, and would
  spare a phone's battery. Not built: it reaches into Step 1's scene.
- **No screen reader has been run.** The spoken sentences, the focus and
  the names are checked in the page. Nobody has listened to them in
  VoiceOver or NVDA.
- **A failed fetch from the fork is told only to a screen reader.** A
  sighted reader sees a button that does nothing. The file is 10 kB and is
  fetched when the fork comes up, so the press normally finds it there.
- **The names in the crystal are placed for the view it opens on**, as in
  Task 2. They stay with their atoms when the keyboard turns the molecule,
  and can then lie over one another.
- **With Notes open on a phone, the sheet covers the scale bar.**
- **The keyboard does not turn the body or the drawings on the way down.**
  The body's view is held there, and the drawings have one view.
- **One deliberate fault is not caught**: handing the held camera back to
  the reader (`controls.enabled`). No pointer reaches the body's canvas on
  the way down, because the way down's layer lies over all of it, so no
  check that acts as a reader can tell the difference. The guard is kept as
  the scene's own rule for a caller that does not cover the canvas.
- **Task 3's other limits stand**: the glow between the liver and the cell,
  how much of each drawing is a sketch, the three figures that rest on less
  than a full reading, and the bar being true at the picture's middle depth
  in the two 3D pictures.

## Task 5: the decision

Tony said "Go ahead" on 13 December. This task decides between the
crossfade and the clean cut and then closes the step. It began with the one
thing Task 4 left for it at the fork. The decision is the fourth part from
the end below. The tidy, the page as decided on the preview, and the retro
close the step.

### A second way in at the fork

Task 4's first limit was that the way down's button sits about 600 px down
the fork's figure, below what the panel shows in every window measured. A
reader who did not scroll the figure would not find it. The fork now offers
the same way down a second time, where no scrolling can move it. Pictures:
`/mnt/project-files/atlas/step3/` (`fork-second-way-*.png`).

- **What it is.** A button as wide as the panel, "The way down ↓", in a row
  of its own between the step's words and Back, Play and Next. It is in the
  panel itself and not in the words that scroll. It wears the colours of
  the figure's button, and its name is the data file's. The four stops that
  the figure's button spells out are this one's description: a tooltip, and
  what a screen reader reads after the name.
- **The figure keeps its own button**, on the morphine branch's row, where
  the plan put it. The two do the same thing. Coming back, the focus is on
  the one that was pressed.
- **Only the fork has it.** On every other step the panel is as it was.
- **On a phone upright it goes where the figure goes.** The fork's figure
  opens by itself there once the dose is in the liver, and the button is
  then over Back and Next. If the reader puts the figure away to see the
  body, the button is put away with it, and the closed sheet is what it is
  on every step: the caption, the sources, Back and Next. Bringing the
  figure back brings the button back.

**Why a row of its own and not a fourth button beside Play.** Back, Play
and Next share one row at equal widths. A fourth would move all three at the
fork, so a reader pressing Next through the journey would find a different
button under the pointer at step 5. In its own row it takes nothing from
them. Measured in eight windows, the three are where they would be without
it and as wide as on the step before.

**What it costs.** At the fork the step's words have 36 px less height in a
wide window (294 px at 1280 by 720, where they had 330) and 38 px less on a
phone with the figure open. The words scroll there, as they already did.
The page's own script is 36.2 kB gzipped (36.1 before). Nothing is fetched
sooner or later than before.

**Two things the pictures and the ruler caught that no check had.**

- A first version showed the button on a phone's closed sheet too. The
  sheet kept its height, so the room came out of the caption: three of its
  five lines showed at 390 px wide. No check failed, because the phone
  checks promise "caption and sources in view" on every step but the fork.
  That is why the button now goes away with the figure.
- Making the closed sheet exactly what it was then left the button touching
  Back and Next on phones, where the controls keep 8 px clear above them
  and not 14. It now stands 6 px over them in every layout, as far as they
  stand from one another.

Both are held by the new browser check below.

**Checks.** 268 Vitest (266 before) and 44 browser checks (43 before). All
44 pass here in the Chrome that GitHub's runners use, in 16.8 minutes.

- **Two new unit tests.** The button is at the fork and on no other step,
  says the data file's title, carries the stops as its description, stands
  between the words and the controls, and leaves the controls the three
  they were. Going down by either button is the same way down, and the
  focus comes back to the one that was pressed, three times over.
- **One new browser check**, which opens the fork in eight windows: two
  wide ones, an upright tablet, three phones upright and two on their side.
  The first has Play among the controls and the rest are under reduced
  motion. In each window it holds that the step before has no such button,
  and that at the fork the button is at least 24 px tall, inside the panel,
  whole on the screen, over the controls by as much as they are apart, and
  what a press in its middle lands on. It scrolls the words to their foot
  and holds that the button has not moved. It measures the controls with
  the button taken out of the page and holds that they do not move. On the
  three phones upright it puts the figure away and holds that the button
  goes with it, that the sheet is the size the step before had with Back
  and Next where that step had them, and that the figure and the button
  come back together.
- **Task 4's wide-window check now goes down the second time by the new
  button**, with the mouse, and holds that the focus returns to it.
- **16 deliberate faults, one at a time**: nine in the page (the pressed
  button forgotten, the order the focus looks in, each button claiming to
  be the other, the button on every step, in the words that scroll, as a
  fourth control, without its description, the stops joined another way)
  and seven in the stylesheet (too short for a finger, hidden on phones,
  lying under the controls, squeezable, kept when the figure is put away,
  touching the controls on a phone, standing apart from them). The unit
  tests catch all nine in the page. The stylesheet's seven can only be seen
  in a browser, and the new check catches all seven.

**Limits.**

- **The stops are only a tooltip on the second button.** A reader on a
  touch screen sees "The way down ↓" and no more. The figure's button still
  spells the four stops out.
- **No real phone has shown it**, as with the rest of Step 3.
- **On a 360 px phone the fork's closed sheet cuts 7 px off the caption's
  sixth line.** This was so before the button and is unchanged: the phone
  checks leave the fork out of "caption in view", because its figure opens
  by itself. Measured here for the first time, and left for the tidy.

### A ruler for the frames

The decision turns on whether going from stop to stop is smooth on a real
device, and nothing in this repository could say. The browser checks draw in
software wherever they run, so that their pictures are the same everywhere.
`npm run frames` is the missing ruler (`e2e/frames.measure.ts`, with its own
`playwright.frames.config.ts`). It is not a check and is not part of
`npm run e2e` or of CI: nothing in it fails on a slow machine.

- It opens the atlas in the Chrome installed on the machine, with the
  graphics card Chrome gives any page there, in a window of 1920 by 1080.
  It goes to the fork, goes down by the new button, takes all three legs
  down and back crossfading, then again cutting, and comes back to the fork.
- For each it prints how long it took, how many frames the page was asked
  for, the middle gap between frames, the gap 19 in 20 stay under, the
  longest gap, and the gap from the click to the first frame. That last one
  is where a page held up inside a click shows: the molecule viewer shutting
  down, which Task 4 left for this task to weigh.
- Its first lines name what drew the pictures, and say in capitals when
  that was software.
- **Tried here, where there is no graphics card, it works and its numbers
  mean nothing**, as it says itself. They are also flattering in a way the
  ruler's own header explains: drawn in software, the page is asked for
  sixty frames a second while the screen gets two. With a graphics card
  the browser holds the next frame back while the card is behind, so a card
  that cannot keep up shows as wider gaps.
- **It cannot stand in for a phone, or for an eye.** It times a desktop
  browser on the machine it runs on. What a phone does, and whether a
  crossfade that is smooth is also better to look at than a cut, are for
  Tony on the preview.

### The preview, and what the ruler read on a real graphics card

On Tony's word ("Deploy the preview", 13 December) commit `68f3b74` went to
a preview channel, `step3`, from his PC:
<https://drug-metabolism-atlas--step3-8on0pylq.web.app>, until 20 December.
The live site was not touched: the channel list shows its last release is
still 10 December.

**The deployed copy.** Every header asked for is as it should be: the pages
are `text/html` and not cached, the body model is `model/gltf-binary`,
compressed and cached for good, a missing model or script is a 404, and the
crystal's two files are `text/plain` and `application/json`, both
compressed. 14 of the 44 browser checks were run against the preview on
that PC and passed: the budget, the close-up's twelve, and the way down
from the fork and back. The other 30 were left to GitHub, which runs all 44
on the same commit, so that the PC was not held for half an hour. A first
visit to the preview is **2.24 MB** of the 5 MB budget (2.97 MB on the
local server, which does not compress as Hosting does), and the close-up is
0.80 MB of its own.

**The frames**, by `npm run frames` on that PC: a Qualcomm Adreno X1-85,
with the atlas drawing by WebGPU, in Chrome 159, in a window of 1920 by
1080. One run. The browser had no window and used the graphics card all the
same, which the first line shows.

```text
Drawn by: ANGLE (Qualcomm, Qualcomm(R) Adreno(TM) X1-85 GPU (0x36334330) Direct3D11 vs_5_0 ps_5_0, D3D11)
The atlas draws with: WebGPU. Window: 1920 by 1080 at 1x.
Browser: chromium 159.0.8154.58

Fork to the liver (camera)                 3.08 s      34 frames     11 a second   middle gap   16.7 ms   19 in 20 under  966.7 ms   longest  1050.0 ms   first     8.4 ms
  the molecule viewer was ready          4.95 s after the press

Crossfading between stops:
  The liver to One liver cell              2.95 s     144 frames     49 a second   middle gap   16.7 ms   19 in 20 under   18.0 ms   longest   283.5 ms   first     1.2 ms
  One liver cell to The membrane           2.49 s     144 frames     58 a second   middle gap   16.7 ms   19 in 20 under   17.7 ms   longest    83.3 ms   first     4.1 ms
  The membrane to Inside CYP2D6            1.63 s      98 frames     60 a second   middle gap   16.7 ms   19 in 20 under   17.0 ms   longest    18.1 ms   first    14.5 ms
  Inside CYP2D6 to The membrane            1.64 s      99 frames     60 a second   middle gap   16.7 ms   19 in 20 under   17.1 ms   longest    18.4 ms   first    11.8 ms
  The membrane to One liver cell           2.49 s     150 frames     60 a second   middle gap   16.7 ms   19 in 20 under   16.8 ms   longest    16.9 ms   first     8.8 ms
  One liver cell to The liver              2.96 s     178 frames     60 a second   middle gap   16.7 ms   19 in 20 under   16.9 ms   longest    17.5 ms   first    11.7 ms

Cutting between stops (each watched for half a second):
  The liver to One liver cell              0.51 s      31 frames     61 a second   middle gap   16.7 ms   19 in 20 under   16.9 ms   longest    17.0 ms   first     9.9 ms
  One liver cell to The membrane           0.51 s      31 frames     61 a second   middle gap   16.7 ms   19 in 20 under   16.9 ms   longest    16.9 ms   first     7.1 ms
  The membrane to Inside CYP2D6            0.51 s      31 frames     61 a second   middle gap   16.7 ms   19 in 20 under   17.5 ms   longest    18.3 ms   first    11.0 ms
  Inside CYP2D6 to The membrane            0.51 s      31 frames     61 a second   middle gap   16.7 ms   19 in 20 under   16.8 ms   longest    16.8 ms   first    10.0 ms
  The membrane to One liver cell           0.51 s      31 frames     61 a second   middle gap   16.7 ms   19 in 20 under   16.9 ms   longest    16.9 ms   first    10.6 ms
  One liver cell to The liver              0.51 s      31 frames     61 a second   middle gap   16.7 ms   19 in 20 under   17.6 ms   longest    18.2 ms   first    10.1 ms

The liver back to the fork (camera)        0.93 s      52 frames     56 a second   middle gap   16.6 ms   19 in 20 under   17.9 ms   longest    83.3 ms   first     7.9 ms
```

What it says:

- **The clean cut costs nothing to draw.** Sixty frames a second on all six,
  and no gap over 18.3 ms.
- **The crossfade is drawn at the screen's rate on this card, after two
  first-time gaps.** Four of its six legs ran at 60 a second with no gap
  over 18.4 ms. Going down, the first leg had one gap of 283 ms and the
  second one of 83 ms. Coming back up, the same two legs ran clean. So the
  gaps are something done once, the first time a picture is shown, and not
  a rate the card cannot hold. What that something is has not been looked
  into.
- **The way back to the fork is smooth**: 0.93 s for a glide meant to take
  0.9, and no gap over 83 ms. In software the molecule viewer's shut-down
  held that click for four and a half seconds. On a real card it does not,
  so nothing is built for it.
- **The way in from the fork is not smooth**, and this is the one fault the
  ruler found: 3.08 s for a glide meant to take 0.9, at eleven frames a
  second, with gaps of about a second. The molecule viewer starts up during
  it and holds the page each time. It is fixed below.

What it does not say: anything about a phone, or about any other computer;
whether a second run would read the same; and whether a crossfade that is
smooth is also better to look at than a cut. Those are for Tony on the
preview.

### The viewer waits for the camera

From the fork, the molecule viewer was asked for at the press, so its
start-up ran under the camera's glide in to the liver. It is now asked for
when the camera has come to rest.

- `GlassScene.lookInto()` takes one more thing to tell: `arrived`, called
  once when the camera is at the first view asked for. That is the end of
  its travel, or at once where it cuts (reduced motion, or a view asked for
  without a glide).
- The way down starts the viewer on that word. It does not wait where there
  is nothing to wait for: a reader who has already gone on to the next stop,
  a body model that has been lost, and a way down opened by its address,
  where no camera travels.
- **What this does not fix.** The start-up still holds the page, now under a
  picture that is standing still. A reader who presses Next within it (about
  four seconds on that PC) will find the first leg stutter in its turn.
- **Not yet timed on a real card.** The fix is not on the preview: that
  takes another deploy, on Tony's word. (It was deployed and timed on 14
  December: "The page as decided, on the preview", below.)

Checks: 271 Vitest (268 before). Three new unit tests hold the wait and its
three exceptions. In the browser, the wide-window check now holds, by the
page's own clock, that the viewer's file is asked for more than 0.8 s after
the camera sets off, and the two phone checks hold that under reduced
motion the viewer is ready with the reader still at the liver. Eight
deliberate faults, five in the way down and three in the scene, are all
caught.

### GitHub's run of the first part, and the job's limit

On `68f3b74` all six jobs were green, and both browser runs passed all 44
checks, in 13.7 and 23.2 minutes. The second was on a slower runner: every
check took one and a half to two times as long there and none stalled, but
its job ended six minutes short of the 30-minute limit. The limit is only a
guard against a hang, so it is now 45 minutes.

### The decision: the crossfade is kept

**Tony chose the crossfade on 14 December 2026.** He was asked once, with
three choices: keep the crossfade, keep the clean cut, or crossfade on
computers and cut on phones. He had the preview to compare the two on and
the table of frames above. The crossfade was the choice recommended to him.

What the recommendation rested on. These are the builder's reasons, not
Tony's words:

- **The crossfade is the only one of the two that shows how the pictures
  belong together.** At each hand-over the outgoing picture and the
  incoming one show the same thing in the same place at one scale, so the
  reader sees the cell come out of the liver and the enzyme out of the
  membrane. A cut shows four pictures and a bar, and leaves the reader to
  take the connection on trust.
- **On the one graphics card timed, it is drawn at the screen's rate.**
  Four of its six legs ran at sixty frames a second with no gap over
  18.4 ms, and the other two had one gap each, of 283 ms and 83 ms, the
  first time down.
- **All the cut had over it there was that it costs nothing to draw.**

What the decision was made without:

- **No phone has been timed.** The third choice, a cut on phones, can be
  come back to if a phone shows the crossfade badly.
- **One card, one run.** Whether the two gaps are paid once in a visit is
  not known. The ruler now takes every leg twice, so its next run will say.

What changed in the page:

- **The switch between Back and Next is gone.** The way down's row is Back
  and Next, side by side across the panel. The word `way=cut` in the address
  is gone with it. `at=` stays.
- **The cut stays for reduced motion, and only there.** A browser that asks
  for reduced motion gets every stop in one cut, and the page says so. A
  reader who turns motion off while the picture travels gets the stop they
  asked for at once. One line of `go()` decides between the two.
- **The note under Back and Next** said that both ways were there to be
  compared. It now says what the keyboard does: "The arrow keys go from
  stop to stop, and Escape goes back to the journey." At rest on the crystal
  it is still the note for the crystal's keys, and on a phone no note is
  shown, as before.
- **Fifty lines of stylesheet went with the switch**: the rules for a row of
  four buttons, which wrapped in a narrow panel and was drawn tighter on a
  phone on its side.

Checks:

- **269 Vitest** (271 before). Three tests of the switch are out. One new
  test holds that the row is Back and Next, and that `way=cut` in the
  address no longer changes anything.
- **Fifteen unit tests used that word in the address to get from stop to
  stop at once.** They are about the stops and not the travel, and now run
  on a clock that jumps an hour at every frame the page asks for, so a
  crossfade is over as it starts. The tests about the travel still run
  their frames by hand.
- **44 browser checks**, as before. On five phone shapes the row at every
  stop is Back and Next, in one row, inside the panel. The first check now
  holds that under reduced motion the picture is at the next stop inside the
  click itself, where before it read a mark the page put on itself. The
  check that goes down from the fork now goes on to the cell by the
  crossfade.
- **Six deliberate faults, all caught**: reduced motion made to travel, the
  landing when motion is turned off part-way taken out, the two notes
  swapped, a third button put back in the row, the word in the address
  honoured again, and Back and Next stood one over the other. The five in
  the page are caught by the unit tests, three of them by the browser checks
  as well, and the one in the stylesheet by a browser check.
- **The ruler** (`npm run frames`) no longer times a cut. It takes the three
  legs down and back twice over, crossfading, so that a first showing can
  be told from a second.

**The preview does not show this yet.** It is still commit `68f3b74`: the
page with its switch, and without the fix for the way in from the fork. A
new deploy, on Tony's word, puts the page as decided there, and is also
when the fix gets timed on a real card. (That deploy was made later the
same day: "The page as decided, on the preview", below.)

### The tidy

At the end of the step, as at the end of Step 2, four read-only reviews went
over everything the step added: the page, the stylesheet, the browser
checks and the pipeline. They looked for repeats, needless complexity,
wasted work and rules stated in the wrong place, and raised about forty
points. Before them, a last look at the phone found one fault of its own.
What was applied is below, then what was weighed and left.

One was a fault a reader would meet:

- **On most phones the last line of the fork's caption was lost.** The
  fork's caption is the longest of the journey: six lines on a phone 340 to
  389 px wide, where no other step's needs more than five. With the sheet
  closed, the sixth line lay in the fade at the foot of the words and was
  cut by about 6 px, so "person carries." could hardly be read. It was
  measured at 360 by 640, 375 by 667 and 344 by 882. At 320 px the sheet
  was already a line taller, and from 390 px the caption takes five lines.
- **The fork's closed sheet is now one line taller on every upright phone,
  and only the fork's.** The model keeps its room at every other step. At
  the fork the caption now ends 10 px clear of the fade at 320, 360 and
  375 px, and 27 px clear from 390.
- **Two browser checks hold it.** The check of the second way in reads the
  foot of the caption against the words' box and the fade, on each of the
  three phones, and holds that the model's canvas still ends where the
  sheet begins. The journey's own check held every closed sheet to one
  height. It now lets the fork's be up to 16 px taller and no more.

One was two rules for one figure:

- **The enzyme's width in nanometres was checked twice, by two rules that
  could disagree.** The data file gives the width as 69.5 Å and as 7.0 nm.
  The app's check wants the second to be the first, rounded. The pipeline
  wanted it to be the width measured from the coordinates, rounded: the
  same today, but a protein measuring 69.48 Å, written as 69.5 within the
  pipeline's own tolerance, would be 7.0 nm by one rule and 6.9 by the
  other, and no data file could pass both. The pipeline now holds the
  ångströms to the coordinates and the nanometres to the ångströms, by the
  app's rule, with halves rounded up as JavaScript rounds them.

One saves work on every frame of a crossfade:

- **A drawing that does not show is no longer drawn again.** While the
  picture travelled, both drawings were given the view's width on every
  frame, whether they showed or not, and each rewrote its window and its
  line widths for nobody. Each is now held at the edge of the stretch it
  shows in: on the way from the membrane to the crystal the cell's drawing
  is not touched at all. What a reader sees is the same. How much it saves
  has not been measured: on the one graphics card timed there was nothing
  to gain, and no phone has been timed.

The rest made things smaller, or said once what was said twice:

- **One way to open the molecule viewer** (`src/closeup/openPocket.ts`).
  The close-up on its own and the way down each had the same dozen lines:
  fetch the viewer, give the picture back if the reader has left, say why
  in the console if it fails. The two notes a reader sees in the picture's
  place are written once beside it.
- **One list of sources.** The journey's panel, the close-up's and the way
  down's each wrote out the same links. They are one component now, and
  the rule "each source once, however many keys lead to it" is one function
  where the close-up and the way down each had their own.
- **Units, the size of names and the easing are each defined once.** A
  micrometre was defined in two files, a nanometre in two, an ångström in
  two. The two drawings each worked out how large to set their names, and
  one of them had its own copy of the course's slow-in, slow-out curve.
- **The body's camera.** Four ways of looking up a part, each with its own
  error, are one. Arriving on the liver is told through the camera's own
  "done" where it was a branch of its own, and a branch that did nothing
  and a helper used once are gone.
- **The crystal's scene is searched for its camera once**, where it was
  searched twice and the second search guarded against a failure the first
  had already stopped for. The close-up's own header still described the
  plan as it stood at task 2. It now says what the page does.
- **The stylesheet says each button's look once.** The two ways down from
  the fork shared eight declarations written out twice, and the way back
  and the organ list's button on a phone were the same pill written out
  twice. The file came out 28 lines shorter. Every one of these buttons was
  measured before and after in six windows, by its computed style and its
  place on the page: nothing differs, but for a button that is not shown in
  a wide window.
- **The browser checks share what they repeated.** The least size a finger
  is asked to press, the tablet's window and the way fingers are put on the
  glass were each written in two files and are in `e2e/helpers.ts`. The
  band the liver may measure by its bar, 0.95 to 1.12 of the model's own
  figure, was typed in five places and has a name. The word `way` is no
  longer cleared from the address, since nothing reads it.

The ruler reads more:

- **It says when in a leg the longest gap fell, and whether the page's own
  work was under it.** It lists every task that held the page for 50 ms or
  more, as Chrome reports them. It also waits two seconds on the liver
  before the first leg, as a reader reading the liver's words would, so
  that the molecule viewer's last moments of starting up are not charged to
  the first crossfade.
- **This is for the two gaps the first run found**, of 283 ms and 83 ms,
  the first time down and never again. One review's reading of them, which
  nothing here has measured: they are work the graphics side does once,
  the first time a drawing's layer is painted. The cell's layer turns
  visible about half a second into the first leg. The next run on a real
  card will say. A gap near that moment with no task of the page under it,
  and gone the second time down, fits that reading. A task under it says
  the page itself was busy.

Weighed and left:

- **The crossfade is still timed by the clock.** `go()` counts a leg from
  the stamp of its first frame, where the camera's travel counts only time
  in which frames were drawn. On a busy page a leg therefore skips part of
  itself. Counting drawn time would have a slow phone play every leg in
  full at its own rate, which is a slower crossfade on the devices least
  able to draw one, and would lengthen the checks in software. A reader who
  misses part of a hand-over still arrives at the stop. It should be looked
  at again when a phone has been timed.
- **Reading pictures back in the page.** The checks read the canvas inside
  the browser, which costs seconds in Chrome 160. Decoding the screenshot
  in Node would be quicker, but it is a new dependency and a change to the
  instrument every picture check rests on, at the end of a step. It is the
  first thing to try at the start of Step 4.
- **The molecule viewer still shuts down inside the click that leaves.**
  On the real card the way back took 0.93 s and was smooth, so nothing was
  moved.
- **The viewer and its scene file are fetched one after the other.**
  Together would save one round trip on a download of 950 kB, and change
  the order in which a failure is reported.
- **Smaller things**: one wrapper for the journey's four parts that make
  way for the way down (it would move about 140 lines to save four
  conditions),
  one module for the two cameras' arithmetic (two libraries, two kinds of
  vector), a shared component for the two sheets' buttons, and shared
  scaffolding for the unit tests.
- **Still not held by any check**: that a reader cannot turn the body
  while the way down holds its camera. No pointer reaches the body's
  canvas under the way down's layer, as Task 4 found.

Checks:

- **271 Vitest** (269 before). New: a drawing that does not show waits at
  the edge of the stretch it shows in, and the size names are set at. The
  test of what shows by its size on screen now also holds the easing, which
  a straight ramp used to pass.
- **117 pytest** (115 before): the rounding rule, with the width that the
  two old rules disagreed on.
- **44 browser checks**, as before, two of them changed as above.
  The whole suite passes in the Chrome that GitHub's runners use: 44 in
  19.2 minutes.
- **Deliberate faults**: 20 in the page, all caught by the unit tests, and
  3 in the pipeline, all caught by its tests. Ten more went through the
  browser checks, and nine were caught. The one that was not: with its own
  line height taken away, the button in the fork's figure takes the
  panel's, 1.6 where it sets 1.5, and stands 3 px taller in every window
  measured. Nothing else moves. No check holds a button's height that
  closely. The measurement before and after the regrouping, above, does
  show it.

### The page as decided, on the preview

On Tony's word (he chose "Deploy after the tidy" on 14 December) commit
`a7705db` went to the same preview channel, `step3`, from his PC, and the
ruler was run against it there. That commit is the page as decided, with
the tidy. It also carries the first task of the changes before Step 4,
which changes no file of the built page. The card, the browser and the
window are those of the first run: an Adreno X1-85, Chromium 159, WebGPU,
1920 by 1080, headless, one run. All of what the ruler printed is in the
project's files, `atlas/step3/frames-enceladus-a7705db.txt`.

| Leg | First run (`68f3b74`) | This run (`a7705db`) |
| --- | --- | --- |
| Fork to the liver (camera) | 3.08 s, 34 frames, longest gap 1,050 ms | 0.93 s, 56 frames, 60 a second, longest gap 33 ms |
| The molecule viewer ready | 4.95 s after the press | 3.57 s after the press |
| Liver to cell, the first time | longest gap 283.5 ms | longest gap 133.3 ms, at 0.54 s into the leg |
| Cell to membrane, the first time | longest gap 83.3 ms | longest gap 17.6 ms |
| The other four legs, the first time | nothing over 18.4 ms | nothing over 19.2 ms |
| All six legs, a second time | not timed then | nothing over 18.9 ms |
| Back to the fork (camera) | 0.93 s, longest gap 83.3 ms | 0.94 s, longest gap 83.1 ms at 0.01 s |

- **The fix works.** The camera's glide in from the fork takes the 0.9 s
  it is meant to, at 60 frames a second, where the viewer's start-up had
  stretched it to 3.08 s with one gap of over a second. The viewer is ready
  3.57 s after the press: 0.93 s of travel, then its start-up under a
  picture that is standing still. What the fix does not cover is as it
  was: a reader who presses Next inside those seconds meets the start-up
  in the first leg. The ruler waits on the liver, so this run does not
  show that.
- **One gap is left, and it fits the reading the tidy wrote down.** It is
  133 ms long and falls 0.54 s into the first leg, the first time down.
  No task of the page of 50 ms or more lies under it, and the same leg a
  second time has no gap over 18.8 ms. The cell's drawing turns visible
  about half a second into that leg. So it fits work that the graphics
  side does once, the first time the drawing's layer is painted. One run
  does not prove it.
- **It is half of what it was, and this run cannot say why.** Two things
  changed between the runs: the ruler now waits two seconds on the liver,
  and a drawing that does not show is no longer drawn again on every
  frame. Either could be the cause, or neither: there is one run of each.
  The same holds for the second first-time gap, of 83 ms, which is gone.
- **Leaving is as it was.** One gap of 83 ms at the click, with a task of
  the page of 90 ms under it: the molecule viewer shutting down inside the
  click, which the tidy weighed and left.
- **A way to take the last gap out, not built**: paint the cell's drawing
  once, unseen, while the reader is at the liver. It has been offered to
  Tony.

The deployed copy was checked as before:

- **Headers**: the two pages 200 as HTML and not cached; the body's file
  `model/gltf-binary`, brotli, cached for a year as immutable; a missing
  `.glb` and a missing `.js` 404; the licence plain text; the structure
  file `text/plain; charset=utf-8` and the scene file
  `application/json; charset=utf-8`, both brotli; a structure drawing
  `image/svg+xml`.
- **Browser checks against it**: the budget and the close-up, 13 passed in
  1.5 minutes, and the check of the second way in, which holds the fork's
  taller sheet. A first visit transferred 2.24 MB of the 5.00 MB budget in
  10 requests. The close-up transferred 0.80 MB of its own.
- **The build on that PC ran the new check of the data file**, which
  passed, and made files of the same names as the build here.
- **The live site was not touched**: its last release is still that of 10
  December. The preview lasts until 21 December, 12:13 PM in Detroit.

Still not done by anyone: a look on a real phone, and a hearing with a
screen reader.

### The look at the end of the step, and the retro

The plan asks for a short look at the end of every step, and after Step 3
for a full retro before Gate A. **The full retro is a tab of the plan
document, "Retro after Step 3"**:
<https://claude.ai/artifact/TYTXweXVXeN8hkYXEuxAo5#6d26661d-dabc>. It puts
together what Steps 0 to 3 taught, says what is still not known before a
clip is shown, and goes over the product and the engineering strategy. What
it recommends is Tony's to take or leave. The short look, for Step 3 alone:

- **What worked.** Reading each source in full before a sentence went on
  screen: it found the draft's three wrong facts about the crystal on the
  first day. Building both ways between stops behind a switch, so that the
  choice was made with both to hand. Timing the page on a real graphics
  card, which found the one fault in how smoothly it runs.
- **What slowed the step down.** The browser checks: writing them for a
  page drawn in software, and making them hold in the newer Chrome that
  GitHub's runners use. And one preview that took eight hours, because the
  PC it is deployed from had gone to sleep.
- **One change for the next step.** Before a second drug is added, make
  the browser checks cheaper: run them once for each push on GitHub, where
  they now run twice, and bring the suite under ten minutes. The retro
  lists three more.

## Commands added in Step 3

```sh
uv run --directory pipeline python enzyme_closeup.py   # check the data file against PDB 3TBG, then write the close-up's atoms and its scene
npm run dev                                            # then go to step 5, the fork, and press "The way down" on the morphine branch
                                                       # or open /?descent to start inside it (add &at=1.5 to hold it half-way between two stops)
                                                       # or /?pocket for the close-up on its own

# The browser checks in the Chrome that GitHub's runners use. Playwright installs its own build there; the version is
# in the runner's log, at "Downloading Chrome for Testing". Fetch that build's headless shell and point the checks at it:
curl -LO https://storage.googleapis.com/chrome-for-testing-public/160.0.8195.19/linux64/chrome-headless-shell-linux64.zip
unzip chrome-headless-shell-linux64.zip
PLAYWRIGHT_CHROMIUM_PATH=$PWD/chrome-headless-shell-linux64/chrome-headless-shell npm run e2e

# How smoothly the way down is drawn by this machine's own graphics card (a ruler, not a check; it prints a table).
ATLAS_URL=https://<a preview's address> npm run frames   # or with nothing set, the build served on port 4173
FRAMES_HEADED=1 npm run frames                           # if its first lines say the pictures were drawn in software
```

# Step 2 report

Drug Metabolism Atlas, Step 2 (the codeine journey). Branch
`claude/project-thread-moqpn3`, 11 and 12 December 2026.

Step 2 is built, checked and deployed to a preview channel (see Preview,
below). A dose of codeine now travels through the hero body in
nine steps, from the oesophagus to the brain and the kidneys, along a line
built from the body's own meshes. Each step has a caption and links to the
sources behind it. The journey plays by itself at a pace set for reading
and stops at the liver, where a bar drawn to scale shows what the dose
becomes: about 60% codeine-6-glucuronide, 5 to 10% morphine, 5 to 10%
norcodeine, and a remainder the sources do not assign, which gets a band
with no number on it. Codeine and morphine are drawn side by side with the
one group that differs marked. A first visit to the step2 preview
transfers 2.23 MB of the 5 MB budget.

After Tony's look at the preview on 12 December the journey was laid out
again for phones, in four small tasks: see "The phone layout", below.

One rule governs all of it, and it is written in `data/codeine.json`: if a
value is not in that file with a source, the app does not show it. A claim
without a source fails the tests, and so fails CI.

## What was built

| Task | What | Main files | Checked by | Commit |
| --- | --- | --- | --- | --- |
| 1. Settle the data | `data/codeine.json` at schema 0.2: nine route steps, each tied to hero-body parts and to sources. The old `basis` field is retired. Hepatic and renal clearance are labelled apart. A CYP2D6 aside names the commonest phenotype and the two extremes. A sex-differences block is drafted, graded finding by finding, and not shown. The gene-drug pair comes from CPIC (CC0), and `data/` moved from CC BY-SA 4.0 to CC BY 4.0 on Tony's go-ahead. | `data/codeine.json`, `src/journey/journey.ts`, `src/journey/validate.ts`, `data/LICENSE` | `validateJourney` in Vitest: an unsourced claim, an unknown source key, a part the body lacks, shares over 100% or a numbered remainder each fail | `3ff1ac7`, `407d933`, `9eb2347`, `6438bcc` |
| 2. Give the dose vessels to travel | The body had no arteries, so morphine left the liver and arrived at the brain through nothing. Added the oesophagus, the aorta in four pieces, the brachiocephalic trunk, the carotid, vertebral and renal arteries: 25 parts, 662 meshes. Arteries share the veins' neutral colour on purpose. | `pipeline/anatomy_parts.json`, `public/anatomy/hero-body.<hash>.glb` | pytest; the gaps between vessels measured and listed in `public/anatomy/LICENSE` | `eb3b470` |
| 3. Draw the route | `route_path.py` builds the path from the meshes: an organ's area-weighted centre, or a vessel's centreline taken slice by slice. Nothing is drawn freehand. Three paths (trunk, to the brain, to the kidneys) fork at the aortic arch, not at the heart. Where the model has no geometry the path bridges, and every bridge must say why or the build fails: 63 mm of carotid in the neck, 5 mm between the aorta and the right renal artery, and the lap through the lungs. Bridges are drawn dashed. | `pipeline/route_path.py`, `pipeline/route_path.json`, `src/journey/codeine-path.json`, `src/journey/path.ts`, `src/scene/routeLine.ts` | The committed path equals a rebuild; every point is inside the body; each step's points sit in that step's own parts | `b2f03dc` |
| 4. Play it | The dose travels each stretch in 3.2 s, the line lights up behind it, the step's parts brighten and the rest of the body steps back. A panel carries the step's title, caption, notes and sources, with a rail, Back, Play and Next. Space plays and pauses; the arrow keys step. Under reduced motion there is no Play button and each step shows where it ends. | `src/journey/steps.ts`, `src/journey/player.ts`, `src/scene/GlassScene.ts`, `src/scene/SceneView.tsx` | Vitest on the pure clock; Playwright | `11dcd26` |
| 5. The fork | A bar of 100 with one band per branch. A range is drawn to its larger figure and the tail above the smaller one is hatched, so "5 to 10%" never passes for 10%. The remainder takes what is left and carries no number. Nothing computes a share. Under it, each branch's enzyme, reaction and reason, then the CYP2D6 aside. | `src/journey/fork.ts`, `src/scene/ForkView.tsx` | Vitest; Playwright measures the bands at 10, 60, 10 and 20 | `7163092`, `1832fe0` |
| 6. Before and after | Codeine and morphine drawn by RDKit at build time, in one orientation, with the one group that changes marked in coral in both. Structures are ChEBI's. The script stops unless formula, mass and InChIKey all match ChEBI, because a mistyped SMILES still parses and would be drawn confidently and wrongly. | `pipeline/structures.py`, `public/structures/` | pytest: a rebuild gives the same files; a swapped structure is refused | `40b1a74` |
| Review | Fable 5.2 re-read every claim against its source and the code against its tests. See "What the review changed". | `data/codeine.json`, `src/journey/player.ts` | 16 new tests on the clock | `3f12e98` |
| 7. Check it in a browser | Six Playwright checks on the production build: it plays, leaves each step up long enough to read, stops at the fork and plays again; every step says what the data file says; the fork is to scale; nothing moves under reduced motion; it fits a phone; and the picture agrees with the words, by counting coral, teal and warm-white pixels in a screenshot. | `e2e/journey.spec.ts` | Ten deliberate faults, each caught | `aa84b3e` |
| 8. Report and tidy | This report and the simplification pass below. | `docs/REPORT.md` | Fifteen more deliberate faults, each caught | `2085aa8` |
| Show it | Preview channel `step2`, deployed from Tony's PC on his word. | none | Checks below | |
| After the preview | Two changes Tony asked for on 12 December. While the journey plays, the bar of the step on show fills as that step's time runs, and the steps behind the dose stay lit, so a step at rest reads as counting. A lit organ is now drawn at full strength and in front of the organs around it, and the rest of the body steps back to 30% (it was 85% and 42%). | `src/journey/player.ts`, `src/scene/bodyLook.ts`, `src/scene/SceneView.tsx`, `src/index.css` | 10 new unit tests, the cue checked in the browser, 13 deliberate faults each caught | `b15ab33` |
| Phones 1. The sheet | Under 720 px wide the title is one line, the model has its own area, and a sheet of fixed height under it carries the step: its caption and sources always, its notes or the fork's figure one tap away. | `src/index.css`, `src/scene/SceneView.tsx` | Three browser checks at phone sizes | `886367f` |
| Phones 2. The list and the fork | The organ list waits behind an Organs button in the title's row, which names the part picked. The fork's figure opens by itself once the dose has reached the liver, so the arrival is seen first. | `src/scene/SceneView.tsx`, `src/journey/player.ts`, `src/index.css` | A fourth browser check. Tasks 1 and 2: 24 deliberate faults, 23 caught; the other broke a line that did nothing, and that line is gone | `d0e6a27`, `b76a09e` |
| Phones 3. Touch, narrow phones, sideways | A finger's tap may wobble 10 px; a swipe turns the body as far as on a laptop; nothing is cut at 320 px wide; a phone on its side gets the model on the left and the step beside it. | `src/scene/cameraMath.ts`, `src/scene/GlassScene.ts`, `src/index.css` | Four more browser checks. 25 deliberate faults, 24 caught; the other is now pinned by a unit test | `8727974`, `16ebb25`, `c1fa96f` |
| Phones 4. Report and tidy | "The phone layout", below, and a second simplification pass over what tasks 1 to 3 added. Nothing a reader sees changes. | `docs/REPORT.md`, `src/index.css`, `src/scene/SceneView.tsx`, the tests | 146 unit tests and all 14 browser checks, drawn both ways | `487bd31` |

**Preview.** https://drug-metabolism-atlas--step2-1y0cxjfn.web.app. First
deployed from `ea2bfb6` on 11 December 2026, and refreshed twice on
12 December on Tony's word: from `c2da23b` (the progress cue and the lit
organ) and from `82a0616` (the phone layout, tasks 1 to 3). It expires on
19 December 2026. On it, checked from Tony's PC after each deploy: `/` and
`/drug/codeine` return 200 HTML; the GLB comes back as `model/gltf-binary`
with brotli and `public, max-age=31536000, immutable`; a missing `.glb` or
`.js` is a 404; `/anatomy/LICENSE` is `text/plain`; both structure
drawings come back as `image/svg+xml`. All 14 Playwright checks pass
against it, in 5.2 minutes. The live site was not touched. The tidy in
phone task 4 is not on it, and changes nothing a reader sees.

## Measurements

| What | Result |
| --- | --- |
| Hero body GLB | 2,592,624 bytes, 25 parts, 566,122 triangles |
| First visit, step2 preview | 2.23 MB in 8 requests (budget 5 MB; Step 1 was 2.19 MB). The GLB is 1.93 MB of it. |
| First visit, `vite preview` (GLB uncompressed) | 2.95 MB in 8 requests (Step 1 was 2.90 MB) |
| Script the page loads up front | 64.41 kB minified, 24.71 kB gzip (62.51 and 24.04 before the phone layout). It includes the data file (34 kB on disk) and the path (9 kB). A Playwright check fails over 150 kB. |
| Scene code chunk | 1,048.64 kB minified, 289.40 kB gzip |
| The path | 131 points in three paths, 9,180 bytes |
| The two structure drawings | 13.8 kB and 13.4 kB, loaded only when the fork is reached |
| Drawn each frame | 37 draw calls, 574k triangles (Step 1: 20 and 560k). The line and the dose are 9 tubes and 2 spheres. |
| First frame with the body | 0.9 to 1.0 s, headless and software-rendered. Frame rate on a real GPU has not been measured in Step 2; that is for Tony to judge on the preview. |
| The journey, played through | 36 s to the fork, where it waits, then 62 s to the end, at 200 words a minute |
| Tests | 146 Vitest, 42 pytest, 14 Playwright (about 5.5 minutes) |

## What the review changed

Tasks 1 to 6 were written by other models. Before task 7, Fable 5.2 read
the sources again and checked each claim in the app against them.

- **One rule was wrong and was reversed.** The remainder band had been kept
  from naming unchanged codeine. The FDA label says about 90% of a dose
  leaves by the kidneys and about a tenth of that is codeine itself, so
  unchanged codeine is part of the remainder, and the band now says so.
- **The two main sources disagree, and the app now says that.** NCBI's
  summary puts codeine-6-glucuronide at about 60%; the FDA label says 70
  to 80%. The bar stays on NCBI's figures, because mixing the two would
  erase the remainder, and the branch's text gives both.
- Smaller corrections: codeine-6-glucuronide and norcodeine are "thought
  to be mostly inactive", not inactive; normal metabolisers are the
  commonest group, not "most people"; the ultrarapid warning names the
  label's ages; only morphine is claimed to be metabolised further.
- **The journey was paced for reading.** Every step used to last 3.2 s,
  too short to read. A step now stays up for its own reading time, and
  the journey stops at the fork until Play is pressed. The screen reader's
  live region stays quiet while it plays and speaks when it stops.
- The measuring in task 7 then found a real fault: under reduced motion
  the last step showed the whole body instead of the kidneys.

## Decisions during Step 2

- **`data/` is CC BY 4.0** and nothing non-commercial is left in it. The
  gene-drug pair is CPIC's (CC0), not a ClinPGx annotation. OpenStax
  (CC BY-NC-SA) was replaced by the SEER Training Modules.
- **RDKit runs at build time.** RDKit.js is a 7.5 MB file (2.4 MB
  compressed), to draw two molecules that never change.
- **Structures come from ChEBI** (CC BY 4.0). PubChem cannot be reached
  from the build container.
- **The dose forks at the aortic arch.** Two lines leaving the heart read
  as two doses. The step across the heart is dashed, because a solid line
  from the right ventricle to the left atrium is a picture of a hole in
  the heart.
- **Where a structure is paired, the path takes the right-hand one**, and
  the vertebral arteries are lit at the site-of-action step but not
  travelled. Both are written into the path file.
- **The slow turn waits for the journey to end.** Before that it would
  carry the dose out of view.
- **The journey's clock is the wall clock, not the frame count**, so a
  slow renderer makes the dose jump instead of making the captions crawl.
  One tick adds at most a second, so a tab left in the background comes
  back to the step it was on.

## Simplification pass

At the end of Step 2, four read-only reviews went over everything the step
added, looking for repeats, needless complexity, wasted work and rules
stated in the wrong place. They raised several dozen points. Most were
applied in `2085aa8`; the ones that were not are at the end of this
section.

Three were faults, not tidying:

- **A stretch of line was drawn twice.** The brain and kidney paths share
  the way from the heart to the aortic arch. The kidney path's first tube
  ran from the heart, over the brain path's. The test counted tubes, and
  the count was the same either way. Paths are now cut where they leave a
  shared stretch, and the test checks where each tube starts.
- **Two sentences on screen were outside the source rule.** They lived in
  TypeScript, not in the data file. "The CYP2D6 branch moves most" and
  "the trip from liver to brain takes seconds" had no source. The first is
  now `fork.applies_to` in the data file, sourced, and worded as NCBI and
  the FDA label word their figures: approximate, for people in general.
  The second is gone. The pace note now describes the player and puts no
  figure on the body; a test fails if a number comes back.
- **The organ list ran over the hint line** in a window under about
  760 px tall.

The rest made things smaller:

- The panel's height is one flex rule on the part that gives way, in place
  of a container query and a hand-measured constant.
- A step carries its own duration, accent and merged sources, worked out
  once. The player, the scene and the panel no longer redo it.
- The scene no longer mirrors the player's state, and the rule for how a
  part looks (lit, faded, in its accent) is a pure function with tests.
- The page takes coral and teal from the stylesheet. A test keeps the
  stylesheet and the canvas in step.
- One lookup for a source key; one mount helper in `App.test.tsx`; one
  pair of helpers for both Playwright files.
- Removed as dead: `restartsAt`, `holdsAt`, `stepSeconds`, two fields of a
  fork band, the route line's own `dispose` (the scene frees it with the
  body), an argument of `runs()`, an attribute and a class nothing styled,
  and a constant in the pipeline tests. No file was deleted.

Left alone as not worth the change: a few parameters that only tests
vary, two small refactors that reach into Step 1's code, and sharing one
page between the Playwright checks. Left for Step 4, when a second drug
gives them a shape to fit:

- `SceneView`, `ForkView` and `GlassScene` import the codeine journey
  directly. They should be handed a journey.
- `pipeline/route_path.json` is keyed by codeine's step numbers, though
  the geometry belongs to the body.
- The data file and the path ride in the first script (45 kB). Load them
  per drug.
- The dose's labels and two aria-labels name codeine in code.
- `validateJourney` runs in the tests only. It could also run in the
  build.
- Each of the line's nine tubes compiles its own small shader. Uniforms
  would make that two.

## The phone layout

Tony's verdict on the first preview was that the phone site was "pretty
much unusable": the title took the top quarter of the screen and the step
panel covered 46% of what was left, on top of the organs it described. He
chose a bottom sheet, built before Step 3 as four small tasks. He also said
phones matter from here on, so every later step includes a phone check.

| Screen | Before | Now |
| --- | --- | --- |
| iPhone, upright (390 by 664) | Title 26% of the screen; panel over 46% of the rest | The model's own area is 57% of the screen |
| Small Android phone (360 by 640) | The same | 55% |
| Narrowest phone (320 by 568) | The same | 47%, and no step's sources cut off |
| Phone on its side (844 by 390) | The wide window's layout, with a 143 px title | 51%, the step beside the model |
| Small phone on its side (667 by 375) | A model 89 px tall | 51% |
| Smallest phone on its side (568 by 320) | Not measured | 47% |

For the upright phones "before" is the first preview. For a phone on its
side it is the layout after tasks 1 and 2, which had not yet dealt with it.

How it works:

- **The model has its own area.** The canvas ends where the sheet begins,
  so the scene frames the body in what is left with no camera arithmetic,
  and the organ a step lights is never behind that step's caption.
- **The sheet is one height on every step**, so Back and Next never move.
  It carries the caption and its sources. A step's notes, and the fork's
  figure, open over the model at a tap and close again; every step starts
  closed. The fork opens by itself, but only once the dose has reached the
  liver (about 3.3 s), because the arrival is the thing to see first.
- **The organ list is behind an Organs button** in the title's row. The
  button names the part picked. Picking a part closes the list and the
  sheet, since the model is then the thing to look at.
- **On its side** there is no height to stack anything, so the sheet stands
  beside the model with everything in it shown, as in a wide window.
- **Touch.** A finger's tap may end 10 px from where it began (a mouse
  keeps 5); a tap that wobbled 6 px used to select nothing. A swipe turned
  the body by the height of the model's area, so the 120 px that turn a
  laptop's view 77 degrees turned a phone's 114; both are now 77. A second
  tap on Next is a tap and not a zoom, the page is told not to rubber-band
  or pull to reload, and a button is lit while pressed, not for ever after.
- **No new words.** A phone shows the captions the data file has. Shorter
  ones for small screens would be new claims, each needing a source.

It is all one stylesheet and two pieces of state. The stylesheet has three
blocks: what a small screen needs either way up, the upright arrangement,
and the sideways one. The component keeps one state for the sheet and one
for the list, and an arrangement that needs neither ignores it.

**Checked by** 8 of the 14 browser checks: the per-step check at three
phone sizes, the notes and the fork's figure, the organ list, two sideways
sizes, and touch in an emulated phone. Across the three tasks 49 faults
were put in on purpose; 47 were caught. One of the other two broke a line
that did nothing, and that line was removed. The last set a whole turn to
480 px of swipe instead of 560: the browser check tells a whole turn from a
wrong one by what a tap finds afterwards, and it still found the liver, so
a unit test now states the turn in degrees.

**CI found a real fault that this machine could not see.** On the smallest
phone on its side the credit ended 12 px past the model's area, under the
sheet, on both runs of two pushes. GitHub's browser draws text hinted,
every letter a whole number of pixels wide, which makes that fifty-letter
line 300 px long where this machine draws 280, and the credit had been
sized to fit by its font size alone. On its side its box now ends where
the model's area does and it takes a second line when it must; upright it
is sized with more to spare (`c1fa96f`). The rule this leaves: never make
text fit by arithmetic on its font size; bound its box. To see what CI
sees, run the checks with the headless shell and
`--font-render-hinting=full`. All 14 pass both ways.

**CI also found a fault in a check, and the first fix was not enough.**
One of the two runs of `3445967`, a commit that changed words only, failed
the touch check: the tapped button was not counted as hovered. The check
tapped Next and asked the browser whether the button was hovered, as it is
on a phone. The first fix (`522aad4`) waited for that instead of reading
it once, because here the hover always settles on the button about 0.3 s
after the tap. One of the next two runs failed the same way: there it
never settled. The reason, reproduced here afterwards: the test browser
has a mouse pointer nobody sees as well as the finger, and any change of
layout hands the hover back to whatever lies under that pointer, for good.
Here the step's own change of layout comes before the browser returns the
hover to the tapped button; on a slow runner it can come after. So what an
emulated phone counts as hovered after a tap is nothing a check can stand
on. The check now rests that pointer on the button, which is then hovered
for certain, and asserts that it looks as at rest, there and again after a
tap (`23de3a8`). Two faults put in on purpose are each caught: the hover
look given outside `@media (hover: hover)`, and a button lit by focus
after a tap. The app was never at fault. The rule: do not wait for what an
emulation settles by its own timing; arrange the state so it is certain.

**Second simplification pass** (phone task 4). Tasks 1 to 3 added about
1,300 lines, more than half of them tests. Read through once more for
repeats, dead code and needless complexity, they gave up only small
things, and nothing a reader sees changes: two declarations in the
sideways block that restated the default; the narrowest phone's rule,
which repeated the upright rule's long condition where a width is enough;
the selected part's label, looked up three times per render where once
will do; and helpers the tests had each written out again (the sheet's
state in four unit tests, a box and "does the page fit the screen" in the
browser checks). Left alone on purpose: the browser checks stay in one
file of 900 lines, since splitting it would move code and remove none; and
the Organs button's place in the title's row still rests on the title's
measured width (11.4rem), which a longer title would have to change.

## Known limits, carried forward

- **Frame rate is still unmeasured on real hardware.** Tony looked at the
  step2 preview on 12 December and liked what he saw, but nobody has read
  `?stats` on a real GPU, desktop or phone. The two changes made after
  that look (the progress cue and the stronger lit organ) have been on the
  preview since; Tony has not yet said whether the lit organ is now right.
- **The phone layout has had one look and no measurements.** Tony looked
  at the mobile version on the step2 preview on 12 December and said it
  looks good. Which phone and browser he used was not recorded. What is
  known to be open:
  - The automated touch checks drive an emulated phone in a headless
    browser. Whether Safari on an iPhone has been tried is not known.
  - Nobody has measured frame rate on a phone.
  - Small parts are hard to hit with a finger, and some cannot be hit at
    all: at the first view on an iPhone nine parts each show under 350
    square pixels (from the oesophagus at 36 to the carotid artery at 324),
    and the kidneys and five vessels are wholly behind other organs. The
    Organs list reaches every one, so no tap tolerance was added.
  - A 320 px phone whose browser leaves it about 450 px of height gives the
    model a third of the screen (152 px). Nothing is cut there.
  - On a small phone on its side (under about 670 px wide) the longest
    steps' sources are a short scroll down the sheet.
  - Upright, the credit stays on one line by its size, not by its box: at
    320 px and wider it ends at least 12 px short of the screen's edge in
    either kind of text drawing. A browser set to a larger minimum font
    size could still cut its end off.
  - Closed at the fork, the caption is five lines and its sources are one
    scroll down, until the figure opens.
  - In a wide window the organ list's entries are 23 px tall, one short of
    the 24 px WCAG 2.2 asks of a pointer target. On a phone they pass.
- **One browser check has failed once in CI for a reason not yet known.**
  On one of the two runs of `a8e34c9` the picture check found the dose
  standing at the start of step 4 for 45 s, with motion on. It has not
  happened here. The check now waits for the page to say the dose has
  arrived (`data-dose` on the stage) before it reads the picture, and
  reports how many frames were drawn if it never does, so a second failure
  would say whether the page stopped drawing or the journey stopped moving.
- **Two things were Tony's call, and he made both on 20 December 2026:**
  the reading pace stays as it is, and the thesis sentence now heads the
  journey's panel. See "After the retro" at the top of this report.
- **The sex-differences block is not shown.** Liu 2021 was read in full.
  Park 2021, Trenaman 2021 and Niesters 2010 were read as abstracts and
  must be read in full first.
- **The shares of morphine's own metabolites have no source yet.** The
  app says morphine is glucuronidated further and gives no figure.
- **The model's gaps are drawn, not hidden:** no carotid through the
  middle of the neck, no vessels for the lap through the lungs, and no
  veins to bring the dose back from the brain or the kidneys, so the line
  shows one lap of a circulation that goes round many times. Only the
  brain stands for the central nervous system.
- Step 1's limits still hold: no lung surface, seams in the liver, small
  gaps between vessels close up.

## Commands added in Step 2

```sh
uv run --directory pipeline python route_path.py   # rebuild the dose's path from the meshes
uv run --directory pipeline python structures.py   # redraw codeine and morphine, after checking them against ChEBI
npm run e2e                                        # now also the six journey checks (about 3 minutes)
npx playwright test e2e/journey.spec.ts -g "fork"  # one journey check by name
```

# Step 1 report

Drug Metabolism Atlas, Step 1 (hero glass body). Branch
`claude/project-thread-34v644`, 11 December 2026.

Step 1 is done. The hero body is one 2.56 MB GLB, cut from BodyParts3D
through Human Atlas: 19 named parts (11 organs, 5 veins, the skin and two
skeleton shells), drawn as tinted glass. It opens on the torso, turns
slowly, and lets you hover, click, zoom out to the whole body, or pick a
part from a list. A first visit to the step1 preview transfers 2.19 MB of
the 5 MB budget. Tony checked the preview on his laptop and reported
"Everything looks great."

## What was built

| Task | What | Main files | Checked by | Commit |
| --- | --- | --- | --- | --- |
| 1. List the parts | 19 groups, 648 BodyParts3D meshes by FJ id, ids matching `data/codeine.json`. Five meshes left out: two duplicates, one overlapping pancreas, and two lung arteries that sit beside the right kidney. A validator checks ids, names, duplicates, unpinned chunks and stray meshes. Fable 5.2 checked the anatomy notes. | `pipeline/anatomy_parts.json`, `pipeline/anatomy_parts.py`, `pipeline/human_atlas.py` | 12 pytest; CI | `89486ea` |
| 2. Cut the file | Downloads Human Atlas's manifest and chunks at commit `1c38bf3` (SHA-256 pinned), merges each part, removes inner walls in the liver, brain and heart, writes a GLB with one named node per part, then gltfpack quantises and meshopt-compresses it. Deterministic; about 13 s. | `pipeline/build_anatomy.py`, `public/anatomy/hero-body.<hash>.glb`, `src/scene/hero-body.json` | Same hash on rebuild; renders; 21 pytest | `c2f88b9` |
| 3. Load it | GLTFLoader with the meshopt decoder, a download progress note and a failure note. `/anatomy/*.glb` is cached for a year (the name carries the hash), and the SPA rewrite now covers extension-less paths only, so a missing file is a 404. | `src/scene/heroBody.ts`, `src/scene/SceneView.tsx`, `firebase.json` | Hosting emulator, then the preview | `ece5cd0` |
| 4. Make it glass | A Fresnel glass material per part, placeholder hues from lavender, gold and neutrals (coral and teal kept free), the skin and skeleton very faint, and a fixed draw order with depth writes off so nothing flickers. | `src/scene/bodyLook.ts` | Hue and draw-order tests; renders from four angles | `9113305` |
| 5. Make it interactive | Orbit with damping and limits, home view on the torso, slow turn until the user acts, zoom-out that recentres on the whole body. Hover lights a part and names it; click eases the camera to frame it, draws it over the rest and fades the others; Esc, an empty click or Reset view goes home. An organ list mirrors it all for keyboard and screen-reader users, with a live announcement. Reduced motion holds the view still and cuts. | `src/scene/GlassScene.ts`, `src/scene/cameraMath.ts`, `src/scene/SceneView.tsx` | Camera maths and list tests; headless Chrome | `b6e6bd7` |
| 6. Measure | `?stats` overlay (fps, worst frame, draw calls, triangles, first body frame) in any build. User Timing marks `atlas:body-loaded` and `atlas:first-body-frame`. `npm run e2e`: a Playwright check that a first visit stays under 5 MB, every organ and vessel loads, and the body draws. It runs in CI. | `src/scene/timing.ts`, `e2e/budget.spec.ts`, `playwright.config.ts` | CI job "Budget check (Playwright)" | `597a046`, `5953c32` |
| 7. Credit | "Source and changes" in the anatomy licence lists every change to the meshes, kept in step with the parts list by a test. On screen: "Anatomy: BodyParts3D, © DBCLS, CC BY 4.0 · adapted", each part linked. `ATTRIBUTION.md` adds gltfpack, NumPy, Playwright and the three.js add-ons. | `public/anatomy/LICENSE`, `ATTRIBUTION.md` | pytest; screenshots | `98b9cf3` |
| 8. Show it | Preview channel `step1`, deployed from Tony's PC. | none | Checks below | |

**Preview.** https://drug-metabolism-atlas--step1-1lfgzdp1.web.app, from
`98b9cf3`, expiring on 18 December 2026. On it: `/` and `/drug/codeine`
return 200 HTML; the GLB comes back as `model/gltf-binary` with brotli and
`public, max-age=31536000, immutable`; a missing `.glb` or `.js` is a 404;
`/anatomy/LICENSE` is `text/plain`. The live site was not touched.

## Measurements

| What | Result |
| --- | --- |
| Hero body GLB | 2,564,012 bytes; 1,908,858 bytes on the wire with Firebase's brotli |
| First visit, step1 preview | 2.19 MB in 8 requests (budget 5 MB) |
| First visit, `vite preview` (GLB uncompressed) | 2.90 MB |
| Triangles and draw calls | 560,424 triangles; 20 draw calls (19 parts plus the output pass) |
| Inner walls removed | Liver 8,307, brain 18,210 and heart 1,911 triangles |
| First frame with the body | 0.6 s in CI and 2.46 s headless on Tony's PC, both software-rendered. Frame rate and the 5 s laptop target are judged by eye with `?stats`. |
| Scene code chunk | 1,029.81 kB minified, 283.74 kB gzip (three.js WebGPU build, GLTFLoader, meshopt decoder, OrbitControls) |
| Tests | 29 Vitest, 24 pytest, 1 Playwright |

## Decisions during Step 1

- **Trachea and main bronchi** are in the body (Tony, on a card).
- **The home view opens on the torso**, head to pelvis, and zooming out
  still shows the whole body (Tony, on a card).
- **Inner walls come out of the liver, brain and heart only.** On the
  intestines and lungs the same removal opened holes where loops touch.
- **The selected part draws over everything**, so a kidney or the portal
  vein reads through the organs in front of it.
- **The stats overlay works in any build** behind `?stats`, so frame rate
  can be checked on a deployed preview. Users never see it otherwise.

## Simplification pass

At the end of Step 1: the overlay text styles (renderer tag, notes, hint,
credit, stats) share one CSS rule; the Playwright files use the config
files' tsconfig instead of a fourth one; the scene reads its download
callback from its options; and two leftovers went (an unused bounds
translation and an export only its own file used). All checks give the
same results.

## Known limits, carried forward

- The lungs are airway and vessel trees, with no lung surface (Polish).
- The liver shows thin crack seams between its segments (Polish: a smooth
  hull if they distract).
- Small gaps show close up: the hepatic veins stop 2 to 8 mm short of the
  inferior vena cava, the vena cava 0.44 mm short of the right atrium, and
  the trachea 0.2 to 0.3 mm short of the bronchi. BodyParts3D has no
  sigmoid colon, so the large intestine has a gap above the rectum.
- On phones, the organ row along the bottom overlaps the pelvis (Polish).
  Fixed in Step 2: on a phone the list now waits behind a button.
- `firebase.json` sets no Content-Security-Policy or
  Cross-Origin-Opener-Policy. Adding one needs Google Fonts and
  `wasm-unsafe-eval` (the meshopt decoder) allowed.

## Commands added in Step 1

```sh
uv run --directory pipeline python anatomy_parts.py   # check the parts list against Human Atlas's manifest
uv run --directory pipeline python build_anatomy.py   # rebuild the hero body GLB (after npm ci, for gltfpack)
npm run e2e                                           # build, serve and run the first-visit budget check
ATLAS_URL=https://<preview URL> npm run e2e           # the same check against a deployed copy
```

Add `?stats` to the page URL for the frame-rate overlay.

# Step 0 report

Drug Metabolism Atlas, Step 0 (scaffold). Branch `step-0-scaffold`, 11 December 2026.

Step 0 is done. The app builds, type-checks, lints and tests in CI, and it
runs on a Firebase preview channel. The Human Atlas reconnaissance found
every organ the hero body needs, plus the portal vein, in pieces that
separate cleanly. The one gap is the lungs: there is no lung surface mesh.
Cut into its own file, the hero body should cost about 2 to 4 MB.

## What was built

| Task | What | Main files | Checked by |
| --- | --- | --- | --- |
| 1. Scaffold | Vite 7, SolidJS 1.9 and TypeScript 5.9 (strict). One page on `#0b0f14`: title in Space Grotesk, tagline in Space Mono, the four accents as CSS variables (`--teal`, `--gold`, `--coral`, `--lavender`). | `index.html`, `src/App.tsx`, `src/index.css`, `vite.config.ts`, `tsconfig*.json` | Build and a screenshot |
| 2. Glass sphere | three.js r186 `WebGPURenderer`. It uses WebGPU on a hardware adapter and WebGL 2 otherwise, and falls back to WebGL 2 if the GPU device is lost. A Fresnel glass sphere with a lavender graticule turns slowly and stops under reduced motion. A `ResizeObserver` refits the camera. `dispose()` frees everything. The scene is a lazy chunk. | `src/scene/GlassScene.ts`, `src/scene/SceneView.tsx` | Headless Chrome (WebGL 2): the canvas tracks its host through a resize, spin is about 0.125 rad/s, and 0 geometries and textures remain after dispose |
| 3. Folders | `src/`, `pipeline/` (its own uv project, Python 3.12, `build_atlas.py` stub), `data/` (`codeine.json`), `public/anatomy/` (`.gitkeep`), `docs/` | `pipeline/pyproject.toml`, `pipeline/uv.lock` | `uv run` |
| 4. Licences | MIT at the root. CC BY 4.0 in `public/anatomy/` with the BodyParts3D credit and Mitsuhashi et al. 2009. CC BY 4.0 in `data/` (CC BY-SA 4.0 until 11 Dec 2026). `ATTRIBUTION.md` lists every source with its licence and citation, and says DrugBank is never used. | `LICENSE`, `public/anatomy/LICENSE`, `data/LICENSE`, `ATTRIBUTION.md` | Each licence read at its source on 11 Dec 2026 |
| 5. Tests | Vitest (jsdom): the shell shows the title and tagline; the scene reports its renderer and is disposed on unmount. pytest: the stub runs and points at the right paths. ESLint 10 with typescript-eslint and eslint-plugin-solid. | `src/App.test.tsx`, `pipeline/tests/test_build_atlas.py`, `eslint.config.js`, `vitest.config.ts` | 2 Vitest and 1 pytest pass. Removing the dispose call makes the test fail. |
| 6. CI | GitHub Actions on every push and pull request. Web job: `npm ci`, typecheck, lint, test, build. Pipeline job: pytest through uv on the lock file. Actions pinned to commit SHAs, read-only token. | `.github/workflows/ci.yml` | Run 48712165702, both jobs green |
| 7. Hosting | Firebase Hosting on the existing site `drug-metabolism-atlas`: `dist/` as public, SPA rewrite to `/index.html`, `no-cache` on everything except Vite's hashed `/assets/**` (one year, immutable), `LICENSE` files as `text/plain`. | `firebase.json`, `.firebaserc` | firebase-tools 15.39.0 config schemas, the Hosting emulator, then the real preview channel |
| 8. Recon | Read-only study of Human Atlas's geometry. Nothing was copied. | none | See below |

**Preview.** https://drug-metabolism-atlas--step0-yw6xtxd9.web.app, deployed
from Tony's PC on 11 Dec 2026 and expiring on 17 Dec 2026 at 11:31 PM
Eastern. The deep link `/drug/codeine` returns 200 with `no-cache`, the JS
bundle is `immutable`, and `/anatomy/LICENSE` is `text/plain`. The live site
was not touched.

**Simplification pass.** One change at the end of Step 0: the canvas's CSS
size is now set once at start-up instead of on every resize. The resize,
spin and disposal checks were run again and give the same results. Nothing
else was redundant.

**Build output.** `index.html` 0.7 kB, CSS 0.7 kB, app JS 5.2 kB and the lazy
three.js scene chunk 243 kB (all gzip). The scene chunk is 888 kB minified,
so `chunkSizeWarningLimit` is raised to 1000 kB in `vite.config.ts`.

**Versions.** Node 22 (`.nvmrc`), three 0.186.1, solid-js 1.9.20, Vite 7.3,
Vitest 4.1, TypeScript 5.9.3, ESLint 10, Python 3.12 through uv. These match
StereoGym's major versions: `vite-plugin-solid` needs Solid 1.x, and
typescript-eslint does not support TypeScript 7 yet.

## Commands

You need Node 22, npm and [uv](https://docs.astral.sh/uv/). uv fetches
Python 3.12 by itself. Deploys need the Firebase CLI, signed in.

```sh
npm ci                  # install the exact versions in package-lock.json
npm run dev             # dev server at http://localhost:5173
npm run typecheck       # tsc -b, strict
npm run lint            # ESLint
npm test                # Vitest, one run
npm run test:watch      # Vitest, re-running on save
npm run test:py         # pytest for pipeline/, through uv
npm run build           # type-check, then build into dist/
npm run preview         # serve dist/ at http://localhost:4173
uv run --directory pipeline python build_atlas.py   # pipeline stub; prints a note and builds nothing yet
```

Add `?renderer=webgl2` to the page URL to force WebGL 2. The corner label
shows which renderer is running.

CI runs the same checks as
`npm run typecheck && npm run lint && npm test && npm run build && npm run test:py`.

Firebase, from the repo root after `npm run build`:

```sh
firebase login                                      # sign in once per machine
firebase emulators:start --only hosting             # serve dist/ with firebase.json's rewrites and headers at http://localhost:5000
firebase hosting:channel:deploy step0 --expires 7d  # upload dist/ to a preview URL that expires in 7 days; the live site is untouched
firebase hosting:channel:list                       # list preview channels with their URLs and expiry times
firebase hosting:channel:delete step0               # take a preview down early
```

`firebase deploy` publishes to the live site. Nothing in Step 0 runs it.

## Human Atlas findings (task 8)

Studied [ashemag/human-atlas](https://github.com/ashemag/human-atlas) at
commit `1c38bf3` (6 Sep 2026), read-only.

### How the geometry is stored

- **Manifest:** `public/models/atlas.json` (1.34 MB). It declares
  BodyParts3D 4.0, 2,234 parts, 3,432 concepts, 15 chunks and 2,288,268
  triangles, simplified from 6,681,030 in the source OBJ files.
- **Chunks:** `public/models/body-0.bin` to `body-14.bin`, about 4 MB each
  and 90 MB in all, plus gzip -9 copies (`.bin.gz`) of about 2.2 MB each,
  32.96 MB in all. They are plain git files, not Git LFS.
- **Layout:** each part is Float32 positions, Int16 normalised normals and
  Uint32 indices, 4-byte aligned. The manifest gives each part's byte
  offsets, counts and bounds.
- **Compression:** no glTF, no Draco, no meshopt codec. meshoptimizer was
  used only to simplify the meshes (quadric simplification, maximum relative
  error 0.002). The app fetches the `.gz` files and inflates them with
  `DecompressionStream` (`app/model-download.ts`).
- **Units:** metres, Y up, converted from BodyParts3D's millimetres and Z up
  in `scripts/convert-anatomy.py`. The body runs from 0 to 1.73 m in Y.
- **Pipeline:** `scripts/convert-anatomy.py`, then `optimize-anatomy.mjs`,
  then `compress-models.mjs`. The app itself is React 19 on vinext with
  three 0.159, which is why the plan uses its geometry and not its code.

### How meshes map to BodyParts3D

- Each part is one BodyParts3D element: an `FJ…` id, which was one OBJ file,
  tagged with its FMA concept id (`FMA…`).
- `concepts` lists each FMA concept with the elements under it, built from
  BodyParts3D's is-a and part-of tables. "Liver" (FMA7197), for example,
  expands to 60 elements, including vessels and bile ducts.
- Each part also has a `system` tag, and it is unreliable. Liver segments
  are tagged venous, brain ventricles cardiac, and some leg muscles and eye
  parts skeletal. Step 1 should select parts by FJ id only.

### Where the 10 organs are

Sizes are the part buffers compressed with gzip -9.

| Organ | Elements | Meshes | Triangles | gzip | Notes |
| --- | --- | ---: | ---: | ---: | --- |
| Liver | Hepatovenous segments II to IX and the caudate lobe: FJ2818–FJ2824, FJ2409, FJ1858, FJ2816 | 10 | 30,276 | 0.42 MB | The caudate lobe is segment I. Segment IX is a paracaval part of the caudate region, outside the standard eight. Segment VIII is two meshes. There is no single liver surface, so seams show between segments. The full FMA7197 concept with vessels and ducts is 60 meshes, 0.83 MB. |
| Small intestine | FMA7200: duodenum FJ2573, 23 jejunum and 32 ileum meshes | 56 | 15,792 | 0.20 MB | The 56 include the ileocecal junction FJ2599, which sits under both the ileum and the cecum concepts and is counted again under the large intestine. Step 1 puts it in the large intestine only, leaving 55 here. |
| Large intestine | Ascending FJ2566, transverse FJ2572, descending FJ2567, rectum FJ2571, 3 taeniae, ileocecal junction FJ2599, appendix FJ2565 | 9 | 23,368 | 0.40 MB | No sigmoid colon mesh, so a gap shows between the descending colon and the rectum. FJ2599 is the only mesh under the cecum concept (FMA14541); there is no separate cecum surface. |
| Kidneys | Right FJ3147, left FJ3145 | 2 | 2,992 | 0.04 MB | |
| Stomach | FJ2564 | 1 | 1,686 | 0.02 MB | |
| Lungs | Right FMA7309, left FMA7310 | 280 | 67,914 | 0.93 MB | No lung surface, lobe or pleura mesh. Only the bronchial trees and the pulmonary arteries and veins. |
| Pancreas | FJ1895 | 1 | 2,534 | 0.03 MB | FJ2629 "Parenchyma of pancreas" has the same bounds and overlaps it. Use one. |
| Brain | FMA50801 | 59 | 141,458 | 1.92 MB | Gyri, white matter, cerebellum, brainstem and ventricles. The outer surface alone (30 meshes) is 1.17 MB. It drops the deep, medial and underside parts, which front, side and top views hide; the underside and midline would show gaps. |
| Heart | Walls: FJ2438, FJ2439, FJ2428 | 3 | 16,238 | 0.23 MB | The full FMA7088 heart with valves, papillary muscles and coronary vessels is 83 meshes, 0.76 MB. FJ2428 "Wall of ventricle" is not listed under FMA7088. |
| Spleen | FJ2561 | 1 | 1,206 | 0.02 MB | |

Shells for the body outline:

| Shell | Elements | Meshes | Triangles | gzip |
| --- | --- | ---: | ---: | ---: |
| Skin | FJ2810 | 1 | 44,744 | 0.59 MB |
| Full skeleton | all bone meshes, limbs included | 243 | 277,682 | 3.88 MB |
| Axial skeleton and limb girdles | skull, spine and discs, ribs, sternum, clavicles, scapulae, hip bones | 119 | 223,504 | 3.14 MB |

Human Atlas's "skeletal system" concept (FMA23881, 138 meshes) holds the
axial skeleton, the limb girdles and parts of the eyes, and leaves out the
limb bones. An earlier estimate used it as "the skeleton". The full
skeleton is almost the same size (3.88 MB against 3.94 MB), so that
estimate still holds.

### The portal vein, and whether the route separates cleanly

- **Portal vein:** "Hepatic portal vein" FJ1853 (FMA50735), 788 triangles.
  FJ3082 "Pre-hepatic portal vein" is an exact duplicate (same vertex count,
  triangles and bounds). Use FJ1853.
- **Veins that form it:** the superior mesenteric vein FJ3647 and the
  splenic vein FJ3641 join to form the portal vein. The inferior mesenteric
  vein FJ3443 usually drains into the splenic vein.
- **Its branches:** the FMA50735 concept adds the right and left portal
  veins, which split off at the porta hepatis, and their branches inside
  the liver: 18 meshes, 0.20 MB.
- **Out of the liver:** the right, middle and left hepatic veins (FJ2416,
  FJ2414, FJ2415) and the inferior vena cava (FJ3441, FJ3659) exist too,
  4,744 triangles in all. They would give the journey's "liver to blood"
  leg a vessel to follow.

Gaps between neighbouring meshes, measured as the nearest pair of vertices:

| From | To | Gap |
| --- | --- | ---: |
| Stomach | Duodenum | 0.18 mm |
| Duodenum | Jejunum | 0.36 mm |
| Jejunum | Ileum | 0.58 mm |
| Ileum | Ileocecal junction | 0.34 mm |
| Ileocecal junction | Ascending colon | 1.33 mm |
| Superior mesenteric vein | Portal vein | 0.62 mm |
| Splenic vein | Portal vein | 4.36 mm |
| Portal vein | Right and left portal veins | 0.21 mm |
| Portal vein | Liver segments | 0.22 mm |
| Pancreas | Duodenum | 0.10 mm |

The stomach, small intestine and portal vein are separate meshes that meet
end to end, so each can be lit, hidden or animated on its own. The 4 mm gap
at the splenic vein will not show at body scale.

### Download size

The gzip column compresses the selected part buffers with gzip -9. The last
column estimates what gltfpack-style output would weigh: 16-bit positions,
8-bit normals, meshopt's vertex and index codecs, then gzip. Step 1 will
measure the real file.

| Set | Meshes | Triangles | gzip | meshopt + gzip (estimate) |
| --- | ---: | ---: | ---: | ---: |
| A. 10 organs and portal route (full brain, heart walls, liver segments) | 424 | 305,168 | 4.23 MB | 2.24 MB |
| B. A plus skin | 425 | 349,912 | 4.82 MB | 2.54 MB |
| C. B with the outer brain only | 396 | 294,322 | 4.06 MB | 2.14 MB |
| D. C plus the axial skeleton and limb girdles | 515 | 517,826 | 7.20 MB | 3.81 MB |
| E. C plus the full skeleton | 639 | 572,004 | 7.94 MB | 4.19 MB |
| Human Atlas, whole package | 2,234 | 2,288,268 | 32.96 MB | |

The portal route is the portal vein trunk with the superior mesenteric and
splenic veins. The organs sit in 8 of Human Atlas's 15 chunks, so streaming
its chunks as they are would cost over 15 MB. Step 1 has to cut its own
file. With meshopt, even set E fits the plan's 5 MB first-interaction
budget, with about 0.25 MB of app and three.js code on top.

### What a test render showed

A quick render of set B in the browser (not committed) showed four things
for Step 1 to handle:

- The lungs read as blue airway and vessel trees, not as lungs.
- The liver shows seams where its segments meet, because each segment is
  a closed mesh with its own inner walls.
- From the front, the kidneys sit behind the other abdominal organs, on
  the back wall of the abdomen.
- From the front, the portal route is barely visible behind the stomach
  and intestines. The hero view needs a camera angle or opacity that shows
  it.

## Decisions

Tony took every recommendation on 11 December 2026:

- **caniuse-lite** stays. It is CC BY 4.0, outside the MIT, Apache, BSD
  and ISC list, but it comes in at build time only (through
  `vite-plugin-solid` → `@babel/core` → `browserslist`), never ships to the
  browser, and is credited in `ATTRIBUTION.md`.
- **Stale licence fields** are fixed. In `data/codeine.json` the Human
  Protein Atlas source is now CC BY 4.0, and WikiPathways WP1604 is CC0 1.0
  in place of `licence_check_needed` (its "check the licence" todo is gone
  with it). The plan doc's Step 0 prompt and licence notes say the same.
- **Lungs:** keep the airway and vessel trees for Step 1, and revisit in
  Polish. The other options were HuBMAP v1.2's lungs (CC BY 4.0, in a
  different coordinate frame) or a generated shell around the trees.
- **Brain:** load the outer surface only.
- **Skeleton:** the full skeleton, very faint, if the real meshopt file
  stays under budget; the axial skeleton with girdles if not.
- **Heart:** walls only.
- **Liver outflow:** add the hepatic veins and the inferior vena cava
  (under 0.1 MB), so the drug can be followed out of the liver.

## Open questions

- [ ] **ClinPGx terms.** clinpgx.org needs JavaScript, so the live terms
  were read second-hand (a 2018 PharmGKB post and an NCATS Translator
  issue). Confirm the research-use and no-resale terms before Step 4.
- [x] **WebGPU on real hardware.** Does the preview's corner label say
  WEBGPU on your laptop? This container only has a software WebGPU adapter,
  so the WebGPU path is untested here. *Tony checked the step1 preview on
  his laptop on 11 Dec 2026.*
- [x] **Merging to main.** No pull request is open. Say the word and I'll
  open one from `step-0-scaffold`. *Steps 0 and 1 go to main together,
  11 Dec 2026.*
- [ ] **Newer majors.** Solid 2, Vite 8 and TypeScript 7 are out. The repo
  stays on StereoGym's majors until StereoGym moves.

## Proposed Step 1: hero glass body

The plan's Step 1: load only the 10 organs, the portal vein and a faint
skin and skeleton shell as a glass body, with orbit, hover and
click-to-select, in fixed placeholder colours. It is done when the body
loads in under 5 seconds on a laptop, runs at 60 fps, and a 10-second screen
capture looks portfolio-ready. The parts list follows the decisions above:
lung trees, outer brain, faint full skeleton, heart walls, and the liver's
outflow veins.

1. **List the parts.** `pipeline/anatomy_parts.json`, in git: one entry per
   organ (id, label, FJ ids), from the tables above. A test fails on an
   unknown id or a known duplicate (FJ3082, FJ2629).
2. **Cut the file.** `pipeline/build_anatomy.py` downloads Human Atlas's
   `atlas.json` and the chunks it needs at commit `1c38bf3` into a
   git-ignored cache and checks their SHA-256. It merges each organ's parts
   into one mesh, drops the inner walls where liver segments touch so the
   liver reads as one organ, and writes a GLB with one named node per
   organ. gltfpack (MIT, part of meshoptimizer) then quantises and
   meshopt-compresses it into `public/anatomy/`. New dependencies: numpy
   (BSD-3) and gltfpack (MIT).
3. **Load it.** three's `GLTFLoader` and `MeshoptDecoder`, both shipped with
   three (MIT). Put a content hash in the file name and give
   `/anatomy/*.glb` a one-year immutable header, since the current rules
   would serve it `no-cache`. Check that Firebase compresses it on the way
   out.
4. **Make it glass.** Reuse task 2's Fresnel material. Give the organs
   fixed placeholder hues from lavender, gold and neutrals, and keep coral
   and teal free for "site of action" and "clearance" from Step 2. Skin
   and skeleton at very low opacity. Use a fixed render order (skeleton,
   organs, portal vein, skin) with depth writes off, to avoid flicker from
   sorting about a dozen transparent layers.
5. **Make it interactive.** Orbit controls with damping and zoom limits.
   Hover lights an organ and shows its name; click selects it and eases the
   camera to frame it; Esc or a click on empty space resets. An organ list
   beside the canvas mirrors the selection for keyboard and screen reader
   users. Under reduced motion the camera cuts instead of easing.
6. **Measure.** A dev-only overlay with fps, draw calls and triangles. A
   Playwright check that the page transfers under 5 MB, that a named node
   loads for every organ and vessel in the parts list, and how long the
   first frame takes.
7. **Credit.** Fill in "Source and changes" in `public/anatomy/LICENSE`
   (Human Atlas commit, FJ ids, merge, inner-wall removal, quantisation),
   update `ATTRIBUTION.md`, and show a credit line on screen: "Anatomy:
   BodyParts3D, © DBCLS, CC BY 4.0".
8. **Show it.** Deploy a `step1` preview channel, check it on your laptop,
   and record the 10-second capture.

Two risks to watch: transparent layers can still sort badly at some camera
angles, and the liver may keep faint seams if its segments' inner walls
don't line up. The fallback for the liver is a generated smooth hull.
