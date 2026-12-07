"use client";

import { useEffect, useRef, useState } from "react";
import Flower from "./Flower";

const DEFAULTS = { f: 25, s: 5, l: 15, sound: true, notify: false };
const LABEL = { focus: "Focus", short: "Short break", long: "Long break" };
const HINTS = {
  focus: "Press start and give one task your full attention.",
  short: "Stand up, stretch, look away from the screen.",
  long: "Four rounds done. Your flower is in full bloom, take a proper rest.",
};
const DEFAULT_NOTE = "A long break comes after every four focus rounds. Changes apply from the next session.";

// localStorage can be missing or blocked, so every read and write is guarded.
const store = {
  get(key, fallback) {
    try {
      const v = localStorage.getItem(key);
      return v == null ? fallback : JSON.parse(v);
    } catch {
      return fallback;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {}
  },
};

// Local date, so the daily count resets at your midnight.
const dayKey = () => {
  const d = new Date();
  return `fb-day-${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
};

const fmt = (secs) => {
  const s = Math.max(0, Math.ceil(secs));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};

// Build the chime as a small WAV file in the browser. Phones play an <audio> element
// more reliably than generated Web Audio, and iPhones don't mute it with the silent switch.
function makeChimeUrl() {
  const rate = 22050;
  const notes = [660, 880, 990];
  const gap = 0.22;
  const ring = 0.9;
  const length = Math.ceil((gap * (notes.length - 1) + ring) * rate);
  const samples = new Float32Array(length);
  notes.forEach((freq, n) => {
    const offset = Math.floor(n * gap * rate);
    for (let i = 0; i < ring * rate && offset + i < length; i++) {
      const t = i / rate;
      const env = Math.min(1, t / 0.02) * Math.exp(-t * 5);
      samples[offset + i] += 0.45 * env * Math.sin(2 * Math.PI * freq * t);
    }
  });
  const buffer = new ArrayBuffer(44 + length * 2);
  const view = new DataView(buffer);
  const write = (o, s) => [...s].forEach((c, i) => view.setUint8(o + i, c.charCodeAt(0)));
  write(0, "RIFF");
  view.setUint32(4, 36 + length * 2, true);
  write(8, "WAVEfmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  write(36, "data");
  view.setUint32(40, length * 2, true);
  for (let i = 0; i < length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(44 + i * 2, s * 0x7fff, true);
  }
  return URL.createObjectURL(new Blob([buffer], { type: "audio/wav" }));
}

export default function Timer() {
  const [cfg, setCfg] = useState(DEFAULTS);
  const [mode, setMode] = useState("focus");
  const [cycle, setCycle] = useState(0);
  const [running, setRunning] = useState(false);
  const [total, setTotal] = useState(DEFAULTS.f * 60);
  const [left, setLeft] = useState(DEFAULTS.f * 60);
  const [today, setToday] = useState(0);
  const [note, setNote] = useState(DEFAULT_NOTE);

  const endAt = useRef(0);
  const audio = useRef(null);

  const lenOf = (m, c = cfg) => (m === "focus" ? c.f : m === "short" ? c.s : c.l) * 60;

  // Register the service worker that phones need for notifications.
  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);

  // Load saved settings and today's count once, in the browser.
  useEffect(() => {
    const saved = { ...DEFAULTS, ...store.get("fb-cfg", {}) };
    setCfg(saved);
    setTotal(saved.f * 60);
    setLeft(saved.f * 60);
    setToday(store.get(dayKey(), 0));
  }, []);

  const getAudio = () => {
    if (!audio.current) {
      const el = new Audio(makeChimeUrl());
      el.preload = "auto";
      audio.current = el;
    }
    return audio.current;
  };

  // Phones only allow sound after a tap, so "unlock" the chime silently on Start, Skip or Test.
  const unlockAudio = () => {
    try {
      const el = getAudio();
      if (el.dataset.unlocked) return;
      el.muted = true;
      el.play()
        .then(() => {
          el.pause();
          el.currentTime = 0;
          el.muted = false;
          el.dataset.unlocked = "1";
        })
        .catch(() => {
          el.muted = false;
        });
    } catch {}
  };

  const playChime = () => {
    try {
      const el = getAudio();
      el.muted = false;
      el.currentTime = 0;
      return el.play().then(() => true).catch(() => false);
    } catch {
      return Promise.resolve(false);
    }
  };

  const chime = () => {
    if (cfg.sound) playChime();
  };

  const testChime = async () => {
    const ok = await playChime();
    if (!ok) setNote("Your browser blocked the sound. Tap Test again, and check your phone isn\u2019t on silent or Do Not Disturb.");
  };

  // Phones only show notifications through the service worker, so try that first,
  // then fall back to a plain notification on desktop browsers.
  const showNotification = async (msg) => {
    if (!("Notification" in window) || Notification.permission !== "granted") return false;
    const options = { body: msg, icon: "/icon-192.png", badge: "/icon-192.png", tag: "focusbloom" };
    try {
      if ("serviceWorker" in navigator) {
        const reg = await navigator.serviceWorker.getRegistration();
        if (reg) {
          await reg.showNotification("FocusBloom", options);
          return true;
        }
      }
    } catch {}
    try {
      new Notification("FocusBloom", options);
      return true;
    } catch {
      return false;
    }
  };

  const notify = (msg) => {
    if (cfg.notify) showNotification(msg);
  };

  // Move to the next session. Returns the new session length in seconds.
  const advance = (auto) => {
    let nextMode;
    let nextCycle = cycle;

    if (mode === "focus") {
      if (auto) {
        const n = store.get(dayKey(), 0) + 1;
        store.set(dayKey(), n);
        setToday(n);
      }
      nextCycle = cycle + 1;
      nextMode = nextCycle >= 4 ? "long" : "short";
      notify(nextMode === "long" ? "Four rounds done. Time for a long break." : "Round done. Take a short break.");
    } else {
      if (mode === "long") nextCycle = 0;
      nextMode = "focus";
      notify("Break over. Ready for the next round?");
    }

    const len = lenOf(nextMode);
    setMode(nextMode);
    setCycle(nextCycle);
    setTotal(len);
    setLeft(len);
    chime();
    return len;
  };

  // The clock: work from an end time, so it stays accurate if the tab is in the background.
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      const remaining = (endAt.current - Date.now()) / 1000;
      if (remaining <= 0) {
        const len = advance(true);
        endAt.current = Date.now() + len * 1000;
      } else {
        setLeft(remaining);
      }
    }, 250);
    return () => clearInterval(id);
    // advance reads mode, cycle and cfg, so restart the clock when they change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, mode, cycle, cfg]);

  // Countdown in the browser tab title.
  useEffect(() => {
    document.title = running ? `${fmt(left)} · ${LABEL[mode]}` : "FocusBloom";
  }, [running, left, mode]);

  const start = () => {
    unlockAudio();
    endAt.current = Date.now() + left * 1000;
    setRunning(true);
  };

  const pause = () => {
    setLeft(Math.max(0, (endAt.current - Date.now()) / 1000));
    setRunning(false);
  };

  const toggle = () => (running ? pause() : start());

  const reset = () => {
    setRunning(false);
    setCycle(0);
    setMode("focus");
    setTotal(lenOf("focus"));
    setLeft(lenOf("focus"));
  };

  const skip = () => {
    unlockAudio();
    const len = advance(false);
    if (running) endAt.current = Date.now() + len * 1000;
  };

  // Space bar starts and pauses, except while typing in a field.
  useEffect(() => {
    const onKey = (e) => {
      if (e.code === "Space" && !/INPUT|BUTTON/.test(e.target.tagName)) {
        e.preventDefault();
        toggle();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  });

  const updateCfg = (patch) => {
    const next = { ...cfg, ...patch };
    setCfg(next);
    store.set("fb-cfg", next);
    if (!running && left === total) {
      const len = lenOf(mode, next);
      setTotal(len);
      setLeft(len);
    }
  };

  const onNotify = async (checked) => {
    if (!checked) {
      setNote(DEFAULT_NOTE);
      return updateCfg({ notify: false });
    }

    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    const standalone = window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;

    if (!("Notification" in window)) {
      setNote(
        isIOS && !standalone
          ? "On iPhone and iPad, notifications only work from the Home Screen app: tap Share, then Add to Home Screen, open FocusBloom from there and turn this on again."
          : "This browser doesn’t support notifications, so FocusBloom will use the chime and the tab title instead."
      );
      return;
    }

    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setNote("Notifications are blocked for this site. Allow them in your browser’s site settings (and for the browser in your device’s notification settings), then try again.");
        return;
      }
      updateCfg({ notify: true });
      const shown = await showNotification("Notifications are on. You’ll get one when each session ends.");
      setNote(
        shown
          ? "Notifications are on. They appear while FocusBloom is open; a locked phone may pause the timer until you come back."
          : "Notifications are allowed, but this browser didn’t show one. The chime and the tab title will still work."
      );
    } catch {
      setNote("Notifications aren’t available here, so FocusBloom will use the chime and the tab title instead.");
    }
  };

  const progress = total ? 1 - left / total : 0;
  const dotsOn = mode === "long" ? 4 : cycle;
  const buttonText = running ? "Pause" : left < total ? "Resume" : "Start";

  return (
    <main>
      <section className="top">
        <div className="wrap">
          <div className="head">
            <h1>FocusBloom</h1>
            <div className="today">
              Rounds today: <b>{today}</b>
            </div>
          </div>

          <div className="stage">
            <div className="fig">
              <Flower mode={mode} cycle={cycle} progress={progress} />
            </div>

            <div className="panel">
              <span className={`mode${mode === "focus" ? "" : " brk"}`}>{LABEL[mode]}</span>
              <div className="time" role="timer">
                {fmt(left)}
              </div>
              <p className="hint">{HINTS[mode]}</p>
              <div className="ctrl">
                <button className="btn main" onClick={toggle}>
                  {buttonText}
                </button>
                <button className="btn" onClick={reset}>
                  Reset
                </button>
                <button className="btn" onClick={skip}>
                  Skip
                </button>
              </div>
              <div className="dots" aria-label="Rounds in this cycle">
                Cycle
                {[0, 1, 2, 3].map((i) => (
                  <span key={i} className={`dot${i < dotsOn ? " on" : ""}`} />
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="set">
        <div className="wrap">
          <h2>Settings</h2>
          <div className="grid">
            <NumberField id="fLen" label="Focus (minutes)" value={cfg.f} min={1} max={90} onCommit={(v) => updateCfg({ f: v })} />
            <NumberField id="sLen" label="Short break (minutes)" value={cfg.s} min={1} max={30} onCommit={(v) => updateCfg({ s: v })} />
            <NumberField id="lLen" label="Long break (minutes)" value={cfg.l} min={1} max={60} onCommit={(v) => updateCfg({ l: v })} />
            <div className="card">
              <label className="sw">
                <input type="checkbox" checked={cfg.sound} onChange={(e) => updateCfg({ sound: e.target.checked })} />
                Chime when a session ends
                <button type="button" className="testBtn" onClick={testChime}>
                  Test
                </button>
              </label>
              <label className="sw">
                <input type="checkbox" checked={cfg.notify} onChange={(e) => onNotify(e.target.checked)} />
                Browser notification
              </label>
            </div>
          </div>
          <p className="note">{note}</p>
        </div>
      </section>
    </main>
  );
}

// A minutes field that works on phones: free typing (saved when you leave the field
// or press Enter) plus - and + buttons, since mobile keyboards have no arrows.
function NumberField({ id, label, value, min, max, onCommit }) {
  const [draft, setDraft] = useState(String(value));

  useEffect(() => setDraft(String(value)), [value]);

  const commit = (raw) => {
    const n = parseInt(raw, 10);
    const v = Number.isNaN(n) ? value : Math.min(max, Math.max(min, n));
    setDraft(String(v));
    if (v !== value) onCommit(v);
  };

  const step = (d) => commit(String((parseInt(draft, 10) || value) + d));

  return (
    <div className="card">
      <label htmlFor={id}>{label}</label>
      <div className="stepper">
        <button type="button" className="stepBtn" aria-label={`Decrease ${label}`} onClick={() => step(-1)} disabled={value <= min}>
          &minus;
        </button>
        <input
          className="num"
          id={id}
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          value={draft}
          onChange={(e) => setDraft(e.target.value.replace(/[^0-9]/g, "").slice(0, 2))}
          onBlur={(e) => commit(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
        />
        <button type="button" className="stepBtn" aria-label={`Increase ${label}`} onClick={() => step(1)} disabled={value >= max}>
          +
        </button>
      </div>
    </div>
  );
}
