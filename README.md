# Oddman OS

One private OS for Claude, ChatGPT and Grok, running on your own subscriptions.

## Put it on Railway (from your phone)

1. Railway: New Project, Deploy from GitHub repo, pick this repo.
2. In the service, right-click or press and hold, Attach volume, mount path `/data`.
3. Variables: add `PASSCODE` (8+ characters). Optional: `GITHUB_TOKEN` (or just sign in under Add-ons), a fine-grained token with Contents read and write on the repos you want them to touch. Also give it read access to Deployments, so rooms can show whether the last deploy worked.
4. Settings, Networking, Generate domain. Open it in Safari, then Share, Add to Home Screen.
5. Open Engines and connect each AI. Claude gives you a code to paste back. ChatGPT and Grok give you a code to type on their page. If ChatGPT refuses, turn on device code sign-in in its security settings.

Give the service at least 2 GB of memory. More helps when several bots work at once or you import a large export.

## What talks to what

| Piece | What it does |
| --- | --- |
| `server/engines.js` | Runs the official Claude Code, Codex and Grok Build tools, unmodified, each in its own locked account |
| `server/brain.js` | O: picks who works, queues, hands off, takes over at plan limits, keeps memory, asks for decisions |
| `server/mcp.js` | The bridge: shared memory, library and handoffs inside; the private connector for the official apps outside |
| `server/importer.js` | Reads the ChatGPT, Claude and Grok data exports |
| `server/flows.js` | Scheduled chains and how much rope they get |
| `server/github.js` | Pulls a repo in, pushes only after your yes |
| `server/lead.js` | One bot runs a whole goal: steps, owners, final check |
| `server/lines.js` | Keeps each bot on the line during a call |
| `server/plans.js` | Reads how much of each plan is left |
| `public/liquid.js` | The liquid in the plan tanks |
| `public/cast.js` | The four characters |

## Good to know

- This is built for one person. Do not let other people sign in with your plans.
- Each room has its own folder. Every bot turn can be undone.
- Bots can browse the web and run code inside their room. They hold no GitHub, payment or posting credentials.
- Settings: `OWNER_NAME`, `MAX_PARALLEL` (default 3).
- `npm test` runs the checks.

## Add-ons

**Vault** keeps logins your bots can use but never see. They are encrypted on this server with a key that only opens with your `PASSCODE`; if you change it, the app asks for the old one once. A bot asks to sign in, the server types the password into the real site itself, and only on that site over https. Leave out banks and anything that holds money.

**Browser** is one real browser you and your bots share. It runs under its own account, keeps its sign-ins in `/data/browser`, and only opens public addresses. Buttons that post, send, buy, save or delete wait for your yes. Some sites block browsers that run on servers, and texted codes are yours to type.

**Gmail** uses a Google app password. It searches, reads and leaves drafts, and has no way to send or delete. It only works in rooms you mark **Private**, which also stay out of search, memory and other rooms.

**Posts** is one card per post and a calendar across rooms. Booked and live need an entry number or a link. Links are opened from here, so the card says whether it was checked or only reported.

**Backup** (Settings) saves rooms, files, memory, flows and the locked vault in one file. Engine sign-ins and keys stay out. Bringing one back restarts the OS and keeps what was there in `/data/before-restore-...`.

## Team check, the private brief and the spec

**Skills, Team check** asks every teammate to try its own apps with one tiny look. For Claude, ChatGPT and Grok on this server, "works" also needs the look itself to have passed through the approval check. Grok Bots report for themselves.

The **morning brief** can be read by your Grok Bot (Morning brief, Let ... do the reading). What it finds goes straight into the brief and never into a room. It uses its own apps in the Grok Bot app, so the approval check here cannot stop it there. Bots can ask when you are busy and get times only.

**Improvement spec** writes up what a room last agreed on, in `specs/`.

## Your own apps

**Add-ons** also shows the apps each bot can reach. They come from your own accounts: connect Gmail, Calendar, Drive and the rest at claude.ai, chatgpt.com or grok.com, then tap the refresh button.

Looking things up happens straight away. Anything that sends, creates, changes or deletes pauses until you tap yes. That check (`server/gate.cjs`) is installed in system files the bots cannot edit, and it says no if it cannot reach you. If the server cannot install it, connected apps stay off.

