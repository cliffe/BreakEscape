# Integrating BreakEscape into Hacktivity

## Prerequisites

- Hacktivity running Rails 7.0+
- PostgreSQL database
- User model with Devise
- Pundit for authorization (recommended)

## Installation Steps

### 1. Add to Gemfile

```ruby
# Gemfile (in Hacktivity repository)
gem 'break_escape', path: '../BreakEscape'
```

### 2. Install and Migrate

```bash
bundle install
rails break_escape:install:migrations
rails db:migrate
rails break_escape:seed  # Creates missions from scenario directories
```

### 3. Mount Engine

```ruby
# config/routes.rb
mount BreakEscape::Engine => "/break_escape"
```

### 4. Configure

```ruby
# config/initializers/break_escape.rb
BreakEscape.configure do |config|
  config.standalone_mode = false  # Mounted mode in Hacktivity
end
```

### 5. Verify User Model

Ensure your User model has these methods for Pundit authorization:

```ruby
class User < ApplicationRecord
  def admin?
    # Your admin check logic
  end

  def account_manager?
    # Optional: account manager check logic
  end
end
```

### 6. Add Navigation Link (Optional)

```erb
<!-- In your Hacktivity navigation -->
<%= link_to "BreakEscape", break_escape_path %>
```

### 7. Restart Server

```bash
rails restart
# or
touch tmp/restart.txt
```

### 8. Verify Installation

Navigate to: `https://your-hacktivity.com/break_escape/`

You should see the mission selection screen.

### 9. Configure Asset Serving (Production Only)

**Development (puma)**: Skip this step. Rails controller handles assets fine.

**Production (nginx + Passenger)**: See **Production Deployment** section below for critical nginx configuration. This is essential for performance and scalability in Proxmox.

## Configuration Options

### Environment Variables

```bash
# .env (or similar)
BREAK_ESCAPE_STANDALONE=false  # Mounted mode (default)
```

### Custom Configuration

```ruby
# config/initializers/break_escape.rb
BreakEscape.configure do |config|
  # Mode
  config.standalone_mode = false

  # Demo user (only used in standalone mode)
  config.demo_user_handle = ENV['BREAK_ESCAPE_DEMO_USER'] || 'demo_player'
end
```

## Authorization Integration

BreakEscape uses Pundit policies by default. It expects:

### Game Access
- **Owner**: Users can only access their own games
- **Admin/Account Manager**: Can access all games

### Mission Visibility
- **All Users**: Can see published missions
- **Admin/Account Manager**: Can see all missions (including unpublished)

### Custom Policies

To customize authorization, create policy overrides in Hacktivity:

```ruby
# app/policies/break_escape/game_policy.rb (in Hacktivity)
module BreakEscape
  class GamePolicy < ::BreakEscape::GamePolicy
    def show?
      # Custom logic here
      super || custom_access_check?
    end
  end
end
```

## Database Tables

BreakEscape adds 3 tables to your database:

1. **break_escape_missions** - Metadata for scenarios
   - `name`, `display_name`, `description`, `published`, `difficulty_level`

2. **break_escape_games** - Player game instances
   - `player` (polymorphic: User), `mission_id`, `scenario_data` (JSONB), `player_state` (JSONB)

3. **break_escape_demo_users** - Optional (standalone mode only)
   - Only created if migrations run, can be safely ignored in mounted mode

## API Endpoints

Once mounted, these endpoints are available:

- **Mission List**: `GET /break_escape/missions`
- **Play Mission**: `GET /break_escape/missions/:id`
- **Game View**: `GET /break_escape/games/:id`
- **Scenario Data**: `GET /break_escape/games/:id/scenario`
- **NPC Scripts**: `GET /break_escape/games/:id/ink?npc=:npc_id`
- **Bootstrap**: `GET /break_escape/games/:id/bootstrap`
- **State Sync**: `PUT /break_escape/games/:id/sync_state`
- **Unlock**: `POST /break_escape/games/:id/unlock`
- **Inventory**: `POST /break_escape/games/:id/inventory`

