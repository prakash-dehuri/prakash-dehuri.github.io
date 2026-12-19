# PRAKASH AI companion

Open PRAKASH AI to load the character. Wave, Sit, Stand, Smile and Portrait control the local rig. The button changes to Full body in portrait view. Lite mode and browsers without WebGL show a static illustration. Reduced motion shows poses without continuous animation. Closing the panel releases the model and stops audio.

## Assets and attribution

The original rigid joint model and procedural poses use the repository's ISC license. Regenerate the GLB with `node scripts/character.mjs`. The GLB uses named pivots and meshes from that script. Replacing it requires matching those names, proportions and axes or adapting companion.js. There is no general VRM retargeting.

RC5's shared src/lib/audio.ts supplied the PCM conversion and scheduling patterns. Its MIT notice ships at /assets/MYRAA-LICENSE.txt. The Android bridge, APK, character artwork and private logs are excluded. The browser uses Three.js, Web Audio and a WebSocket. No additional runtime packages are required.

## Voice service

Start mic uses the existing browser speech recognition path. Read aloud uses browser speech synthesis, which does not expose PCM to the playback analyser. Mouth amplitude follows Gemini Live playback only.

For Gemini Live, provision the separate Worker from wrangler.live.toml with Cloudflare Wrangler. Bind a restricted Gemini API key as a Worker secret using `npx wrangler secret put GEMINI_API_KEY --config wrangler.live.toml` and deploy using `npx wrangler deploy --config wrangler.live.toml`. Check the provider's model availability and billing limits before enabling public access. The Worker restricts browser origins and applies an IP quota. Origin checks do not authenticate callers. Use additional access controls if only specific people should be able to spend quota.

Set the GitHub Actions repository variable VITE_LIVE_ENDPOINT to the public HTTPS Worker URL ending in /live and rebuild Pages. Only this URL belongs in the frontend. Without it, public builds explain that Live is unavailable. Localhost uses /live for the test fixture. The separate text endpoint remains VITE_PRAKASH_ENDPOINT. It can optionally return a gesture field set to wave, sit, stand or smile alongside a valid reply. Free-form reply text never triggers navigation.

Start Gemini Live explicitly. Microphone audio goes directly to Google. Stop, closing the assistant, hiding the page and switching to text release capture. A dropped established connection retries once with a fresh session without replaying audio or conversation history.

## Verification

Run `npm run check` with PORTFOLIO_PREVIEW set to 1. The companion test supplies an oscillator instead of a physical microphone and simulates token and WebSocket responses. It exercises real browser audio capture processing, scheduling, metering, interruption, recovery and cleanup. Worker tests use mocked provider responses.

After configuring the service, confirm that a real session transcribes English, Bengali and Hindi where supported. Check audible output, speaking over a reply, Stop, and the browser microphone indicator. Never attach tokens, recordings or transcripts to public test reports.
