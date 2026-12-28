(() => {
  "use strict";

  const STORAGE_KEY = "pulse-drum-machine-v1";
  const TRACKS = ["kick", "snare", "clap", "hat"];
  const KEYS = { a: "kick", s: "snare", d: "clap", f: "hat" };
  const defaults = {
    kick: [0, 4, 8, 12],
    snare: [4, 12],
    clap: [],
    hat: [2, 6, 10, 14]
  };
  const grid = document.querySelector("#sequencer");
  const rows = new Map();
  const pattern = Object.fromEntries(TRACKS.map(track => [track, Array(16).fill(false)]));
  let audioContext;
  let masterGain;
  let scheduler;
  const playheadTimers = new Set();
  let nextStep = 0;
  let nextStepTime = 0;
  let isPlaying = false;
  let isStarting = false;
  let noiseBuffer;

  const tempoInput = document.querySelector("#tempo");
  const swingInput = document.querySelector("#swing");
  const volumeInput = document.querySelector("#volume");
  const errorMessage = document.querySelector("#error-message");

  function makeGrid() {
    for (const track of TRACKS) {
      const row = grid.querySelector(`[data-track="${track}"]`);
      rows.set(track, row);
      for (let step = 0; step < 16; step += 1) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "step";
        button.dataset.track = track;
        button.dataset.step = String(step);
        button.setAttribute("aria-pressed", "false");
        button.setAttribute("aria-label", `${trackName(track)}, step ${step + 1}, off`);
        button.addEventListener("click", () => toggleStep(track, step));
        row.append(button);
      }
    }
  }

  function trackName(track) {
    return ({ kick: "Kick", snare: "Snare", clap: "Clap", hat: "Hi-hat" })[track];
  }

  function setStep(track, step, active) {
    pattern[track][step] = active;
    const button = rows.get(track).children[step];
    button.setAttribute("aria-pressed", String(active));
    button.setAttribute("aria-label", `${trackName(track)}, step ${step + 1}, ${active ? "on" : "off"}`);
  }

  function renderPattern() {
    for (const track of TRACKS) {
      for (let step = 0; step < 16; step += 1) setStep(track, step, pattern[track][step]);
    }
  }

  function toggleStep(track, step) {
    const active = !pattern[track][step];
    setStep(track, step, active);
    if (active) playSound(track, audioContext ? audioContext.currentTime : 0);
    savePattern();
  }

  function loadPattern() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      if (saved && saved.version === 1 && saved.pattern) {
        for (const track of TRACKS) {
          if (Array.isArray(saved.pattern[track]) && saved.pattern[track].length === 16) {
            pattern[track] = saved.pattern[track].map(Boolean);
          }
        }
        if (Number.isInteger(saved.tempo)) tempoInput.value = String(clamp(saved.tempo, 60, 180));
        if (Number.isInteger(saved.swing)) swingInput.value = String(clamp(saved.swing, 0, 60));
        if (Number.isInteger(saved.volume)) volumeInput.value = String(clamp(saved.volume, 0, 100));
      } else {
        for (const [track, steps] of Object.entries(defaults)) steps.forEach(step => { pattern[track][step] = true; });
      }
    } catch (error) {
      for (const [track, steps] of Object.entries(defaults)) steps.forEach(step => { pattern[track][step] = true; });
      showError("Your saved pattern could not be read. A fresh beat is ready.");
    }
    renderPattern();
    updateControlLabels();
  }

  function savePattern() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        version: 1,
        pattern,
        tempo: Number(tempoInput.value),
        swing: Number(swingInput.value),
        volume: Number(volumeInput.value)
      }));
      const status = document.querySelector("#save-state");
      status.textContent = "Pattern saves automatically";
    } catch (error) {
      const status = document.querySelector("#save-state");
      status.textContent = "Pattern couldn't be saved";
    }
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function updateControlLabels() {
    document.querySelector("#swing-value").value = `${swingInput.value}%`;
    document.querySelector("#swing-value").textContent = `${swingInput.value}%`;
    document.querySelector("#volume-value").value = `${volumeInput.value}%`;
    document.querySelector("#volume-value").textContent = `${volumeInput.value}%`;
  }

  function showError(message) {
    errorMessage.textContent = message;
    errorMessage.hidden = false;
  }

  function initAudio() {
    if (audioContext) return true;
    const AudioContextConstructor = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextConstructor) {
      showError("This browser does not support Web Audio. Try a recent version of Chrome, Firefox, or Safari.");
      return false;
    }
    try {
      audioContext = new AudioContextConstructor();
      masterGain = audioContext.createGain();
      masterGain.gain.value = Number(volumeInput.value) / 100;
      masterGain.connect(audioContext.destination);
      const buffer = audioContext.createBuffer(1, audioContext.sampleRate, audioContext.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
      noiseBuffer = buffer;
      return true;
    } catch (error) {
      audioContext = null;
      showError("Audio couldn't start. Check your browser's audio settings and try again.");
      return false;
    }
  }

  function envelope(gain, time, peak, duration) {
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(peak, time + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);
    gain.gain.setValueAtTime(0.0001, time + duration + 0.01);
  }

  function playSound(track, time) {
    if (!initAudio()) return;
    const ctx = audioContext;
    const gain = ctx.createGain();
    gain.connect(masterGain);

    if (track === "kick") {
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.setValueAtTime(150, time);
      osc.frequency.exponentialRampToValueAtTime(42, time + 0.16);
      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.exponentialRampToValueAtTime(0.95, time + 0.005);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.32);
      osc.connect(gain);
      osc.start(time);
      osc.stop(time + 0.34);
      return;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = track === "hat" ? "highpass" : "bandpass";
    filter.frequency.value = track === "hat" ? 7400 : track === "clap" ? 1500 : 2100;
    filter.Q.value = track === "hat" ? 0.7 : 0.65;
    noise.connect(filter);
    filter.connect(gain);

    const duration = track === "hat" ? 0.065 : track === "clap" ? 0.18 : 0.2;
    const peak = track === "hat" ? 0.25 : track === "clap" ? 0.38 : 0.44;
    envelope(gain, time, peak, duration);
    noise.start(time);
    noise.stop(time + duration + 0.02);

    if (track === "snare") {
      const body = ctx.createOscillator();
      const bodyGain = ctx.createGain();
      body.type = "triangle";
      body.frequency.setValueAtTime(185, time);
      bodyGain.gain.setValueAtTime(0.0001, time);
      bodyGain.gain.exponentialRampToValueAtTime(0.2, time + 0.004);
      bodyGain.gain.exponentialRampToValueAtTime(0.0001, time + 0.11);
      body.connect(bodyGain);
      bodyGain.connect(masterGain);
      body.start(time);
      body.stop(time + 0.13);
    }
  }

  function stepDuration(step) {
    const quarter = 60 / clamp(Number(tempoInput.value) || 112, 60, 180);
    const sixteenth = quarter / 4;
    const swing = Number(swingInput.value) / 100;
    return sixteenth * (step % 2 === 0 ? 1 + swing * 0.5 : 1 - swing * 0.5);
  }

  function scheduleStep(step, time) {
    for (const track of TRACKS) {
      if (pattern[track][step]) playSound(track, time);
    }
    const delay = Math.max(0, (time - audioContext.currentTime) * 1000);
    let timer;
    timer = window.setTimeout(() => {
      playheadTimers.delete(timer);
      document.querySelectorAll(".step.is-current").forEach(button => button.classList.remove("is-current"));
      for (const track of TRACKS) rows.get(track).children[step].classList.add("is-current");
    }, delay);
    playheadTimers.add(timer);
  }

  function schedule() {
    if (!isPlaying) return;
    while (nextStepTime < audioContext.currentTime + 0.1) {
      scheduleStep(nextStep, nextStepTime);
      nextStepTime += stepDuration(nextStep);
      nextStep = (nextStep + 1) % 16;
    }
  }

  async function start() {
    if (isPlaying || isStarting) return;
    if (!initAudio()) return;
    isStarting = true;
    try {
      if (audioContext.state === "suspended") await audioContext.resume();
      if (!isStarting) return;
      errorMessage.hidden = true;
      isPlaying = true;
      nextStep = 0;
      nextStepTime = audioContext.currentTime + 0.05;
      document.querySelector("#play").setAttribute("aria-pressed", "true");
      document.querySelector("#play").setAttribute("aria-label", "Stop pattern");
      document.querySelector("#play-label").textContent = "Stop";
      schedule();
      scheduler = window.setInterval(schedule, 25);
    } catch (error) {
      isPlaying = false;
      showError("Audio couldn't start. Check your browser's audio settings and try again.");
    } finally {
      isStarting = false;
    }
  }

  function stop() {
    isStarting = false;
    isPlaying = false;
    window.clearInterval(scheduler);
    for (const timer of playheadTimers) window.clearTimeout(timer);
    playheadTimers.clear();
    document.querySelectorAll(".step.is-current").forEach(button => button.classList.remove("is-current"));
    document.querySelector("#play").setAttribute("aria-pressed", "false");
    document.querySelector("#play").setAttribute("aria-label", "Play pattern");
    document.querySelector("#play-label").textContent = "Play";
  }

  document.querySelector("#play").addEventListener("click", () => {
    if (isPlaying) stop();
    else void start();
  });
  document.querySelector("#clear").addEventListener("click", () => {
    for (const track of TRACKS) pattern[track].fill(false);
    renderPattern();
    savePattern();
  });
  document.querySelector("#randomize").addEventListener("click", () => {
    const densities = { kick: 0.32, snare: 0.16, clap: 0.09, hat: 0.48 };
    for (const track of TRACKS) {
      for (let step = 0; step < 16; step += 1) {
        const isAccent = track === "kick" && step % 4 === 0;
        const isBackbeat = track === "snare" && (step === 4 || step === 12);
        pattern[track][step] = isAccent || isBackbeat || Math.random() < densities[track];
      }
    }
    renderPattern();
    savePattern();
  });
  document.querySelector("#tempo-down").addEventListener("click", () => {
    tempoInput.value = String(clamp(Number(tempoInput.value) - 1, 60, 180));
    tempoInput.dispatchEvent(new Event("input", { bubbles: true }));
  });
  document.querySelector("#tempo-up").addEventListener("click", () => {
    tempoInput.value = String(clamp(Number(tempoInput.value) + 1, 60, 180));
    tempoInput.dispatchEvent(new Event("input", { bubbles: true }));
  });
  tempoInput.addEventListener("change", () => {
    tempoInput.value = String(clamp(Number(tempoInput.value) || 112, 60, 180));
    savePattern();
  });
  tempoInput.addEventListener("input", savePattern);
  swingInput.addEventListener("input", () => { updateControlLabels(); savePattern(); });
  volumeInput.addEventListener("input", () => {
    updateControlLabels();
    if (masterGain && audioContext) masterGain.gain.setTargetAtTime(Number(volumeInput.value) / 100, audioContext.currentTime, 0.015);
    savePattern();
  });
  document.addEventListener("keydown", event => {
    if (event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
    const track = KEYS[event.key.toLowerCase()];
    if (track && !/input|textarea|select|button/i.test(document.activeElement.tagName)) playSound(track, audioContext ? audioContext.currentTime : 0);
    if (event.code === "Space" && !/input|textarea|select|button/i.test(document.activeElement.tagName)) {
      event.preventDefault();
      if (isPlaying) stop();
      else void start();
    }
  });

  makeGrid();
  loadPattern();
})();