## Asset Serving

Static game assets are located in `public/break_escape/`:
- JavaScript: `public/break_escape/js/`
- CSS: `public/break_escape/css/`
- Images: `public/break_escape/assets/`
- CyberChef workstation: `public/break_escape/assets/cyberchef/`

BreakEscape serves these through a lightweight controller (`StaticFilesController`). This is **acceptable for development (puma)** but requires special configuration for production (nginx + Passenger).

## Production Deployment (Proxmox / nginx + Passenger)

### Asset Serving Configuration — CRITICAL FOR PERFORMANCE

BreakEscape's static assets are served through a Rails controller, which is **fine for development (puma)** but **not suitable for production** without proper nginx configuration. Each static asset request (CSS, JS, images) ties up a Ruby process, limiting scalability.

#### Option 1: nginx Direct Serving (Recommended)

Configure nginx to serve BreakEscape assets directly, bypassing Rails entirely:

```nginx
# In your nginx server block (usually in /etc/nginx/sites-available/hacktivity)

# Serve BreakEscape static assets directly via nginx
location ~ ^/break_escape/(css|js|assets|stylesheets)/ {
  # Point to the actual BreakEscape gem directory
  # Adjust path based on where the gem is installed
  alias /path/to/BreakEscape/public/break_escape/;
  
  # Cache versioned assets aggressively (1 year)
  expires 1y;
  add_header Cache-Control "public, immutable";
  add_header X-Content-Type-Options "nosniff";
  
  # Enable gzip compression for text assets
  gzip on;
  gzip_types text/css application/javascript image/svg+xml;
  gzip_min_length 1024;
  
  # Suppress access logs (frequent, not important)
  access_log off;
  
  # Don't pass to Passenger
  break;
}

# Serve CyberChef HTML file with shorter cache
location ~ ^/break_escape/.*\.html$ {
  alias /path/to/BreakEscape/public/break_escape/;
  expires 1h;
  add_header Cache-Control "public";
  access_log off;
  break;
}

# All other /break_escape/* routes go to Passenger
location /break_escape/ {
  passenger_pass http://passenger_app;
  passenger_set_header X-Real-IP $remote_addr;
  passenger_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
  passenger_set_header X-Forwarded-Proto $scheme;
  passenger_set_header Host $host;
}
```

**Finding the BreakEscape gem path:**
```bash
# In Hacktivity directory
bundle show break_escape
# Output: /path/to/BreakEscape
```

After updating nginx config:
```bash
sudo nginx -t           # Test syntax
sudo systemctl reload nginx
```

**Benefits**:
- Assets served at line-rate (no Ruby process overhead)
- Browser caching via ETags and Cache-Control headers
- Automatic gzip compression
- Scales to thousands of concurrent users
- Reduces Passenger memory footprint

#### Option 2: Rails Controller Serving (Development/Small Scale)

If nginx configuration isn't available, the Rails controller approach works but has limitations:
- One Ruby process per asset request
- No aggressive caching
- Higher latency
- Lower concurrent user capacity

The `StaticFilesController` in BreakEscape handles this, but you must monitor:
```bash
# Watch Passenger process count/memory
passenger-status
```

If you see many idle processes or memory creep, switch to nginx direct serving.

### Pre-deployment Checklist

- [ ] **Asset path verified**: Confirm `public/break_escape/` exists and contains CSS, JS, assets directories
- [ ] **nginx configured** (if using production): Test syntax with `nginx -t`
- [ ] **CSP configured**: BreakEscape sources added to Hacktivity's CSP initializer
- [ ] **Gemfile locked**: Run `bundle install` and commit Gemfile.lock
- [ ] **Migrations applied**: `rails break_escape:install:migrations && rails db:migrate`
- [ ] **Ink scenarios compiled** (optional, improves startup): See Performance section below
- [ ] **TTS cache present**: Verify `tts_cache/` directory has pre-generated MP3 files

