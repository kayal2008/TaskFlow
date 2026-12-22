# TaskFlow — Productivity & Task Management Website

TaskFlow is a modern productivity and task management web app built with **HTML5, CSS3, Vanilla JavaScript (ES6), Vite, and LocalStorage**. It features a dark navy and purple glassmorphism theme centered around a real-time analog clock and a full-featured task dashboard.

## Features

- **Landing Page & Live Analog Clock**
  - Prominent circular analog clock with smoothly sweeping hour, minute, and second hands plus a glowing outer progress arc.
  - Real-time local digital time and full current date readout.
  - Subtle interactive 3D tilt on desktop hover and full responsiveness on tablet/mobile.
- **Progress Overview & Statistics Dashboard**
  - Animated circular progress ring and horizontal gradient progress bar.
  - Live statistics cards: Total Tasks, Completed, Remaining, and Progress Percentage.
  - Dynamic motivational messages tailored to your completion percentage.
- **Complete Task Management**
  - Add tasks with **High / Medium / Low** priority levels, inline validation, character counter, and success feedback.
  - Edit task titles and priorities in a clean modal dialog.
  - Delete tasks with smooth exit animation and mark tasks complete/active.
  - Live search with clear button and **All / Active / Completed** filter tabs with live counters.
- **Data Persistence**
  - Tasks automatically save to and load from browser `LocalStorage` across refreshes.

## Project Structure

```text
TaskFlow-3D/
├── index.html       # Semantic HTML structure
├── package.json     # Vite scripts & dev dependency
├── README.md        # Project guide
└── src/
    ├── style.css    # Dark navy/purple theme, analog clock & responsive layout
    ├── clock.js     # Real-time analog & digital clock module
    └── main.js      # Task CRUD, progress ring/bar, LocalStorage & UI logic
```

## Getting Started

1. Install dependencies:
   ```bash
   npm install
   ```
   *(On Windows PowerShell if script execution is restricted, use `npm.cmd install`.)*

2. Start the development server:
   ```bash
   npm run dev
   ```

3. Build for production:
   ```bash
   npm run build
   ```
