# MasteryFlow

A minimalist Spaced Repetition System (SRS) for university students.

## Features
- **Smart Scheduling**: Logic based on Lecture Date (T) + spaced intervals (fibonacci-like).
- **Dynamic Adjustments**: Marking "Hard" injects a recovery session.
- **Excel Import**: Easily upload course schedules.
- **Notion-like Aesthetics**: Clean, distraction-free UI.

## Getting Started

1. `npm install`
2. `npm run dev`

## Core Logic
See `src/logic/scheduler.ts` for the interval algorithms.