**GitHub** signs in there too, with a code. The bots never see that sign-in, and every push still waits for your yes. A `GITHUB_TOKEN` variable in Railway works as well and takes priority.

## Ideas and the Workshop

While you are away, four crews look after the platform itself: Bones (Claude) keeps it solid, Links (ChatGPT) joins things up, Speed (ChatGPT) makes it fly, Look (Grok) makes it beautiful. A shift goes like this: one crew looks around and posts ideas, the other bots vote, the best one is built in a private copy, every test is run, the copy is started once for real, and a different bot checks it. Then it waits for you under **Ideas**.

- **You choose the rope.** "Small ones go live": an update goes out by itself only when it is small, a second bot vouched for it, the tests pass twice, you are away and nothing is running, at most four times a day. If it does not start, it is taken back without you. "Always ask" keeps everything waiting. "Put it live" tests once more, sends it to your GitHub repo's main branch and lets Railway redeploy. "Go back" undoes it.
- **What counts as serious is judged from the change itself,** never from what the builder says: core server files, anything about approvals, sign-ins, secrets or outside addresses, how data is stored, removed files, changed tests, or more than about 320 lines. Those always wait for you, and a bigger idea is put to you before anyone builds it.
- **Let them improve OddmanOS** sends the crews round after round (two, four or six). In any room you can just ask for it. Their list shows what is on the bench, what is next, what needs you and what went live.
- **What they cannot touch:** the lock, Face ID, your logins, mail, posts, the shared browser, backups, your approvals, GitHub access, device links, the Dockerfile, packages, and the Workshop's own limits. Those files are refused by the server, not by a promise.
- **When:** twice a day by default, only when nobody has the app open, and only while your plans have room. Change or stop it at the bottom of Ideas.
- **What they read:** which buttons get used, how smooth each screen runs, and errors, with anything that looks like a key or address removed. Never what you typed.
- It finds its own repo from Railway. If it cannot, choose it on the Ideas screen.

## The Hub

Your own devices, in one place, where the bots can see them. Open it from the grid or from Settings.

- **Computers** (Mac, Windows, Linux) join with one line you paste once. The line works for 15 minutes and one computer. It installs a small readable script in your home folder that calls out to your OS; nothing on your network is opened. It reports the busiest apps by name, processor, memory, storage, battery and traffic, and can do only a fixed list: show a note, speak, open an https page, volume, screen off, sleep. It cannot run commands or read files. Remove it in the Hub, or run `sh ~/.oddman-hub/link.sh remove`.
- **Nearby things** (printers, TVs, speakers, other computers on Tailscale) show up by themselves once a computer is linked. They are for looking only.
- **iPhone** checks in through a Shortcuts automation, because iPhones do not allow a constant link. The card says when it was last heard.
- **Smart home and appliances** come through Home Assistant, at an https address that works away from home.
- **Who may use what** is set per device and per bot: No, Ask me (the default) or Go ahead. Asking shows up like any other decision. Locks and doors always ask.

### Inspiration

Pin pictures you love on the Ideas screen, with a word on why. They stay on your own server. Every bot can look at them with the `inspiration` tool, and the crews do so before they design anything. They take the mood and quality, never the picture itself. `server/house-style.txt` holds the written version of the look.

## Your own Grok Bot

Grok has two sides. **Grok Bot is the sun** and leads once it is plugged in. **Grok is the moon**, the quick command-line one. It works in the background, and you can tap it or write `@moon` even while another bot is busy in the same room. There it reads and answers but does not change files. Everything that would wake Grok wakes the sun, which goes by its own name (say `@Reuben`). Naming Grok or the moon reaches the moon. Until the sun is plugged in it sleeps, and the moon does everything.


The Grok sign-in in Engines uses Grok's official command-line tool, which is the moon. To plug in the sun, open **Add-ons, Plug in my Grok Bot**, copy the message and send it to your bot. It opens the steps on your server, makes a routine called "Oddman OS" with a webhook trigger, and hands the routine's address and key to the app itself. The steps only open for an hour after you copy the message.

