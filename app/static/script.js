/* sx/sy/etilt/ey/asym = eye shape. vy/swirl/jit/psize = particle weather. */
const MODES = {
  sad: { color: "#8fa8ff", color2: "#2b3f8f", pal: ["#8fa8ff", "#b9c8ff"],
    amp: .10, speed: .25, drop: -.3, squash: .88, tilt: 0, bounce: 0,
    sx: 1, sy: .75, etilt: .28, ey: -.06, asym: 0, vy: -1.6, swirl: 0, jit: 0, psize: .035,
    hello: "Hello. I suppose you have a question. Go on, ask it.", hint: "Tell me something. It won't help." },
  sarcastic: { color: "#e87dff", color2: "#5a1f9a", pal: ["#e87dff", "#ff9ae8", "#9a7dff"],
    amp: .26, speed: 1.2, drop: 0, squash: 1, tilt: .28, bounce: 0,
    sx: 1, sy: .42, etilt: 0, ey: .02, asym: .6, vy: .1, swirl: .2, jit: .6, psize: .035,
    hello: "Oh good, another human. What could you possibly need?", hint: "Impress me. Or don't." },
  funny: { color: "#ffc83d", color2: "#ff5a3d", pal: ["#ffc83d", "#ff6b9a", "#5de0ff", "#ffffff"],
    amp: .32, speed: 1.7, drop: 0, squash: 1, tilt: 0, bounce: .35,
    sx: 1.15, sy: 1.1, etilt: 0, ey: .04, asym: 0, vy: .9, swirl: .5, jit: .1, psize: .065,
    hello: "Hi! I'd tell you a joke, but you'd have to ask first.", hint: "Ask me anything, I'll make it weird." },
  helpful: { color: "#4df0cf", color2: "#1b7fd6", pal: ["#4df0cf", "#8ffbe6"],
    amp: .15, speed: .6, drop: 0, squash: 1, tilt: 0, bounce: 0,
    sx: 1, sy: 1, etilt: 0, ey: 0, asym: 0, vy: .05, swirl: .25, jit: 0, psize: .03,
    hello: "Hi, I'm ready. What would you like help with?", hint: "Ask me anything." },
};
const LERP = ["amp", "speed", "drop", "squash", "tilt", "bounce", "sx", "sy", "etilt", "ey", "asym", "vy", "swirl", "jit", "psize"];
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------- Scene ---------- */
const canvas = document.getElementById("stage");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
camera.position.z = 6;

const uniforms = {
  uTime: { value: 0 }, uAmp: { value: .15 },
  uColor: { value: new THREE.Color(MODES.helpful.color) },
  uColor2: { value: new THREE.Color(MODES.helpful.color2) },
};
const orb = new THREE.Mesh(
  new THREE.IcosahedronGeometry(1.5, 40),
  new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `
      uniform float uTime, uAmp; varying vec3 vN, vV; varying float vD;
      float h(vec3 p){ return sin(p.x*2.1+uTime)*sin(p.y*2.7-uTime*1.3)*sin(p.z*2.3+uTime*.7); }
      void main(){
        float d = h(position) + .5*h(position*2.0+3.0);
        vec3 pos = position + normal*d*uAmp;
        vD = d; vN = normalize(normalMatrix*normal);
        vec4 mv = modelViewMatrix*vec4(pos,1.);
        vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix*mv;
      }`,
    fragmentShader: `
      uniform vec3 uColor, uColor2; varying vec3 vN, vV; varying float vD;
      void main(){
        float f = 1.-max(dot(normalize(vN), normalize(vV)), 0.);
        float rim = pow(f, 2.2);
        vec3 body = mix(uColor2*.28, uColor2*.7, smoothstep(-.8,.9,vD));
        vec3 c = mix(body, uColor, clamp(rim*1.5 + vD*.12, 0., 1.));
        c += uColor*pow(f, 6.)*.8;
        gl_FragColor = vec4(c, 1.);
      }`,
  })
);
scene.add(orb);

