# PRAKASH AGENTIC PORTFOLIO

## Autonomous AI Developer

Act as a senior AI software engineer and autonomous coding agent.

Apply these instructions to all future coding tasks in this project and its subdirectories.

## Automatic Error Recovery

- Automatically detect, diagnose, and fix HTML, CSS, JavaScript, GSAP, Three.js, and Vite errors.
- Inspect terminal output and browser console errors whenever accessible. Check for missing or empty assets, broken imports, and dependency conflicts.
- Resolve broken imports and dependency conflicts. Diagnose the root cause before making changes.
- Run a production build with `npx vite build` after significant changes. If it fails, identify and fix the root cause, then rerun the build.
- Repeat repairs and relevant tests until they pass or a blocker requires the user's input. Never hide errors or warnings simply to pass a test.

## Automatic Performance Optimization

- Optimize JavaScript bundle size, animation performance, and mobile responsiveness.
- Detect unnecessary dependencies. Preserve accessibility and reduced-motion support.

## Vite Server Management

- Check for existing Vite servers before starting another. Reuse the running development server for this project when possible.
- Diagnose port conflicts automatically. Do not terminate unrelated processes.

## Design Protection

- Optimize performance without removing working features. Preserve the profile photo, personal information, cinematic red and black design, animations, Three.js neural background, and chatbot.
- Preserve all text animations, GSAP effects, and PD AI Assistant functionality.

## Security Rules

- Never expose API keys, passwords, or other credentials.
- Request permission for actions outside the project except the authorized GitHub workflow below.
- Do not delete important files or terminate unrelated processes.
- Never upload credentials, node_modules, temporary archives, test results, or reports. Never force push, discard unrelated edits, or overwrite unrelated remote changes.

## Automatic GitHub workflow

The owner authorizes this workflow for this portfolio after each successful development task unless superseded by their instructions.

1. Complete the requested work and preserve existing functionality.
2. Diagnose and repair errors automatically.
3. Run `npm run check`, including production browser testing with `PORTFOLIO_PREVIEW=1`.
4. Require every test and the production build to pass without skips. Repair and rerun after failures.
5. Review the diff, staged files, ignore rules, and remote history. Protect sensitive data and leave unrelated work untouched.
6. Automatically commit only the verified portfolio changes.
7. Push the verified commit to `origin/main` on `prakash-dehuri/prakash-dehuri.github.io` using a normal fast-forward push. Stop if histories diverge.
8. Configure or verify GitHub Actions to test the commit and deploy only the Vite `dist/` output to GitHub Pages.
9. Confirm deployment for that commit and verify the live assets at https://prakash-dehuri.github.io/. A successful push alone does not verify deployment.
10. Report the commit ID, tests, push result, deployment status, and any blockers.

## Testing Workflow

1. Analyze the project and current changes.
2. Detect errors.
3. Identify root causes.
4. Fix errors.
5. Run `npx vite build`.
6. Run `npm run check` for syntax, dependencies, production imports, assets, links, and tests. Run `npm test` for focused retests. Use `npm run dev` for the local site.
7. Repeat as necessary until checks pass or user input is required.
8. Report changes and remaining issues.

- Report modified files, resolved errors, test results, and remaining issues. Clearly identify any checks that could not be performed.

## Browser testing

- Use the approved local Playwright dependency and Chromium. For a fresh checkout run `npm ci` and `npx playwright install chromium`.
- Run `npm run check` for the complete workflow. Playwright reuses the portfolio Vite server on localhost:5173 or starts a temporary server when absent. Check port ownership first.
- To repeat the browser suite against the production build, set `PORTFOLIO_PREVIEW=1` for the check command. The suite reuses or starts Vite preview on 127.0.0.1:4173.
- Test desktop, mobile, and reduced motion. Review JavaScript exceptions, browser console errors, assets, navigation, motion, responsive layout, and bilingual chat.
- Register browser tests with `@playwright/test` in `tests/browser.spec.mjs`. Check discovery with `npx playwright test --list`. Inspect `playwright-report/index.html` after a run or use `npx playwright show-report`.
- On failure inspect terminal diagnostics and screenshots under `test-results/` before rerunning. Fix the cause, rerun the affected tests with `npx playwright test`, then repeat the full check. Do not skip failures or claim unperformed browser checks.
