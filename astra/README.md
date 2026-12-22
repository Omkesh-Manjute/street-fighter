# Astra Arena IV

Open [the self-contained game](../public/astra.html) in Chrome. Download the raw file first when viewing on GitHub. The existing web app also serves it at /astra.html. The CPU mode runs offline. Landscape recommended on mobile.

Select the left fighter, the opponent and the stage using the three buttons under the title. Each fighter button cycles through the remaining roster. Win two rounds. A/D moves left/right, J chains a cross and jab, K delivers a quick front kick, U spins into a back kick, O launches a flying kick, L guards, I uses Astra at full energy or when the opponent has 25 HP or less. P pauses offline. Escape exits. Drag the round stick and use the six action buttons on touchscreens. Standard gamepads use the left stick or D-pad, bottom for punch, right for kick, left for guard, top for Astra, left and right shoulder buttons for back and jump kicks, and Start for offline pause.

| Fighter | Strength | Astra |
|---|---|---|
| Veer | Faster charge on hit | Solar Break |
| Nira | Faster footwork under player control | Ion Storm |
| Kaal | Extra punch damage | Void Crush |
| Zara | Extra kick damage | Phoenix Rise |

The four finishers share a captured strike animation with individual names and effects. Run, punch, jump kick and stance are retargeted capture samples. Front and spinning kicks, guard, movement overlays, fall and hit reactions are procedural.

## Friend rooms

Open /astra.html on both devices. Choose a display name and Play Friend, then Create room. Copy the private URL or use WhatsApp. The guest opens the URL, enters a name and taps Join duel. Manual codes still work. The host selects the arena and both fighters. The host is on the left. Return to the game immediately after sharing, and keep both windows active. Unused invites expire after four minutes. Press Rematch after a match. The opponent accepts or leaves. A new match resets the score and health in the current room. Older versions cannot join.

The invite code is in the URL fragment. Your display name stays in browser storage and is sent to your opponent. Share only with trusted friends. Direct WebRTC can expose network addresses to a peer. PeerJS provides public signaling, Google and Cloudflare provide STUN. The host simulates combat and checks inputs. Ping is a smoothed round trip measured in the game, including processing time. The quickest healthy route is preferred with a small bias toward direct links. Select Relay only before creating a link to skip direct WebRTC. A same-origin WSS relay at /api/duel is available for the hosted game. Standalone file mode only supports direct WebRTC.

Relay requires Vercel Fluid compute, Node and WebSocket upgrades. The server limits rooms to two sockets, restricts origin and packet rate and drops stale updates under backpressure. It uses in-memory pairings in one region. A reconnect can land on another instance. Room affinity is not guaranteed at scale. If direct and relay both fail, create a fresh room. No persistent player records, ranked play or matchmaking.

## Build

From this directory with Node 22 or later run npm ci then npm run build. The resulting ../public/astra.html includes all assets and dependencies. The four art/*.gz files are gzip-compressed GLB containers for the browser loader with WebP textures. See NOTICE.txt for asset provenance. Asset credits and library licenses are also embedded in the HTML.
