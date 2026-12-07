# FocusBloom

A Pomodoro focus timer where a flower blooms as you work.

**Job to be done:** when I sit down to work on something important, I want to stay focused for a set time and take proper breaks, so I can get more done without burning out.

## Features

- 25-minute focus rounds, 5-minute breaks, and a 15-minute long break after four rounds
- A flower that grows a pair of petals for each finished round, fully bloomed at the long break
- Start/Pause (or the space bar), Reset and Skip
- A chime and an optional browser notification when each session ends
- The countdown shown in the browser tab title
- Today's completed rounds, saved in the browser
- Adjustable focus and break lengths

## Run it on your computer

You need Node.js 18.18 or later (the LTS version from nodejs.org is fine).

```bash
npm install
npm run dev
```

Then open http://localhost:3000.

## Put it on GitHub

1. Create a new empty repository on GitHub called `focusbloom` (no README, no .gitignore).
2. In this folder, run:

```bash
git init
git add .
git commit -m "First version of FocusBloom"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/focusbloom.git
git push -u origin main
```

## Deploy on Vercel

1. Sign in at vercel.com with GitHub.
2. Choose **Add New → Project**, pick the `focusbloom` repository and click **Deploy**. Vercel detects Next.js on its own.
3. Every push to `main` deploys a new version automatically.

## Project structure

```
app/layout.js        page shell, fonts and metadata
app/page.js          home page, renders the timer
app/globals.css      all styles, light and dark
components/Timer.js  timer logic, controls and settings
components/Flower.js the blooming flower drawing
```

## Ideas for the next version

- Name the task for each round
- A weekly history of completed rounds
- Install as an app on your phone (PWA)