From then on each message wakes that routine, and the bot sends its answer, progress and files back with plain web requests. Each job carries a one-time ticket, and nothing works without an open one. The key can only start that one routine. Waking the routine is the slow part, so after each answer the bot stays on the line for a few minutes and the next message reaches it at once. If it takes well over a minute to wake, the moon steps in, and the bot's own answer still lands in the room when it comes. If your bot cannot see its routine's key, use "Paste them myself". Quick glances and voice calls use the moon.

**Health** (`server/watch.js`, `public/watch.js`, Settings, Health) is how the app notices its own trouble:

- **Message trail**: `hops` keeps when a message was pressed, arrived, delivered to a Grok Bot, opened in full, and answered. Every 20 seconds `look` finds what is standing still: a queue that forgot itself (started again by itself), a delivery nobody opened, a bot gone quiet, a message nobody was asked to answer, one bot failing twice in a row, a full disk.
- **His phone** writes down errors, a Send that did nothing (and sends it), buttons that did not answer, freezes and a dead live line (and reopens it). They wait on the phone until the server has them. `clean` strips quotes, links, addresses and long codes, so nothing he wrote is kept.
- **The daily check** asks every connected bot for a check word at 6:40 his time. A Grok Bot's word stands at the end of a message longer than Grok carries, so it only passes by opening all of it. A failure is tried again before he hears about it. It costs one tiny request per bot a day and can be turned off.
- **Backups**: one a night into `/data/backups`. Each night is the database and a list; the files sit once in `pool`, named by their contents, however many nights use them. The copy is opened and checked before it counts, and a dozen older files are read again each time. Seven nights stay, then one a week for three weeks. Files over 400 MB are left out and Health says so. They share the volume with everything else, so Health asks for a copy on his phone every two weeks.
- **Something's wrong** writes a report without message contents and puts it at the front of the Workshop's list.

`test/watch.test.js` breaks each of these on purpose.

**One mind** (`server/mind.js`, `public/mind.js`): every briefing opens with the same two things. *Right now* is read live from runs, plans, questions, posts and open problems, so it cannot be out of date. *Where this room stands* is a goal, up to ten decisions, up to eight open things and the next step; teammates add to it with `room_state`, his yes or no is written in by itself, and a newer decision on the same subject replaces the old one. `team_now` shows it again during long work. What he says in the chat always comes first. A private room's work, questions, posts and notes never appear outside it. `pass_to` refuses work that teammate already has. `memory_save` can name the note it replaces; the old one leaves the briefings but stays on his Memory page. All of it is optional to the engine: if any part fails, the briefing goes out without it.

**Storage** (`server/tidy.js`, `public/space.js`, Settings, Storage) follows three rules. What can be made again is cleared every night after the backup. What is his is only ever suggested: files over 25 MB untouched for 45 days, exact copies in one room, files of archived rooms, and memory notes that say the same thing (a different number or a "not" counts as a different fact). Nothing a waiting post, a flow or a running bot needs is offered. What he removes waits 14 days in `/data/trash`. Undo history keeps 60 days, 21 once a room's history passes 300 MB and 7 past 1 GB, always at least the last 30 points. When less than 12 percent is free, undo and backups keep fewer days. No bot deletes anything.

**Speed**: the app's own files are squeezed once and named by their contents, so a phone fetches each version one time. The home page's queries have indexes in `server/db.js`.

**Devices** (`server/devices.js`): every sign-in has a name of its own in the signed cookie, listed under Your lock. Signing one out also closes its live line.

**The gate** (`tools/check.mjs`, `Dockerfile`): every test runs inside the image that would go live. If a file fails twice, the build stops and Railway keeps the running version.

**What a Grok Bot is sent**: Grok passes a routine only about 4,000 characters, so `parcel` in `server/grokbot.js` keeps each delivery under 3,000 and puts the addresses first: `ticket`, `reply_to`, `full_request_at`, `whole_request_included`, then `message` and `how`. The bot always opens `/g/<link>/task/<ticket>` before acting, unless `whole_request_included` is true, which only the connection check and the call to the line can say. That page has the complete stored request: the exact task, the files, the full how and the full message. It works only on that bot's own link and only until the ticket is answered or expires, and one run at a time can take it, so a repeated wake-up does not act twice. `test/grokbot.test.js` runs all of this against a Grok that cuts at 4,000.

