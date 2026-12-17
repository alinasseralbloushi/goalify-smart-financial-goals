# Goalify – Smart Financial Goals

Goalify is an AI-powered financial goal management platform built for university students, young employees, and everyday savers turning meaningful purchases (cars, phones, laptops, travel, emergency funds, and more) into clear, achievable savings plans.

## Features

- **Financial Goals Management**
  - Create multiple financial goals with target amounts, current savings, categories, and weekly or monthly contribution plans.
  - Automatic calculation of remaining amounts, progress percentages, and estimated completion dates.
  - Edit goals, log savings deposits with notes, view full contribution history, and delete goals.
- **Savings Dashboard**
  - Live overview of total savings, total target, remaining balance, projected weekly/monthly savings, and overall progress ring.
  - Interactive progress bars per goal, category breakdown, next milestone highlight, and recent deposit activity.
  - Live Supabase connection status indicator.
- **AI Financial Assistant**
  - Generates personalized savings plans grounded in your actual goals, balances, and optional monthly income/expenses.
  - Recommends realistic weekly and monthly savings targets and shows how much faster you can reach each goal.
  - Interactive AI coach chat with persisted conversation history and goal-specific focus mode.
- **Supabase Persistence**
  - Backed by Supabase PostgreSQL (`goalify_goals`, `goalify_contributions`, `goalify_ai_messages`) with full input validation and error handling.
- **Responsive Fintech Design**
  - Designed for desktop, tablet, and mobile screens with a cobalt blue visual identity, smooth animations, and clean typography.

## Tech Stack

- **Frontend:** React, TypeScript, Vite, Tailwind CSS, Framer Motion, TanStack React Query, Wouter, Lucide Icons
- **Backend:** Express 5, TypeScript, Zod validation, Pino structured logging, OpenAPI 3.1 + Orval codegen
- **Database:** Supabase (`@supabase/supabase-js` + PostgreSQL)
- **AI:** OpenAI (`gpt-6.1-sol`) via Replit AI Integrations

## Project Structure

```text
artifacts/
  goalify/          # React + Vite frontend application
  api-server/       # Express 5 REST API server (Supabase + OpenAI)
lib/
  api-spec/         # OpenAPI 3.1 specification & Orval codegen config
  api-client-react/ # Generated React Query hooks & TypeScript types
  api-zod/          # Generated Zod request/response validation schemas
supabase/
  schema.sql        # Supabase PostgreSQL schema (tables, indexes, RLS policies)
```

## Environment Variables

Copy `.env.example` and configure the following environment variables (in Replit Secrets or your deployment environment — never commit real keys):

| Variable | Description |
| --- | --- |
| `SUPABASE_URL` | Your Supabase project URL (`https://<project-ref>.supabase.co`) |
| `SUPABASE_ANON_KEY` | Your Supabase publishable/anon API key (or `SUPABASE_SERVICE_ROLE_KEY` on server) |
| `AI_INTEGRATIONS_OPENAI_BASE_URL` | OpenAI-compatible base URL (auto-configured on Replit) |
| `AI_INTEGRATIONS_OPENAI_API_KEY` | OpenAI API key (auto-configured on Replit) |

## Database Setup (Supabase)

Run `supabase/schema.sql` in your Supabase SQL Editor (or via Supabase migrations) to create:
- `public.goalify_goals`
- `public.goalify_contributions`
- `public.goalify_ai_messages`

## Development Commands

```bash
# Install dependencies
pnpm install

# Regenerate API hooks and Zod schemas from OpenAPI spec
pnpm --filter @workspace/api-spec run codegen

# Typecheck the entire monorepo
pnpm run typecheck
```
