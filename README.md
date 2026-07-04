# CompanyIntel AI

AI-powered company research app with a ChatGPT-style interface. Users can enter either a company name or a website URL. The backend resolves the official website when needed, crawls important pages, enriches results through Serper.dev, sends the collected context to OpenRouter, generates a professional PDF report, and can send the PDF to Discord.

## Core Features

- Company name input, for example `Microsoft`, `Tesla`, `Stripe`
- Website URL input, for example `https://stripe.com`
- Official website detection with Serper.dev
- Website crawler for home, about, products, services, solutions, contact, and pricing pages
- Duplicate page filtering and login/irrelevant page skipping
- OpenRouter model selection with support for any model ID
- AI-generated company summary, products/services, pain points, and competitors
- Competitor suggestions with company name and website
- One-click PDF download
- Optional Discord Bot upload with applicant name and email
- No authentication, no user accounts, no permanent database required

## Setup

Install Node.js 18 or newer, then run:

```bash
npm install
npm start
```

Open:

```text
http://localhost:3000
```

Do not open `index.html` directly. The backend must run because it stores `.env` values, calls Serper/OpenRouter, crawls websites, generates PDFs, and uploads to Discord.

## Environment Variables

Create `.env` from `.env.example`, or save these from the app settings screens:

```env
PORT=3000
APP_BASE_URL=http://localhost:3000
OPENROUTER_API_KEY=
SERPER_API_KEY=
OPENROUTER_MODEL=nvidia/nemotron-3-ultra-550b-a55b:free
DISCORD_BOT_TOKEN=
DISCORD_CHANNEL_ID=
APPLICANT_NAME=
APPLICANT_EMAIL=
```

Configuration saved from the frontend is written to the project root `.env` file by `POST /api/config`. API keys are never exposed back to the frontend.

## API Routes

- `POST /api/research` - full research workflow
- `POST /api/generate-pdf` - generate PDF from supplied report data
- `POST /api/send-discord` - upload a generated PDF to Discord
- `POST /api/send-discord/test` - verify Discord credentials
- `POST /api/config` - save API and Discord configuration to `.env`

## Research Workflow

1. User enters a company name or website URL.
2. If a company name is provided, Serper.dev identifies the official website.
3. The crawler visits important same-domain pages and extracts meaningful text.
4. Serper.dev gathers supporting public information and competitor candidates.
5. OpenRouter generates structured JSON.
6. The app displays results in the chat interface.
7. jsPDF generates a downloadable PDF.
8. If enabled, Discord receives applicant details, company details, and the PDF attachment.

## Requirement Checklist

- Source Code: included
- README.md: included
- Setup Instructions: included
- Environment Variable Documentation: included
- Company Name Input: supported
- Website URL Input: supported
- Official Website Detection: implemented with Serper.dev
- Website Crawling Implementation: implemented in `backend/services/crawlerService.js`
- Search Integration: implemented with Serper.dev
- AI Company Research: implemented with OpenRouter
- AI Model Selection: supports any OpenRouter model ID from API Settings
- Competitor Analysis: generated through Serper evidence and OpenRouter analysis
- PDF Generation: implemented with jsPDF
- Discord Integration: implemented with bot token, channel ID, applicant name, applicant email, and PDF upload
- No Auth/User Accounts: implemented
- No Permanent Database: implemented; only `.env` config and generated PDF files are written
- Deployment URL: must be created from your deployment account

## Deployment

Deploy as a single Node/Express project on a platform that supports server-side Node.js, such as Render, Railway, Fly.io, Vercel serverless functions, or a VPS. Static-only hosts such as basic Netlify static hosting cannot run the crawler, PDF generator, or secure API-key backend without server functions.

### Render Deployment

This repository includes `render.yaml`.

1. Push the project to GitHub.
2. In Render, create a new Blueprint from the repository.
3. Add required environment variables in Render.
4. Deploy.
5. Set `APP_BASE_URL` to the deployed public URL.

After deployment, submit the generated Render URL as the public deployment URL.
