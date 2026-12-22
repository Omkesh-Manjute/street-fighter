# Astra Arena III

Open [the self-contained game](../public/astra.html) in Chrome. Download the raw file first when viewing on GitHub. The existing web app also serves it at /astra.html. The CPU mode runs offline. Landscape recommended on mobile.

Select the left fighter, the opponent and the stage using the three buttons under the title. Each fighter button cycles through the remaining roster. Win two rounds. A/D moves left/right, J chains a cross and jab, K launches a flying kick, L guards, I uses Astra at full energy or when the opponent has 25 HP or less. P pauses offline. Escape exits. Touch controls appear in battle.

| Fighter | Strength | Astra |
|---|---|---|
| Veer | Faster charge on hit | Solar Break |
| Nira | Faster footwork under player control | Ion Storm |
| Kaal | Extra punch damage | Void Crush |
| Zara | Extra kick damage | Phoenix Rise |

The four finishers share a captured strike animation with individual names and effects. Punch, kick and stance are retargeted capture samples. Guard, movement overlays, fall and hit reactions are procedural.

## Friend rooms

Open the same V3 file on both devices. Choose Play Friend, then Create room. The guest enters the code in Play Friend and presses Join. The host selects both fighters and the stage and controls the left fighter. Both tabs should stay active. Make a new room for another match. V2 codes are separate.

PeerJS uses public signaling and Google STUN. Connections are direct WebRTC and can expose network addresses to a peer. Use only trusted friends and private codes. Restrictive NAT or firewalls can block direct matches. There is no TURN relay, matchmaking, anti-cheat or persistent server. The host simulates combat at 120 Hz and sends snapshots. Guest latency depends on the connection.

## Build

From this directory with Node 22 or later run npm ci then npm run build. The resulting ../public/astra.html includes all assets and dependencies. The four art/*.gz files are gzip-compressed GLB containers for the browser loader with WebP textures. See NOTICE.txt for asset provenance. Asset credits and library licenses are also embedded in the HTML.
