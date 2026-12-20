# Valorant Vantage Coach

# THE COACH — COMPLETE PRODUCT SPECIFICATION

Act as a senior SaaS product designer, senior full-stack engineer, UX/UI specialist, database architect and AI engineer.

Your task is to design and build a professional, production-oriented web application called **THE COACH**.

**Product tagline:** Your Personal Valorant Performance Coach.

This must be a functional product, not a static landing page, visual prototype or dashboard filled with fake statistics.

All features must have real interactions, persistent data, proper validation, loading states, error handling and clear feedback.

---

# 1. PRODUCT VISION

THE COACH is an AI-powered Valorant performance coaching platform.

Its purpose is to help players understand their performance, identify weaknesses, improve their decision-making and develop consistent training routines.

The platform should behave like a professional esports performance analysis tool.

It must have two distinct intelligence systems:

- **AI ANALYST:** studies player statistics, match history and gameplay reviews.
- **AI COACH:** converts the analyst's findings into personalized training plans and actionable recommendations.

The target audience is Valorant players who want structured improvement, from beginner to competitive ranked players.

The platform should be designed as a public multi-user application, with isolated accounts and private player data.

Language: Brazilian Portuguese (pt-BR), with architecture ready for future translations.

# 2. BRAND IDENTITY AND DESIGN

Brand name: THE COACH.

Tagline: Your Personal Valorant Performance Coach.

Design direction: premium esports technology, sophisticated, futuristic and minimal.

