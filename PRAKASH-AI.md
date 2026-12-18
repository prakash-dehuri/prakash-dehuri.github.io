# PRAKASH AI

Pages hosts the static UI. By default, no model is contacted. Commands run locally against a fixed list. Speech recognition depends on the browser and may require a network connection. Select the language before pressing Start mic. Auto uses the browser locale for recognition and the script of the question for replies. Wake mode accepts a phrase such as “Hey Prakash, open projects” during an explicitly started session. The microphone stops after an accepted command, browser recognition end, tab hiding or panel close.

## Enabling general conversation

1. Obtain the owner's approval before enabling any billable usage. Use a dedicated Cloudflare Worker with the supplied wrangler.toml. Confirm the rate-limit namespace is unique in the account. Configure a provider usage cap and abuse protection. The limit is per client IP and does not constitute authentication or a spending cap.
2. Set MODEL in the Worker environment to an approved Workers AI chat model accepting messages and returning response text. Keep deployment credentials outside Git. No API token belongs in Vite variables. Disable request body logging.
3. Deploy the Worker separately from Pages. Test POST /chat from the approved site origin with JSON containing text, locale (en-IN, bn-IN or hi-IN) and history (an array of up to four question/answer pairs). Check follow-ups, unverified personal questions, rate limiting and failure responses. The local unit tests stub inference. They cannot establish factual accuracy.
4. After verifying the service, set the GitHub repository variable VITE_PRAKASH_ENDPOINT to the public HTTPS Worker URL ending in /chat and run the Pages workflow. Remove that variable and rebuild to return to local mode.

The Worker receives text and recent turns only. Conversations live in page memory. Model replies are rendered as plain text and never enter the command parser. Model output can be wrong. Verify personal claims against the portfolio.
