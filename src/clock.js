/**
 * TaskFlow — Live 3D-Inspired Analog & Digital Clock
 * -------------------------------------------------
 * Uses the user's local system clock and requestAnimationFrame
 * to animate the hour, minute, and second hands smoothly.
 */

export function initClock() {
  const ticksContainer = document.getElementById('clock-ticks');
  const numeralsContainer = document.getElementById('clock-numerals');
  const hourHand = document.getElementById('hour-hand');
  const minuteHand = document.getElementById('minute-hand');
  const secondHand = document.getElementById('second-hand');
  const secondArc = document.getElementById('clock-second-arc');
  const digitalTimeEl = document.getElementById('digital-time');
  const digitalPeriodEl = document.getElementById('digital-period');
  const currentDateEl = document.getElementById('current-date');
  const tiltStage = document.getElementById('clock-tilt-stage');
  const clockFace = document.getElementById('clock-face');

  if (!ticksContainer || !numeralsContainer || !hourHand || !minuteHand || !secondHand) {
    return;
  }

  // 1. Generate 60 minute/second tick marks around the dial
  for (let i = 0; i < 60; i++) {
    const tick = document.createElement('span');
    tick.className = i % 5 === 0 ? 'clock-tick is-hour' : 'clock-tick';
    tick.style.transform = `rotate(${i * 6}deg)`;
    ticksContainer.appendChild(tick);
  }

  // 2. Generate clock numerals positioned around a circle
  const numerals = [];
  for (let hour = 1; hour <= 12; hour++) {
    const el = document.createElement('span');
    const isCardinal = hour % 3 === 0;
    el.className = isCardinal ? 'clock-numeral is-cardinal' : 'clock-numeral';
    el.textContent = String(hour);
    numeralsContainer.appendChild(el);
    numerals.push({ el, hour });
  }

  // Position numerals dynamically so they stay aligned at every screen size
  function positionNumerals() {
    if (!clockFace) return;
    const size = clockFace.clientWidth;
    const radius = size * 0.355;
    const center = size / 2;

    numerals.forEach(({ el, hour }) => {
      const angleRad = ((hour * 30 - 90) * Math.PI) / 180;
      const x = center + Math.cos(angleRad) * radius;
      const y = center + Math.sin(angleRad) * radius;
      el.style.left = `${x}px`;
      el.style.top = `${y}px`;
    });
  }

  positionNumerals();
  window.addEventListener('resize', positionNumerals);

  // 3. Configure SVG outer ring circumference (radius = 185 in viewBox 390x390)
  const ringCircumference = 2 * Math.PI * 185;
  if (secondArc) {
    secondArc.style.strokeDasharray = `${ringCircumference}`;
    secondArc.style.strokeDashoffset = `${ringCircumference}`;
  }

  // Formatters for readable local date display
  const dateFormatter = new Intl.DateTimeFormat(undefined, {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  // Helper to pad single-digit numbers with a leading zero (e.g., 7 -> "07")
  const pad2 = (value) => String(value).padStart(2, '0');

  let lastDigitalSecond = -1;

  // 4. Update hands & digital readout continuously
  function updateClock() {
    const now = new Date();
    const ms = now.getMilliseconds();
    const seconds = now.getSeconds();
    const minutes = now.getMinutes();
    const hours24 = now.getHours();
    const hours12 = hours24 % 12;

    // Fractional angles create fluid analog hand movement
    const exactSeconds = seconds + ms / 1000;
    const exactMinutes = minutes + exactSeconds / 60;
    const exactHours = hours12 + exactMinutes / 60;

    const secondDeg = exactSeconds * 6;
    const minuteDeg = exactMinutes * 6;
    const hourDeg = exactHours * 30;

    hourHand.style.transform = `rotate(${hourDeg}deg)`;
    minuteHand.style.transform = `rotate(${minuteDeg}deg)`;
    secondHand.style.transform = `rotate(${secondDeg}deg)`;

    // Update glowing outer progress arc smoothly each frame
    if (secondArc) {
      const progress = exactSeconds / 60;
      const offset = ringCircumference * (1 - progress);
      secondArc.style.strokeDashoffset = `${offset}`;
    }

    // Update DOM text only once per second to keep rendering lightweight
    if (seconds !== lastDigitalSecond) {
      lastDigitalSecond = seconds;
      const period = hours24 >= 12 ? 'PM' : 'AM';
      const displayHour = hours24 % 12 || 12;

      if (digitalTimeEl) {
        digitalTimeEl.textContent = `${pad2(displayHour)}:${pad2(minutes)}:${pad2(seconds)}`;
      }
      if (digitalPeriodEl) {
        digitalPeriodEl.textContent = period;
      }
      if (currentDateEl) {
        currentDateEl.textContent = dateFormatter.format(now);
      }
    }

    requestAnimationFrame(updateClock);
  }

  requestAnimationFrame(updateClock);

  // 5. Subtle 3D tilt interaction on desktop hover (respects reduced motion)
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (tiltStage && !prefersReducedMotion) {
    tiltStage.addEventListener('pointermove', (event) => {
      if (event.pointerType !== 'mouse') return;
      const rect = tiltStage.getBoundingClientRect();
      const relX = (event.clientX - rect.left) / rect.width - 0.5;
      const relY = (event.clientY - rect.top) / rect.height - 0.5;
      tiltStage.style.transform = `rotateY(${relX * 10}deg) rotateX(${-relY * 10}deg)`;
    });

    tiltStage.addEventListener('pointerleave', () => {
      tiltStage.style.transform = 'rotateY(0deg) rotateX(0deg)';
    });
  }
}