### Pre-compilation and Caching

For optimal production performance:

```bash
# Pre-compile Ink scripts during deployment (reduces first-request latency)
cd BreakEscape
bundle exec rake break_escape:compile_ink_scenarios
cd ..

# Verify migrations are applied
rails db:migrate:status | grep break_escape

# Restart application
touch tmp/restart.txt  # Passenger
# or
systemctl restart puma  # Puma
```

### Monitoring in Production

Set up alerts for:
- **Passenger process count**: If consistently high, assets may be tying up processes
- **Rails request latency**: Spike in latency → potential asset bottleneck
- **Database connection pool**: Monitor for exhaustion

Check logs for asset-serving errors:
```bash
tail -f log/production.log | grep "break_escape"
```

---

## Troubleshooting

### 404 errors on /break_escape/

**Solution**: Ensure engine is mounted in `config/routes.rb`

```ruby
mount BreakEscape::Engine => "/break_escape"
```

### Authentication errors

**Solution**: Verify `current_user` method works in your ApplicationController

```ruby
# In Hacktivity's ApplicationController
def current_user
  # Should return User instance or nil
end
```

### Asset 404s (CSS/JS not loading)

**Solution**: Check multiple things depending on your setup.

**Step 1: Verify files exist in the gem**
```bash
# Find the gem location
gem_path=$(bundle show break_escape)
ls $gem_path/public/break_escape/js/
ls $gem_path/public/break_escape/css/
ls $gem_path/public/break_escape/assets/
```

**Step 2: If using nginx direct serving (production)**
- Verify the `alias` path in nginx config points to the correct gem location
- Test: `curl -I https://your-site.com/break_escape/css/main.css` should return 200
- Check nginx error log: `sudo tail -f /var/log/nginx/error.log`
- Verify nginx syntax: `sudo nginx -t`

**Step 3: If using Rails controller serving (development)**
- Verify routes are mounted: `rails routes | grep break_escape`
- Check controller is accessible: `curl -I http://localhost:3000/break_escape/css/main.css` should return 200
- Check Rails logs for routing errors

### Ink compilation errors

**Solution**: Verify `bin/inklecate` executable exists and is executable

```bash
chmod +x scenarios/inklecate
# Or ensure inklecate is in PATH
```

### CSRF token errors on API calls

**Solution**: Ensure your layout includes CSRF meta tags

```erb
<!-- In application.html.erb -->
<%= csrf_meta_tags %>
```

### Database migration issues

**Solution**: Check PostgreSQL is running and migrations ran successfully

```bash
rails db:migrate:status | grep break_escape
# Should show all migrations as "up"
```

### Game screen is blank / Phaser never starts

**Symptom**: Browser console shows `Refused to load the script 'https://cdn.jsdelivr.net/...'`
or `Refused to execute inline script`.

**Solution**: Hacktivity's CSP is blocking BreakEscape's scripts. Follow the **Content
Security Policy (CSP) Configuration** section above and add the required sources.
The most common causes:

- `cdn.jsdelivr.net`, `unpkg.com`, or `ajax.googleapis.com` missing from `script-src`
  → Phaser, EasyStar.js, Tippy.js, and the WebFont Loader all fail silently
- `content_security_policy_nonce_directives` does not include `style-src`
  → inline `<style nonce="...">` blocks on `games/new` and `missions/index` are blocked
- Nonce generator not configured → every `<script nonce="...">` tag in BreakEscape
  views renders with an empty nonce and is refused

Open the browser DevTools → Console. Each CSP violation names the blocked URL or
`"inline script"` / `"inline style"` and the directive that rejected it — use that
to pinpoint which source or directive is missing.

### Game fonts missing (Press Start 2P / VT323 render as fallback)

**Symptom**: Pixel/retro fonts don't appear; text uses a generic sans-serif.

**Solution**: Add Google Fonts to the CSP:

