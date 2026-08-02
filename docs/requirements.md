# Poodle Games v0.2 requirements

## Product scope

Poodle Games is a family-friendly, single-player 3D browser platform. It loads
independent game packs through a shared browser, rules, persistence, and server
contract. Poodle Farm remains the animal-care pack, while Poppy's Pizza is a
fast restaurant-management pack inspired by approachable stock, cook, serve,
collect, and upgrade loops.

## Platform requirements

- The game selector switches between `poodle-farm` and `pizza-shop` without
  mixing their state, UI, or tutorials.
- Each pack declares stable resource, action, system, theme, and player-facing
  metadata through the common game-pack contract.
- Shared engine code provides entity composition, direct point movement,
  semantic action intents, remote/local persistence selection, and game-scoped
  save versioning.
- Pack state contains plain JSON and never stores Babylon meshes, camera state,
  pointer state, or animation handles.
- Generic APIs expose registered game packs and route state/actions by game id.
  Existing `/api/farm/*` endpoints remain compatible in version 0.2.
- Adding a future pack may add optional systems, but its content identifiers
  must not be hard-coded into shared engine modules.

## Poodle Farm functional requirements

- A new farm starts with 140 coins, two feed portions, six ripe corn plants,
  and Poppy as a newborn Toy Poodle.
- A fresh farm presents a dismissible four-step First Day quest that starts
  with one large Feed Poppy action, then teaches harvesting, processing, and
  replanting. The guide never locks normal controls, points to corn without a
  yellow ground arc, and remembers completion on that browser.
- Tapping or clicking ripe corn harvests one cob into inventory and removes the
  plant from its plot.
- Planting costs 10 coins, fills up to three empty plots, and takes 30 seconds
  to mature. It is rejected when no plot is empty or fewer than 10 coins are
  available.
- Making feed removes one ripe corn plant directly and produces two puppy feed
  portions. A previously harvested cob is used only when no ripe plant remains.
- Feeding consumes one feed and adds three months to the selected poodle's age.
  Food reaches the bowl first, the poodle visibly eats, and then it celebrates
  with a two-leg stand and jumping dance. Every second meal produces one
  collectible poop pile.
- A poodle enters a sleeping state after 45 seconds without food and a silent,
  angry super-hungry state after 90 seconds. Feeding resets the hunger timer.
- Poodles younger than 12 months are puppies and cannot breed. Their 3D scale
  grows progressively with their age.
- The puppy market offers selectable Apricot, White, and Chocolate Poodle
  newborns for 120, 145, and 170 coins. Only one of each market breed can live
  on the farm at a time.
- Breeding requires two distinct adult poodles from different breeds, selected
  by dragging one onto the other. It consumes one feed and creates a random
  litter of one to three newborn hybrid puppies.
- Each hybrid independently inherits the first parent's color, the second
  parent's color, or a visible two-color coat. White and Chocolate parents can,
  for example, have white, chocolate, or brown-and-white babies.
- Collecting poop creates one manure and earns 5 coins. Applying the manure to
  an unfertilized growing corn plot reduces its remaining grow time to 35
  percent.
- A selected poodle can be sold once it is 12 months old, provided at least one
  poodle remains. Adult values range from 150 to 210 coins and exceed newborn
  prices so care and growth unlock another market breed.
- Unknown or malformed actions do not modify farm state.
- The farm log retains at most eight entries.
- When the JSON API is available, each browser session has an isolated remote
  farm. If the API endpoint is missing or unreachable, the browser switches to
  a versioned localStorage save scoped to that browser and site origin.
- The browser renders a fixed-angle, natural low-poly 3D farm with a textured,
  varied meadow and an animated farmer. Poodles have recognizable proportions,
  curly coat detail, and breed- or hybrid-specific colors; the starting
  black-and-silver poodle is inspired by the project reference photo.
- The farmhouse, puppy market, and feed mill use a cinematic storybook style
  with layered construction, natural materials, warm architectural lighting,
  and bounded decorative geometry suitable for mobile rendering.
- Tapping or clicking visible ground moves the farmer along a valid path to the
  nearest walkable position. Arrow and WASD keys provide equivalent movement.
- The farmer routes around buildings, fences, crop beds, water, and machines.
- Farmer navigation does not step backward toward its starting grid cell, and
  poodles maintain collision separation from the farmer.