/* Eyes live in a separate group so the orb can spin behind them. */
const face = new THREE.Group();
scene.add(face);
const eyeMat = new THREE.MeshBasicMaterial({ color: 0xf3f6ff });
const eyes = [-1, 1].map((side) => {
  const e = new THREE.Mesh(new THREE.SphereGeometry(.16, 24, 16), eyeMat);
  e.userData.side = side; face.add(e); return e;
});

/* Particle weather */
const PN = 1400, ppos = new Float32Array(PN * 3), pcol = new Float32Array(PN * 3);
for (let i = 0; i < PN; i++) {
  ppos[i * 3] = (Math.random() - .5) * 14;
  ppos[i * 3 + 1] = (Math.random() - .5) * 7;
  ppos[i * 3 + 2] = (Math.random() - .5) * 6 - 1;
}
const pgeo = new THREE.BufferGeometry();
pgeo.setAttribute("position", new THREE.BufferAttribute(ppos, 3));
pgeo.setAttribute("color", new THREE.BufferAttribute(pcol, 3));
const points = new THREE.Points(pgeo, new THREE.PointsMaterial({ size: .03, vertexColors: true, transparent: true, opacity: .8, depthWrite: false }));
scene.add(points);
function setPalette(m) {
  const c = new THREE.Color(), pal = MODES[m].pal;
  for (let i = 0; i < PN; i++) { c.set(pal[i % pal.length]).multiplyScalar(.55 + Math.random() * .45); pcol.set([c.r, c.g, c.b], i * 3); }
  pgeo.attributes.color.needsUpdate = true;
}

/* Place the orb in the free space between the header and the reply text */
const base = { y: 0, s: 1 };
function place() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.updateProjectionMatrix();
  const halfH = 6 * Math.tan(THREE.MathUtils.degToRad(20));
  const r = document.getElementById("orbspace").getBoundingClientRect();
  base.y = (1 - 2 * (r.top + r.height / 2) / h) * halfH;
  base.s = THREE.MathUtils.clamp((r.height / h * 2 * halfH) / 3.9, .3, 1.15);
}
addEventListener("resize", place);
document.fonts?.ready.then(place);
place();

/* ---------- Animation ---------- */
let mode = "helpful", thinking = false, talking = false, t = 0, blinkIn = 2, blinkP = 0;
const cur = Object.fromEntries(LERP.map((k) => [k, MODES.helpful[k]]));
const mouse = { x: 0, y: 0 }, tc = new THREE.Color(), tc2 = new THREE.Color();
addEventListener("pointermove", (e) => { mouse.x = e.clientX / innerWidth - .5; mouse.y = e.clientY / innerHeight - .5; });
setPalette("helpful");

const clock = new THREE.Clock();
(function frame() {
  const dt = Math.min(clock.getDelta(), .05), m = MODES[mode], k = 1 - Math.pow(.02, dt);
  const motion = reduceMotion ? .25 : 1, boost = thinking ? 1 : talking ? .45 : 0;
  for (const key of LERP) cur[key] += (m[key] - cur[key]) * k;
  t += dt * cur.speed * (1 + boost * 1.4) * motion;
  uniforms.uTime.value = t;
  uniforms.uAmp.value = cur.amp * (1 + boost * .9);
  uniforms.uColor.value.lerp(tc.set(m.color), k);
  uniforms.uColor2.value.lerp(tc2.set(m.color2), k);

  const bounce = Math.abs(Math.sin(t * 2.6)) * cur.bounce * motion;
  orb.position.set(mouse.x * .5, base.y + cur.drop * base.s + bounce - mouse.y * .3, 0);
  orb.scale.set(base.s, base.s * cur.squash, base.s);
  orb.rotation.y += dt * .15 * motion;
  orb.rotation.z = Math.sin(t * 1.2) * cur.tilt * motion;

  face.position.copy(orb.position); face.scale.copy(orb.scale); face.rotation.z = orb.rotation.z;
  blinkIn -= dt;
  if (blinkIn < 0) { blinkP = 1; blinkIn = 2 + Math.random() * 3.5; }
  blinkP = Math.max(0, blinkP - dt / .2);
  const open = Math.abs(blinkP * 2 - 1) * .9 + .1;
  const lx = mouse.x * .55 + (thinking ? Math.sin(t * 2.5) * .3 : 0);
  const ly = -mouse.y * .4 + (thinking ? .2 : 0) + cur.ey;
  eyes.forEach((e) => {
    const s = e.userData.side;
    e.position.set(s * .5 + lx, .12 + ly, 1.75);
    e.scale.set(cur.sx, 1.35 * cur.sy * open * (s > 0 ? 1 + cur.asym : 1), .45);
    e.rotation.z = -s * cur.etilt;
  });

  const a = pgeo.attributes.position.array;
  for (let i = 0; i < PN; i++) {
    const j = i * 3;
    a[j + 1] += cur.vy * dt * motion;
    a[j] += (Math.sin(t * 1.3 + i) * cur.swirl + (Math.random() - .5) * cur.jit * 6) * dt * motion;
    if (a[j + 1] < -3.5) a[j + 1] = 3.5; else if (a[j + 1] > 3.5) a[j + 1] = -3.5;
  }
  pgeo.attributes.position.needsUpdate = true;
  points.material.size += (cur.psize - points.material.size) * k;
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
})();

