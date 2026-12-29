// Stand-in for DroidDeck's bridge: replays fixtures/<name>.jsonl. Not part of the package.
(() => {
  const params = new URLSearchParams(location.search);
  const speed = Number(params.get("speed") ?? 1);
  const message = [];
  const status = [];
  let current = "waiting";
  const setStatus = (s) => {
    current = s;
    status.forEach((fn) => fn(s));
  };
  window.droiddeck = {
    info: { appId: null, id: "preview", version: "preview", gameFiles: true, commands: true },
    onMessage: (fn) => message.push(fn),
    onStatus: (fn) => {
      status.push(fn);
      fn(current);
    },
    send: (text) => (console.log("[droiddeck.send]", text), current === "connected"),
    haptic() {},
    gameFileUrl: (p) => "/game/" + p,
    readGameFile: async (p) => {
      const r = await fetch("/game/" + p);
      if (!r.ok) throw new Error("No such game file in the preview: " + p);
      return r.arrayBuffer();
    },
  };
  /** Presses a button by its text or its aria-label, once the messages before it are on screen. */
  const tap = async (text) => {
    for (let frame = 0; frame < 60; frame++) {
      await new Promise((r) => requestAnimationFrame(r));
      const button = [...document.querySelectorAll("button")].find((b) => b.innerText.trim() === text || b.getAttribute("aria-label") === text);
      if (button) return void button.click();
    }
    console.error(`fixture: no button "${text}"`);
  };
  const play = async () => {
    const names = await (await fetch("/dev/fixtures")).json();
    const name = params.get("fixture") ?? names[0];
    if (name === "__waiting") return void (window.__replayed = true);
    const text = await (await fetch("/dev/fixture/" + name)).text();
    setStatus("connected");
    let last = null;
    for (const line of text.split(/\r?\n/).filter((l) => l.trim())) {
      const msg = JSON.parse(line);
      if ("wait" in msg) {
        if (speed > 0) await new Promise((r) => setTimeout(r, msg.wait / speed));
        continue;
      }
      if ("tap" in msg) {
        await tap(msg.tap);
        continue;
      }
      last = msg;
      message.forEach((fn) => fn(line));
    }
    window.__replayed = true;
    if (last) setInterval(() => message.forEach((fn) => fn(JSON.stringify({ t: "beat", v: last.v, session: last.session, seq: last.seq }))), 2000);
  };
  window.addEventListener("load", play);
  if (!params.has("noreload")) new EventSource("/dev/reload").onmessage = () => location.reload();
})();