Visual identity:
- Background: deep black (#090811).
- Main panels: dark charcoal.
- Primary accent: electric purple (#9565FF).
- Secondary accent: violet gradients.
- Text: white and muted gray.
- Success and warning colors must be used consistently.

Design characteristics:
- Professional esports analytics aesthetic.
- Elegant typography.
- Subtle glow effects.
- Controlled gradients.
- Fine borders.
- Carefully designed charts.
- Smooth transitions.
- Premium cards.
- Consistent spacing.
- Strong visual hierarchy.

Avoid:
- Generic AI-generated dashboard layouts.
- Excessive neon.
- Excessive rounded cards.
- Emoji-based navigation.
- Oversized empty sections.
- Fake rankings and fictional statistics.
- Unnecessary animations.

Use Lucide icons and a consistent design system.

The application must be responsive and work on desktop, tablet and mobile.

# 3. TECHNOLOGY STACK

Build a full-stack web application.

Preferred architecture:

Frontend:
- React.
- TypeScript.
- Tailwind CSS.
- Reusable component architecture.
- Recharts for analytics and charts.

Backend:
- Supabase.
- PostgreSQL database.
- Supabase Authentication.
- Supabase Storage.
- Supabase Edge Functions.

AI:
- A real LLM integration through a secure server-side function.
- Keep provider credentials in server-side secrets.
- Never expose API keys in frontend code.
- Use structured JSON responses for analysis.

Use real database persistence. Do not rely on localStorage as the primary database.

# 4. AUTHENTICATION AND ONBOARDING

Create a professional authentication experience.

Features:
- Account registration.
- Login.
- Logout.
- Password recovery.
- Protected routes.
- Persistent user sessions.

After registration, show an onboarding process.

Ask the player for:

1. Riot ID (Name#TAG).
2. Region.
3. Current rank, if known.
4. Main agent.
5. Preferred role.
6. Main improvement goal.
7. Approximate competitive experience.

Supported roles:
- Duelist.
- Initiator.
- Controller.
- Sentinel.

Store this information in the database.

Allow users to edit their profiles later.

Never request Riot passwords, authentication codes or session cookies.

Riot ID is an unverified identifier until an authorized account-linking process is implemented.

# 5. MAIN APPLICATION NAVIGATION

Build a professional sidebar with:

1. Dashboard.
2. Performance.
3. Match History.
4. AI Analyst.
5. AI Coach.
6. Training Plans.
7. VOD Review.
8. Profile and Settings.

Every navigation item must work.

Create separate routes and reusable layout components.

# 6. DASHBOARD

The dashboard must provide a clear overview of the player's progress.

Include:

- Current rank.
- Total matches recorded.
- Win rate.
- Average K/D.
- Headshot percentage.
- Average ACS.
- Average ADR.
- Recent performance.
- Training progress.
- Latest AI recommendations.

Charts:
- K/D progression.
- Win rate progression.
- Headshot percentage progression.
- Performance over time.

Include selectable date ranges.

Show meaningful empty states when the account has no data.

Never invent player statistics.

# 7. VALORANT PLAYER DATABASE

Create a persistent player database.

Each authenticated player must have their own isolated records.

Store:

- Riot ID.
- Region.
- Current rank as reported by an authorized data source or entered by the user.
- Preferred agents.
- Preferred roles.
- Match history.
- Performance snapshots.
- Training sessions.
- AI analysis reports.

Create a structured database with appropriate relationships.

Suggested tables:

- profiles
- player_accounts
- matches
- performance_snapshots
- agent_statistics
- map_statistics
- training_plans
- training_sessions
- vod_reviews
- ai_reports

Include creation dates and update timestamps.

Configure Row Level Security so users cannot access other users' private records.

# 8. TRACKER.GG INTEGRATION

Create a Tracker.gg integration section.

Allow the player to enter or update their Riot ID.

Provide a button that opens the corresponding public Tracker.gg profile in another browser tab.

Support manually entering statistics observed in Tracker.gg.

Also implement CSV and JSON import options with:
- Column validation.
- File validation.
- Preview before import.
- Duplicate detection.
- Confirmation before saving.
- Error messages identifying invalid fields.

IMPORTANT:

Do not scrape Tracker.gg.
Do not use undocumented endpoints.
Do not pretend that the website provides an accessible Valorant API.

Keep data-source integrations modular.

Prepare an isolated integration layer for a future authorized Riot API integration using the required approval and Riot Sign On consent process.

Until that integration is approved, use manual entry and authorized imports.

# 9. MATCH HISTORY

Create a complete match management module.

Each match should support:

- Date.
- Map.
- Agent.
- Role.
- Game mode.
- Result.
- Kills.
- Deaths.
- Assists.
- K/D.
- Headshot percentage.
- ACS.
- ADR.
- Optional notes.

Features:
- Create a match.
- Edit a match.
- Delete a match.
- Filter by map.
- Filter by agent.
- Filter by result.
- Filter by date.
- Sort by performance.

Automatically calculate K/D from kills and deaths.

Handle zero deaths safely.

Use historical records to calculate averages and performance trends.

Never confuse match-level statistics with career-level statistics.

# 10. AI ANALYST — THE ANALYSIS ENGINE

This is one of the most important modules.

Create an AI ANALYST system that receives the player's actual saved statistics and produces detailed, contextual analysis.

It should evaluate:

**Mechanical performance**
- Headshot percentage.
- K/D.
- Kill consistency.
- ACS.
- ADR.

**Consistency**
- Performance between matches.
- Fluctuations.
- Recent improvement or decline.
- Performance by map.

**Agent performance**
- Performance by agent.
- Role-specific tendencies.
- Differences between preferred agents.

**Match performance**
- Wins and losses.
- Consistency across sessions.
- Patterns in the available match data.

The analyst should produce:

1. Performance summary.
2. Strongest areas.
3. Weakest areas.
4. Statistical trends.
5. Three improvement priorities.
6. Suggested next steps.

Every conclusion must be grounded in available data.

Explicitly distinguish between:
- Measured facts.
- Statistical observations.
- AI interpretations.
- Recommendations.

When there is insufficient data, explain the limitation instead of inventing a conclusion.

# 11. AI COACH — PERSONAL TRAINER

The AI COACH is a separate conversational assistant.

It must receive contextual information from the player's profile and AI Analyst reports.

It should understand:
- Player rank.
- Preferred agents.
- Main role.
- Statistical weaknesses.
- Recent match performance.
- Previous training sessions.
- Improvement objectives.

It should provide:

- Personalized training plans.
- Aim practice suggestions.
- Crosshair placement guidance.
- Movement fundamentals.
- Decision-making exercises.
- Agent-specific training.
- Match preparation.
- Post-match reflection.

The coach must adapt its recommendations to the player's previous progress.

Do not give generic advice when relevant player data is available.

The AI must never fabricate access to match information it has not received.

Use a real LLM through a secure backend integration.

If the AI service is not configured, show a clear configuration state instead of returning fake AI answers.

# 12. TRAINING SYSTEM

Create a training module with customizable plans.

A training plan should contain:

- Training objective.
- Exercises.
- Duration.
- Difficulty.
- Instructions.
- Completion tracking.
- Session notes.

Allow the player to:

- Start a training session.
- Complete individual exercises.
- Pause and resume.
- Finish a session.
- Review previous sessions.
- Compare progress over time.

Build a weekly training calendar.

The AI Coach should be able to suggest adjustments based on historical performance.

Avoid excessive practice recommendations.

# 13. VOD REVIEW

Create a dedicated gameplay review module.

Allow users to upload their own gameplay recordings.

Store files securely in Supabase Storage.

Include:

- Video preview.
- Match association.
- Personal notes.
- Timestamps.
- Review history.
- Analysis status.

Prepare the architecture for future AI-assisted video analysis.

Do not claim to recognize gameplay events automatically unless the video-processing pipeline has actually been implemented and tested.

Keep video processing separate from the main frontend.

# 14. DATABASE AND SECURITY

Implement a real backend.

Requirements:

- Supabase authentication.
- PostgreSQL persistence.
- Row Level Security.
- Private player records.
- Secure video storage.
- Server-side AI requests.
- Input validation.
- Error handling.
- Safe database queries.
- No exposed API secrets.

Create appropriate SQL migrations.

Test access restrictions using different user accounts.

Never allow one player to view another player's private records.

# 15. IMPORTANT RIOT COMPLIANCE

Design the product around retrospective performance coaching.

Do not implement:

- Cheats.
- Game-memory reading.
- Unauthorized game-process inspection.
- Opponent scouting.
- Real-time gameplay advantage overlays.
- Alternative MMR or ELO systems.

Do not claim official Riot affiliation.

Keep Riot integration disabled until the relevant developer approval and opt-in requirements are satisfied.

# 16. FUNCTIONALITY REQUIREMENTS

Every button must have a real action.

Every form must validate its input and save successfully.

Every chart must use actual database records.

Every navigation link must lead to a working page.

Every destructive action must request confirmation.

Every loading state must have a corresponding success or error state.

Implement:
- Loading indicators.
- Empty states.
- Error messages.
- Success notifications.
- Form validation.
- Responsive layouts.
- Accessible controls.

No dead buttons.

No fake API calls.

No simulated successful database operations.

No placeholder statistics presented as real user data.

# 17. TESTING AND QUALITY ASSURANCE

Before declaring the product complete, test:

1. Account registration.
2. Login and logout.
3. Onboarding.
4. Riot ID registration.
5. Database persistence.
6. Match creation.
7. Match editing.
8. Match deletion.
9. Dashboard calculations.
10. AI Analyst requests.
11. AI Coach interactions.
12. Training completion.
13. CSV import.
14. JSON import.
15. VOD upload.
16. User-data isolation.
17. Mobile navigation.

Fix errors discovered during testing.

Do not mark an integration as functional until it has actually been tested.

# 18. DEVELOPMENT STRATEGY

Build the application in controlled stages.

Stage 1:
- Design system.
- Authentication.
- Onboarding.
- Database architecture.
- Main navigation.
- Functional dashboard.

Stage 2:
- Player database.
- Riot ID registration.
- Match history.
- Statistics entry.
- CSV and JSON import.
- Performance charts.

Stage 3:
- AI Analyst.
- Real LLM integration.
- AI Coach.
- Personalized recommendations.

Stage 4:
- Training plans.
- Training history.
- VOD review.
- Secure video storage.

Stage 5:
- Security audit.
- Complete functional testing.
- Responsiveness.
- Performance optimization.
- Deployment preparation.

Do not try to build all complex integrations as fake placeholders.

Prioritize a working foundation before adding advanced features.

# 19. FIRST ACTION — PLAN MODE

IMPORTANT: Do not immediately generate the entire application.

First, analyze this specification and produce a detailed implementation plan.

Identify:
- Application architecture.
- Database schema.
- Authentication flow.
- Main components.
- Routes.
- Required integrations.
- Security requirements.
- Development stages.
- Potential technical limitations.

Ask only essential clarification questions.

Do not invent integrations or claim that external APIs are available without verifying them.

Once the implementation plan is ready and approved, begin building Stage 1.

The ultimate objective is to deliver a professional, secure and genuinely functional product:

# THE COACH
### Your Personal Valorant Performance Coach.

Build a real coaching platform, not just a beautiful interface.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/5d3f5d81-4acc-50c4-9944-668bfdacf8fc).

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