**Starting by itself** (`server/session.js`): his Grok Bots can call `open_session` on the connector, with their name and a room, and get a ticket for that room that lasts half an hour. It works with `say_in_room`, `room_history`, `post_card`, `posts`, `files` and `see_file`, plus file downloads at `/s/<ticket>/get`. Everything else still needs a message from a room. Several bots can share the connector, so the name they give is a claim, not proof. The guard is the room: `rooms.own` is off until he turns it on in the room's settings, and private, archived and workshop rooms can never be opened. Every use checks again that the room, the desk and the bot are still allowed. Per bot and hour: 6 messages, 20 cards, 60 files, 12 sessions. Messages wake nobody, a card can never be approved from here, and one booked without his yes shows up under Health. The desk has the same two things, `say` and `card`, with the bot's own key.

**The desk** (`server/desk.js`, `/g/<link>/desk`) is open to a plugged-in Grok Bot between messages. It takes the bot's own private address and its own routine key in the `Authorization` header. Without both, it answers nothing. There it lists rooms, reads messages, fetches files, sees every booking, writes back booked, live or failed with proof, and lists what is not done. Private, archived and workshop rooms do not exist there, a crew bot kept to certain rooms stays in them, and it can never approve. Close it with the switch under Add-ons, Grok, Change.

**Bookings** keep three moments: approved (only your tap), booked (needs the entry number) and posted (needs the link, which is opened to check). Approved words or files cannot change on the way to a booking. If one is approved for 25 minutes without an entry number, or is 50 minutes past due without a link, the bot is told once to finish it.

**Bringing in more Grok Bots**: your lead bot asks with `invite_bots`, you say yes once, and it passes a setup message to each. Every bot makes its own routine and key.

## When someone cannot answer

If a bot is out of plan or does not answer, the room says who and until when, and the next one free covers it. If you asked everyone, the others already have it, so nobody doubles up. If nobody is free, the room says that too. **Jobs** (in the menu) shows who picked up each request, what is blocked and who took over in the last day. It names the room, never the request. Bots can read the same list with `team_jobs`.

## The group chat

Hold any message to react, reply, copy it, or ask the others for their view. 👎, ❓, 👀 and ⚠️ get a response from whoever wrote it. The rest are noted, and the bot sees them next time it speaks.

When one bot answers, the others glance at it. Each glance is one small request: usually an emoji or nothing, and a message only when something is wrong, missing or worth arguing. The author can answer once and fix its work, and then it is your turn again. Turn this off per room in Room settings. A bot at its plan limit rests until the plan resets.

## Voice

Tap the black wave button to talk. Hearing (Whisper) and speaking (Supertonic) both run on this server, so nothing you say goes to a voice company, though your words then go to whichever bot answers. Say a name to pick who answers. Otherwise the one best at it does, only one speaks at a time, and at most one other adds something. Start talking to cut someone off. During a call each bot stays on an open line, so it answers faster. Voice uses about 400 MB of memory while you talk, plus about 150 MB per bot on the line, and rests after 10 minutes.

## Live status and the system check

Link a repo to a room, or give the room its app address, and a status bar appears under the tabs. The server checks the last deploy and whether the app answers every five minutes. It only messages you when something breaks or recovers, and the message has a **Fix it** button that hands the details to Claude. Only public addresses are ever contacted.

**Engines, System check** tests storage, undo, the walls between the bots, shared tools, GitHub, alerts and each sign-in. The button at the bottom asks each connected bot for a real reply, which uses a little of each plan.

Every reply also keeps the steps behind it. Tap the "12 steps, 58s" line above a message to see them.

## Settings, plans and the morning brief

**Settings** holds the glass style, light or dark, motion, voices, plans, the morning brief and how much the bots may do alone.

