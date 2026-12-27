# Astra Arena VI

Open [the self-contained game](../public/astra.html) in Chrome. Download the raw file first when viewing on GitHub. The existing web app also serves it at /astra.html. The CPU mode runs offline. Landscape recommended on mobile.

Select the left fighter, the opponent and the stage using the three buttons under the title. Each fighter button cycles through the remaining roster. Win two rounds. A/D moves left/right, J chains a cross and jab, K delivers a roundhouse, U spins into a back kick, O launches a flying kick, L guards, I or triangle lunges from distance and throws a body shot up close. The button turns gold for Astra at full energy or when the opponent has 25 HP or less. P pauses offline. H evades with a short invulnerable window and a 1.1 second cooldown. Hold toward your opponent and punch to lunge, hold away and kick to spin, down and kick to sweep, or hold away and punch for a body shot. Chain two punches at close range for an elbow. Jump kicks clear sweeps. Escape asks before leaving online. Drag the stick up (W) to jump. Kick during takeoff for a flying kick. Back and guard dodges. Touch has four action buttons. Open the question mark on the title screen for an icon guide. Standard gamepads use the left stick or D-pad, bottom for punch, right for kick, left for guard, top for Astra, left and right shoulder buttons for back and jump kicks, left trigger for evade and Start for offline pause.

Music starts on first interaction. Use the speaker to adjust music and effects separately. Both levels are saved on this device. The music loops under the fight and quiets on pause. Online matches keep running when you open the audio controls.

Cycle the arena button through Aurora Fjord, Eclipse Forge, Blossom Pass, Storm Harbor, Amber Fort, Jade Falls, Sunset Court, Neon District and Moonfall Temple. Rematches advance to the next arena.

| Fighter | Strength | Astra |
|---|---|---|
| Veer | Faster charge on hit | Solar Break |
| Nira | Faster footwork under player control | Ion Storm |
| Kaal | Extra punch damage | Void Crush |
| Zara | Extra kick damage | Phoenix Rise |
| Remy | Uppercut | Iron Tempest |
| Vesper | Low sweep | Nightfall |
| Vanguard | Lunging strike | Shockwave |
| Paladin | Spinning back kick | Sunder |

The new fighters have signature CPU tactics. Astra finishers share a captured strike with individual effects. Boxing stance, roundhouse, spin, body shot, elbow, hit and fall use retargeted Mixamo animation.

## Practice and match stats

Choose your two fighters and arena, then Practice. The timer is disabled and Astra is charged. Tap Still to cycle through Guard and Spar. The centre hint shows touch and keyboard commands. Connect with the suggested move to advance, or tap the hint to skip it. Reset with ↻ or R. Knockouts reset the practice pair without affecting tournament progress.

After a match the scorecard counts your unblocked hits, longest chain and successful blocks across all rounds. The host sends each player's totals at match end. A rematch starts new totals.

## Tournament

Choose your fighter and Tournament. Face all seven rivals in succession and win two rounds per fight. Retry a loss at the same stage. Your next opponent is saved in this browser after victory until you win the final. Friend matches remain separate.

## Friend rooms

Open /astra.html on both devices. Choose a display name and Play Friend, then Create room. Copy the private URL or use WhatsApp. The guest opens the URL, enters a name and taps Join duel. Manual codes still work. The host selects the arena and both fighters. The host is on the left. Return to the game immediately after sharing, and keep both windows active. Unused invites expire after four minutes. Press Rematch after a match. The opponent accepts or leaves. A new match resets the score and health in the current room. Either player can request a rematch. If game updates stop for about two seconds, the game waits for reconnection. Keep both pages open. Retry now forces a fresh relay connection using the same tab’s seat key. Closing or refreshing a tab loses its player session. Choose Leave duel to exit manually if the other player cannot reconnect. Older versions cannot join.

The invite code is in the URL fragment. Your display name stays in browser storage and is sent to your opponent. Share only with trusted friends. Direct WebRTC can expose network addresses to a peer. PeerJS provides public signaling, Google and Cloudflare provide STUN. The host simulates combat and checks inputs. Ping is a smoothed round trip measured in the game, including processing time. The quickest healthy route is preferred with a small bias toward direct links. Select Relay only before creating a link to skip direct WebRTC. A same-origin WSS relay at /api/duel is available for the hosted game. Standalone file mode only supports direct WebRTC.

Relay requires Vercel Fluid compute, Node and WebSocket upgrades. The server limits rooms to two sockets, restricts origin and packet rate and drops stale updates under backpressure. It uses in-memory pairings in one region. A reconnect can land on another instance. Room affinity is not guaranteed at scale. If direct and relay both fail, create a fresh room. No persistent player records, ranked play or matchmaking.

## Build

From this directory with Node 22 or later run npm ci then npm run build. The resulting ../public/astra.html includes all assets and dependencies. Keep the committed HTML in place when building. It supplies the embedded Mixamo section for rebuilds. The four art/*.gz files are gzip-compressed GLB containers for the browser loader with WebP textures. See NOTICE.txt for asset provenance. Asset credits and library licenses are also embedded in the HTML.

## Relay and browser tests

Run `node --test *.test.mjs` in astra to check active seat replacement and isolation.

With Chrome installed, run the following from astra. The optional Playwright dependency is only used by this test. Substitute a deployment URL you control for the example.

```sh
npm install --no-save --package-lock=false playwright
node rematch.cjs https://example.com/astra.html --local
```

The local flag serves the built HTML in two browser contexts and uses the deployment's relay. Omit it to test the deployed page. The test plays three full matches with normal controls, interrupts guest connectivity for over 15 seconds, reconnects the host socket, alternates rematch requests and checks the health, scores, arena rotation and exit flow. It checks the WhatsApp URL without sending a message.
