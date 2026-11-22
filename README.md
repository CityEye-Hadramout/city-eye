# City Eye

Build a professional Arabic-first, RTL, responsive web application called "عين المدينة | City Eye".

The platform helps citizens report urban infrastructure problems before they become worse using a collaborative Multi-Agent AI system.

Create a modern, premium smart-city design using dark navy, teal, emerald green, and white. Use Cairo Arabic typography, elegant icons, subtle animations, and a clean responsive layout.

Slogan: نرصد اليوم، لنحمي مدينتنا غدًا.

Create the following pages:

Landing page with an impressive smart-city hero section.

Citizen report submission with image upload, description, category, and location.

Interactive map displaying reported issues.

Report tracking page.

Admin dashboard with statistics, priority levels, and report management.

AI Agents dashboard showing the workflow and collaboration between four agents:

Vision and Analysis Agent.

Verification Agent.

Decision and Planning Agent.

Monitoring Agent.

Support road damage, water leaks, garbage accumulation, streetlight failures, flooding, and damaged traffic signs.

Prepare a modular architecture for future integration with a real multimodal AI API and Supabase database. Do not fabricate AI analysis results or claim that AI agents are operational before integration.

Make navigation functional and ensure compatibility with desktop and mobile devices.

Use free and open-source libraries. Do not activate paid services.

Make the design unique, polished, and suitable for a university AI Engineering project.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/220d7e3e-6c45-4caf-a0eb-4e29704d866e).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```


## Background AI analysis (scheduled processor)

Reports are saved instantly and analysed in the background. If the citizen closes the page, a free
GitHub Actions schedule (`.github/workflows/process-ai-queue.yml`, every 15 minutes) finishes waiting
reports and recovers stuck ones. Setup (one time):

1. In the app's secrets, `AI_QUEUE_SECRET` holds a random value.
2. In GitHub → repository → Settings → Secrets and variables → Actions, add:
   - `AI_QUEUE_SECRET` — the same value.
   - `CITY_EYE_URL` — the app address, e.g. the published `https://….lovable.app` URL (no trailing slash).
3. Run the workflow once from the Actions tab ("Process AI queue" → Run workflow) to confirm.

Stuck-job rule: if no agent has started for 15 minutes, the report goes back to the queue (up to 3
attempts), then it is marked failed and an administrator can press "إعادة التحليل".