```ruby
policy.style_src *policy.style_src, "https://fonts.googleapis.com"
policy.font_src  *policy.font_src,  "https://fonts.gstatic.com", :data
```

### CyberChef workstation iframe is blank

**Symptom**: Clicking the Crypto Workstation opens the panel but it stays empty.

**Solution**: Add frame and worker sources:

```ruby
policy.frame_src  *policy.frame_src,  :self
policy.worker_src *policy.worker_src, :self, "blob:"
```

`blob:` is required for CyberChef's Tesseract OCR and Forge prime web workers.

## TTS Voice Cache

BreakEscape pre-generates NPC dialogue audio using the Gemini TTS API and
commits the resulting MP3 files to the engine repository.  This means
**no Gemini API key or quota is needed at runtime** — audio is served
straight from disk.

### Cache Location

The cache lives at `tts_cache/` inside the engine repository root:

```
BreakEscape/
  tts_cache/
    m01_first_contact/    ← per-scenario subdirectory
      <md5hash>.mp3       ← one file per unique dialogue line
    ceo_exfil/
      ...
```

The `TtsService` constant is:

```ruby
CACHE_DIR = BreakEscape::Engine.root.join("tts_cache")
```

`Engine.root` always resolves to the engine gem directory, so the cache path
is identical in both standalone mode and when the engine is mounted into
Hacktivity via `path:` in the Gemfile.

### Serving Audio

Audio is served through the authenticated `POST /games/:id/tts` controller
action, which validates that the requested text matches the NPC's actual Ink
dialogue before returning the cached MP3.  Static-file fallback is not used —
all TTS requests go through the controller so authentication and text
validation cannot be bypassed.

### Pre-generating New Audio

When scenario dialogue changes or a new scenario is added, regenerate the
cache with the batch rake task:

```bash
# From the BreakEscape engine directory
bundle exec rake app:break_escape:tts:batch_generate[scenario_name]
# e.g.
bundle exec rake app:break_escape:tts:batch_generate[m01_first_contact]
```

Set `GEMINI_API_KEY` before running.  The batch processor:
- skips lines already cached (cache-hit fast path)
- skips phone NPCs (`npcType: "phone"`) — these use client-side text chat
- applies exponential back-off on quota errors

Commit the resulting `tts_cache/<scenario>/` files to git so that Hacktivity
deployments pick them up automatically.

### Provenance Sidecars

Each MP3 generated since October 2026 has a small `<md5hash>.json` sidecar beside
it recording the exact text, voice name, style, language, scenario and time
(`TtsService#write_sidecar`). The service also backfills a sidecar when it serves
an older file that has none, and the batch processor does the same on a cache
hit. Sidecars are never served (the controller only sends the `.mp3`), and the
`cache_stats` / batch size counts only glob `*.mp3`. Commit them with the MP3s
(`git add -f`, since `tts_cache/` is in `.gitignore`): they are tiny, and they let
the pruner judge a file on its exact text.

### Pruning Stale Cache Files

When dialogue is rewritten or a voice is recast, the old audio stays on disk
under a key nothing requests any more. The prune task lists those files. It is
a dry run unless you ask otherwise:

```bash
# From the BreakEscape engine directory
bin/rails app:break_escape:tts:prune_cache                  # dry run, all scenarios
bin/rails app:break_escape:tts:prune_cache[sis02_energy]    # dry run, one scenario
APPLY=1  bin/rails app:break_escape:tts:prune_cache[sis02_energy]  # move orphans to tmp/tts_pruned/<date>/
DELETE=1 bin/rails app:break_escape:tts:prune_cache[sis02_energy]  # delete them permanently
UNKNOWN=quota_test APPLY=1 bin/rails app:break_escape:tts:prune_cache   # a cache dir that matches no scenario

# or the wrapper
scripts/tts_prune_cache.sh sis02_energy --apply
```

