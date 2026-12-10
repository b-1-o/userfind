# UserFind

Quality-first Telegram username discovery. The primary target is a meaningful **five-character Basic username** that Telegram confirms can be claimed now. Longer candidates remain available as a fallback.

UserFind combines curated dictionaries with multilingual names, mythology, anime references and pronounceable brandable combinations. It ranks candidates locally, then verifies valid Basic candidates with Telegram's MTProto method `account.checkUsername`. A name is shown as **FREE BASIC** only when Telegram returns true.

## Telegram availability rules

- Telegram's official `account.checkUsername` accepts 5–32 characters.
- A four-character name is outside the Basic username range. It cannot be confirmed as a free Basic username through the official checker.
- Four-character usernames may exist as collectible usernames, but this project does not query Fragment listings or determine whether a collectible is available for purchase.
- `USERNAME_PURCHASE_AVAILABLE` is Telegram's signal that the name can be purchased through Fragment. It is **not free** and is excluded from free results.
- `USERNAME_OCCUPIED` and a false API result are never counted as free.
- A successful check is a point-in-time result, not a reservation. Another person can claim the name immediately.
- An inactive-looking account is not proof that a username is abandoned or reclaimable.

Official references:
- https://core.telegram.org/method/account.checkUsername
- https://core.telegram.org/api/fragment
- https://www.telegram.org/faq

## Search modes

- **Standard search**: meaningful candidates from 5–8 characters by default. Five-character candidates receive the strongest length priority.
- **Short search**: only 5–6 characters, with extra priority for five-character results.
- **Ultra 4**: locally evaluates the complete four-character letter/digit space: 26 possible first letters followed by three characters selected from `a-z0-9` (1,213,056 combinations). It returns a ranked shortlist. It does not call Telegram's Basic checker and does not label any result free, occupied or purchasable.
- **Four-character rules**: explains the Telegram Basic and collectible distinction.

The four-character mode is a local naming explorer, not a live availability scanner. It intentionally does not send unsupported four-character requests to Telegram.

## Candidate sources

- English words.
- Russian words in Latin transliteration.
- English and Russian given names and surnames.
- Japanese, Chinese and Korean romanized names and syllables.
- Greek, Norse, Egyptian, Hindu and Japanese mythology.
- Anime character names.
- Curated pronounceable/brandable combinations, including syllabic forms such as `siliun` and `dayso`.
- Four-character letter/digit combinations in the offline Ultra 4 mode.

Each result includes its source category. Multilingual romanizations and fictional/brandable combinations are kept distinct so generated syllables are not misrepresented as real dictionary translations.

## Telegram bot interface

The bot displays a collapsible reply keyboard. It is not forced open; use Telegram's keyboard toggle to hide or show it. Use `/menu` to show the menu again.

Buttons:
- 🔎 Ordinary search
- ⚡ Short 5–6 search
- 🧬 Ultra 4 local candidate explorer
- Four-character rules
- Check one username
- Release watchlist
- Stop search
- Show your Telegram ID
- Help

Slash commands:
- `/start` — introduction
- `/find` — standard search, default lengths 5–8
- `/find 5-7 20` — choose length range and result count
- `/short` — short-name search, lengths 5–6
- `/ultra4` — explore all four-character letter/digit combinations locally
- `/ultra4 30` — show up to 30 four-character suggestions
- `/check username` — check one Basic username
- `/cancel` — cancel the active deep search
- `/watchlist` — view the best occupied names being monitored
- `/unwatch username` — stop monitoring a name
- `/four` — explain the four-character limitation
- `/id` — show your Telegram numeric user ID
- `/help` — command reference

## Stack

- Node.js 22 + TypeScript
- grammY for the bot interface
- teleproto for authorized MTProto checks
- Zod + dotenv for configuration
- Vitest + GitHub Actions for typechecking, production build, tests and dependency audit
- Atomic local JSON files for search history and release watchlist

## Implemented

