import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";
import { JSDOM } from "jsdom";

const html = readFileSync(new URL("../drum-machine.html", import.meta.url), "utf8");
const script = readFileSync(new URL("../drum-machine.js", import.meta.url), "utf8");

function audioParam(value = 0) {
  return {
    value,
    setValueAtTime(next) { this.value = next; },
    exponentialRampToValueAtTime(next) { this.value = next; },
    setTargetAtTime(next) { this.value = next; }
  };
}

class FakeAudioContext {
  currentTime = 0;
  sampleRate = 100;
  state = "running";
  destination = {};
  createGain() {
    return { gain: audioParam(), connect() {} };
  }
  createOscillator() {
    return { frequency: audioParam(), type: "", connect() {}, start() {}, stop() {} };
  }
  createBuffer(_channels, length) {
    const data = new Float32Array(length);
    return { getChannelData: () => data };
  }
  createBufferSource() {
    return { buffer: null, connect() {}, start() {}, stop() {} };
  }
  createBiquadFilter() {
    return { type: "", frequency: audioParam(), Q: audioParam(), connect() {} };
  }
  resume() { return Promise.resolve(); }
}

function createMachine() {
  const dom = new JSDOM(html, {
    url: "https://fixture.invalid/drum-machine.html",
    runScripts: "outside-only",
    pretendToBeVisual: true
  });
  dom.window.AudioContext = FakeAudioContext;
  vm.runInContext(script, dom.getInternalVMContext());
  return dom;
}

test("renders a 16-step pattern and persists edits and controls", () => {
  const dom = createMachine();
  try {
    const { document, localStorage } = dom.window;
    const steps = [...document.querySelectorAll(".step")];
    assert.equal(steps.length, 64);
    assert.equal(steps.filter(step => step.getAttribute("aria-pressed") === "true").length, 10);

    const kickOne = document.querySelector('.step[data-track="kick"][data-step="0"]');
    kickOne.click();
    assert.equal(kickOne.getAttribute("aria-pressed"), "false");
    let saved = JSON.parse(localStorage.getItem("pulse-drum-machine-v1"));
    assert.equal(saved.pattern.kick[0], false);

    document.querySelector("#tempo").value = "140";
    document.querySelector("#tempo").dispatchEvent(new dom.window.Event("change", { bubbles: true }));
    document.querySelector("#swing").value = "25";
    document.querySelector("#swing").dispatchEvent(new dom.window.Event("input", { bubbles: true }));
    saved = JSON.parse(localStorage.getItem("pulse-drum-machine-v1"));
    assert.equal(saved.tempo, 140);
    assert.equal(saved.swing, 25);
    assert.equal(document.querySelector("#swing-value").textContent, "25%");
  } finally {
    dom.window.close();
  }
});

test("transport starts and stops, and randomize keeps the downbeat and backbeat", async () => {
  const dom = createMachine();
  try {
    const { document } = dom.window;
    const play = document.querySelector("#play");
    play.click();
    await new Promise(resolve => dom.window.setTimeout(resolve, 0));
    assert.equal(play.getAttribute("aria-pressed"), "true");
    assert.equal(document.querySelector("#play-label").textContent, "Stop");
    play.click();
    assert.equal(play.getAttribute("aria-pressed"), "false");

    document.querySelector("#randomize").click();
    assert.equal(document.querySelector('.step[data-track="kick"][data-step="0"]').getAttribute("aria-pressed"), "true");
    assert.equal(document.querySelector('.step[data-track="snare"][data-step="4"]').getAttribute("aria-pressed"), "true");
    assert.equal(document.querySelector('.step[data-track="snare"][data-step="12"]').getAttribute("aria-pressed"), "true");
  } finally {
    dom.window.close();
  }
});