How it decides: for each scenario it renders `scenario.json.erb` (as the batch
processor does) and collects every voice config (NPC `voice`, the narrator,
object `ttsVoice`) and every line the client can send to `/tts`:

- the ink source, with every branch of inline alternatives and conditionals
  expanded (`{&a|b}`, `{cond: a|b}`), glued lines joined, choice output, and
  printed variables filled with their known values (ink `VAR` defaults, scenario
  `globalVariables`, the client's `player_name()` fallback);
- the compiled ink's stored fragments (what the server's text validation reads);
- a runtime walk of each compiled ink with inkjs
  (`scripts/ink_runtime_check/voicelines.mjs`, needs node), for lines composed at
  runtime;
- every string in the scenario: barks, timed messages, fixed-text voice objects.

Each line is also tried with its speaker prefix stripped, as person-chat,
phone voice messages (`voice:`) and barks do, and crossed with every voice in the
scenario, so the expected set is a superset. A cache file whose key is in none of
it is an orphan. A file with a sidecar is judged on its exact text: if the
`/tts` endpoint would still accept that text in a voice the scenario still uses,
it is kept. Cache directories that match no scenario, and legacy flat files in
the cache root, are listed separately and only touched when named in `UNKNOWN`
(`(flat)` for the flat files). Moving to `tmp/tts_pruned/<date>/` (with a
`manifest.json`) is the default action, because audio generated since the last
commit cannot be got back from git; move the files back to restore them.

---

---

## Performance Considerations

### Asset Serving (Critical)
See **Production Deployment** section above. nginx direct serving is **strongly recommended** for production (Proxmox).

### JIT Ink Compilation
- First NPC interaction compiles `.ink` → `.json` (~300ms)
- Subsequent interactions use cached JSON (~10ms)
- Compiled files persist across restarts

**Production optimization**:
```bash
# Pre-compile all Ink files during deployment to warm the cache
rake break_escape:compile_ink_scenarios
```
This moves the 300ms cost from first user interaction to deployment time.

### Scenario Generation
- ERB templates render on game creation (~50ms)
- Scenario data cached in `games.scenario_data` JSONB
- No re-rendering during gameplay

### State Sync
- Periodic sync every 30 seconds (configurable)
- Uses Rails cache for temporary state
- Database writes only on unlock/inventory changes

### TTS Audio Serving
- All audio pre-cached in `tts_cache/` directory
- Served via authenticated controller (prevents bypass)
- No API calls to Gemini at runtime

## Content Security Policy (CSP) Configuration

BreakEscape loads external libraries and uses inline scripts with nonces.
When mounting the engine into Hacktivity you **must** extend the host CSP
to allow the sources below, otherwise scripts, fonts, and the CyberChef
iframe will be blocked.

Add or extend a `content_security_policy` initializer in Hacktivity:

```ruby
# config/initializers/content_security_policy.rb  (in Hacktivity)
Rails.application.configure do
  config.content_security_policy do |policy|
    # --- BreakEscape external script sources ---
    policy.script_src *policy.script_src,
      "https://cdn.jsdelivr.net",    # Phaser 3, EasyStar.js
      "https://unpkg.com"             # Tippy.js, Popper.js (mission selector)

    # --- BreakEscape Web Workers ---
    # CyberChef iframe uses blob-based workers (Tesseract OCR, Forge prime)
    policy.worker_src *policy.worker_src, :self, "blob:"

    # --- Nonce directives ---
    # Ensure nonces are generated for scripts so that BreakEscape's
    # inline <script nonce="..."> tags work.
  end

  # Generate a fresh nonce per request for script-src
  config.content_security_policy_nonce_generator = ->(request) { SecureRandom.base64(16) }
  config.content_security_policy_nonce_directives = %w[script-src]
end
```

> **Note:** Google Fonts (`fonts.googleapis.com`, `fonts.gstatic.com`) are already loaded
> via `<link>` tags in BreakEscape views and are covered by Hacktivity's existing
> `:https` directives in `style-src` and `font-src` — no additional CSP entries needed.
>
> The `*policy.script_src` spread syntax preserves whatever Hacktivity already has
> in that directive (e.g. `'self'`, `'nonce-...'`) and appends only the new sources.