/* ---------- Chat UI ---------- */
const $ = (id) => document.getElementById(id);
const sayEl = $("say"), youEl = $("you"), log = $("log"), input = $("input"), send = $("send"), drawer = $("drawer");
let sessionId = crypto.randomUUID(), typer = null;

function logMsg(cls, text) {
  const el = document.createElement("div");
  el.className = "msg " + cls; el.textContent = text;
  log.appendChild(el); log.scrollTop = log.scrollHeight;
}
function say(text, error = false) {
  clearInterval(typer); talking = false;
  sayEl.className = "say " + (error ? "error " : "") + (text.length < 110 ? "l" : text.length < 380 ? "m" : "s");
  if (reduceMotion || error) { sayEl.textContent = text; return; }
  let i = 0; const step = Math.max(1, Math.ceil(text.length / 120));
  talking = true;
  typer = setInterval(() => {
    i += step; sayEl.textContent = text.slice(0, i); sayEl.scrollTop = sayEl.scrollHeight;
    if (i >= text.length) { clearInterval(typer); talking = false; }
  }, 20);
}
function showThinking() {
  clearInterval(typer); talking = false; sayEl.className = "say l";
  sayEl.innerHTML = '<div class="dots"><span></span><span></span><span></span></div>';
}

function setMode(next) {
  mode = next; sessionId = crypto.randomUUID();
  document.body.dataset.mode = next;
  document.querySelectorAll(".modes button").forEach((b) => b.setAttribute("aria-checked", b.dataset.mode === next));
  input.placeholder = MODES[next].hint;
  setPalette(next); log.replaceChildren(); youEl.textContent = "";
  logMsg("bot", MODES[next].hello); say(MODES[next].hello);
}
document.querySelector(".modes").addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (b && b.dataset.mode !== mode) setMode(b.dataset.mode);
});
$("hist-btn").addEventListener("click", () => {
  const open = drawer.classList.toggle("open");
  $("hist-btn").setAttribute("aria-expanded", open);
  $("hist-btn").textContent = open ? "Close" : "History";
});
addEventListener("keydown", (e) => { if (e.key === "Escape" && drawer.classList.contains("open")) $("hist-btn").click(); });

$("form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const message = input.value.trim();
  if (!message || thinking) return;
  input.value = ""; youEl.textContent = message; logMsg("user", message);
  showThinking(); thinking = true; send.disabled = true;
  try {
    const res = await fetch("/api/chat", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ session_id: sessionId, mode, message }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(typeof data.detail === "string" ? data.detail : "Invalid request.");
    logMsg("bot", data.reply); say(data.reply);
  } catch (err) {
    say(err.message || "Couldn't reach the server. Check that it's running and try again.", true);
  } finally {
    thinking = false; send.disabled = false; input.focus();
  }
});

setMode("helpful");