- Expanded candidate dictionaries for Asian romanizations, mythology, anime and brandable syllable combinations.
- Five-character scoring priority for the main Basic username search.
- Exhaustive local generation of all 1,213,056 four-character letter/digit patterns, with a bounded top-candidate heap to keep memory use predictable.
- Explicit separation between locally generated four-character ideas and usernames verified by Telegram.
- Length-sensitive scoring with lexical quality, pronunciation, balanced letter patterns, visual simplicity and name length.
- One shared serialized MTProto request queue and configurable minimum delay, used by manual checks, deep searches and the release monitor.
- Explicit handling for free, occupied, purchase-required, invalid and out-of-Basic-range names.
- Flood-wait circuit breaker: Telegram rate limits stop further checks instead of triggering repeated requests. The cooldown is saved locally and restored after a bot restart.
- Foreground scans pause the release monitor; the first watch cycle waits the full configured six-hour interval rather than launching one minute after startup.
- Telegram-invalid/reserved usernames are counted separately from network or unexpected errors.
- Unexpected Telegram/network errors stop the current scan rather than silently turning them into ordinary free results.
- Owner-only search/check/watchlist actions, limited to the configured owner's private chat.
- Collapsible reply keyboard and button-based one-name checking.
- Stop button to cancel a running scan after its in-flight Telegram request finishes.
- Chunked Telegram replies so a large result list does not exceed one-message limits.
- Release watch: the best occupied Basic candidates from searches are retained and rechecked every six hours by default. If Telegram later confirms one is free, UserFind notifies the owner.

The release watch does not inspect private account activity or label accounts as abandoned. It only observes Telegram's live availability response.

The quality score is a discovery heuristic, not a market-price estimate. It does not represent investment value.

## Requirements

- Node.js 22.12 or newer
- Telegram bot token from @BotFather
- Telegram API ID and API hash from https://my.telegram.org
- A private MTProto session for the checker account

## Setup

1. Clone the repository and install dependencies:

   `npm install`

2. Copy `.env.example` to `.env`.

3. Add `BOT_TOKEN`, `TG_API_ID` and `TG_API_HASH`.

4. Create the MTProto session:

   `npm run auth`

   The script prints a `TG_SESSION` value. Paste it into your local `.env` only. Never send it to anyone and never commit it.

5. Start the bot in development mode:

   `npm run dev`

   Or build and start the production version:

   `npm run build`
   `npm start`

6. Send `/id` to the bot. Copy the numeric ID into `BOT_ALLOWED_USER_IDS` in `.env`, restart the bot, then use the keyboard.

## Configuration

See `.env.example`. Important settings:

- `CHECK_INTERVAL_MS`: minimum delay between all MTProto checks; default 1500.
- `SEARCH_DURATION_MS`: maximum duration of a deep Basic username search; default 600000 (10 minutes).
- `MAX_CANDIDATES`: maximum locally ranked candidate pool; default 6000. Ultra 4 still evaluates its full search space but retains only a bounded shortlist.
- `MAX_RESULTS`: maximum result count for Telegram-verified searches; default 15.
- `WATCH_INTERVAL_MS`: release-watch cycle interval; default 21600000 (6 hours).
- `WATCH_MAX_ENTRIES`: maximum occupied Basic usernames retained; default 150.

## Security

- Never commit `.env`, `TG_SESSION`, bot tokens or API hashes.
- Keep `BOT_ALLOWED_USER_IDS` restricted to your own numeric Telegram ID.
- The checker only calls `account.checkUsername`. It does not assign names, change account settings, or take control of another account.
- A StringSession is a long-lived account credential. Anyone holding it may access the associated Telegram account. Treat it like a password.
- Use the checker account only for this read-only purpose.
- Ultra 4 is entirely local and does not send its one-million-plus candidate combinations to Telegram.

## Limitations

- Telegram's availability check does not reserve a username; the status can change immediately after the response.
- UserFind does not directly query Fragment listings or ownership history. It uses Telegram's `USERNAME_PURCHASE_AVAILABLE` response to exclude usernames that are purchase-required.
- Four-character names are outside the Basic checker. Ultra 4 can rank possible patterns, but it cannot confirm their ownership, sale status or availability.
- The dictionaries are curated and finite; additional carefully reviewed words, transliterations and names can be added later.