### Sources required for BreakEscape

| Source | Directive | Used by |
|--------|-----------|---------|
| `cdn.jsdelivr.net` | `script-src` | Phaser 3.60, EasyStar.js 0.4.4 (game client) |
| `unpkg.com` | `script-src` | Tippy.js 6, Popper.js 2 (mission selector tooltips) |
| `'self'` | `worker-src` | CyberChef iframe (same-origin) |
| `blob:` | `worker-src` | CyberChef's Tesseract OCR and Forge prime workers |

## Security Notes

1. **CSRF Protection**: All POST/PUT endpoints require valid CSRF tokens
2. **Authorization**: Pundit policies enforce access control
3. **XSS Prevention**: All inline scripts and styles use CSP nonces; `eval()` is not used; inline event handlers (`onclick`, `onerror`) are not used — see CSP section above for required host configuration
4. **SQL Injection**: All queries use parameterized statements
5. **Session Security**: Sessions tied to user authentication
6. **VM Console Access**: Console access is blocked until the player reaches the terminal in-game. The `vm_panel` endpoint enforces that the room containing the VM launcher is unlocked in the player's game state before enabling console access. Admins and account managers bypass this check. This prevents players from skipping game narrative and directly accessing VM consoles.

## Monitoring

### Key Metrics to Track

- Game session duration
- Mission completion rates
- Unlock attempt failures (may indicate difficulty issues)
- Ink compilation times (should be ~300ms first time)
- State sync success rate

### Logs to Monitor

```ruby
# Game creation
"[BreakEscape] Game created: ID=123, Mission=ceo_exfil"

# Ink compilation
"[BreakEscape] Compiling helper1_greeting.ink..."
"[BreakEscape] Compiled helper1_greeting.ink (45.2 KB)"

# Unlock validation
"[BreakEscape] Unlock validated: door=office, method=password"
```

## Updating BreakEscape

```bash
cd ../BreakEscape
git pull origin main

cd ../Hacktivity
bundle install
rails break_escape:install:migrations  # Install new migrations
rails db:migrate
rails restart
```

## Support

For issues specific to BreakEscape engine:
- Check `README.md` in BreakEscape repository
- Review implementation plan in `planning_notes/`
- Check game client logs in browser console

For Hacktivity integration issues:
- Verify Devise authentication is working
- Check Pundit policies are configured
- Review Rails logs for errors

## Game shell links (`shell_links`)

A host that wraps missions in its own full-screen game shell (Hacktivity does this for
Game events: `GameShellController`) opens the mission in the same tab and tells the game
where its links go:

```ruby
# config/initializers/break_escape.rb
config.shell_links = lambda do |game|
  # nil keeps the engine's defaults (the success screen closes the tab or goes to /break_escape/missions)
  { menu_url: "...", return_url: "...", return_label: "Debrief", walkthrough_url: "..." }
end
```

- `menu_url`: the pause menu gains **Save and quit to menu**, which goes there (progress is
  already saved on the server).
- `return_url` and `return_label`: the success screen's main button goes there, with that
  label, instead of closing the tab.
- `walkthrough_url`: the pause menu gains **Walkthrough**, opening it in a new tab.

The values reach the page as `breakEscapeConfig.shellMenuUrl`, `shellReturnUrl`,
`shellReturnLabel` and `walkthroughUrl`. A hook that raises is logged and ignored.

## Who may play an existing game (`can_play_game`)

Every engine game route (the game page, the bootstrap scenario, `sync_state`, `unlock`,
`inventory`, rooms, objectives, flags, VM panels and the rest) authorises through
`BreakEscape::GamePolicy`. Its own rule is: the owner, an admin, or an account manager who
manages the player. A host that withdraws access to a mission after a game has started (an
unreleased mission whose playtest grant expired, or a mission moved back to not ready) narrows
that rule with:

```ruby
# config/initializers/break_escape.rb
config.can_play_game = lambda do |user, game|
  # true: carry on; anything falsy (false, nil): refuse
  open = ->(slot) { slot.available? || GameSlotPolicy.new(user, slot).preview_unreleased? }
  next open.call(game.game_slot) if game.game_slot

  # No slot: judge the game by its mission's slots
  slots = GameSlot.where(break_escape_mission_id: game.mission_id).includes(:event).to_a
  slots.empty? || slots.any?(&open)
end
```

A game with no slot is judged by its mission, never let through as it stands. The engine makes
slot-less games of slotted missions: **New session** creates one when the hook allows the old
game but `can_continue_in_slot` refuses (an event that has ended), and `games#create` or the
mission page make one for whoever `create_game?` lets in. Allowing every slot-less game would
leave such a game playable from a saved URL after the playtest grant that let it be made has
ended. In the example a slot-less game is allowed when its mission is on a released slot, on an
unreleased slot this user may preview, or on no slot at all (a mission the host never listed).

- It is asked by `GamePolicy#show?`, which nearly every predicate calls, and by
  `GamePolicy#new_session?` (owner only). It runs only after the engine's own rule has passed,
  so it can narrow access but never widen it, and it never sees a signed-out user.
- It decides for admins and managing account managers too: let them through in the lambda if
  they should keep access.
- A refusal is a Pundit refusal: an HTML request is redirected to the host's root with
  "You are not authorized", a JSON request gets 403.
- Routes that load the game the ordinary way ask it (through `show?`) before the stored game is
  upgraded to the current format, so a refused caller causes no write at all. **New session**
  is one of them: a refused player's game is not abandoned and no new game is created. When it
  allows and `can_continue_in_slot` refuses, the new game is created without the slot, as
  before (see above for how the example judges such a game later).
- Keep it cheap: a couple of indexed queries. It runs on every `sync_state` and doom tick, a few
  seconds apart per player, inside the game's row lock (`SELECT ... FOR UPDATE`), so a slow
  hook holds up that player's other writes. It is called at most once per request.
- What the hook can read on the game: `sync_state` and the doom tick load a narrow row without
  `scenario_data`. That row carries `id`, `player_type`, `player_id`, `mission_id`, `status`,
  `game_slot_id` (when the host has the column) and `player_state`, so `game.player`,
  `game.mission`, `game.game_slot` and `game.status` all work. A hook that reads another column
  there is asked again with a fully loaded copy of the game (an extra full-row query on every
  sync). That is logged as a warning once per process for each hook and column, so a hook that
  does it every sync does not flood the log. Since such a hook runs twice in one request, it
  must be free of side effects (no counters or cache writes).
- Some replies come before the hook is asked, so a refused caller can still tell a real game id
  from a missing one: a game id that does not exist is a 404 on every route, and an oversized
  body on `inventory`, `clone_card` and `npc_frustration` is refused (413) before the game is
  loaded. Under the host's alias route (`/hacktivities/:event_id/play/mission/:id`), a game
  outside the route's event is a 404 before the hook (`require_game_in_host_event`), so a refused
  caller can tell which event a game id belongs to (404 for the wrong event, the refusal for the
  right one). The event is compared by its leading digits as text: `7-break-escape` is event 7,
  `07` is a 404. The format refusal (409, a game stored by newer code) comes after the hook, so a
  refused caller gets the refusal. Beyond a game's existence and its event, none of these replies
  say anything about what is in the game.
- The character picker opened for a game (`/break_escape/configuration?game_id=`) ignores a
  game the player may not play.
- `nil` (the default) keeps the engine's own rule alone. A hook that returns `nil` (a bare
  `next`) refuses. A hook that raises refuses and is logged at error level: a hook that always
  raises locks every player out of every game, so watch for those lines.