**Plans** (tap a bot's name, or open it in Settings) shows how much of each subscription is left, as reported by the official tools themselves. If a service does not say, the tank stays empty instead of guessing.

**Morning brief** lists what finished, what got stuck and what needs you. It is put together from the server's own records, so it uses none of your plans.

## Taking the lead

Give a goal (plus button, *Give them a goal*) or just ask for something big. The bot best at it lays out two to eight steps, hands each to whoever suits it, checks the finished result, and may add up to three fixes. It only comes to you for a yes, a stuck step, or when the daily limit in Settings is reached. Pushing, sending and deleting still wait for your yes.

## A room in the Claude app

Room settings, **Open it in the Claude app** uses Claude's own Remote Control. The room appears under Code in the app. What you both say there is copied into the room, and Claude there is told what happened in the room since. Up to three rooms at once. ChatGPT and Grok have no equivalent yet.

## Skills and the weekly review

- **The menu** is a dial. Spin it, or tap a place to open it. The crew and what they wear use the same dial. Its line icons are from [Lucide](https://lucide.dev), used under the ISC license (Copyright (c) 2026 Lucide Icons and Contributors; the notice is in `public/dial.js`).
- **What a message brings** is drawn with it: files from the same run sit in the message, pictures above the words and documents below (`Files.above`, `Files.below`).
- **Eyes and ears**: `server/eyes.js` turns any picture, video, sound or document into pictures, words and speech once per file, in a throwaway folder as `nobody`, and keeps the pictures in the room's hidden `.cache/eyes`. `see_file`, `find_file` and `bring_file` are the tools; Grok Bots get `see` and `get` on their ticket.
- **Between rooms**: `brain.relay` (his hold menu), `pass_to` with a room, and `brain.carry` for the files. `crew.rooms` is only ever his own choice.
- **Files** open in `public/files.js` (viewer, cards, markdown, code, tables, copy and save) and are read by `server/peek.js`, which turns PDFs and Office files into page pictures in a throwaway folder under an unprivileged account and keeps the last 60. Markdown is escaped before it is set, so a file can never bring markup of its own.
- **Life behind the glass** lives in `public/sharks.js`: sharks, rays, jellyfish, whales, a dragon, planets, an octopus, starlings, animals made of stars and a sleeping giant. Most are one small 3D shape plus how it moves; the octopus is painted from eight trailing chains, the flocks are points that share one bending body, and the star animals walk on worked-out legs. Near ones react: shoals part around sharks and fingers, follow the whale, and everyone bolts when the dragon is next. Each is measured at a quarter of a character per sample, then printed as glyphs on its own canvas between the waves and the screen. Shuffle gives everyone a turn before anyone repeats, lets one scene swim off before the next arrives, and builds new shapes in the background so no frame is lost. It never runs on the home page.
- **What they wear** lives in `public/wear.js`: one shape per thing, drawn inside the character's own shader, fitted by numbers measured from each body (`python3 tools/fit.py` prints them), with springs for weight. `python3 tools/wear3d.py` bakes the versions the small characters use and the turning icons. Run it after changing a body or a thing.
- **Watch** opens a bot's work while it happens: Preview, Steps and Changes. Afterwards, tap the steps line under a reply for the same view. Pictures and pages arrive as previews with every version kept. Compare two, or tap a spot on one and ask for an edit there.
- **Crew** is up to eight extra characters. Each runs on your Claude, ChatGPT or Grok plan, or is another of your own Grok Bots with its own one-message connection. Write `@Name`, say the name, or reply to one of their messages to call them. A crew member can be kept to certain rooms. A bot can bring one in for a job, and that guest goes home after a week without work unless you keep it.
- **Personalities**: each bot can carry a short personality and one thing to wear. It colors the tone only. Bots may change their own up to four times a day, and one switch in Crew turns that off.
- **Message times**: tap a message. The day and time also show after an hour of quiet.
- **Skills** are saved one-tap jobs. Tap *Save as skill* under a reply, or make one in the grid. Parts in `{curly brackets}` are asked for each time. They sit under the plus.
- **Weekly review** runs Sunday at 6 PM by default (change the day or turn it off under Weekly review). One AI reads what was undone, turned down, failed or asked for repeatedly, and suggests house rules and skills. Nothing changes until you tap Keep. Suggested rules that would reduce what you are asked or told are refused.
- The review uses one normal message's worth of work from whichever plan is connected, Claude first.

## Your iPhone, without an app of our own

**Settings, Your iPhone** shows the widgets exactly as they will look and how to add them. It costs nothing: the free Scriptable app draws them, and one small script fetches `public/widget.js` from here and keeps it up to date.

- **Widgets** (Home Screen and Lock Screen) show the bots, what each plan has left, your next post and what waits for you. Approve takes two taps, and only counts for the exact post that was drawn. If its words, picture or time change, that yes no longer fits.
- **Siri, the Action button, Back Tap** ask through a four-step shortcut and speak the answer. The **share sheet** sends words, links, photos and files into the room you pick. **Calendar** can follow your planned posts.
- All of that goes through one private link, `/w/…`. It can look, ask, send and approve posts. It cannot read rooms or files or change settings, and private rooms never show. Replace it on the same page. Questions stop at 150 a day.
- **Face ID** is a passkey on top of the PIN. A new phone still needs the passcode, and so does any phone after five wrong PINs.
- iPhones decide when widgets refresh, and a tap on one opens Safari, not the installed app. A real App Store style app would need Apple's paid membership.

## Keeping it smooth on iPhone

- Windows and small characters move only by `transform` and `opacity`, with easings that never overshoot. Bounces are written as keyframes. Safari drops anything else to its slow path.
- Small characters are a pre-rendered 3D body (`public/bodies-*.webp`) with moving eyes on top. After changing the look in `cast.js`, rebuild the art with `tools/bake.cjs`, then convert the PNGs to WebP.
- The background is one small shader in `light.js`, painted small and scaled up. It pauses for a moment while a window opens.
- Light is the default look. The dark switch is in the grid, and in the side rail on wide screens.
- Only the large character is live 3D, and it draws straight to the screen.
- Motion is the app's own setting (grid, Motion), Full by default. It does not follow the phone's Reduce Motion setting.
- Wide soft shadows are the most expensive thing on screen in WebKit. Keep them tight, and off anything that moves.

## Sending, waiting and the microphone

- Every message he sends gets its own id, shows at once and stays on the phone until the server has it (`sendOut` in `public/app.js`). The server recognizes a repeat by that id, so a retry never posts twice. Each chat has its own line (`lane`), so one that is stuck never holds up the others. Every request has a time limit. Nothing he sends waits for the sign-in check: `recall` in `server/engines.js` trusts who was signed in last time, and only a clear "not logged in" changes that.
- `pump` in `server/brain.js`: what he asked for goes first and may use one place more than background work, a call three. Grok Bots work on their own computer, so they take no place and never hold a room. Claude, ChatGPT and the quick Grok still take turns with a room's files, and calls and Answer now are answered beside the work without changing files.
- `public/vox.js` replaces sound that iOS paused, and gives up after three seconds of no input instead of listening forever.

**Quick updates** (`public/updates.js`): Today shows what needs him first, then running jobs, plans, rooms with something new since he last looked, news, the brief and the next flow. Each note is one entry in `todos()` with a slim line and a `more()` for when it opens. The open one grows out of its note on a spring and can be pulled down. The message bar's real height is in `--barh`, and Today and the chats keep clear of it.

**Touch effects** (`touched` in `public/light.js`): nine answers to a finger on the empty background, drawn inside the background itself, up to four at once. Shuffle deals each one before any repeats. His choice is `U.touch`.

**The short call** (`public/call.js`): a call started in a room keeps the room on screen. `Mini` draws the panel, `callIs()` in `public/app.js` gives both views the same reading of the call, and `Mini.grow` is the sheet that carries one into the other. Leaving the call page never hangs up; only End does.

**Rooms** (`public/rooms.js`): one spring moves the whole row; the arcs behind it and the Hub's blades are drawn by `layer()` in `public/light.js` on a canvas of their own (`#light2`), which fades with CSS over the usual background.

**Names**: `calledOn` in `server/brain.js` hears a name typed without the @, only when he is talking to that bot, not about it.

**Quiet** (`public/quiet.js`): in a room, after 4 s of no touch while a bot works (8 s otherwise) `U.quiet` puts `.hush` on `#os`. `can()` in `public/app.js` is the one list of reasons to keep the menus: typing, a sheet, a question, a waiting message. It is read before every draw.

**Pictures**: `/p/<preview>/<path>?w=900` serves a light copy from `DATA/thumbs` (`small` in `server/peek.js`). Messages leave the server with `dim`, so `rows` in `public/files.js` can lay pictures out whole before they arrive.

**The strip behind the clock**: iPhone fixes its color when the icon is added and fetches the manifest without cookies, so `/` links `manifest.webmanifest?look=night` in dark mode. Apps cannot draw behind the clock since iOS 26.1. `#edge` is a solid bar at the very top of the page, only in the Home Screen app, because WebKit colors the strip from the fixed bar it finds there.