- Every poodle alternates between wandering, sitting, sniffing, eating, and
  happy states. They may roam the yard but cannot enter the fenced garden.
- Tapping a poodle selects it for feeding. Dragging two poodles together
  requests breeding; a semantic farm-book control provides a keyboard
  alternative for eligible adults.
- The top-left message cards and the yellow feed-mill ring are not rendered.
- Planting visibly drops and grows a new crop. Processing visibly collects corn
  into the farmer's back basket, and feeding carries it to Poppy.
- Movement and camera position are presentation state and are not persisted in
  version 0.1.

## Poppy's Pizza functional requirements

- A new restaurant starts with 60 coins, three waiting guests, an empty pantry,
  an empty oven, and no hired chefs.
- A dismissible six-step Pizza School guide teaches collecting supplies,
  preparing, baking, serving, collecting register cash, and upgrading storage.
- Collecting supplies adds three matched sets of dough, tomato, and cheese.
  Storage upgrades increase the amount and maximum pantry capacity.
- Preparing consumes one of every ingredient and adds one uncooked pizza to the
  player's carry stack.
- Baking moves one prepared pizza into a timed oven slot. Oven upgrades add
  slots and reduce bake time; completed pizzas visibly move to the serving
  stack.
- Serving consumes one ready pizza and one waiting guest, then places the menu
  price in the register. The player must collect that cash before it is added to
  spendable coins.
- Guests replenish over time up to a four-person queue. There is no punishment
  or frightening feedback for waiting guests in the initial kid-friendly pack.
- Pantry, oven, and menu upgrades have three levels. Menu upgrades raise the
  value of each served pizza.
- Up to two chefs can be hired. A hired chef automatically prepares and bakes
  when ingredient sets and oven capacity are available.
- Tapping a station or its semantic HTML action walks the chef to that station
  before performing the action. Tapping visible floor and using arrow or WASD
  keys moves directly to a bounded destination without reversing first.
- The player visibly carries ingredient boxes or a short pizza stack. Guests,
  workers, the oven, supplies, preparation counter, service counter, register,
  dining area, and upgrade pad are visible in the fixed-angle 3D restaurant.
- The browser save uses `poodle-games.pizza-shop.save.v1` and never overwrites
  `poodle-farm.save.v1`.

## Quality requirements

- Support Node.js 24 and npm 11.
- Support the current and previous major versions of Chrome, Firefox, Safari,
  and Edge, including viewports from 320 CSS pixels wide.
- Provide keyboard, pointer, and touch access without disabling browser zoom.
- Meet WCAG 2.2 AA for core flows, subject to automated and manual verification.
- Keep the resource HUD and farm actions available as semantic HTML above the
  canvas, including when WebGL initialization fails.
- Target 30 frames per second on a representative mid-range mobile device and
  60 frames per second on desktop, using a maximum render pixel ratio of 1.5.
- Keep the primary production JavaScript chunk below 300 KB gzip for v0.1.
- Return JSON for all API success and failure responses.
- Keep secrets out of source, logs, generated patches, and workflow artifacts.
- Require review before merging machine-generated changes.

## Storage and identity

In server mode, version 0.1 uses a random, HTTP-only, same-site session cookie
and an in-memory store. Server state resets on restart. If the state endpoint is
absent or cannot be reached, the same build falls back for that page session to
a validated, versioned `poodle-farm.save.v1` localStorage record. Local state
persists across reloads and static-site deployments but is limited to one
browser and origin; clearing site data deletes it. Invalid local data is reset
instead of being applied. A real API error such as `503` remains visible and
does not silently replace the remote farm. Accounts, cloud synchronization, and
cross-device saves still require a durable backend and privacy review.
The separate `poodle-farm.first-day.v1` localStorage value records only whether
the optional First Day guide is active or complete; it contains no farm state
or personal information.

## Release acceptance

- `npm run check` passes.
- `npm run test:e2e` passes in Chromium.
- The GitHub Pages artifact uses relative asset paths and both game packs
  operate without an API through separate browser-save fallbacks.
- Desktop and mobile checks cover canvas startup, pointer and keyboard movement,
  dog garden exclusion, farm actions, and automated accessibility scanning.
- The container builds and `/api/health` passes a smoke check.
- Security-sensitive changes receive maintainer review.
- User-visible and operational changes are documented.
