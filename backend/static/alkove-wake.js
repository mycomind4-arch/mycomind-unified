var MycoMindAlkoveBundle = (() => {
  var __create = Object.create;
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __getProtoOf = Object.getPrototypeOf;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __require = /* @__PURE__ */ ((x3) => typeof require !== "undefined" ? require : typeof Proxy !== "undefined" ? new Proxy(x3, {
    get: (a, b2) => (typeof require !== "undefined" ? require : a)[b2]
  }) : x3)(function(x3) {
    if (typeof require !== "undefined") return require.apply(this, arguments);
    throw Error('Dynamic require of "' + x3 + '" is not supported');
  });
  var __esm = (fn, res, err) => function __init() {
    if (err) throw err[0];
    try {
      return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
    } catch (e5) {
      throw err = [e5], e5;
    }
  };
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
    // If the importer is in node compatibility mode or this is not an ESM
    // file that has been converted to a CommonJS file using a Babel-
    // compatible transform (i.e. "__esModule" has not been set), then set
    // "default" to the CommonJS "module.exports" for node compatibility.
    isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
    mod
  ));

  // ../../node_modules/alkove/dist/api-4YJABVLZ.js
  var api_4YJABVLZ_exports = {};
  __export(api_4YJABVLZ_exports, {
    Alkove: () => Ne,
    Lex: () => H,
    Spot: () => ie,
    Timbre: () => D,
    VoiceprintLearner: () => _,
    compileCommands: () => se,
    compileWord: () => ae,
    embedAs: () => Y,
    modelsFor: () => j
  });
  var init_api_4YJABVLZ = __esm({
    "../../node_modules/alkove/dist/api-4YJABVLZ.js"() {
      init_chunk_N4S2422Z();
    }
  });

  // ../../node_modules/alkove/dist/chunk-2PTYZFLZ.js
  function ue(e5) {
    let t2 = B.get(e5);
    if (!t2) {
      let n3 = Object.entries({ ...ce, ...fe[e5] ?? {} }).map(([r4, o]) => [r4.normalize("NFD"), o.normalize("NFD")]);
      B.set(e5, t2 = new Map(n3));
    }
    return t2;
  }
  function j2(e5) {
    let t2 = [];
    for (let n3 of e5.normalize("NFD")) {
      if (/\p{M}/u.test(n3)) {
        n3 === "\u0303" && t2.length && (t2[t2.length - 1] += n3);
        continue;
      }
      t2.push(n3);
    }
    return t2;
  }
  function _2(e5, t2 = "") {
    let n3 = ue(t2), r4 = [];
    for (let o of j2(e5.replace(/\([^)]*\)/g, " ").replace(/‍/g, "").replace(/\s+/g, " "))) if (!le.has(o)) for (let s of j2(n3.get(o) ?? o)) {
      s = n3.get(s) ?? s;
      let a = R.get(s);
      if (!a) return null;
      r4[r4.length - 1] !== a && r4.push(a);
    }
    return r4;
  }
  function qe(e5) {
    let t2 = [];
    for (let n3 of e5) for (let r4 of n3?.phonemes ?? []) {
      let o = r4.lang || n3.lang?.[0];
      o && !t2.includes(o) && t2.push(o);
    }
    return t2;
  }
  function V(e5) {
    if (e5 !== e5 || e5 < 0) return NaN;
    if (e5 === 0) return -1 / 0;
    if (e5 === 1 / 0) return e5;
    let t2 = 0;
    e5 < 22250738585072014e-324 && (e5 *= 18014398509481984, t2 = -54), P.setFloat64(0, e5);
    let n3 = P.getUint32(0);
    t2 += (n3 >>> 20) - 1023;
    let r4 = n3 & 1048575, o = r4 + 614244 & 1048576;
    t2 += o >>> 20, r4 |= o ^ 1072693248, P.setUint32(0, r4);
    let s = P.getFloat64(0) - 1, a = s / (2 + s), i2 = a * a, c2 = i2 * i2, d2 = c2 * (0.3999999999940942 + c2 * (0.22222198432149784 + c2 * 0.15313837699209373)), f = i2 * (0.6666666666666735 + c2 * (0.2857142874366239 + c2 * (0.1818357216161805 + c2 * 0.14798198605116586))), l2 = 0.5 * s * s;
    return t2 * pe - (l2 - (a * (l2 + f + d2) + t2 * be) - s);
  }
  function F(e5) {
    let t2 = e5 * e5;
    return e5 + e5 * t2 * (-0.16666666666666632 + t2 * (0.00833333333332249 + t2 * (-1984126982985795e-19 + t2 * (27557313707070068e-22 + t2 * (-25050760253406863e-24 + t2 * 158969099521155e-24)))));
  }
  function N(e5) {
    let t2 = e5 * e5, n3 = t2 * (0.0416666666666666 + t2 * (-0.001388888888887411 + t2 * (2480158728947673e-20 + t2 * (-27557314351390663e-23 + t2 * (2087572321298175e-24 + t2 * -11359647557788195e-27))))), r4 = 0.5 * t2, o = 1 - r4;
    return o + (1 - o - r4 + t2 * n3);
  }
  function G(e5) {
    let t2 = Math.round(e5 * ge);
    return [t2 & 3, e5 - t2 * me - t2 * he];
  }
  function Ke(e5) {
    let [t2, n3] = G(e5);
    return t2 === 0 ? F(n3) : t2 === 1 ? N(n3) : t2 === 2 ? -F(n3) : -N(n3);
  }
  function Xe(e5) {
    let [t2, n3] = G(e5);
    return t2 === 0 ? N(n3) : t2 === 1 ? -F(n3) : t2 === 2 ? -N(n3) : F(n3);
  }
  function we(e5) {
    let t2 = new Uint8Array(e5.length * 2 * (v.dim + 4)), n3 = new DataView(t2.buffer), r4 = 0;
    for (let s of e5) for (let a of [s.embedding, s.id]) {
      let i2 = 1e-9;
      for (let c2 of a) i2 = Math.max(i2, Math.abs(c2));
      n3.setFloat32(r4, i2 / 127, true), r4 += 4;
      for (let c2 of a) n3.setInt8(r4++, Math.round(c2 / i2 * 127));
    }
    let o = "";
    for (let s of t2) o += String.fromCharCode(s);
    return btoa(o);
  }
  function ve(e5) {
    let t2 = atob(e5), n3 = Uint8Array.from(t2, (a) => a.charCodeAt(0)), r4 = new DataView(n3.buffer), o = [], s = 0;
    for (; s + 2 * (v.dim + 4) <= n3.length; ) {
      let a = [];
      for (let i2 = 0; i2 < 2; i2++) {
        let c2 = r4.getFloat32(s, true);
        s += 4;
        let d2 = new Float32Array(v.dim);
        for (let f = 0; f < d2.length; f++) d2[f] = r4.getInt8(s++) * c2;
        a.push(d2);
      }
      o.push({ embedding: a[0], id: a[1], seconds: v.window / x });
    }
    return o;
  }
  function ke(e5, t2, n3) {
    let r4 = (p2, u2) => {
      let b2 = Math.min(Math.max(u2, p2[0]), p2[p2.length - 1]), m = Math.max(1, p2.findIndex((y) => y >= b2));
      return [m - 1, m, V(b2 / p2[m - 1]) / V(p2[m] / p2[m - 1])];
    }, [o, s, a] = r4(I.print, n3), [i2, c2, d2] = r4(I.heard, t2), f = I[e5], l2 = (p2) => f[p2][i2] + (f[p2][c2] - f[p2][i2]) * d2;
    return l2(o) + (l2(s) - l2(o)) * a;
  }
  function rt(e5) {
    ee && te({ code: "config.late", level: "warn", message: "Alkove.configure() after the first input: models already loaded keep their source." }), g = { ...g, ...e5 };
  }
  function st(e5) {
    return L.add(e5), () => void L.delete(e5);
  }
  function te(e5) {
    for (let t2 of L) t2(e5);
    L.size || e5.level !== "warn" || X.has(e5.code) || (X.add(e5.code), console.warn(`alkove: ${e5.message ?? e5.code}`, e5));
  }
  async function ne(e5) {
    let t2 = await crypto.subtle.digest("SHA-256", e5);
    return Array.from(new Uint8Array(t2), (n3) => n3.toString(16).padStart(2, "0")).join("");
  }
  function Se(e5, t2) {
    let n3 = globalThis.location?.href;
    return new URL(t2, new URL(String(e5).replace(/\/?$/, "/"), n3)).href;
  }
  function Y2(e5) {
    if (g.modelBaseUrl) return Se(g.modelBaseUrl, e5.file);
    if (!e5.revision) throw new h("models.fetch", `${e5.name}: not on Hugging Face in this version, set modelBaseUrl`);
    return te({ code: "models.default-host", level: "warn", message: `${e5.name} comes from Hugging Face: each user sends it their IP. Self-host the models in production (modelBaseUrl).` }), `https://huggingface.co/${M}/${e5.name}/resolve/${e5.revision}/${e5.file}`;
  }
  async function Ue(e5, t2, n3 = 0) {
    let r4;
    try {
      r4 = await fetch(e5);
    } catch (f) {
      throw new h("models.fetch", `fetch failed: ${e5}`, f);
    }
    if (!r4.ok || !r4.body) throw new h("models.fetch", `HTTP ${r4.status}: ${e5}`);
    let o = Number(r4.headers.get("content-length")) || n3, s = r4.body.getReader(), a = [], i2 = 0;
    for (; ; ) {
      let { done: f, value: l2 } = await s.read();
      if (f) break;
      a.push(l2), i2 += l2.length, t2?.({ loaded: i2, total: Math.max(o, i2) });
    }
    let c2 = new Uint8Array(i2), d2 = 0;
    for (let f of a) c2.set(f, d2), d2 += f.length;
    return c2;
  }
  async function S(e5, t2) {
    let n3 = await ne(t2);
    if (n3 !== e5.sha256) throw new h("models.hash", `${e5.name}: sha256 ${n3}, expected ${e5.sha256} (truncated download, or a CDN that rewrites files)`);
    return t2;
  }
  async function W(e5, t2, n3) {
    return t2 instanceof ArrayBuffer ? S(e5, new Uint8Array(t2)) : t2 instanceof Uint8Array ? S(e5, t2) : S(e5, await Ue(String(t2), n3, e5.bytes));
  }
  async function Oe(e5, t2) {
    if (!re()) return t2();
    let n3;
    try {
      n3 = await caches.open(Z);
    } catch {
      return t2();
    }
    let r4 = E + e5.sha256, o = await n3.match(r4).catch(() => {
    });
    if (o) {
      let a = new Uint8Array(await o.arrayBuffer());
      if (await ne(a) === e5.sha256) return Q(n3, e5.sha256), a;
      await n3.delete(r4).catch(() => {
      });
    }
    let s = await t2();
    return await n3.put(r4, new Response(s, { headers: { "content-type": "application/octet-stream" } })).catch(() => {
    }), Q(n3, e5.sha256), s;
  }
  async function Q(e5, t2) {
    try {
      let n3 = E + "used.json", r4 = await (await e5.match(n3))?.json().catch(() => null) ?? {}, o = Date.now();
      r4[t2] = o;
      for (let [s, a] of Object.entries(r4)) o - a > xe * 864e5 && (await e5.delete(E + s), delete r4[s]);
      await e5.put(n3, new Response(JSON.stringify(r4), { headers: { "content-type": "application/json" } }));
    } catch {
    }
  }
  async function it(e5) {
    if (g.models?.[T(e5)] instanceof ArrayBuffer || g.models?.[T(e5)] instanceof Uint8Array) return true;
    if (!re()) return false;
    try {
      return !!await (await caches.open(Z)).match(E + e5.sha256);
    } catch {
      return false;
    }
  }
  async function Pe(e5, t2, n3) {
    let r4 = g.models?.[T(e5)] ?? n3;
    if (r4 instanceof ArrayBuffer || r4 instanceof Uint8Array) return W(e5, r4);
    if (Ae()) {
      if (r4 && String(r4).startsWith("file:")) {
        let { readFile: s } = await import("node:fs/promises");
        return S(e5, new Uint8Array(await s(new URL(String(r4)))));
      }
      let o = Fe(g.modelBaseUrl);
      if (o) {
        let { readFile: s } = await import("node:fs/promises"), { join: a } = await import("node:path");
        return S(e5, new Uint8Array(await s(a(await o, e5.file))));
      }
      return W(e5, r4 ?? Y2(e5), t2);
    }
    return Oe(e5, () => W(e5, r4 ?? Y2(e5), t2));
  }
  function Fe(e5) {
    if (!e5) return null;
    let t2 = String(e5);
    return t2.startsWith("file:") ? import("node:url").then((n3) => n3.fileURLToPath(t2)) : /^[a-z][a-z0-9+.-]+:/i.test(t2) ? null : Promise.resolve(t2);
  }
  function ct(e5, t2) {
    return Pe(k[e5], t2);
  }
  function oe(e5, t2) {
    let n3 = e5[0]?.length ?? 0, r4 = e5.length, o = n3 * r4 * 2, s = new Uint8Array(44 + o), a = new DataView(s.buffer), i2 = (d2, f) => [...f].forEach((l2, p2) => a.setUint8(d2 + p2, l2.charCodeAt(0)));
    i2(0, "RIFF"), a.setUint32(4, 36 + o, true), i2(8, "WAVE"), i2(12, "fmt "), a.setUint32(16, 16, true), a.setUint16(20, 1, true), a.setUint16(22, r4, true), a.setUint32(24, t2, true), a.setUint32(28, t2 * r4 * 2, true), a.setUint16(32, r4 * 2, true), a.setUint16(34, 16, true), i2(36, "data"), a.setUint32(40, o, true);
    let c2 = 44;
    for (let d2 = 0; d2 < n3; d2++) for (let f = 0; f < r4; f++) {
      let l2 = Math.max(-1, Math.min(1, e5[f][d2]));
      a.setInt16(c2, l2 < 0 ? l2 * 32768 : l2 * 32767, true), c2 += 2;
    }
    return s;
  }
  function lt(e5) {
    let t2 = new DataView(e5.buffer, e5.byteOffset, e5.byteLength), n3 = (s) => String.fromCharCode(...e5.subarray(s, s + 4));
    if (n3(0) !== "RIFF" || n3(8) !== "WAVE") throw new TypeError("audio.format: not a WAV file");
    let r4 = 12, o = null;
    for (; r4 + 8 <= e5.length; ) {
      let s = n3(r4), a = t2.getUint32(r4 + 4, true), i2 = r4 + 8;
      if (s === "fmt ") {
        let c2 = t2.getUint16(i2, true);
        c2 === 65534 && (c2 = t2.getUint16(i2 + 24, true)), o = { format: c2, ch: t2.getUint16(i2 + 2, true), rate: t2.getUint32(i2 + 4, true), bits: t2.getUint16(i2 + 14, true) };
      } else if (s === "data" && o) {
        let { format: c2, ch: d2, rate: f, bits: l2 } = o, p2 = l2 / 8, u2 = Math.floor(Math.min(a, e5.length - i2) / (p2 * d2)), b2 = new Float32Array(u2);
        for (let m = 0; m < u2; m++) {
          let y = 0;
          for (let C3 = 0; C3 < d2; C3++) {
            let w2 = i2 + (m * d2 + C3) * p2;
            if (c2 === 3) y += l2 === 64 ? t2.getFloat64(w2, true) : t2.getFloat32(w2, true);
            else if (l2 === 8) y += (t2.getUint8(w2) - 128) / 128;
            else if (l2 === 16) y += t2.getInt16(w2, true) / 32768;
            else if (l2 === 24) y += (t2.getUint8(w2) | t2.getUint8(w2 + 1) << 8 | t2.getInt8(w2 + 2) << 16) / 8388608;
            else if (l2 === 32) y += t2.getInt32(w2, true) / 2147483648;
            else throw new TypeError(`audio.format: ${l2}-bit WAV`);
          }
          b2[m] = y / d2;
        }
        return { pcm: b2, rate: f };
      }
      r4 = i2 + a + (a & 1);
    }
    throw new TypeError("audio.format: WAV without data");
  }
  function se2(e5, t2 = x) {
    let n3 = e5.focus !== void 0 && e5.focus !== false, r4 = typeof e5.focus == "object" ? e5.focus : {}, o = Ne2(r4.voiceprint)?.embedding, s = e5.spot?.words.map(q) ?? [];
    return { focus: n3 ? { print: o ? Array.from(o) : null, strength: r4.strength ?? 1, lowPower: !!r4.lowPower, ...r4.sample ? { sample: Array.from(r4.sample) } : {} } : null, cue: e5.cue === void 0 || e5.cue === null ? null : e5.cue !== false, speech: { ...ae2, ...typeof e5.cue == "object" ? e5.cue : {} }, normalize: e5.normalize ?? false, trace: !!e5.trace, rate: t2, spot: s.length ? { words: s.map((a) => a.toJSON()), context: e5.spot?.context ?? "anywhere" } : null };
  }
  function Ne2(e5) {
    return !e5 || e5 instanceof Float32Array ? null : e5 instanceof A ? e5 : A.fromJSON(e5);
  }
  async function Ee(e5) {
    if (!(e5 instanceof Float32Array)) return { print: e5 };
    let { Timbre: t2 } = await Promise.resolve().then(() => (init_api_4YJABVLZ(), api_4YJABVLZ_exports));
    return { print: await (await t2.create()).embed(e5), sample: e5 };
  }
  async function yt(e5) {
    let t2 = e5.focus;
    if (typeof t2 != "object" || !(t2.voiceprint instanceof Float32Array)) return e5;
    let n3 = await Ee(t2.voiceprint);
    return { ...e5, focus: { ...t2, voiceprint: n3.print, sample: t2.sample ?? n3.sample } };
  }
  function wt(e5, t2, n3 = {}) {
    let { onProgress: r4, signal: o, ...s } = n3, a = se2(s);
    a.focus && !a.focus.print && !a.focus.sample && (a.focus.print = e5.recordingPrint(t2, a));
    let i2 = new J(e5, s, a), c2 = [];
    try {
      for (let u2 = 0; u2 < t2.length; u2 += D2) o?.throwIfAborted(), c2.push(i2.push(t2.subarray(u2, Math.min(t2.length, u2 + D2)))), r4?.({ done: Math.min(t2.length, u2 + D2), total: t2.length });
      c2.push(i2.end());
    } finally {
      i2.release();
    }
    let d2 = new Float32Array(t2.length), f = 0;
    for (let u2 of c2) d2.set(u2.audio.subarray(0, d2.length - f), f), f += u2.audio.length;
    let l2 = t2, p2 = c2.reduce((u2, b2) => ({ speech: [...u2.speech, ...b2.speech], wakes: [...u2.wakes, ...b2.wakes], diag: [...u2.diag, ...b2.diag], trace: b2.trace || u2.trace ? { focus: [...u2.trace?.focus ?? [], ...b2.trace?.focus ?? []], cue: [...u2.trace?.cue ?? [], ...b2.trace?.cue ?? []], spot: [...u2.trace?.spot ?? [], ...b2.trace?.spot ?? []] } : void 0 }), { speech: [], wakes: [], diag: [] });
    return { audio: s.focus ? d2 : t2, raw: l2, ...p2, toWav(u2 = "audio") {
      return oe(u2 === "both" ? [l2, this.audio] : [u2 === "raw" ? l2 : this.audio], x);
    } };
  }
  var ie2, M, z, x, k, Re, U, v, Ve, Ie, We, h, H2, R, $e, ce, fe, le, de, $, B, O, q, pe, be, P, me, he, ge, ye, A, I, K, Z, E, xe, g, ee, L, ot, at, X, Ae, re, T, ae2, J, D2;
  var init_chunk_2PTYZFLZ = __esm({
    "../../node_modules/alkove/dist/chunk-2PTYZFLZ.js"() {
      ie2 = { name: "alkove-engine", file: "alkove-engine.wasm", bytes: 799946, sha256: "a570ec034cdb4f0cccb7e7a0ca9d0f47e3094adee056b73cee02b1d71d341ed9" };
      M = "alkove-ai";
      z = { focus: { name: "alkove-focus-1", file: "alkove-focus-1.alk", bytes: 2320032, sha256: "25028c1f9faf765ccab4076716b5e8a8e756cd7662babd2bc078951982df5ce4", revision: "bb6db3ecd63f322565c1b625635c762b1a5797cd" }, cue: { name: "alkove-cue-1", file: "alkove-cue-1.alk", bytes: 1334468, sha256: "b5b7b3e239203eac95bb4510ae7a9c057e79959926dfb64665f46eccc1e4d3de", revision: "0b404bbf29f3480ad7539de8bcbf36ea4b89a5b5" }, spot: { name: "alkove-spot-1", file: "alkove-spot-1.alk", bytes: 553664, sha256: "946110dd1bd3ff9092d551c1f8d828dbe3e1f0cc9c1e00f63cfe7400ef6e66cd", revision: "18c30629f26ffcfba5987663c144471b23a08945" }, "spot-fr": { name: "alkove-spot-1", file: "alkove-spot-1-fr.alk", bytes: 339107, sha256: "4a203e4cc5499ff0f1dfa8741058a6313067faa919ea61b9455ee7b2d8be91b4", revision: "18c30629f26ffcfba5987663c144471b23a08945" }, "spot-en": { name: "alkove-spot-1", file: "alkove-spot-1-en.alk", bytes: 339107, sha256: "52bf84fbed6728cb2a604ad04fa00bc901c720774e6a9c7278bcf48e7e3225c7", revision: "18c30629f26ffcfba5987663c144471b23a08945" }, "spot-es": { name: "alkove-spot-1", file: "alkove-spot-1-es.alk", bytes: 339107, sha256: "2098eb29c1ada3f2da6254ce083133a3e1e2893fec663479cad0b7ab6081d168", revision: "18c30629f26ffcfba5987663c144471b23a08945" }, "spot-pt": { name: "alkove-spot-1", file: "alkove-spot-1-pt.alk", bytes: 339107, sha256: "84803c861590c8698214edf4a55a47f58a1c7a518eebf6b4a75511d600866ce9", revision: "18c30629f26ffcfba5987663c144471b23a08945" }, "spot-it": { name: "alkove-spot-1", file: "alkove-spot-1-it.alk", bytes: 339107, sha256: "573a65d7f96c4bf4a78192530f68cb8776d434e6699e7c3d97e6edf60278803d", revision: "18c30629f26ffcfba5987663c144471b23a08945" }, "spot-ca": { name: "alkove-spot-1", file: "alkove-spot-1-ca.alk", bytes: 339107, sha256: "1d2adb0ec5855f627cdab8e974cbb67088a1a46189572acdee3d39f0953df1ba", revision: "18c30629f26ffcfba5987663c144471b23a08945" }, "spot-ro": { name: "alkove-spot-1", file: "alkove-spot-1-ro.alk", bytes: 339107, sha256: "73991a8e2c9e32c9438e64d7715b35af08cee033ae434ed9fe4d6e6b518581e3", revision: "18c30629f26ffcfba5987663c144471b23a08945" }, "spot-de": { name: "alkove-spot-1", file: "alkove-spot-1-de.alk", bytes: 339107, sha256: "4a3bba1d1a5da91998510c5dd7fdf7800390825f24ea33edadd433ede81722bf", revision: "18c30629f26ffcfba5987663c144471b23a08945" }, "spot-nl": { name: "alkove-spot-1", file: "alkove-spot-1-nl.alk", bytes: 339107, sha256: "717ecc565d224254ce43a6fddfc259c7b3099011f10ef20af29c4b925cf67285", revision: "18c30629f26ffcfba5987663c144471b23a08945" }, "spot-pl": { name: "alkove-spot-1", file: "alkove-spot-1-pl.alk", bytes: 339107, sha256: "891cb9c5596876975c2ea7b7023ac94c4c4972b6441cca902925eb31dcf6038a", revision: "18c30629f26ffcfba5987663c144471b23a08945" }, "spot-sv": { name: "alkove-spot-1", file: "alkove-spot-1-sv.alk", bytes: 339107, sha256: "fdbe462b8fca971c90f727c3494286ad849a914d9271903be818a35040b72f5e", revision: "18c30629f26ffcfba5987663c144471b23a08945" }, "spot-lang": { name: "alkove-spot-1", file: "alkove-spot-1-lang.alk", bytes: 264161, sha256: "69b8bbb2d788c54056eefbf534d8fc2dab1e1215684a1a8dc3a5fdbaae6f147b", revision: "18c30629f26ffcfba5987663c144471b23a08945" }, timbre: { name: "alkove-timbre-1", file: "alkove-timbre-1.alk", bytes: 970064, sha256: "fc94dfff533f1a4fb2abea172c1f5ff7a92cc00c6331275ea1a26e38f877b0e8", revision: "c4770d4575c7e37306708351b18b39fb211b2c14" }, "lex-fr": { name: "alkove-lex-1", file: "alkove-lex-1-fr.alk", bytes: 1252088, sha256: "280f64fa48509f44893ec13a7000ebf321c54fd4d732f0bffd173777bc8847b5", revision: "df4cac7735c505b5506e245a97d50cf204af1eb1" }, "lex-en": { name: "alkove-lex-1", file: "alkove-lex-1-en.alk", bytes: 1465760, sha256: "37029e330b7afc3984784a39e4577f6a0e0cb33037adb8070cbd283d06cbabe0", revision: "df4cac7735c505b5506e245a97d50cf204af1eb1" }, "lex-es": { name: "alkove-lex-1", file: "alkove-lex-1-es.alk", bytes: 386680, sha256: "01ba0aeb04b7d4cfe216e620d65f009849ef4ab841f8ce98b9a20e35df07dcf1", revision: "df4cac7735c505b5506e245a97d50cf204af1eb1" }, "lex-pt": { name: "alkove-lex-1", file: "alkove-lex-1-pt.alk", bytes: 1470971, sha256: "1af83d0d607c16972e05c990ea7c803ce614a6df4ea93a001cbc55748c4a4c85", revision: "df4cac7735c505b5506e245a97d50cf204af1eb1" }, "lex-it": { name: "alkove-lex-1", file: "alkove-lex-1-it.alk", bytes: 1190010, sha256: "0a88b0616927675f588ae7a81a3b25813a642d10534ff5dc475d796c57e7387b", revision: "df4cac7735c505b5506e245a97d50cf204af1eb1" }, "lex-ca": { name: "alkove-lex-1", file: "alkove-lex-1-ca.alk", bytes: 1157080, sha256: "4b6f0bb9dcbadfd0efaf4065acde4b974b59e5502f1ecd8818332d0189253b8a", revision: "df4cac7735c505b5506e245a97d50cf204af1eb1" }, "lex-ro": { name: "alkove-lex-1", file: "alkove-lex-1-ro.alk", bytes: 369425, sha256: "6c49c0bfb3b9ac55f6483b0ec0e05cd62ba975a32923dff794a4a76a0dfa7d45", revision: "df4cac7735c505b5506e245a97d50cf204af1eb1" }, "lex-de": { name: "alkove-lex-1", file: "alkove-lex-1-de.alk", bytes: 1356248, sha256: "64ed6add4fb369f1b1a9a43c1028d570d1ae740e37a2163417bbe6d9fa997d88", revision: "df4cac7735c505b5506e245a97d50cf204af1eb1" }, "lex-nl": { name: "alkove-lex-1", file: "alkove-lex-1-nl.alk", bytes: 1147472, sha256: "5e05ffd8ac66047cd1049dc1aa98c1b9ef086eb94fc575eb8440a5beef1db683", revision: "df4cac7735c505b5506e245a97d50cf204af1eb1" }, "lex-pl": { name: "alkove-lex-1", file: "alkove-lex-1-pl.alk", bytes: 395038, sha256: "f4250c033c1555d8076bd7b15884741accde3f88a751ae44f08972de88e89de4", revision: "df4cac7735c505b5506e245a97d50cf204af1eb1" }, "lex-sv": { name: "alkove-lex-1", file: "alkove-lex-1-sv.alk", bytes: 1171030, sha256: "58fd5c019711e2604f204618d79bd0c744bb31acda6af45cd758699a7b945f56", revision: "df4cac7735c505b5506e245a97d50cf204af1eb1" } };
      x = 16e3;
      k = z;
      Re = { chunk: 256, print: 192, lag: 256 };
      U = (e5) => `${k[e5].name}@${k[e5].sha256.slice(0, 12)}`;
      v = { model: U("timbre"), window: 24e3, min: 1400, max: 32e3, dim: 192 };
      Ve = { langs: ["fr", "en", "es", "pt", "it", "ca", "ro", "de", "nl", "pl", "sv"], beams: 3, bos: 66, eos: 67, vocab: 68, word: 33, steps: 39 };
      Ie = (e5) => ["cue", "spot", ...e5.map((t2) => `spot-${t2}`), ...new Set(e5).size > 1 ? ["spot-lang"] : []];
      We = (e5) => e5.map((t2) => `lex-${t2}`);
      h = class extends Error {
        constructor(n3, r4, o) {
          super(r4);
          this.code = n3;
          this.cause = o;
        }
        name = "AlkoveError";
      };
      H2 = ["i", "y", "\u0268", "u", "e", "\xF8", "\u0259", "o", "\u025B", "\u0153", "\u0254", "a", "\u0251", "\xE6", "\u028C", "\u026A", "\u028A", "\u0250", "\u025C", "\u025B\u0303", "\u0251\u0303", "\u0254\u0303", "\u0250\u0303", "\u1EBD", "\u0129", "\xF5", "\u0169", "j", "w", "\u0265", "p", "b", "t", "d", "k", "\u0261", "f", "v", "s", "z", "\u0283", "\u0292", "m", "n", "\u0272", "\u014B", "l", "\u028E", "\u0281", "\u027E", "r", "\u0279", "x", "\u03B8", "\xF0", "\u03B2", "\u0263", "h", "\xE7", "\u028F", "\u028B", "\u0255", "\u0291", "\u0267", "\u0289"].map((e5) => e5.normalize("NFD"));
      R = new Map(H2.map((e5, t2) => [e5, t2 + 1]));
      $e = R.get("\u0259");
      ce = { "\u1D7B": "\u026A", \u025A: "\u0259\u0279", \u025D: "\u025C\u0279", \u029D: "j", \u025F: "\u0261", c: "k", \u026B: "l", \u026C: "l", \u03C7: "x", \u0266: "h", \u0271: "m", \u027B: "\u0279", \u0280: "\u0281", g: "\u0261", \u0258: "\u0259", \u0275: "\xF8", \u026F: "u", \u0264: "o", q: "k", \u0294: "", \u0252: "\u0254", \u0153\u0303: "\u025B\u0303", \u0278: "f", \u0299: "b" };
      fe = { fr: { \u0251: "a", \u00E3: "\u0251\u0303", \u00F5: "\u0254\u0303", \u1EBD: "\u025B\u0303", \u0129: "\u025B\u0303", \u0169: "\u0254\u0303", \u0250\u0303: "\u0251\u0303", \u0250: "a", \u00E6: "a", \u028C: "\u0153", \u025C: "\u0153", \u026A: "i", \u028A: "u", \u0279: "\u0281", r: "\u0281", \u027E: "\u0281", x: "\u0281", \u03B8: "s", \u00F0: "z", h: "", \u03B2: "b", \u0263: "\u0261", \u028E: "lj", \u0268: "i" }, es: { \u026A: "i", \u028A: "u", \u025B: "e", \u0254: "o", \u0251: "a", \u00E6: "a", \u028C: "a", \u0259: "e", \u0250: "a", \u0279: "\u027E" }, it: { \u026A: "i", \u028A: "u", \u0251: "a", \u00E6: "a", \u028C: "a", \u0250: "a", \u0279: "r", x: "k", \u03B8: "t", h: "" }, pt: { \u026A: "i", \u028A: "u", \u028A\u0303: "\u0169", y: "j", \u00E3: "\u0250\u0303", \u0251: "a", \u00E6: "a", \u028C: "a", \u0279: "\u027E" }, ca: { \u026A: "i", \u028A: "u", \u0251: "a", \u00E6: "a", \u028C: "\u0259", \u0279: "\u027E", \u0250: "\u0259" }, ro: { \u026A: "i", \u028A: "u", \u0251: "a", \u00E6: "a", \u028C: "\u0259", \u0279: "r", \u027E: "r" }, en: { \u0250: "\u0259", r: "\u0279", x: "k", \u025B\u0303: "\u0251\u0303" } };
      le = new Set("\u02C8\u02CC\u02D0\u02D1\u203F-.|\u02B2\u02B0\u02B7' 	");
      de = [["e", "\u025B"], ["o", "\u0254"], ["\xF8", "\u0153", "\u0259"], ["i", "j"], ["u", "w"], ["y", "\u0265"], ["\u027E", "r"]];
      $ = H2.map((e5, t2) => [t2 + 1]);
      for (let e5 of de) {
        let t2 = e5.map((n3) => R.get(n3.normalize("NFD")));
        for (let n3 of t2) for (let r4 of t2) $[n3 - 1].includes(r4) || $[n3 - 1].push(r4);
      }
      B = /* @__PURE__ */ new Map();
      O = class e {
        constructor(t2, n3, r4, o, s, a, i2 = []) {
          this.text = t2;
          this.lang = n3;
          this.phonemes = r4;
          this.thresholds = o;
          this.calibrated = s;
          this.chain = a;
          this.warnings = i2;
        }
        warnings;
        toJSON() {
          return { alkove: "word", spot: U("spot"), text: this.text, lang: this.lang, phonemes: this.phonemes.map(({ ipa: t2, lang: n3, p: r4 }) => ({ ipa: t2, lang: n3, p: +r4.toFixed(4) })), thresholds: this.thresholds, calibrated: this.calibrated, chain: this.chain };
        }
        static fromJSON(t2) {
          let n3 = typeof t2 == "string" ? JSON.parse(t2) : t2;
          if (n3.alkove !== "word") throw new TypeError("not an Alkove word");
          if (n3.spot !== U("spot")) return null;
          let r4 = n3.phonemes.map((o) => ({ ...o, ids: _2(o.ipa, o.lang) ?? [] })).filter((o) => o.ids.length);
          return new e(n3.text, n3.lang, r4, n3.thresholds, n3.calibrated, n3.chain);
        }
      };
      q = (e5) => {
        if (e5 instanceof O) return e5;
        let t2 = O.fromJSON(e5);
        if (!t2) throw new h("word.outdated", `Compiled for another Spot: compile "${typeof e5 == "string" ? JSON.parse(e5).text : e5.text}" again.`);
        return t2;
      };
      pe = 0.6931471803691238;
      be = 19082149292705877e-26;
      P = new DataView(new ArrayBuffer(8));
      me = 1.5707963267341256;
      he = 6077100506506192e-26;
      ge = 0.6366197723675814;
      ye = (e5, t2) => {
        let n3 = 0;
        for (let r4 = 0; r4 < e5.length; r4++) n3 += e5[r4] * t2[r4];
        return n3;
      };
      A = class e2 {
        constructor(t2, n3 = "focus", r4 = v.model, o = []) {
          this.centers = t2;
          this.source = n3;
          this.model = r4;
          this.windows = o;
          if (!t2.length) throw new TypeError("a voiceprint needs a center");
        }
        get embedding() {
          return this.centers[0].embedding;
        }
        similarity(t2) {
          return this.closest(t2).score;
        }
        closest(t2) {
          let n3 = t2 instanceof e2 ? t2.centers : [t2], r4 = { score: -1, mine: 0, theirs: 0 };
          for (let o of this.centers) for (let s of n3) {
            let a = ye(o.id, s.id);
            a > r4.score && (r4 = { score: a, mine: o.seconds, theirs: s.seconds });
          }
          return r4;
        }
        toArray() {
          return this.centers[0].id.slice();
        }
        toJSON() {
          let t2 = (n3) => Array.from(n3, (r4) => +r4.toFixed(5));
          return { alkove: "voiceprint", model: this.model, source: this.source, centers: this.centers.map((n3) => ({ embedding: t2(n3.embedding), id: t2(n3.id), seconds: +n3.seconds.toFixed(1) })), ...this.windows.length ? { windows: we(this.windows) } : {} };
        }
        static fromJSON(t2) {
          let n3 = typeof t2 == "string" ? JSON.parse(t2) : t2;
          if (n3.alkove !== "voiceprint") throw new TypeError("not an Alkove voiceprint");
          if (n3.model !== v.model) return null;
          let r4 = n3.centers.map((o) => ({ embedding: Float32Array.from(o.embedding), id: Float32Array.from(o.id), seconds: o.seconds }));
          return new e2(r4, n3.source, n3.model, n3.windows ? ve(n3.windows) : []);
        }
        static merge(t2) {
          return new e2(t2.flatMap((n3) => n3.centers), t2.every((n3) => n3.source === "raw") ? "raw" : "focus");
        }
      };
      I = { print: [1.5, 3, 6, 12, 24], heard: [0.6, 0.9, 1.5, 3], lenient: [[0.0375, 0.0725, 0.0925, 0.1125], [0.0775, 0.1675, 0.195, 0.2275], [0.1125, 0.2375, 0.2925, 0.33], [0.155, 0.27, 0.335, 0.3725], [0.1775, 0.295, 0.365, 0.4075]], balanced: [[0.26, 0.3, 0.3325, 0.3575], [0.2975, 0.345, 0.3825, 0.41], [0.325, 0.38, 0.4225, 0.4525], [0.3475, 0.405, 0.4425, 0.475], [0.3575, 0.42, 0.465, 0.495]], strict: [[0.405, 0.4325, 0.455, 0.4725], [0.425, 0.455, 0.4775, 0.5], [0.44, 0.4725, 0.4975, 0.52], [0.4475, 0.48, 0.51, 0.5325], [0.4525, 0.4875, 0.515, 0.5375]] };
      K = class e3 {
        static verify(t2, n3, { level: r4 = "balanced" } = {}) {
          let { score: o, mine: s, theirs: a } = t2.closest(n3);
          return { same: o >= ke(r4, a, s), score: o };
        }
        static identify(t2, n3, r4 = {}) {
          let o = null;
          for (let [s, a] of Object.entries(n3)) {
            let { same: i2, score: c2 } = e3.verify(a, t2, r4);
            i2 && (!o || c2 > o.score) && (o = { who: s, score: c2 });
          }
          return o;
        }
      };
      Z = "alkove";
      E = "https://cache.alkove.invalid/";
      xe = 30;
      g = {};
      ee = false;
      L = /* @__PURE__ */ new Set();
      ot = () => g;
      at = () => void (ee = true);
      X = /* @__PURE__ */ new Set();
      Ae = () => typeof process < "u" && !!process.versions?.node && typeof window > "u";
      re = () => typeof caches < "u" && (typeof isSecureContext > "u" || isSecureContext);
      T = (e5) => Object.entries(k).find(([, t2]) => t2 === e5)?.[0] ?? "engine";
      ae2 = { confidence: 0.7, exitConfidence: 0.4, startSecs: 0.2, stopSecs: 0.6 };
      J = class {
        constructor(t2, n3 = {}, r4 = se2(n3)) {
          this.opts = n3;
          this.core = t2.processor(r4);
        }
        core;
        closed = false;
        push(t2) {
          if (this.closed) throw new Error("push after end");
          return this.core.push(t2);
        }
        end() {
          if (this.closed) throw new Error("push after end");
          this.closed = true;
          try {
            return this.core.end();
          } finally {
            this.core.release();
          }
        }
        release() {
          this.closed = true, this.core.release();
        }
      };
      D2 = 16e3;
    }
  });

  // ../../node_modules/alkove/dist/assets-27T24F6J.js
  var assets_27T24F6J_exports = {};
  __export(assets_27T24F6J_exports, {
    WORKER: () => e4,
    WORKLET: () => t
  });
  var e4, t;
  var init_assets_27T24F6J = __esm({
    "../../node_modules/alkove/dist/assets-27T24F6J.js"() {
      e4 = 'var g=(n,e)=>()=>(n&&(e=n(n=0)),e);var _,T=g(()=>{"use strict";_=class extends Error{constructor(t,r,a){super(r);this.code=t;this.cause=a}name="AlkoveError"}});var ie,le=g(()=>{"use strict";ie={focus:{name:"alkove-focus-1",file:"alkove-focus-1.alk",bytes:2320032,sha256:"25028c1f9faf765ccab4076716b5e8a8e756cd7662babd2bc078951982df5ce4",revision:"bb6db3ecd63f322565c1b625635c762b1a5797cd"},cue:{name:"alkove-cue-1",file:"alkove-cue-1.alk",bytes:1334468,sha256:"b5b7b3e239203eac95bb4510ae7a9c057e79959926dfb64665f46eccc1e4d3de",revision:"0b404bbf29f3480ad7539de8bcbf36ea4b89a5b5"},spot:{name:"alkove-spot-1",file:"alkove-spot-1.alk",bytes:553664,sha256:"946110dd1bd3ff9092d551c1f8d828dbe3e1f0cc9c1e00f63cfe7400ef6e66cd",revision:"18c30629f26ffcfba5987663c144471b23a08945"},"spot-fr":{name:"alkove-spot-1",file:"alkove-spot-1-fr.alk",bytes:339107,sha256:"4a203e4cc5499ff0f1dfa8741058a6313067faa919ea61b9455ee7b2d8be91b4",revision:"18c30629f26ffcfba5987663c144471b23a08945"},"spot-en":{name:"alkove-spot-1",file:"alkove-spot-1-en.alk",bytes:339107,sha256:"52bf84fbed6728cb2a604ad04fa00bc901c720774e6a9c7278bcf48e7e3225c7",revision:"18c30629f26ffcfba5987663c144471b23a08945"},"spot-es":{name:"alkove-spot-1",file:"alkove-spot-1-es.alk",bytes:339107,sha256:"2098eb29c1ada3f2da6254ce083133a3e1e2893fec663479cad0b7ab6081d168",revision:"18c30629f26ffcfba5987663c144471b23a08945"},"spot-pt":{name:"alkove-spot-1",file:"alkove-spot-1-pt.alk",bytes:339107,sha256:"84803c861590c8698214edf4a55a47f58a1c7a518eebf6b4a75511d600866ce9",revision:"18c30629f26ffcfba5987663c144471b23a08945"},"spot-it":{name:"alkove-spot-1",file:"alkove-spot-1-it.alk",bytes:339107,sha256:"573a65d7f96c4bf4a78192530f68cb8776d434e6699e7c3d97e6edf60278803d",revision:"18c30629f26ffcfba5987663c144471b23a08945"},"spot-ca":{name:"alkove-spot-1",file:"alkove-spot-1-ca.alk",bytes:339107,sha256:"1d2adb0ec5855f627cdab8e974cbb67088a1a46189572acdee3d39f0953df1ba",revision:"18c30629f26ffcfba5987663c144471b23a08945"},"spot-ro":{name:"alkove-spot-1",file:"alkove-spot-1-ro.alk",bytes:339107,sha256:"73991a8e2c9e32c9438e64d7715b35af08cee033ae434ed9fe4d6e6b518581e3",revision:"18c30629f26ffcfba5987663c144471b23a08945"},"spot-de":{name:"alkove-spot-1",file:"alkove-spot-1-de.alk",bytes:339107,sha256:"4a3bba1d1a5da91998510c5dd7fdf7800390825f24ea33edadd433ede81722bf",revision:"18c30629f26ffcfba5987663c144471b23a08945"},"spot-nl":{name:"alkove-spot-1",file:"alkove-spot-1-nl.alk",bytes:339107,sha256:"717ecc565d224254ce43a6fddfc259c7b3099011f10ef20af29c4b925cf67285",revision:"18c30629f26ffcfba5987663c144471b23a08945"},"spot-pl":{name:"alkove-spot-1",file:"alkove-spot-1-pl.alk",bytes:339107,sha256:"891cb9c5596876975c2ea7b7023ac94c4c4972b6441cca902925eb31dcf6038a",revision:"18c30629f26ffcfba5987663c144471b23a08945"},"spot-sv":{name:"alkove-spot-1",file:"alkove-spot-1-sv.alk",bytes:339107,sha256:"fdbe462b8fca971c90f727c3494286ad849a914d9271903be818a35040b72f5e",revision:"18c30629f26ffcfba5987663c144471b23a08945"},"spot-lang":{name:"alkove-spot-1",file:"alkove-spot-1-lang.alk",bytes:264161,sha256:"69b8bbb2d788c54056eefbf534d8fc2dab1e1215684a1a8dc3a5fdbaae6f147b",revision:"18c30629f26ffcfba5987663c144471b23a08945"},timbre:{name:"alkove-timbre-1",file:"alkove-timbre-1.alk",bytes:970064,sha256:"fc94dfff533f1a4fb2abea172c1f5ff7a92cc00c6331275ea1a26e38f877b0e8",revision:"c4770d4575c7e37306708351b18b39fb211b2c14"},"lex-fr":{name:"alkove-lex-1",file:"alkove-lex-1-fr.alk",bytes:1252088,sha256:"280f64fa48509f44893ec13a7000ebf321c54fd4d732f0bffd173777bc8847b5",revision:"df4cac7735c505b5506e245a97d50cf204af1eb1"},"lex-en":{name:"alkove-lex-1",file:"alkove-lex-1-en.alk",bytes:1465760,sha256:"37029e330b7afc3984784a39e4577f6a0e0cb33037adb8070cbd283d06cbabe0",revision:"df4cac7735c505b5506e245a97d50cf204af1eb1"},"lex-es":{name:"alkove-lex-1",file:"alkove-lex-1-es.alk",bytes:386680,sha256:"01ba0aeb04b7d4cfe216e620d65f009849ef4ab841f8ce98b9a20e35df07dcf1",revision:"df4cac7735c505b5506e245a97d50cf204af1eb1"},"lex-pt":{name:"alkove-lex-1",file:"alkove-lex-1-pt.alk",bytes:1470971,sha256:"1af83d0d607c16972e05c990ea7c803ce614a6df4ea93a001cbc55748c4a4c85",revision:"df4cac7735c505b5506e245a97d50cf204af1eb1"},"lex-it":{name:"alkove-lex-1",file:"alkove-lex-1-it.alk",bytes:1190010,sha256:"0a88b0616927675f588ae7a81a3b25813a642d10534ff5dc475d796c57e7387b",revision:"df4cac7735c505b5506e245a97d50cf204af1eb1"},"lex-ca":{name:"alkove-lex-1",file:"alkove-lex-1-ca.alk",bytes:1157080,sha256:"4b6f0bb9dcbadfd0efaf4065acde4b974b59e5502f1ecd8818332d0189253b8a",revision:"df4cac7735c505b5506e245a97d50cf204af1eb1"},"lex-ro":{name:"alkove-lex-1",file:"alkove-lex-1-ro.alk",bytes:369425,sha256:"6c49c0bfb3b9ac55f6483b0ec0e05cd62ba975a32923dff794a4a76a0dfa7d45",revision:"df4cac7735c505b5506e245a97d50cf204af1eb1"},"lex-de":{name:"alkove-lex-1",file:"alkove-lex-1-de.alk",bytes:1356248,sha256:"64ed6add4fb369f1b1a9a43c1028d570d1ae740e37a2163417bbe6d9fa997d88",revision:"df4cac7735c505b5506e245a97d50cf204af1eb1"},"lex-nl":{name:"alkove-lex-1",file:"alkove-lex-1-nl.alk",bytes:1147472,sha256:"5e05ffd8ac66047cd1049dc1aa98c1b9ef086eb94fc575eb8440a5beef1db683",revision:"df4cac7735c505b5506e245a97d50cf204af1eb1"},"lex-pl":{name:"alkove-lex-1",file:"alkove-lex-1-pl.alk",bytes:395038,sha256:"f4250c033c1555d8076bd7b15884741accde3f88a751ae44f08972de88e89de4",revision:"df4cac7735c505b5506e245a97d50cf204af1eb1"},"lex-sv":{name:"alkove-lex-1",file:"alkove-lex-1-sv.alk",bytes:1171030,sha256:"58fd5c019711e2604f204618d79bd0c744bb31acda6af45cd758699a7b945f56",revision:"df4cac7735c505b5506e245a97d50cf204af1eb1"}}});var A,ce,ue,U,F,E=g(()=>{"use strict";le();A=16e3,ce=ie,ue={chunk:256,print:192,lag:256},U=n=>`${ce[n].name}@${ce[n].sha256.slice(0,12)}`,F={model:U("timbre"),window:24e3,min:1400,max:32e3,dim:192}});function Ge(n){let e=de.get(n);if(!e){let t=Object.entries({...je,...Qe[n]??{}}).map(([r,a])=>[r.normalize("NFD"),a.normalize("NFD")]);de.set(n,e=new Map(t))}return e}function he(n){let e=[];for(let t of n.normalize("NFD")){if(/\\p{M}/u.test(t)){t==="\\u0303"&&e.length&&(e[e.length-1]+=t);continue}e.push(t)}return e}function fe(n,e=""){let t=Ge(e),r=[];for(let a of he(n.replace(/\\([^)]*\\)/g," ").replace(/\u200D/g,"").replace(/\\s+/g," ")))if(!Be.has(a))for(let o of he(t.get(a)??a)){o=t.get(o)??o;let s=ee.get(o);if(!s)return null;r[r.length-1]!==s&&r.push(s)}return r}var me,ee,wt,je,Qe,Be,qe,pe,de,be=g(()=>{"use strict";me=["i","y","\\u0268","u","e","\\xF8","\\u0259","o","\\u025B","\\u0153","\\u0254","a","\\u0251","\\xE6","\\u028C","\\u026A","\\u028A","\\u0250","\\u025C","\\u025B\\u0303","\\u0251\\u0303","\\u0254\\u0303","\\u0250\\u0303","\\u1EBD","\\u0129","\\xF5","\\u0169","j","w","\\u0265","p","b","t","d","k","\\u0261","f","v","s","z","\\u0283","\\u0292","m","n","\\u0272","\\u014B","l","\\u028E","\\u0281","\\u027E","r","\\u0279","x","\\u03B8","\\xF0","\\u03B2","\\u0263","h","\\xE7","\\u028F","\\u028B","\\u0255","\\u0291","\\u0267","\\u0289"].map(n=>n.normalize("NFD")),ee=new Map(me.map((n,e)=>[n,e+1])),wt=ee.get("\\u0259"),je={"\\u1D7B":"\\u026A",\\u025A:"\\u0259\\u0279",\\u025D:"\\u025C\\u0279",\\u029D:"j",\\u025F:"\\u0261",c:"k",\\u026B:"l",\\u026C:"l",\\u03C7:"x",\\u0266:"h",\\u0271:"m",\\u027B:"\\u0279",\\u0280:"\\u0281",g:"\\u0261",\\u0258:"\\u0259",\\u0275:"\\xF8",\\u026F:"u",\\u0264:"o",q:"k",\\u0294:"",\\u0252:"\\u0254",\\u0153\\u0303:"\\u025B\\u0303",\\u0278:"f",\\u0299:"b"},Qe={fr:{\\u0251:"a",\\u00E3:"\\u0251\\u0303",\\u00F5:"\\u0254\\u0303",\\u1EBD:"\\u025B\\u0303",\\u0129:"\\u025B\\u0303",\\u0169:"\\u0254\\u0303",\\u0250\\u0303:"\\u0251\\u0303",\\u0250:"a",\\u00E6:"a",\\u028C:"\\u0153",\\u025C:"\\u0153",\\u026A:"i",\\u028A:"u",\\u0279:"\\u0281",r:"\\u0281",\\u027E:"\\u0281",x:"\\u0281",\\u03B8:"s",\\u00F0:"z",h:"",\\u03B2:"b",\\u0263:"\\u0261",\\u028E:"lj",\\u0268:"i"},es:{\\u026A:"i",\\u028A:"u",\\u025B:"e",\\u0254:"o",\\u0251:"a",\\u00E6:"a",\\u028C:"a",\\u0259:"e",\\u0250:"a",\\u0279:"\\u027E"},it:{\\u026A:"i",\\u028A:"u",\\u0251:"a",\\u00E6:"a",\\u028C:"a",\\u0250:"a",\\u0279:"r",x:"k",\\u03B8:"t",h:""},pt:{\\u026A:"i",\\u028A:"u",\\u028A\\u0303:"\\u0169",y:"j",\\u00E3:"\\u0250\\u0303",\\u0251:"a",\\u00E6:"a",\\u028C:"a",\\u0279:"\\u027E"},ca:{\\u026A:"i",\\u028A:"u",\\u0251:"a",\\u00E6:"a",\\u028C:"\\u0259",\\u0279:"\\u027E",\\u0250:"\\u0259"},ro:{\\u026A:"i",\\u028A:"u",\\u0251:"a",\\u00E6:"a",\\u028C:"\\u0259",\\u0279:"r",\\u027E:"r"},en:{\\u0250:"\\u0259",r:"\\u0279",x:"k",\\u025B\\u0303:"\\u0251\\u0303"}},Be=new Set("\\u02C8\\u02CC\\u02D0\\u02D1\\u203F-.|\\u02B2\\u02B0\\u02B7\' 	"),qe=[["e","\\u025B"],["o","\\u0254"],["\\xF8","\\u0153","\\u0259"],["i","j"],["u","w"],["y","\\u0265"],["\\u027E","r"]],pe=me.map((n,e)=>[e+1]);for(let n of qe){let e=n.map(t=>ee.get(t.normalize("NFD")));for(let t of e)for(let r of e)pe[t-1].includes(r)||pe[t-1].push(r)}de=new Map});function S(n){let e=[];for(let t of n)for(let r of t?.phonemes??[]){let a=r.lang||t.lang?.[0];a&&!e.includes(a)&&e.push(a)}return e}var I,L,W=g(()=>{"use strict";T();E();be();I=class n{constructor(e,t,r,a,o,s,i=[]){this.text=e;this.lang=t;this.phonemes=r;this.thresholds=a;this.calibrated=o;this.chain=s;this.warnings=i}warnings;toJSON(){return{alkove:"word",spot:U("spot"),text:this.text,lang:this.lang,phonemes:this.phonemes.map(({ipa:e,lang:t,p:r})=>({ipa:e,lang:t,p:+r.toFixed(4)})),thresholds:this.thresholds,calibrated:this.calibrated,chain:this.chain}}static fromJSON(e){let t=typeof e=="string"?JSON.parse(e):e;if(t.alkove!=="word")throw new TypeError("not an Alkove word");if(t.spot!==U("spot"))return null;let r=t.phonemes.map(a=>({...a,ids:fe(a.ipa,a.lang)??[]})).filter(a=>a.ids.length);return new n(t.text,t.lang,r,t.thresholds,t.calibrated,t.chain)}},L=n=>{if(n instanceof I)return n;let e=I.fromJSON(n);if(!e)throw new _("word.outdated",`Compiled for another Spot: compile "${typeof n=="string"?JSON.parse(n).text:n.text}" again.`);return e}});var z,ge=g(()=>{"use strict";z=class{constructor(e){this.size=e;this.buf=new Float32Array(e)}buf;fill=0;push(e,t){let r=0;for(;r<e.length;){let a=Math.min(this.size-this.fill,e.length-r);this.buf.set(e.subarray(r,r+a),this.fill),this.fill+=a,r+=a,this.fill===this.size&&(this.fill=0,t(this.buf))}}get pending(){return this.fill}reset(){this.fill=0}}});var D,te=g(()=>{"use strict";D={confidence:.7,exitConfidence:.4,startSecs:.2,stopSecs:.6}});var y,Ke,ke,J,ve=g(()=>{"use strict";E();ge();te();y=ue.chunk,Ke=["silence","forced","wake"],ke=n=>new Uint8Array(n.buffer,n.byteOffset,n.byteLength),J=class{constructor(e,t,r,a={}){this.alk=e;let o={gate:!1,normalize:!0,strength:1,sleep:!0,...a},s={...D,...a.speech},i=a.lowPower===void 0?-1:+a.lowPower,u=(d,l)=>e.x.alk_chain(t.ptr,r.ptr,+o.gate,+o.normalize,+o.sleep,o.strength,s.confidence,s.exitConfidence,s.startSecs,s.stopSecs,d,l,i),p=a.print?Float32Array.from(a.print):null;this.ptr=p?e.with(ke(p),d=>u(d,p.length)):u(0,0),this.ptr||e.fail("chain"),this.delay=e.x.alk_chain_get(this.ptr,4)}delay;ptr;hops=new z(y);mix=new Float32Array(y);focusOut=new Float32Array(y);onFocus=null;onCue=null;get speaking(){return this.alk.x.alk_chain_get(this.ptr,0)===1}get sleeping(){return this.alk.x.alk_chain_get(this.ptr,1)===1}get time(){return this.alk.x.alk_chain_get(this.ptr,2)}get gainDb(){return this.alk.x.alk_chain_get(this.ptr,3)}release(){this.ptr&&this.alk.x.alk_chain_free(this.ptr),this.ptr=0}setPrint(e){let t=this.alk.x;if(!e)t.alk_chain_print(this.ptr,0,0);else{let r=Float32Array.from(e);this.alk.with(ke(r),a=>t.alk_chain_print(this.ptr,a,r.length))<0&&this.alk.fail("print")}}setStrength(e){this.alk.x.alk_chain_strength(this.ptr,e)}setEnabled(e){this.alk.x.alk_chain_enabled(this.ptr,+e)}step(e,t){if(this.hops.pending||e.length!==y)throw new RangeError("step() takes whole hops only");return this.hop(e,t)}push(e,t){let r=new Float32Array(Math.floor((this.hops.pending+e.length)/y)*y),a=0;return this.hops.push(e,o=>{r.set(this.hop(o,t),a),a+=y}),r}hop(e,t){let{alk:r,ptr:a}=this,o=r.x;new Float32Array(r.heap,o.alk_chain_hop(a),y).set(e);let s=o.alk_chain_step(a);this.mix.set(new Float32Array(r.heap,s,y));let i=new Float64Array(r.heap,o.alk_chain_events(a),4*o.alk_chain_event_count(a)).slice();for(let u=0;u<i.length;u+=4){let[p,d,l]=[i[u+1],i[u+2],i[u+3]];switch(i[u]){case 0:t({type:"speechstart",start:p});break;case 1:t({type:"speechend",start:p,end:d});break;case 2:t({type:"idle",asleep:p===1,at:d});break;case 3:t({type:"diag",code:"focus.print",level:"info",data:{print:p===1,after:d,why:Ke[l]}});break;case 5:this.onFocus&&(this.focusOut.set(new Float32Array(r.heap,o.alk_chain_focus(a),y)),this.onFocus(this.focusOut,p));break;case 6:this.onCue?.(p,d);break;case 10:t({type:"diag",code:"focus.mode",level:p===1&&d===1?"info":"warn",data:{focus:p===1,separator:d===1,threads:l}})}}return this.mix}}});function Ze(n){let e=[],t=[],r=0,a=()=>{e.length&&(t.push(Uint8Array.from(e)),r+=e.length,e.length=0)},o=l=>{a(),t.push(l),r+=l.length},s=l=>e.push(l&255,l>>>8&255,l>>>16&255,l>>>24),i=l=>{let b=Xe.encode(l);s(b.length),o(b)},u=l=>{if(l==null)e.push(0);else if(typeof l=="boolean")e.push(l?2:1);else if(typeof l=="number")e.push(3),o(new Uint8Array(Float64Array.of(l).buffer));else if(typeof l=="string")e.push(4),i(l);else if(l instanceof Uint8Array)e.push(7),s(l.length),o(l.slice());else if(l instanceof Float32Array)e.push(8),s(l.length),o(new Uint8Array(l.slice().buffer));else if(Array.isArray(l)||ArrayBuffer.isView(l)){let b=Array.from(l);e.push(5),s(b.length);for(let m of b)u(m)}else{let b=Object.entries(l).filter(([,m])=>m!==void 0);e.push(6),s(b.length);for(let[m,k]of b)i(m),u(k)}};u(n),a();let p=new Uint8Array(r),d=0;for(let l of t)p.set(l,d),d+=l.length;return p}function et(n){let e=new DataView(n.buffer,n.byteOffset,n.byteLength),t=0,r=()=>(t+=4,e.getUint32(t-4,!0)),a=()=>{let s=r();return t+=s,Ye.decode(n.subarray(t-s,t))},o=()=>{switch(n[t++]){case 0:return null;case 1:return!1;case 2:return!0;case 3:return t+=8,e.getFloat64(t-8,!0);case 4:return a();case 5:return Array.from({length:r()},o);case 6:return Object.fromEntries(Array.from({length:r()},()=>[a(),o()]));case 7:{let s=r();return t+=s,n.slice(t-s,t)}case 8:{let s=r();return t+=4*s,new Float32Array(n.slice(t-4*s,t).buffer)}default:throw new Error("bad value from the core")}};return o()}function f(n,e){let t=Ze(e),r=n.x.alk_value_in(t.length);new Uint8Array(n.heap,r,t.length).set(t)}function h(n,e){let t=et(new Uint8Array(n.heap,n.x.alk_value_out(),n.x.alk_value_len()).slice());if(e>=0)return t;let r=t;throw r.kind==="TypeError"?new TypeError(r.message):r.kind==="RangeError"?new RangeError(r.message):r.kind==="AlkoveError"?new _(r.code,r.message):new Error(r.message)}function ye(n,e,t,r,a){return f(n,{text:t,lang:r,chain:a}),h(n,n.x.alk_compile(e?.handle??0))}function we(n,e,t,r){return f(n,{spec:t,langs:r}),h(n,n.x.alk_commands(e.handle))}function _e(n,e,t,r,a,o){f(n,o);let s=h(n,w(n,a,(i,u)=>n.x.alk_recording_print(e.ptr,t.ptr,r.ptr,i,u)));return s?Array.from(s):null}function xe(n,e){return f(n,e),h(n,n.x.alk_voiceprint())}var Xe,Ye,c,w,$,R,H,j,Q,B,q,G,K,Ae=g(()=>{"use strict";T();Xe=new TextEncoder,Ye=new TextDecoder;c=n=>{if(!n)throw new Error("used after release");return n},w=(n,e,t)=>n.with(new Uint8Array(e.buffer,e.byteOffset,e.byteLength),r=>t(r,e.length)),$=class{constructor(e,t){this.alk=e;this.ptr=e.x.alk_lex(t.ptr),this.ptr||e.fail("lex")}ptr;get handle(){return this.ptr}phonemize(e,t){return f(this.alk,{texts:e,lang:t}),h(this.alk,this.alk.x.alk_lex_phonemize(c(this.ptr)))}add(e){h(this.alk,this.alk.x.alk_lex_add(c(this.ptr),e.ptr))}release(){this.ptr&&this.alk.x.alk_lex_free(this.ptr),this.ptr=0}},R=class{constructor(e,t,r){this.alk=e;this.ptr=e.x.alk_spot(t.ptr,r.ptr),this.ptr||e.fail("spot")}ptr;langs=[];all=[];head=!1;get handle(){return c(this.ptr)}add(e){let t=h(this.alk,this.alk.x.alk_spot_add(c(this.ptr),e.ptr));return this.langs.includes(t)||this.langs.push(t),this.all.includes(t)||this.all.push(t),t}addLangs(e){let t=e.filter(r=>!this.all.includes(r));t.length&&(f(this.alk,t),h(this.alk,this.alk.x.alk_spot_langs(c(this.ptr))),this.all.push(...t))}setLang(e){h(this.alk,this.alk.x.alk_spot_lang(c(this.ptr),e.ptr)),this.head=!0}release(){this.ptr&&this.alk.x.alk_spot_free(this.ptr),this.ptr=0}};H=class{constructor(e,t,r){this.alk=e;f(e,r),this.ptr=e.x.alk_processor(t.focus?.ptr??0,t.cue?.ptr??0,t.spot?.handle??0,t.timbre?.ptr??0),this.ptr||e.fail("processor")}ptr;part(e){let{x:t}=this.alk,r=h(this.alk,e),a=new Float32Array(this.alk.heap,t.alk_processor_audio(c(this.ptr)),t.alk_processor_audio_len(c(this.ptr))).slice(),{start:o,...s}=r;return{start:o,audio:a,...s}}push(e){return this.part(w(this.alk,e,(t,r)=>this.alk.x.alk_processor_push(c(this.ptr),t,r)))}end(){return this.part(this.alk.x.alk_processor_end(c(this.ptr)))}release(){this.ptr&&this.alk.x.alk_processor_free(this.ptr),this.ptr=0}},j=class{constructor(e,t,r,a){this.alk=e;f(e,{words:r,context:a}),this.ptr=e.x.alk_listener(t.handle),this.ptr||e.fail("listener")}ptr;setWords(e,t){f(this.alk,{words:e,context:t}),h(this.alk,this.alk.x.alk_listener_words(c(this.ptr)))}push(e){return h(this.alk,w(this.alk,e,(t,r)=>this.alk.x.alk_listener_push(c(this.ptr),t,r)))}release(){this.ptr&&this.alk.x.alk_listener_free(this.ptr),this.ptr=0}},Q=class{constructor(e,t,r,a,o){this.alk=e;f(e,{word:r,takes:a,chain:o}),this.ptr=e.x.alk_enroller(t.handle),this.ptr||e.fail("enroller")}ptr;push(e){return h(this.alk,w(this.alk,e,(t,r)=>this.alk.x.alk_enroller_push(c(this.ptr),t,r)))}result(){return h(this.alk,this.alk.x.alk_enroller_result(c(this.ptr)))}release(){this.ptr&&this.alk.x.alk_enroller_free(this.ptr),this.ptr=0}},B=class{constructor(e,t){this.alk=e;this.ptr=e.x.alk_timbre(t.ptr),this.ptr||e.fail("timbre")}ptr;get handle(){return this.ptr}windows(e){return h(this.alk,w(this.alk,e,(t,r)=>this.alk.x.alk_timbre_windows(c(this.ptr),t,r)))}embed(e,t){return f(this.alk,{source:t}),h(this.alk,w(this.alk,e,(r,a)=>this.alk.x.alk_timbre_embed(c(this.ptr),r,a)))}release(){this.ptr&&this.alk.x.alk_timbre_free(this.ptr),this.ptr=0}};q=class{constructor(e,t,r){this.alk=e;f(e,{source:t,start:r}),this.ptr=e.x.alk_learner(),this.ptr||e.fail("learner")}ptr;learn(e,t){return h(this.alk,w(this.alk,t,(r,a)=>this.alk.x.alk_learner_learn(c(this.ptr),e.handle,r,a)))}offer(e,t){return h(this.alk,w(this.alk,t,(r,a)=>this.alk.x.alk_learner_offer(c(this.ptr),e.handle,r,a)))}progress(){return h(this.alk,this.state()).progress}ready(){return h(this.alk,this.state()).ready}state(){return this.alk.x.alk_learner_state(c(this.ptr))}voiceprint(e=!1){return h(this.alk,this.alk.x.alk_learner_voiceprint(c(this.ptr),+e))}forget(){this.alk.x.alk_learner_forget(c(this.ptr))}release(){this.ptr&&this.alk.x.alk_learner_free(this.ptr),this.ptr=0}},G=class{constructor(e,t,r){this.alk=e;f(e,r),this.ptr=e.x.alk_pipeline(t.focus?.ptr??0,t.cue?.ptr??0,t.spot?.handle??0),this.ptr||e.fail("pipeline")}ptr;out=new Float32Array(256);step(e,t){let{alk:r}=this,a=c(this.ptr);new Float32Array(r.heap,r.x.alk_pipeline_hop(a),256).set(e);let o=r.x.alk_pipeline_step(a,t);return this.out.set(new Float32Array(r.heap,o,256)),this.out}spent(e){this.alk.x.alk_pipeline_spent(c(this.ptr),e)}spot(e){h(this.alk,this.alk.x.alk_pipeline_spot(c(this.ptr),e.handle))}timbre(e){this.alk.x.alk_pipeline_timbre(c(this.ptr),e.ptr)<0&&this.alk.fail("pipeline.timbre")}raw(e){new Float32Array(this.alk.heap,this.alk.x.alk_pipeline_hop(c(this.ptr)),256).set(e),this.alk.x.alk_pipeline_raw(c(this.ptr))}outs(){return this.alk.x.alk_pipeline_pending(c(this.ptr))?h(this.alk,this.alk.x.alk_pipeline_outs(c(this.ptr))):[]}verified(e,t,r){this.alk.x.alk_pipeline_verified(c(this.ptr),e,+t,r)}set(e){f(this.alk,e),h(this.alk,this.alk.x.alk_pipeline_set(c(this.ptr)))}record(e){h(this.alk,this.alk.x.alk_pipeline_record(c(this.ptr),e))}recent(){return h(this.alk,this.alk.x.alk_pipeline_recent(c(this.ptr)))}stats(){return h(this.alk,this.alk.x.alk_pipeline_stats(c(this.ptr)))}get time(){return this.alk.x.alk_pipeline_get(c(this.ptr),0)}get sleeping(){return this.alk.x.alk_pipeline_get(c(this.ptr),1)===1}get gainDb(){return this.alk.x.alk_pipeline_get(c(this.ptr),2)}get hops(){return this.alk.x.alk_pipeline_get(c(this.ptr),3)}get chained(){return this.alk.x.alk_pipeline_get(c(this.ptr),4)===1}release(){this.ptr&&this.alk.x.alk_pipeline_free(this.ptr),this.ptr=0}},K=class{constructor(e,t){this.alk=e;f(e,{reference:t}),this.ptr=e.x.alk_coach(),this.ptr||e.fail("coach")}ptr;learner(e){return f(this.alk,{start:e}),h(this.alk,this.alk.x.alk_coach_learner(c(this.ptr)))}forget(){this.alk.x.alk_coach_forget(c(this.ptr))}window(e,t,r,a){return h(this.alk,w(this.alk,t,(o,s)=>this.alk.x.alk_coach_window(c(this.ptr),e.handle,o,s,r,a)))}verify(e,t){return h(this.alk,w(this.alk,t,(r,a)=>this.alk.x.alk_coach_verify(c(this.ptr),e.handle,r,a)))}release(){this.ptr&&this.alk.x.alk_coach_free(this.ptr),this.ptr=0}}});var X,Me=g(()=>{"use strict";T();W();ve();Ae();X=class{constructor(e,t){this.alk=e;this.bytes=t}models=new Map;calls=new Map;lexer=null;spotter=null;bare=null;voices=null;has(e){return this.models.has(e)}model(e){let t=this.models.get(e);return t||this.models.set(e,t=this.alk.model(this.bytes(e))),t}langModel(e){try{return this.model(e)}catch(t){throw new _("models.missing",`${e} was not loaded: load the languages the words use.`,t)}}stream(e){return this.model(e).session()}chain(e){return new J(this.alk,this.model("focus"),this.model("cue"),e)}processor(e){let t=!!e.focus,r=e.spot?this.bareSpot(S(e.spot.words??[])):void 0,a={focus:t?this.model("focus"):void 0,cue:t||e.cue?this.model("cue"):void 0,spot:r,timbre:t?this.model("timbre"):void 0};return new H(this.alk,a,e)}recordingPrint(e,t){return _e(this.alk,this.model("focus"),this.model("cue"),this.model("timbre"),e,t)}listener(e,t){return new j(this.alk,this.bareSpot(S(e)),e,t)}enroller(e,t,r){return new Q(this.alk,this.bareSpot(S([e])),e,t,r)}lex(e){for(let t of e)this.lexer?this.lexer.add(this.langModel(`lex-${t}`)):this.lexer=new $(this.alk,this.langModel(`lex-${t}`));if(!this.lexer)throw new _("models.missing","Lex needs a language.");return this.lexer}spot(e,t=[]){let r=this.tops(this.spotter??=new R(this.alk,this.model("cue"),this.model("spot")),e);if(r.addLangs(t),!r.head&&r.all.length>1){let a=this.sent("spot-lang");a&&r.setLang(a)}return r}bareSpot(e){return this.tops(this.bare??=new R(this.alk,this.model("cue"),this.model("spot")),e)}tops(e,t){for(let r of t)e.langs.includes(r)||e.add(this.langModel(`spot-${r}`));return e}sent(e){try{return this.model(e)}catch{return null}}timbre(){return this.voices??=new B(this.alk,this.model("timbre"))}learner(e,t){return new q(this.alk,e,t)}pipeline(e){let t=!!e.chain,r=[...e.words??[],...e.enroll?[e.enroll.word]:[]],a=e.langs??[],o=r.length||a.length?this.spot(S(r),a):void 0,s=new G(this.alk,{focus:t?this.model("focus"):void 0,cue:t?this.model("cue"):void 0,spot:o},e);return t&&s.timbre(this.model("timbre")),s}coach(e){return new K(this.alk,e)}voiceprint(e){return xe(this.alk,e)}compile(e,t,r){return ye(this.alk,/^\\s*\\/.+\\/\\s*$/.test(e)?null:this.lex(t),e,t,r)}commands(e,t){return we(this.alk,this.lex(t),e,[...t])}net(e,t){let r=`${e} ${t??""}`,a=this.calls.get(r);a||this.calls.set(r,a=this.model(e).session(t));let o=a;return{run:(s,i)=>o.call(s,i),reset:()=>o.reset()}}release(){this.lexer?.release(),this.spotter?.release(),this.bare?.release(),this.voices?.release(),this.lexer=null,this.spotter=null,this.bare=null,this.voices=null;for(let e of this.calls.values())e.release();for(let e of this.models.values())e.release();this.calls.clear(),this.models.clear()}}});var N,Y,re,ne,Fe=g(()=>{"use strict";N=class extends Error{},Y=class n{constructor(e){this.x=e}static async create(e){let t=await WebAssembly.instantiate(e,{});return new n(t.exports)}get heap(){return this.x.memory.buffer}with(e,t){let r=this.x.alk_alloc(e.length);new Uint8Array(this.heap,r,e.length).set(e);try{return t(r,e.length)}finally{this.x.alk_free(r,e.length)}}fail(e){let r=this.x.alk_alloc(512);try{let a=this.x.alk_error(r,512);throw new N(`${e}: ${new TextDecoder().decode(new Uint8Array(this.heap,r,a))}`)}finally{this.x.alk_free(r,512)}}model(e){return new re(this,e)}},re=class{constructor(e,t){this.alk=e;let r=e.x;this.ptr=e.with(t,(s,i)=>r.alk_model(s,i)),this.ptr||e.fail("model");let a=r.alk_alloc(256),o=s=>new TextDecoder().decode(new Uint8Array(e.heap,a,s));try{this.plans=Array.from({length:r.alk_plans(this.ptr)},(s,i)=>{let u=d=>Array.from({length:r.alk_io_count(this.ptr,i,d)},(l,b)=>{let m=o(r.alk_io_name(this.ptr,i,d,b,a,256)),k=r.alk_io_shape(this.ptr,i,d,b,a,64),oe=Array.from(new Uint32Array(e.heap,a,k));return{name:m,dims:oe,size:oe.reduce(($e,He)=>$e*He,1)}}),p=u(0);return{index:i,name:o(r.alk_plan_name(this.ptr,i,a,256)),inputs:p,outputs:u(1),variable:p[r.alk_variable(this.ptr,i)]?.name??null}})}finally{r.alk_free(a,256)}}ptr;plans;session(e){let t=e===void 0?this.plans[0]:this.plans.find(r=>r.name===e);if(!t)throw new N(`no plan named ${e}`);return new ne(this,t)}release(){this.alk.x.alk_model_free(this.ptr)}},ne=class{constructor(e,t){this.model=e;this.plan=t;let{alk:r}=e,a=r.x;this.ptr=a.alk_session(e.ptr,t.index),this.ptr||r.fail("session");let o=new TextEncoder;for(let[s,i]of[[t.inputs,a.alk_input],[t.outputs,a.alk_output]])for(let u of s)this.at.set(u.name,{...u,p:r.with(o.encode(u.name),(p,d)=>i(this.ptr,p,d))})}ptr;at=new Map;io(e){let t=this.at.get(e);if(!t)throw new N(`no tensor named ${e}`);return t}f32(e){let t=this.io(e);return new Float32Array(this.model.alk.heap,t.p,t.size)}run(){this.model.alk.x.alk_run(this.ptr)}reset(){this.model.alk.x.alk_state_clear(this.ptr)}call(e,t=this.plan.outputs.map(r=>r.name)){let{alk:r}=this.model,{variable:a}=this.plan;for(let s of this.plan.inputs){let i=e[s.name];if(!i)throw new N(`missing input ${s.name}`);if(s.name===a)r.x.alk_set_len(this.ptr,i.data.length)!==0&&r.fail(s.name);else if(i.data.length!==s.size)throw new N(`${s.name}: ${i.data.length} values for ${s.size}`);this.f32(s.name).set(i.data)}this.run();let o={};for(let s of t)o[s]={data:this.f32(s).slice(),dims:[...this.io(s).dims]};return o}release(){this.model.alk.x.alk_session_free(this.ptr),this.at.clear()}}});function rt(n){let e=new Uint8Array(n.length*2*(F.dim+4)),t=new DataView(e.buffer),r=0;for(let o of n)for(let s of[o.embedding,o.id]){let i=1e-9;for(let u of s)i=Math.max(i,Math.abs(u));t.setFloat32(r,i/127,!0),r+=4;for(let u of s)t.setInt8(r++,Math.round(u/i*127))}let a="";for(let o of e)a+=String.fromCharCode(o);return btoa(a)}function nt(n){let e=atob(n),t=Uint8Array.from(e,s=>s.charCodeAt(0)),r=new DataView(t.buffer),a=[],o=0;for(;o+2*(F.dim+4)<=t.length;){let s=[];for(let i=0;i<2;i++){let u=r.getFloat32(o,!0);o+=4;let p=new Float32Array(F.dim);for(let d=0;d<p.length;d++)p[d]=r.getInt8(o++)*u;s.push(p)}a.push({embedding:s[0],id:s[1],seconds:F.window/A})}return a}var tt,V,Se=g(()=>{"use strict";E();tt=(n,e)=>{let t=0;for(let r=0;r<n.length;r++)t+=n[r]*e[r];return t},V=class n{constructor(e,t="focus",r=F.model,a=[]){this.centers=e;this.source=t;this.model=r;this.windows=a;if(!e.length)throw new TypeError("a voiceprint needs a center")}get embedding(){return this.centers[0].embedding}similarity(e){return this.closest(e).score}closest(e){let t=e instanceof n?e.centers:[e],r={score:-1,mine:0,theirs:0};for(let a of this.centers)for(let o of t){let s=tt(a.id,o.id);s>r.score&&(r={score:s,mine:a.seconds,theirs:o.seconds})}return r}toArray(){return this.centers[0].id.slice()}toJSON(){let e=t=>Array.from(t,r=>+r.toFixed(5));return{alkove:"voiceprint",model:this.model,source:this.source,centers:this.centers.map(t=>({embedding:e(t.embedding),id:e(t.id),seconds:+t.seconds.toFixed(1)})),...this.windows.length?{windows:rt(this.windows)}:{}}}static fromJSON(e){let t=typeof e=="string"?JSON.parse(e):e;if(t.alkove!=="voiceprint")throw new TypeError("not an Alkove voiceprint");if(t.model!==F.model)return null;let r=t.centers.map(a=>({embedding:Float32Array.from(a.embedding),id:Float32Array.from(a.id),seconds:a.seconds}));return new n(r,t.source,t.model,t.windows?nt(t.windows):[])}static merge(e){return new n(e.flatMap(t=>t.centers),e.every(t=>t.source==="raw")?"raw":"focus")}}});function Ne(n,e){let t=n[0]?.length??0,r=n.length,a=t*r*2,o=new Uint8Array(44+a),s=new DataView(o.buffer),i=(p,d)=>[...d].forEach((l,b)=>s.setUint8(p+b,l.charCodeAt(0)));i(0,"RIFF"),s.setUint32(4,36+a,!0),i(8,"WAVE"),i(12,"fmt "),s.setUint32(16,16,!0),s.setUint16(20,1,!0),s.setUint16(22,r,!0),s.setUint32(24,e,!0),s.setUint32(28,e*r*2,!0),s.setUint16(32,r*2,!0),s.setUint16(34,16,!0),i(36,"data"),s.setUint32(40,a,!0);let u=44;for(let p=0;p<t;p++)for(let d=0;d<r;d++){let l=Math.max(-1,Math.min(1,n[d][p]));s.setInt16(u,l<0?l*32768:l*32767,!0),u+=2}return o}var Oe=g(()=>{"use strict"});function Ee(n,e=A){let t=n.focus!==void 0&&n.focus!==!1,r=typeof n.focus=="object"?n.focus:{},a=at(r.voiceprint)?.embedding,o=n.spot?.words.map(L)??[];return{focus:t?{print:a?Array.from(a):null,strength:r.strength??1,lowPower:!!r.lowPower,...r.sample?{sample:Array.from(r.sample)}:{}}:null,cue:n.cue===void 0||n.cue===null?null:n.cue!==!1,speech:{...D,...typeof n.cue=="object"?n.cue:{}},normalize:n.normalize??!1,trace:!!n.trace,rate:e,spot:o.length?{words:o.map(s=>s.toJSON()),context:n.spot?.context??"anywhere"}:null}}function at(n){return!n||n instanceof Float32Array?null:n instanceof V?n:V.fromJSON(n)}function Pe(n,e,t={}){let{onProgress:r,signal:a,...o}=t,s=Ee(o);s.focus&&!s.focus.print&&!s.focus.sample&&(s.focus.print=n.recordingPrint(e,s));let i=new C(n,o,s),u=[];try{for(let m=0;m<e.length;m+=ae)a?.throwIfAborted(),u.push(i.push(e.subarray(m,Math.min(e.length,m+ae)))),r?.({done:Math.min(e.length,m+ae),total:e.length});u.push(i.end())}finally{i.release()}let p=new Float32Array(e.length),d=0;for(let m of u)p.set(m.audio.subarray(0,p.length-d),d),d+=m.audio.length;let l=e,b=u.reduce((m,k)=>({speech:[...m.speech,...k.speech],wakes:[...m.wakes,...k.wakes],diag:[...m.diag,...k.diag],trace:k.trace||m.trace?{focus:[...m.trace?.focus??[],...k.trace?.focus??[]],cue:[...m.trace?.cue??[],...k.trace?.cue??[]],spot:[...m.trace?.spot??[],...k.trace?.spot??[]]}:void 0}),{speech:[],wakes:[],diag:[]});return{audio:o.focus?p:e,raw:l,...b,toWav(m="audio"){return Ne(m==="both"?[l,this.audio]:[m==="raw"?l:this.audio],A)}}}var C,ae,Le=g(()=>{"use strict";te();W();Se();Oe();E();C=class{constructor(e,t={},r=Ee(t)){this.opts=t;this.core=e.processor(r)}core;closed=!1;push(e){if(this.closed)throw new Error("push after end");return this.core.push(e)}end(){if(this.closed)throw new Error("push after end");this.closed=!0;try{return this.core.end()}finally{this.core.release()}}release(){this.closed=!0,this.core.release()}},ae=16e3});function Re(n){let e=new Map,t=new Map,r=(a,o,s)=>{let i=a.get(o);if(!i)throw new Error(`${s} ${o} is closed, or its worker was started again`);return i};return{embed:(a,o)=>n().timbre().embed(a,o??"raw"),learnerOpen:(a,o)=>{let s=n().learner("raw",o);return e.set(a,s),{progress:s.progress(),ready:s.ready(),voiceprint:s.voiceprint(!0)}},learnerOffer:(a,o)=>{let s=r(e,a,"learner");return{...s.offer(n().timbre(),o),voiceprint:s.voiceprint(!0)}},learnerForget:a=>(e.get(a)?.forget(),null),learnerClose:a=>(e.get(a)?.release(),e.delete(a),null),phonemize:(a,o)=>n().lex([o]).phonemize(a,o),compile:(a,o)=>n().compile(a,o.lang===void 0?[]:[o.lang].flat(),o.chain).word,compileCommands:(a,o)=>n().commands(a,o),process:(a,o,s)=>{let i=Pe(n(),a,{...o,onProgress:s});return{audio:i.audio,raw:i.raw,speech:i.speech,wakes:i.wakes,diag:i.diag,trace:i.trace}},streamOpen:(a,o)=>(t.set(a,new C(n(),o)),null),streamPush:(a,o)=>r(t,a,"stream").push(o),streamEnd:a=>{let o=r(t,a,"stream");return t.delete(a),o.end()}}}var Ve=g(()=>{"use strict";Le()});Me();W();Fe();E();Ve();var P=256,Yt=P+2,Ce=-1;var Ie=new Map,M=null,v=(n,e=[])=>self.postMessage(n,e);async function st(n){M=new X(await Y.create(n),e=>{let t=Ie.get(e);if(!t)throw new Error(`model ${e} not sent`);return t})}var ot=100,it=125,x=new Map;function We(n,e){let t=n.shift;typeof e.start=="number"&&(e.start+=t),typeof e.end=="number"&&(e.end+=t),typeof e.at=="number"&&(e.at+=t);let r=e.data;e.type==="diag"&&r&&(typeof r.start=="number"&&(r.start+=t),typeof r.end=="number"&&(r.end+=t)),n.events.push(e)}var ze=n=>n.map(e=>L(e).toJSON()),De=n=>n?{word:L(n.word).toJSON(),takes:n.takes}:null;function lt(n,e,t,r){let a=e.pipeline!=="wake"&&e.pipeline!=="enroll",o=M.pipeline({chain:a?e.chain??{}:null,verify:!!(e.verify&&t),onlyMyVoice:!!(e.onlyMyVoice&&t&&a),learn:!!(e.learn&&t),keepRecent:e.keepRecent??0,trace:!!e.trace,stats:!!e.stats,output:e.output??null,words:ze(e.words??[]),context:e.context??"anywhere",wake:!!e.wake&&a,enroll:De(e.enroll),turn:e.turn??!1,interrupt:e.interrupt??!1,langs:e.langs??[]}),s={id:n,port:null,closed:!1,timer:setInterval(()=>dt(s),ot),opts:e,p:o,events:[],shift:0,timing:{n:0,sum:0,max:0,slow:0},bg:null,out:r,recordId:null};return t&&Je(s,t),x.set(n,s),s}function Je(n,e){n.bg=e,e.onmessage=t=>{n.closed||(t.data.type==="print"?n.p.set({print:t.data.embedding}):t.data.type==="verified"&&(n.opts.verify||n.opts.onlyMyVoice)&&(n.p.verified(t.data.key,t.data.same,t.data.score),Z(n)))}}function Te(n,e,t){n.out?n.out.postMessage(e,t):v({...e,kind:e.type,type:"pcm",input:n.id},t)}function Z(n){for(let e of n.p.outs())switch(e[0]){case"event":We(n,e[1]);break;case"window":n.bg?.postMessage({type:"window",pcm:e[1],farQuietMs:e[2],t:e[3]},[e[1].buffer]);break;case"verify":n.bg?.postMessage({type:"verify",key:e[1],pcm:e[2]},[e[2].buffer]);break;case"audio":Te(n,{type:"audio",pcm:e[1].buffer},[e[1].buffer]);break;case"utterance":Te(n,{type:"utterance",pcm:e[1].buffer,start:e[2]+n.shift,end:e[3]+n.shift,...e[4]&&{level:e[4]}},[e[1].buffer]);break;case"record":v({type:"reply",id:n.recordId,result:e[1]},[e[1].buffer]),n.recordId=null}}function ct(n,e){let t=!M.has("spot")&&n.port;t&&n.port.postMessage({pause:!0});try{return e()}finally{t&&n.port.postMessage({pause:!1})}}function ut(n,e,t){let r=new Float32Array(e),a=r.subarray(0,P);if(r[P+1]===Ce){n.p.raw(a),Z(n),t.postMessage(e,[e]);return}let o=performance.now(),s=n.p.step(a,r[P]),i=performance.now()-o;n.p.spent(i),r.set(s),t.postMessage(e,[e]),Z(n),pt(n,i)}function pt(n,e){let t=n.timing;if(t.n++,t.sum+=e,t.max=Math.max(t.max,e),e>P/A*1e3&&t.slow++,t.n<it)return;let r=n.p.chained;We(n,{type:"diag",code:"timing",level:t.slow>t.n/10?"warn":"info",data:{meanMs:+(t.sum/t.n).toFixed(2),maxMs:+t.max.toFixed(1),slow:t.slow,asleep:r&&n.p.sleeping,gainDb:r?+n.p.gainDb.toFixed(1):0}}),n.timing={n:0,sum:0,max:0,slow:0}}function dt(n){n.events.length&&(v({type:"events",input:n.id,list:n.events}),n.events=[])}var Ue=Re(()=>M),O=new Map,ht=(n,e)=>v({type:"event",input:n,event:e});function mt(n,e,t,r){let a=O.get(n);if(!a)return;let o=performance.now(),s=a.coach.window(M.timbre(),e,t,r),i=Math.round(performance.now()-o);for(let u of s)u[0]==="print"?a.port.postMessage({type:"print",embedding:u[1]}):(u[1].type==="diag"&&(u[1].data.ms=i),ht(n,u[1]))}function ft({id:n,method:e,args:t,progress:r}){switch(e){case"process":return Ue.process(t[0],t[1],r?a=>v({type:"progress",id:n,p:a}):void 0);case"embed":case"learnerOpen":case"learnerOffer":case"learnerForget":case"learnerClose":case"phonemize":case"compile":case"compileCommands":case"streamOpen":case"streamPush":case"streamEnd":return Ue[e](...t);case"learner":{let a=O.get(t[0]);if(!a)throw new Error("no learning port for this input");return{progress:a.coach.learner(t[1]??null)}}case"forget":return O.get(t[0])?.coach.forget(),null;case"record":{let a=x.get(t[0]);if(!a)throw new Error("no input");a.p.record(t[1]),a.recordId=n;return}case"recent":return x.get(t[0])?.p.recent()??null;case"stats":return x.get(t[0])?.p.stats()??null;default:throw new Error(`unknown method ${e}`)}}function se(n){let e=x.get(n);e&&(e.closed=!0,e.port?.close(),e.bg?.close(),clearInterval(e.timer),e.p.release(),x.delete(n)),O.get(n)?.port.close(),O.get(n)?.coach.release(),O.delete(n)}self.onmessage=async n=>{let e=n.data;try{switch(e.type){case"boot":await st(e.module),v({type:"booted"});break;case"models":for(let[t,r]of Object.entries(e.models))Ie.set(t,new Uint8Array(r));v({type:"reply",id:e.id,result:!0});break;case"realtime":se(e.input),lt(e.input,e.opts,e.bg??null,e.out??null),v({type:"reply",id:e.id,result:!0});break;case"learn":{let t=x.get(e.input);if(!t)break;e.bg&&(t.bg?.close(),Je(t,e.bg)),t.bg&&t.p.set({learn:!0});break}case"worklet":{let t=x.get(e.input),r=e.port;if(!t)break;t.port=r,r.onmessage=a=>{t.closed||(a.data instanceof ArrayBuffer?ut(t,a.data,r):typeof a.data?.clock=="number"&&(t.shift=a.data.clock/A-t.p.time))};break}case"rt-port":{se(e.input);let t={coach:M.coach(e.ref??null),port:e.port};O.set(e.input,t),t.port.onmessage=r=>{r.data.type==="window"?mt(e.input,r.data.pcm,r.data.farQuietMs,r.data.t):r.data.type==="verify"&&t.port.postMessage({type:"verified",key:r.data.key,...t.coach.verify(M.timbre(),r.data.pcm)})};break}case"set":{let t=x.get(e.input);if(!t)break;let r={};"strength"in e&&(r.strength=e.strength),"enabled"in e&&(r.enabled=e.enabled),"print"in e&&(r.print=e.print),"words"in e&&Object.assign(r,{words:ze(e.words),context:e.context??"anywhere"}),"enroll"in e&&(r.enroll=De(e.enroll)),"listen"in e&&(r.listen=e.listen),"hold"in e&&(r.hold=e.hold),"commands"in e&&(r.commands=e.commands??[]);let a=(r.commands??[]).map(o=>o.lang);"words"in e||"enroll"in e&&e.enroll||a.length?ct(t,()=>{t.p.spot(M.spot([...S([...r.words??[],...e.enroll?.word?[e.enroll.word]:[]]),...a])),t.p.set(r)}):t.p.set(r),Z(t);break}case"dispose":se(e.input);break;case"call":{let t=ft(e);t!==void 0&&v({type:"reply",id:e.id,result:t});break}}}catch(t){let r=String(t?.message??t);e.id!==void 0?v({type:"reply",id:e.id,error:{message:r,code:t?.code}}):v({type:"events",input:e.input,list:[{type:"diag",code:"worker.error",level:"warn",data:{message:r,on:e.type}}]})}};\n';
      t = `var R=.6931471803691238,q=19082149292705877e-26,N=1.4426950408889634;var F=new DataView(new ArrayBuffer(8));function P(r){return F.setUint32(0,r+1023<<20),F.setUint32(4,0),F.getFloat64(0)}function _(r){if(r!==r)return r;if(r>709.782712893384)return 1/0;if(r<-745.1332191019411)return 0;let t=Math.round(r*N),e=r-t*R,s=t*q,i=e-s,n=i*i,o=i-n*(.16666666666666602+n*(-.0027777777777015593+n*(6613756321437934e-20+n*(-16533902205465252e-22+n*41381367970572385e-24)))),a=1-(s-i*o/(2-o)-e),h=t>>1;return a*P(h)*P(t-h)}var T=1.5707963267341256,W=6077100506506192e-26,H=.6366197723675814;function y(r){let t=r*r;return r+r*t*(-.16666666666666632+t*(.00833333333332249+t*(-.0001984126982985795+t*(27557313707070068e-22+t*(-25050760253406863e-24+t*158969099521155e-24)))))}function b(r){let t=r*r,e=t*(.0416666666666666+t*(-.001388888888887411+t*(2480158728947673e-20+t*(-27557314351390663e-23+t*(2087572321298175e-24+t*-11359647557788195e-27))))),s=.5*t,i=1-s;return i+(1-i-s+t*e)}function k(r){let t=Math.round(r*H);return[t&3,r-t*T-t*W]}function x(r){let[t,e]=k(r);return t===0?y(e):t===1?b(e):t===2?-y(e):-b(e)}function I(r){let[t,e]=k(r);return t===0?b(e):t===1?-y(e):t===2?-b(e):y(e)}var l=24,M=128,m=class r{constructor(t,e,s=!1){this.inRate=t;this.outRate=e;if(this.identity=t===e,s&&(this.t=l),this.identity)return;this.ratio=t/e;let i=this.half,n=.9/Math.max(1,this.ratio),o=new Float32Array((M+1)*l);for(let a=0;a<=M;a++){let h=a/M,u=0;for(let p=0;p<l;p++){let v=p-(i-1)-h,f=n*v,L=f===0?1:x(Math.PI*f)/(Math.PI*f),O=.42+.5*I(Math.PI*v/i)+.08*I(2*Math.PI*v/i);o[a*l+p]=L*O,u+=o[a*l+p]}for(let p=0;p<l;p++)o[a*l+p]/=u}this.table=o}static HALF=l/2;identity;ratio=1;half=l/2;table=new Float32Array(0);work=new Float32Array(0);histLen=l;t=l/2;push(t,e){if(this.identity){for(let h=0;h<t.length;h++)e(t[h]);return}if(this.work.length<l+8+t.length){let h=new Float32Array(l+8+t.length);h.set(this.work.subarray(0,this.histLen)),this.work=h}let s=this.work;s.set(t,this.histLen);let i=this.histLen+t.length,n=i-1-this.half,o=this.t;for(;o<=n;){let h=Math.floor(o),u=Math.round((o-h)*M)*l,p=h-(this.half-1),v=0;for(let f=0;f<l;f++)v+=s[p+f]*this.table[u+f];e(v),o+=this.ratio}let a=Math.floor(o)-(this.half-1);s.copyWithin(0,a,i),this.histLen=i-a,this.t=o-a}static all(t,e,s){if(e===s)return t;let i=new r(e,s,!0),n=Math.round(t.length*s/e),o=new Float32Array(n),a=0,h=u=>{a<n&&(o[a++]=u)};return i.push(t,h),i.push(new Float32Array(Math.ceil(l*i.ratio)+16),h),o}};var c=256,A=c+2,D=-1,d=16e3,z=2,Q=250,U=1e4,V=400,E=1e4,B=16e4,C=6e4,K=.005,Y=10,G=.003,w=class{buf;start=0;size=0;lost=0;constructor(t){this.buf=new Float32Array(t)}push(t){this.size===this.buf.length&&(this.lost+=this.size,this.start=this.size=0),this.buf[(this.start+this.size)%this.buf.length]=t,this.size++}pull(t,e){for(let s=0;s<e;s++)t[s]=this.buf[(this.start+s)%this.buf.length];this.skip(e)}skip(t){this.start=(this.start+t)%this.buf.length,this.size-=t}peak(t){let e=0;for(let s=0;s<t;s++)e=Math.max(e,Math.abs(this.buf[(this.start+s)%this.buf.length]));return e}},g=class{constructor(t,e,s,i,n=!1){this.rate=t;this.delay16=e;this.now=s;this.emit=i;n&&(this.tap={down:new m(t,d),in16:new w(4096),hop:new Float32Array(A)}),this.fade=1-_(-1/(Y/1e3*t)),this.floor=Math.round(c*(t/d)),this.raw=new Float32Array(Math.max(1,this.latency))}mode="raw";send=null;down;up;in16=new w(4096);out;hop=new Float32Array(A);epoch=0;raw;rawPos=0;mix=0;fade;debt=0;floor;starvedAt=0;windowStart=0;windowStarved=0;sent=0;received=0;inFlight=0;retryMs=E;retryAt=0;activatedAt=0;stopped=!1;quanta=0;stats={min:1/0,max:0,dropped:0};mins=[];windowMin=1/0;farActive=0;farQuietMs=1/0;frames=0;silence=new Float32Array(0);tap=null;onActivate=null;get latency(){let t=this.rate===d?0:m.HALF+m.HALF*(this.rate/d);return Math.round((z*c+this.delay16)*(this.rate/d)+t)}get latencyMs(){return(this.latency+this.debt)/this.rate*1e3}connect(t){this.send=t,this.activate()}pause(t){t?this.mode==="active"&&(this.mode="raw"):this.mode==="raw"&&!this.stopped&&!this.retryAt&&this.send&&this.activate()}stop(){this.stopped=!0,this.mode="raw",this.retryAt=0}activate(){this.down=new m(this.rate,d),this.up=new m(d,this.rate),this.in16=new w(4096),this.out=new w(Math.ceil(this.rate*2));let t=Math.round(z*c*(this.rate/d));for(let e=0;e<t;e++)this.out.push(0);this.epoch++,this.inFlight=0,this.debt=0,this.starvedAt=0,this.windowStart=this.now(),this.windowStarved=0,this.activatedAt=this.now(),this.stopped=!1,this.mode="active",this.onActivate?.(Math.round(this.frames*d/this.rate))}receive(t){this.received++,!(t[c+1]!==this.epoch||this.mode!=="active")&&(this.inFlight>0&&this.inFlight--,this.up.push(t.subarray(0,c),e=>this.out.push(e)))}fail(){this.now()-this.activatedAt>C&&(this.retryMs=E),this.mode="raw",this.retryAt=this.now()+this.retryMs,this.retryMs=Math.min(2*this.retryMs,B),this.emit({type:"overload",queueMs:Math.round(this.out.size/this.rate*1e3),sent:this.sent,received:this.received})}process(t,e,s){let i=s.length;this.frames+=i,this.listenFar(e,i),(!t||!t.length)&&(t=this.silence.length===i?this.silence:this.silence=new Float32Array(i));let n=this.raw,o=n.length;if(this.mode==="raw"&&this.retryAt&&this.now()>=this.retryAt&&this.send&&(this.retryAt=0,this.activate(),this.emit({type:"retry"})),this.mode==="active"){for(this.down.push(t,a=>this.in16.push(a));this.in16.size>=c;)this.in16.pull(this.hop,c),this.hop[c]=this.farQuietMs,this.hop[c+1]=this.epoch,this.send(this.hop),this.inFlight++,this.sent++;this.drain(s)}else this.tap&&this.tapRaw(t);for(let a=0;a<i;a++){let h=t[a]??0,u=n[this.rawPos];n[this.rawPos]=h,this.rawPos=(this.rawPos+1)%o,this.mix+=((this.mode==="active"?1:0)-this.mix)*this.fade,s[a]=this.mode==="active"||this.mix>1e-4?this.mix*(this.mode==="active"?s[a]:0)+(1-this.mix)*u:u}this.mode==="active"&&this.track()}tapRaw(t){let e=this.tap;for(e.down.push(t,s=>e.in16.push(s));e.in16.size>=c;)e.in16.pull(e.hop,c),this.send&&!this.stopped?(e.hop[c]=this.farQuietMs,e.hop[c+1]=D,this.send(e.hop)):this.emit({type:"raw",pcm:e.hop.slice(0,c)})}drain(t){let e=t.length,s=this.out;if(s.lost&&(this.debt=Math.max(0,this.debt-s.lost),s.lost=0),s.size>=e){this.debt>=e&&s.size>=2*e&&this.lowWater()-e>=this.floor&&s.peak(e)<K&&(s.skip(e),this.debt-=e,this.stats.dropped+=e),s.pull(t,e),this.starvedAt&&(this.windowStarved+=this.now()-this.starvedAt,this.starvedAt=0);return}if(t.fill(0),!this.sent)return;this.debt+=e;let i=this.now();this.starvedAt||(this.starvedAt=i),i-this.windowStart>U&&(this.windowStart=i,this.windowStarved=0),(i-this.starvedAt>=Q||this.windowStarved+(i-this.starvedAt)>=V)&&this.fail()}lowWater(){return Math.min(this.windowMin,...this.mins)}track(){let t=this.out.size;this.windowMin=Math.min(this.windowMin,t),this.stats.min=Math.min(this.stats.min,t),this.stats.max=Math.max(this.stats.max,t);let e=Math.round(this.rate/128);if(++this.quanta%e===0&&(this.mins.push(this.windowMin),this.mins.length>2&&this.mins.shift(),this.windowMin=1/0),this.quanta%(2*e)===0){let s=i=>Math.round(i/this.rate*1e3);this.emit({type:"timing",queueMs:[s(this.stats.min),s(this.stats.max)],debtMs:s(this.debt),droppedMs:s(this.stats.dropped),latencyMs:Math.round(this.latencyMs)}),this.stats={min:1/0,max:0,dropped:0}}}listenFar(t,e){let s=e/this.rate*1e3,i=this.farActive>0;if(t&&t.length){let n=0;for(let o=0;o<t.length;o++)n+=t[o]*t[o];i||=Math.sqrt(n/t.length)>G}this.farQuietMs=i?0:this.farQuietMs+s}setFarActive(t){this.farActive=t?1:0,t&&(this.farQuietMs=0)}};var S=class extends AudioWorkletProcessor{core;worker=null;pool=[];dead=!1;constructor(t){super(),this.core=new g(sampleRate,t.processorOptions.delay16,()=>Date.now(),e=>this.port.postMessage(e),!!t.processorOptions.tapRaw),this.port.postMessage({type:"latency",ms:this.core.latencyMs}),this.port.onmessage=e=>{let s=e.data;s.type==="connect"?(this.worker=s.port,this.worker.onmessage=i=>{if(!(i.data instanceof ArrayBuffer))return this.core.pause(!!i.data?.pause);let n=i.data;this.core.receive(new Float32Array(n)),this.pool.push(n)},this.core.onActivate=i=>this.worker.postMessage({clock:i}),this.core.connect(i=>{let n=this.pool.pop()??new ArrayBuffer(A*4);new Float32Array(n).set(i),this.worker.postMessage(n,[n])}),this.port.postMessage({type:"latency",ms:this.core.latencyMs})):s.type==="stop"?this.core.stop():s.type==="far"?this.core.setFarActive(!!s.on):s.type==="dispose"&&(this.dead=!0)}}process(t,e){if(this.dead)return!1;let s=e[0]?.[0];if(!s)return!0;this.core.process(t[0]?.[0]??null,t[1]?.[0]??null,s);for(let i=1;i<(e[0]?.length??0);i++)e[0][i].set(s);return!0}};registerProcessor("alkove",S);
`;
    }
  });

  // ../../node_modules/alkove/dist/chunk-C5QG5BVR.js
  async function D3(n3) {
    let r4 = ot().assetBaseUrl;
    if (r4) return Se(r4, `alkove-${n3}.js`);
    let t2 = await dt();
    return URL.createObjectURL(new Blob([n3 === "worker" ? t2.WORKER : t2.WORKLET], { type: "text/javascript" }));
  }
  function lt2(n3) {
    return rt2 ??= (async () => {
      let r4 = ot().models?.engine, t2 = ot().assetBaseUrl, e5 = r4 ?? (t2 ? Se(t2, ie2.file) : new URL("./alkove-engine.wasm", import_meta.url).href), s = await Pe(ie2, n3, e5);
      return WebAssembly.compile(s);
    })().catch((r4) => {
      throw rt2 = null, r4;
    });
  }
  function C() {
    let n3 = globalThis, r4 = false;
    try {
      r4 = typeof WebAssembly < "u" && WebAssembly.validate(pt);
    } catch {
    }
    return { worklet: typeof n3.AudioWorkletNode == "function", simd: r4, secure: n3.isSecureContext !== false };
  }
  async function Lt() {
    try {
      let n3 = await navigator.permissions.query({ name: "microphone" });
      return n3.state === "granted" || n3.state === "denied" ? n3.state : "prompt";
    } catch {
      return "prompt";
    }
  }
  async function k2(n3, r4, t2 = false) {
    if (!C().secure) throw new h("page.insecure", "The microphone needs HTTPS (or localhost).");
    if (!navigator.mediaDevices?.getUserMedia) throw new h("browser.unsupported", "No getUserMedia in this browser.");
    let e5 = setTimeout(() => te({ code: "mic.waiting", level: "info", message: "The permission prompt has had no answer for 5 s." }), ct2);
    try {
      let s = t2 ? { noiseSuppression: true, autoGainControl: true } : {}, i2 = navigator.mediaDevices.getUserMedia({ audio: { ...J2, ...s, ...n3 ? { deviceId: { exact: n3 } } : {} } });
      return await (r4 ? Promise.race([i2, new Promise((a, d2) => {
        r4.aborted && d2(r4.reason), r4.addEventListener("abort", () => {
          i2.then((l2) => l2.getTracks().forEach((c2) => c2.stop()), () => {
          }), d2(r4.reason);
        });
      })]) : i2);
    } catch (s) {
      if (r4?.aborted) throw r4.reason;
      let i2 = s?.name;
      throw i2 === "NotAllowedError" || i2 === "SecurityError" ? new h("mic.denied", "Microphone permission denied.", s) : i2 === "NotFoundError" || i2 === "OverconstrainedError" ? new h("mic.not-found", "No microphone.", s) : i2 === "NotReadableError" || i2 === "AbortError" ? new h("mic.busy", "The microphone is used by another app.", s) : s;
    } finally {
      clearTimeout(e5);
    }
  }
  function it2(n3) {
    let r4 = n3.getSettings();
    return ["noiseSuppression", "autoGainControl", "voiceIsolation"].filter((t2) => r4[t2] === true);
  }
  function Xt(n3) {
    return new $2(n3).start();
  }
  function Yt(n3, r4) {
    return new z2(n3, r4).start();
  }
  var import_meta, v2, O2, u, P2, W2, B2, at2, dt, rt2, g2, ct2, pt, J2, R2, H3, ut, gt, wt2, K2, G2, ot2, vt, M2, j3, $2, z2;
  var init_chunk_C5QG5BVR = __esm({
    "../../node_modules/alkove/dist/chunk-C5QG5BVR.js"() {
      init_chunk_2PTYZFLZ();
      import_meta = {};
      v2 = class {
        handlers = /* @__PURE__ */ new Map();
        on(r4, t2) {
          let e5 = this.handlers.get(r4);
          return e5 || this.handlers.set(r4, e5 = /* @__PURE__ */ new Set()), e5.add(t2), () => void e5.delete(t2);
        }
        emit(r4, t2) {
          for (let e5 of this.handlers.get(r4) ?? []) try {
            e5(t2);
          } catch (s) {
            queueMicrotask(() => {
              throw s;
            });
          }
        }
        listens(r4) {
          return !!this.handlers.get(r4)?.size;
        }
        clear() {
          this.handlers.clear();
        }
      };
      O2 = class extends v2 {
        done;
        target = null;
        cancelled = false;
        abort = null;
        constructor(r4) {
          super(), this.done = this.run(r4), this.done.catch(() => {
          });
        }
        async run(r4) {
          let t2 = await r4.compile();
          for (let i2 of t2.warnings) this.emit("warning", i2);
          if (this.cancelled) throw new DOMException("cancelled", "AbortError");
          let e5 = this.target = await r4.open(t2.toJSON()), s = [e5.on("take", (i2) => this.emit("take", i2))];
          try {
            let i2 = await new Promise((l2, c2) => {
              s.push(e5.on("enrolled", l2)), this.abort = () => c2(new DOMException("cancelled", "AbortError"));
            });
            if (i2.error || !i2.word) throw new h("engine.failed", i2.error ?? "enrollment failed");
            for (let l2 of i2.warnings ?? []) this.emit("warning", l2);
            let o = i2.audio && i2.audio.length >= 4e3 ? await r4.embed(i2.audio, e5.source) : null, a = q(i2.word);
            return { word: new O(a.text, a.lang, a.phonemes, a.thresholds, a.calibrated, a.chain, [...t2.warnings, ...i2.warnings ?? []]), voiceprint: o };
          } finally {
            for (let i2 of s) i2();
            e5.stop();
          }
        }
        cancel() {
          this.cancelled = true, this.abort?.(), this.target?.stop();
        }
      };
      u = 24;
      P2 = 128;
      W2 = class n {
        constructor(r4, t2, e5 = false) {
          this.inRate = r4;
          this.outRate = t2;
          if (this.identity = r4 === t2, e5 && (this.t = u), this.identity) return;
          this.ratio = r4 / t2;
          let s = this.half, i2 = 0.9 / Math.max(1, this.ratio), o = new Float32Array((P2 + 1) * u);
          for (let a = 0; a <= P2; a++) {
            let d2 = a / P2, l2 = 0;
            for (let c2 = 0; c2 < u; c2++) {
              let f = c2 - (s - 1) - d2, h2 = i2 * f, w2 = h2 === 0 ? 1 : Ke(Math.PI * h2) / (Math.PI * h2), nt = 0.42 + 0.5 * Xe(Math.PI * f / s) + 0.08 * Xe(2 * Math.PI * f / s);
              o[a * u + c2] = w2 * nt, l2 += o[a * u + c2];
            }
            for (let c2 = 0; c2 < u; c2++) o[a * u + c2] /= l2;
          }
          this.table = o;
        }
        static HALF = u / 2;
        identity;
        ratio = 1;
        half = u / 2;
        table = new Float32Array(0);
        work = new Float32Array(0);
        histLen = u;
        t = u / 2;
        push(r4, t2) {
          if (this.identity) {
            for (let d2 = 0; d2 < r4.length; d2++) t2(r4[d2]);
            return;
          }
          if (this.work.length < u + 8 + r4.length) {
            let d2 = new Float32Array(u + 8 + r4.length);
            d2.set(this.work.subarray(0, this.histLen)), this.work = d2;
          }
          let e5 = this.work;
          e5.set(r4, this.histLen);
          let s = this.histLen + r4.length, i2 = s - 1 - this.half, o = this.t;
          for (; o <= i2; ) {
            let d2 = Math.floor(o), l2 = Math.round((o - d2) * P2) * u, c2 = d2 - (this.half - 1), f = 0;
            for (let h2 = 0; h2 < u; h2++) f += e5[c2 + h2] * this.table[l2 + h2];
            t2(f), o += this.ratio;
          }
          let a = Math.floor(o) - (this.half - 1);
          e5.copyWithin(0, a, s), this.histLen = s - a, this.t = o - a;
        }
        static all(r4, t2, e5) {
          if (t2 === e5) return r4;
          let s = new n(t2, e5, true), i2 = Math.round(r4.length * e5 / t2), o = new Float32Array(i2), a = 0, d2 = (l2) => {
            a < i2 && (o[a++] = l2);
          };
          return s.push(r4, d2), s.push(new Float32Array(Math.ceil(u * s.ratio) + 16), d2), o;
        }
      };
      B2 = class {
        constructor(r4) {
          this.worker = r4;
          r4.onmessage = (t2) => {
            let e5 = t2.data;
            if (e5?.type === "reply") {
              let s = this.replies.get(e5.id);
              this.replies.delete(e5.id), e5.error ? s?.reject(Object.assign(new Error(e5.error.message), { code: e5.error.code })) : s?.resolve(e5.result);
            } else if (e5?.type === "progress") this.replies.get(e5.id)?.progress?.(e5.p);
            else for (let s of this.listeners) s(e5);
          }, r4.onerror = (t2) => {
            for (let e5 of this.replies.values()) e5.reject(new h("engine.failed", t2.message || "worker failed"));
            this.replies.clear();
            for (let e5 of this.listeners) e5({ type: "crash", message: t2.message });
          };
        }
        next = 1;
        replies = /* @__PURE__ */ new Map();
        listeners = /* @__PURE__ */ new Set();
        listen(r4) {
          return this.listeners.add(r4), () => void this.listeners.delete(r4);
        }
        get busy() {
          return this.replies.size > 0;
        }
        request(r4, t2 = [], e5) {
          let s = this.next++;
          return new Promise((i2, o) => {
            this.replies.set(s, { resolve: i2, reject: o, progress: e5 }), this.worker.postMessage({ ...r4, id: s, progress: !!e5 }, t2);
          });
        }
        call(r4, t2, e5 = [], s) {
          return this.request({ type: "call", method: r4, args: t2 }, e5, s);
        }
        post(r4, t2 = []) {
          this.worker.postMessage(r4, t2);
        }
      };
      at2 = null;
      dt = () => at2 ??= Promise.resolve().then(() => (init_assets_27T24F6J(), assets_27T24F6J_exports));
      rt2 = null;
      g2 = class n2 {
        static current = null;
        sent = { realtime: /* @__PURE__ */ new Set(), background: /* @__PURE__ */ new Set() };
        links = {};
        holds = 0;
        static get() {
          return at(), n2.current ??= new n2();
        }
        link(r4) {
          return this.links[r4] ??= (async () => {
            let [t2, e5] = await Promise.all([lt2(), D3("worker")]), s = new B2(new Worker(e5, { type: "module", name: `alkove-${r4}` })), i2 = this.links[r4];
            return s.listen((o) => o.type === "crash" && this.links[r4] === i2 && this.drop(r4, s)), await new Promise((o, a) => {
              let d2 = s.listen((l2) => {
                l2.type === "booted" ? (d2(), o()) : l2.type === "crash" && a(new h("engine.failed", l2.message));
              });
              s.post({ type: "boot", module: t2 });
            }), s;
          })().catch((t2) => {
            throw delete this.links[r4], t2;
          });
        }
        drop(r4, t2) {
          delete this.links[r4], this.sent[r4].clear(), t2.worker.terminate();
        }
        hold() {
          this.holds++;
          let r4 = true;
          return () => {
            r4 && this.holds--, r4 = false;
          };
        }
        async idle() {
          for (let r4 of ["realtime", "background"]) {
            let t2 = this.links[r4], e5 = t2 && await t2.catch(() => null);
            e5 && this.links[r4] === t2 && (r4 === "realtime" || !e5.busy && !this.holds) && this.drop(r4, e5);
          }
        }
        async models(r4, t2, e5) {
          let s = await this.link(r4), i2 = [...new Set(t2)].filter((l2) => !this.sent[r4].has(l2));
          if (!i2.length) return s;
          let o = /* @__PURE__ */ new Map(), a = await Promise.all(i2.map((l2) => ct(l2, (c2) => {
            o.set(l2, c2);
            let f = 0, h2 = 0;
            for (let w2 of o.values()) f += w2.loaded, h2 += w2.total;
            e5?.({ loaded: f, total: h2 });
          }))), d2 = Object.fromEntries(i2.map((l2, c2) => [l2, a[c2].slice().buffer]));
          await s.request({ type: "models", models: d2 }, Object.values(d2));
          for (let l2 of i2) this.sent[r4].add(l2);
          return s;
        }
        static report = te;
      };
      ct2 = 5e3;
      pt = new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11]);
      J2 = { echoCancellation: true, noiseSuppression: false, autoGainControl: false, voiceIsolation: false, channelCount: 1 };
      R2 = 5e3;
      H3 = 6e4;
      ut = 1500;
      gt = 2e3;
      wt2 = 0;
      K2 = /* @__PURE__ */ new WeakMap();
      G2 = /* @__PURE__ */ new Set();
      ot2 = 0;
      vt = "This print comes from another Timbre: ignored, learn it again.";
      M2 = class extends v2 {
        constructor(t2) {
          super();
          this.opts = t2;
          for (let e5 of t2.langs ?? []) if (!Ve.langs.includes(e5)) throw new TypeError(`langs: no ${e5}, one of ${Ve.langs.join(", ")}`);
          this.running = new Promise((e5) => this.markRunning = e5);
        }
        id = ++wt2;
        ctx;
        ownCtx = false;
        stream;
        ownStream = false;
        source;
        node;
        dest = null;
        farSource = null;
        rt = null;
        bg = null;
        offs = [];
        _mode = { mode: "raw", reason: "loading" };
        _status = "starting";
        _latency = 0;
        _voiceprint = null;
        sample = null;
        retryMs = R2;
        retryTimer;
        started = 0;
        counted = false;
        enabled = true;
        printed = false;
        learning = false;
        farCalled = false;
        sender = null;
        stalled = false;
        spotWords = null;
        spotCommands = null;
        running;
        markRunning;
        ran = false;
        notReady = null;
        waiting = [];
        warned = /* @__PURE__ */ new Set();
        browserWant = false;
        browserHas = false;
        browserBusy = Promise.resolve();
        browserTimer;
        listening = true;
        holding = false;
        get disposed() {
          return this._status === "disposed";
        }
        get mode() {
          return this._mode.mode;
        }
        get status() {
          return this._status;
        }
        get latency() {
          return this._latency;
        }
        get voiceprint() {
          return this._voiceprint;
        }
        get ready() {
          return this.ran ? Promise.resolve() : this.notReady ? Promise.reject(this.notReady) : new Promise((t2, e5) => this.waiting.push([t2, e5]));
        }
        settle(t2, e5 = false) {
          if (this.ran) return;
          this.ran = !t2, e5 && (this.notReady = t2);
          let s = this.waiting;
          this.waiting = [];
          for (let [i2, o] of s) t2 ? o(t2) : i2();
        }
        get track() {
          return this.currentTrack();
        }
        currentTrack() {
          return this.stalled ? this.stream.getAudioTracks()[0] ?? null : this.dest?.stream.getAudioTracks()[0] ?? null;
        }
        now() {
          return this.ctx ? this.ctx.currentTime - this.started : 0;
        }
        spotLangs() {
          return [.../* @__PURE__ */ new Set([...qe(this.spotWords?.words ?? []), ...(this.spotCommands ?? []).map((t2) => t2.lang)])];
        }
        spotting() {
          return !!(this.spotWords?.words.length || this.spotCommands?.length);
        }
        spotFiles(t2) {
          let e5 = Ie(t2);
          return (/* @__PURE__ */ new Set([...t2, ...this.opts.langs ?? []])).size > 1 && !e5.includes("spot-lang") ? [...e5, "spot-lang"] : e5;
        }
        realtimeModels() {
          let t2 = this.models().flatMap((i2) => i2 === "spot" ? this.spotFiles(this.spotLangs()) : [i2]), e5 = (/* @__PURE__ */ new Set([...this.opts.langs ?? [], ...this.spotLangs()])).size > 1, s = [...this.spotting() || this.opts.langs?.length && e5 ? this.spotFiles(this.spotLangs()) : [], ...this.models().includes("focus") ? ["timbre"] : []];
          return [.../* @__PURE__ */ new Set([...t2, ...s])];
        }
        get delay16() {
          return 0;
        }
        async open() {
          ot2++, this.counted = true;
          try {
            await this.opening();
          } catch (t2) {
            throw this.dispose(), t2;
          }
        }
        async opening() {
          this.offs.push(st((i2) => this.diag(i2))), this.opts.voiceprint && !(this.opts.voiceprint instanceof Float32Array) && !Ne2(this.opts.voiceprint) && this.diag({ code: "voiceprint.reset", level: "warn", message: vt });
          let t2 = C();
          if (!t2.secure) throw new h("page.insecure", "The microphone needs HTTPS (or localhost).");
          if (!t2.worklet) throw new h("browser.unsupported", "No AudioWorklet in this browser (Safari 14.1 or later).");
          let e5 = this.opts;
          e5.stream || e5.track ? this.stream = e5.stream ?? new MediaStream([e5.track]) : (this.stream = await k2(e5.deviceId, e5.signal), this.ownStream = true);
          let s = this.stream.getAudioTracks()[0];
          if (!s) throw new h("mic.not-found", "The stream has no audio track.");
          if (!this.ownStream) {
            let i2 = it2(s);
            i2.length && this.diag({ code: "mic.processed", level: "warn", message: `The browser processes the stream before the models (${i2.join(", ")}): open it with these off.`, settings: i2 });
          }
          for (let i2 of G2) i2.stream.getAudioTracks()[0]?.getSettings().deviceId === s.getSettings().deviceId && i2 !== this && this.diag({ code: "mic.twice", level: "warn", message: "Two inputs on the same microphone run everything twice: use call.spot() for words on a call input." });
          e5.audioContext ? this.ctx = e5.audioContext : (this.ctx = new AudioContext(), this.ownCtx = true), await this.build(), G2.add(this), this.watchContext(), this.watchTrack(s), this.ownStream && !e5.deviceId && this.followDefault(), this.startModels(), this.flushHeld();
        }
        async build() {
          let t2 = this.ctx, e5 = K2.get(t2);
          e5 || (e5 = D3("worklet").then((i2) => t2.audioWorklet.addModule(i2)), e5.catch(() => K2.delete(t2)), K2.set(t2, e5)), await e5, this.node = new AudioWorkletNode(t2, "alkove", { numberOfInputs: 2, numberOfOutputs: 1, outputChannelCount: [1], processorOptions: { delay16: this.delay16, tapRaw: this.kind === "agent" } }), this.node.port.onmessage = (i2) => this.onWorklet(i2.data), this.source = t2.createMediaStreamSource(this.stream), this.source.connect(this.node, 0, 0);
          let s = this.opts.farEnd;
          s && (this.farSource = s instanceof MediaStreamTrack ? t2.createMediaStreamSource(new MediaStream([s])) : s, this.farSource.connect(this.node, 0, 1)), this.connectOutput(), this.started = t2.currentTime, await this.resume();
        }
        connectOutput() {
          this.dest = this.ctx.createMediaStreamDestination(), this.node.connect(this.dest);
        }
        onWorklet(t2) {
          t2.type === "overload" ? (this.diag({ code: "overload", level: "warn", message: "The device is too slow for the models: raw microphone for a while.", queueMs: t2.queueMs, sent: t2.sent, received: t2.received }), this.setMode("raw", "overload")) : t2.type === "retry" ? this.setMode(this.activeMode()) : t2.type === "latency" ? this._latency = Math.round(t2.ms) : t2.type === "raw" ? this.rawAudio(t2.pcm) : t2.type === "timing" && (this._latency = t2.latencyMs, this.diag({ code: "queue", level: "info", ...t2 }));
        }
        rawAudio(t2) {
        }
        activeMode() {
          return this.enabled ? this.kind === "wake" ? this.reference() ? "spot+print" : "spot" : this.printed ? "focus+print" : "focus" : "raw";
        }
        held = [];
        emit(t2, e5) {
          this.held ? this.held.push([t2, e5]) : this.deliver(t2, e5);
        }
        flushHeld() {
          setTimeout(() => {
            let t2 = this.held ?? [];
            this.held = null;
            for (let [e5, s] of t2) this.deliver(e5, s);
          }, 0);
        }
        deliver(t2, e5) {
          if (super.emit(t2, e5), t2 !== "diag") return;
          let s = e5;
          s.level !== "warn" || this.listens("diag") || this.warned.has(s.code) || (this.warned.add(s.code), console.warn(`alkove: ${s.message ?? s.code}`, s));
        }
        setMode(t2, e5) {
          this._mode.mode === t2 && this._mode.reason === e5 || (this._mode = e5 ? { mode: t2, reason: e5 } : { mode: t2 }, this.emit("mode", this._mode), this.followRaw());
        }
        followRaw() {
          if (clearTimeout(this.browserTimer), !this.ownStream || this.disposed) return;
          this._mode.mode === "raw" && this._mode.reason !== "off" ? this.browserWant || (this.browserTimer = setTimeout(() => this.wantBrowser(true), gt)) : this.wantBrowser(false);
        }
        wantBrowser(t2) {
          this.browserWant = t2, this.browserBusy = this.browserBusy.then(() => this.browser());
        }
        async browser() {
          let t2 = this.browserWant, e5 = this.stream.getAudioTracks()[0];
          if (this.disposed || !this.ownStream || t2 === this.browserHas || !e5) return;
          try {
            await e5.applyConstraints({ ...J2, noiseSuppression: t2, autoGainControl: t2 });
          } catch {
          }
          let s = e5.getSettings().noiseSuppression;
          if (typeof s == "boolean" && s !== t2) {
            if (this.disposed || !this.ownStream) return;
            let o = e5.getSettings().deviceId ?? this.opts.deviceId;
            e5.stop();
            try {
              let a = await k2(o, void 0, t2);
              if (this.disposed || !this.ownStream) {
                for (let d2 of a.getTracks()) d2.stop();
                return;
              }
              await this.setStream(a, true);
            } catch {
              this.onTrackEnded();
              return;
            }
          }
          this.browserHas = t2;
          let i2 = this.stream.getAudioTracks()[0]?.getSettings().noiseSuppression;
          this.diag({ code: "mic.browser", level: "info", noiseSuppression: t2, autoGainControl: t2, applied: typeof i2 == "boolean" ? i2 : null });
        }
        setStatus(t2) {
          this._status !== t2 && (this._status = t2, this.emit("status", t2));
        }
        diag(t2) {
          this.emit("diag", t2);
        }
        async startModels() {
          if (!this.disposed) {
            if (!C().simd) {
              this.diag({ code: "engine.unsupported", level: "warn", message: "No WebAssembly SIMD: raw microphone for this session." }), this.setMode("raw", "unsupported"), this.settle(new h("browser.unsupported", "No WebAssembly SIMD: the models cannot run in this browser."), true);
              return;
            }
            this.setMode("raw", "loading"), this.followRaw();
            try {
              await this.resolveVoice(), this.learning = this.learns();
              let t2 = g2.get(), e5 = await t2.models("realtime", this.realtimeModels()), s;
              if (this.wantsBackground()) {
                let d2 = await t2.models("background", ["timbre"]);
                s = this.toBackground(d2, this.reference()), this.learning && await d2.call("learner", [this.id, Ne2(this.opts.voiceprint)?.toJSON() ?? null]);
              }
              if (this.disposed) return;
              this.rt = e5, this.offs.push(e5.listen((d2) => this.onRealtime(d2)));
              let i2 = this.appPort(), o = [...s ? [s] : [], ...i2 ? [i2] : []];
              i2 && (this.portGiven = true), await e5.request({ type: "realtime", input: this.id, opts: { ...this.realtimeOptions(), ...this.opts.langs?.length && { langs: [...this.opts.langs] } }, bg: s, out: i2 }, o), (!this.listening || this.holding) && e5.post({ type: "set", input: this.id, ...!this.listening && { listen: false }, ...this.holding && { hold: true } }), this.spotting() && (await t2.models("realtime", this.spotFiles(this.spotLangs())), e5.post({ type: "set", input: this.id, ...this.spotWords?.words.length ? this.spotWords : {}, ...this.spotCommands?.length ? { commands: this.spotCommands } : {} })), this.markRunning(), this.settle(null);
              let a = new MessageChannel();
              e5.post({ type: "worklet", input: this.id, port: a.port2 }, [a.port2]), this.node.port.postMessage({ type: "connect", port: a.port1 }, [a.port1]), this.printed = !!Ne2(this.opts.voiceprint), this.retryMs = R2, this.setMode(this.activeMode(), this.enabled ? void 0 : "off"), !this.learning && this.learns() && this.startLearning();
            } catch (t2) {
              if (this.disposed) return;
              this.diag({ code: "models.failed", level: "warn", message: `Models not loaded, raw microphone; retry in ${this.retryMs / 1e3} s.`, error: String(t2?.message ?? t2) }), this.setMode("raw", "failed"), this.settle(t2 instanceof h ? t2 : new h("engine.failed", `Models not loaded: ${String(t2?.message ?? t2)}`, t2)), this.retryTimer = setTimeout(() => void this.startModels(), this.retryMs), this.retryMs = Math.min(2 * this.retryMs, H3);
            }
          }
        }
        portGiven = false;
        appPort() {
          return this.portGiven ? void 0 : this.opts.output?.port;
        }
        wantsBackground() {
          return this.learning;
        }
        learns() {
          return this.kind === "call" || this.kind === "agent" && (!!this.opts.farEnd || this.farCalled);
        }
        toBackground(t2, e5) {
          let s = new MessageChannel();
          return t2.post({ type: "rt-port", input: this.id, port: s.port2, ref: e5?.toJSON() ?? null }, [s.port2]), this.bg !== t2 && this.offs.push(t2.listen((i2) => i2.input === this.id && i2.type === "event" && this.onEvent(i2.event))), this.bg = t2, s.port1;
        }
        async startLearning() {
          let t2 = this.rt;
          if (!(this.learning || !t2 || this.disposed)) {
            this.learning = true;
            try {
              let e5 = this.bg ? void 0 : this.toBackground(await g2.get().models("background", ["timbre"]), null);
              if (this.disposed || this.rt !== t2) return;
              t2.post({ type: "learn", input: this.id, ...e5 && { bg: e5 } }, e5 ? [e5] : []), await this.bg.call("learner", [this.id, Ne2(this.opts.voiceprint)?.toJSON() ?? null]);
            } catch (e5) {
              this.disposed || this.diag({ code: "models.failed", level: "warn", message: "Timbre not loaded: the print does not learn.", error: String(e5?.message ?? e5) });
            }
          }
        }
        reference() {
          return null;
        }
        onRealtime(t2) {
          if (t2.input === this.id) if (t2.type === "events") {
            let e5 = [];
            for (let s of t2.list) s.type === "trace" ? e5.push(s) : this.onEvent(s);
            e5.length && this.emit("trace", e5);
          } else t2.type === "pcm" ? t2.kind === "audio" ? this.emit("audio", t2.pcm) : this.emit("utterance", { pcm: t2.pcm, start: t2.start, end: t2.end, ...t2.level && { level: t2.level } }) : t2.type === "crash" && (this.node.port.postMessage({ type: "stop" }), this.rt = null, this.diag({ code: "engine.crash", level: "warn", message: `The engine stopped: raw microphone; retry in ${this.retryMs / 1e3} s.`, error: t2.message }), this.setMode("raw", "failed"), clearTimeout(this.retryTimer), this.retryTimer = setTimeout(() => void this.startModels(), this.retryMs), this.retryMs = Math.min(2 * this.retryMs, H3));
        }
        onEvent(t2) {
          switch (t2.type) {
            case "speechstart":
              this.emit("speechstart", { start: t2.start });
              break;
            case "speechcancel":
              this.emit("speechcancel", { start: t2.start });
              break;
            case "speechend":
              this.emit("speechend", { start: t2.start, end: t2.end, ..."voiceDb" in t2 && { level: { voiceDb: t2.voiceDb, noiseDb: t2.noiseDb, refDb: t2.refDb } } });
              break;
            case "turn":
              this.emit("turn", { pause: t2.pause, probability: t2.probability, hesitation: t2.hesitation, at: t2.at });
              break;
            case "turnend":
              this.emit("turnend", { start: t2.start, end: t2.end, probability: t2.probability, hesitation: t2.hesitation, at: t2.at });
              break;
            case "interruptstart":
              this.emit("interruptstart", { start: t2.start });
              break;
            case "interrupt":
              this.emit("interrupt", { start: t2.start, at: t2.at });
              break;
            case "interruptcancel":
              this.emit("interruptcancel", { start: t2.start, end: t2.end });
              break;
            case "wake":
              this.emit("wake", t2);
              break;
            case "command": {
              let { type: e5, ...s } = t2;
              this.emit("command", s);
              break;
            }
            case "language":
              this.emit("language", { lang: t2.lang, p: t2.p, start: t2.start, end: t2.end });
              break;
            case "take": {
              let { type: e5, ...s } = t2;
              this.emit("take", s);
              break;
            }
            case "enrolled": {
              let { type: e5, ...s } = t2;
              this.emit("enrolled", s);
              break;
            }
            case "heard":
              this.emit("heard", { speech: t2.speech, scores: t2.scores });
              break;
            case "learn":
              this.emit("learn", { progress: t2.progress });
              break;
            case "voiceprint": {
              let e5 = A.fromJSON(t2.json);
              e5 && (this._voiceprint = e5, this.emit("voiceprint", e5));
              break;
            }
            case "idle":
              this.diag({ code: "idle", level: "info", asleep: t2.asleep, at: t2.at });
              break;
            case "diag":
              t2.code === "focus.print" && (this.printed = !!t2.data?.print, this._mode.mode !== "raw" && this.setMode(this.activeMode())), this.diag({ code: t2.code, level: t2.level, ...t2.data });
              break;
          }
        }
        async setEnabled(t2) {
          return this.enabled = t2, this.rt?.post({ type: "set", input: this.id, enabled: t2 }), t2 ? this.rt && this._mode.reason === "off" && this.setMode(this.activeMode()) : this.setMode("raw", "off"), t2 && !!this.rt;
        }
        listen(t2) {
          this.listening = t2, this.rt?.post({ type: "set", input: this.id, listen: t2 });
        }
        hold() {
          this.holding = true, this.rt?.post({ type: "set", input: this.id, hold: true });
        }
        release() {
          this.holding = false, this.rt?.post({ type: "set", input: this.id, hold: false });
        }
        setVoiceprint(t2) {
          if (t2 instanceof Float32Array) {
            Ee(t2).then((e5) => this.applyPrint(e5.print ?? null, e5.sample), (e5) => this.diag({ code: "voiceprint.reset", level: "warn", message: `A recording as the voiceprint: ${e5.message}` }));
            return;
          }
          this.applyPrint(t2);
        }
        async resolveVoice() {
          if (!(this.opts.voiceprint instanceof Float32Array)) return;
          let t2 = await Ee(this.opts.voiceprint);
          this.opts.voiceprint = t2.print ?? null, this.sample = t2.sample ?? null;
        }
        applyPrint(t2, e5) {
          let s = Ne2(t2);
          t2 && !s && this.diag({ code: "voiceprint.reset", level: "warn", message: "This print comes from another Timbre: ignored, learn it again." }), this.opts.voiceprint = s, this.sample = e5 ?? null, this.rt?.post({ type: "set", input: this.id, print: s?.embedding ?? null, ...e5 && { sample: e5 } }), this.learning && this.bg?.call("learner", [this.id, s?.toJSON() ?? null]);
        }
        forgetVoiceprint() {
          this._voiceprint = null, this.rt?.post({ type: "set", input: this.id, print: null }), this.bg?.call("forget", [this.id]);
        }
        farEndActive(t2) {
          this.node?.port.postMessage({ type: "far", on: t2 }), !this.farCalled && (this.farCalled = true, this.learns() && this.startLearning());
        }
        async stats() {
          return this.rt ? this.rt.call("stats", [this.id]) : null;
        }
        async record(t2) {
          if (!this.rt) throw new h("engine.failed", "The models are not running yet.");
          let e5 = await this.rt.call("record", [this.id, t2]);
          return new Blob([e5], { type: "audio/wav" });
        }
        async recent() {
          let t2 = this.rt ? await this.rt.call("recent", [this.id]) : null;
          return t2 ? new Blob([t2], { type: "audio/wav" }) : null;
        }
        async resume() {
          try {
            await Promise.race([this.ctx.resume(), new Promise((t2) => setTimeout(t2, 300))]);
          } catch {
          }
          this.setStatus(this.ctx.state === "running" ? "running" : this.ctx.state === "interrupted" ? "interrupted" : "blocked");
        }
        watchContext() {
          let t2 = this.ctx, e5 = () => {
            if (this.disposed) return;
            let d2 = t2.state;
            d2 === "running" ? this.setStatus("running") : d2 === "interrupted" ? this.setStatus("interrupted") : d2 === "suspended" && t2.resume().then(() => this.setStatus(t2.state === "running" ? "running" : "blocked"), () => this.setStatus("blocked"));
          };
          t2.addEventListener("statechange", e5), this.offs.push(() => t2.removeEventListener("statechange", e5));
          let s = t2.currentTime, i2 = performance.now(), o = 0, a = setInterval(() => {
            let d2 = performance.now(), l2 = (t2.currentTime - s) * 1e3, c2 = d2 - i2;
            s = t2.currentTime, i2 = d2, o = t2.state !== "running" || l2 < 0.9 * c2 ? o || d2 : 0;
            let h2 = !!o && d2 - o >= ut;
            if (h2 !== this.stalled) {
              this.stalled = h2, this.diag({ code: h2 ? "audio.stalled" : "audio.resumed", level: h2 ? "warn" : "info" });
              let w2 = this.currentTrack();
              w2 && (this.sender ? this.sender.replaceTrack(w2) : this.emit("trackchange", w2));
            }
          }, 500);
          this.offs.push(() => clearInterval(a));
        }
        bind(t2) {
          this.sender = t2;
          let e5 = this.track;
          e5 && t2.track !== e5 && t2.replaceTrack(e5);
        }
        watchTrack(t2) {
          let e5 = () => void this.onTrackEnded(), s = () => this.emit("mic", { state: "muted" }), i2 = () => this.emit("mic", { state: "unmuted" });
          t2.addEventListener("ended", e5), t2.addEventListener("mute", s), t2.addEventListener("unmute", i2), this.offs.push(() => {
            t2.removeEventListener("ended", e5), t2.removeEventListener("mute", s), t2.removeEventListener("unmute", i2);
          });
        }
        reopenMs = R2;
        async onTrackEnded() {
          if (!this.disposed && (this.emit("mic", { state: "lost" }), !!this.ownStream)) try {
            let t2 = this.browserWant;
            await this.setStream(await k2(this.opts.deviceId, void 0, t2), true), this.browserHas = t2, this.reopenMs = R2, this.emit("mic", { state: "reopened" });
          } catch (t2) {
            if (t2.code === "mic.denied") {
              this.emit("mic", { state: "denied" });
              return;
            }
            setTimeout(() => void this.onTrackEnded(), this.reopenMs), this.reopenMs = Math.min(2 * this.reopenMs, H3);
          }
        }
        async setStream(t2, e5 = false) {
          if (this.ownStream) for (let i2 of this.stream.getTracks()) i2 !== t2.getAudioTracks()[0] && i2.stop();
          this.source.disconnect(), this.stream = t2, this.ownStream = e5, this.source = this.ctx.createMediaStreamSource(t2), this.source.connect(this.node, 0, 0);
          let s = t2.getAudioTracks()[0];
          s && this.watchTrack(s);
        }
        async setDevice(t2) {
          this.opts.deviceId = t2;
          let e5 = this.browserWant;
          await this.setStream(await k2(t2, void 0, e5), true), this.browserHas = e5;
        }
        followDefault() {
          let t2 = navigator.mediaDevices;
          if (!t2?.addEventListener) return;
          let e5 = this.stream.getAudioTracks()[0]?.getSettings().groupId, s = async () => {
            if (this.opts.deviceId || this.disposed) return;
            let o = (await t2.enumerateDevices().catch(() => [])).find((a) => a.kind === "audioinput" && a.deviceId === "default");
            if (o && o.groupId && o.groupId !== e5) {
              e5 = o.groupId;
              let a = this.browserWant;
              await this.setStream(await k2(void 0, void 0, a), true).then(() => void (this.browserHas = a)).catch(() => {
              }), this.emit("mic", { state: "reopened" });
            }
          };
          t2.addEventListener("devicechange", s), this.offs.push(() => t2.removeEventListener("devicechange", s));
        }
        async restart({ track: t2, audioContext: e5 } = {}) {
          let s = this.currentTrack();
          if (e5 && e5 !== this.ctx) {
            if (this.teardownGraph(), this.ownCtx && this.ctx.close().catch(() => {
            }), this.ctx = e5, this.ownCtx = false, t2) {
              if (this.ownStream) for (let o of this.stream.getTracks()) o.stop();
              this.stream = new MediaStream([t2]), this.ownStream = false;
            }
            await this.build(), this.watchContext(), this.rt?.post({ type: "dispose", input: this.id }), this.rt = null, this.startModels();
          } else t2 && await this.setStream(new MediaStream([t2]));
          let i2 = this.currentTrack();
          i2 && i2 !== s && this.emit("trackchange", i2);
        }
        teardownGraph() {
          this.node?.port.postMessage({ type: "dispose" });
          for (let t2 of [this.source, this.node, this.dest, this.farSource]) t2?.disconnect();
        }
        spot(t2, e5 = {}) {
          if (this.kind === "wake") throw new TypeError("spot() reads Focus: use the wake listener itself");
          return new j3(this, t2.map((s) => q(s).toJSON()), e5.context ?? "anywhere");
        }
        enrollWord(t2, e5 = {}) {
          return new O2({ compile: async () => (await Promise.resolve().then(() => (init_api_4YJABVLZ(), api_4YJABVLZ_exports))).compileWord(t2, e5.lang, "focus"), open: async (s) => {
            await this.running;
            let i2 = await g2.get().models("realtime", Ie(qe([s])));
            return i2.post({ type: "set", input: this.id, enroll: { word: s } }), { on: this.on.bind(this), stop: () => i2.post({ type: "set", input: this.id, enroll: null }), source: "focus" };
          }, embed: async (s, i2) => (await Promise.resolve().then(() => (init_api_4YJABVLZ(), api_4YJABVLZ_exports))).embedAs(s, i2) });
        }
        setWords(t2, e5) {
          this.spotWords = { words: t2, context: e5 }, this.rt && g2.get().models("realtime", this.spotFiles(qe(t2))).then((s) => s.post({ type: "set", input: this.id, words: t2, context: e5 }));
        }
        setCommands(t2) {
          for (let s of t2 ?? []) if (s?.alkove !== "commands" || !Ve.langs.includes(s.lang)) throw new TypeError("setCommands takes what Spot.commands() gives");
          if (this.spotCommands = t2?.length ? [...t2] : null, !this.rt) return;
          let e5 = this.spotCommands ?? [];
          g2.get().models("realtime", this.spotFiles(this.spotLangs())).then((s) => s.post({ type: "set", input: this.id, commands: e5 }));
        }
        dispose() {
          if (!this.disposed) {
            clearTimeout(this.retryTimer), clearTimeout(this.browserTimer), this.setStatus("disposed"), this.settle(new h("engine.failed", "The input was disposed before its models ran."), true), this.counted && --ot2 === 0 && g2.get().idle();
            for (let t2 of this.offs) t2();
            if (this.offs = [], this.rt?.post({ type: "dispose", input: this.id }), this.bg?.post({ type: "dispose", input: this.id }), this.teardownGraph(), this.ownStream) for (let t2 of this.stream.getTracks()) t2.stop();
            this.ownCtx && this.ctx.close().catch(() => {
            }), G2.delete(this), this.clear();
          }
        }
      };
      j3 = class extends v2 {
        constructor(t2, e5, s) {
          super();
          this.input = t2;
          t2.setWords(e5, s), this.off = t2.on("wake", (i2) => this.emit("wake", i2));
        }
        off;
        dispose() {
          this.off(), this.input.setWords([], "anywhere"), this.clear();
        }
      };
      $2 = class extends M2 {
        constructor(t2) {
          super(t2);
          this.opts = t2;
          if (this.words = t2.words.map((e5) => q(e5).toJSON()), !this.words.length) throw new TypeError("createWakeListener: no word");
          for (let e5 of this.words) e5.chain === "focus" && this.diag({ code: "word.chain", level: "warn", message: `"${e5.text}" was enrolled behind Focus: its thresholds are off on the raw microphone.` });
        }
        kind = "wake";
        words;
        async resolveVoice() {
          this.opts.voiceprint instanceof Float32Array && (this.opts.voiceprint = (await Ee(this.opts.voiceprint)).print ?? null);
        }
        models() {
          return ["spot"];
        }
        spotLangs() {
          return [.../* @__PURE__ */ new Set([...qe(this.words), ...super.spotLangs()])];
        }
        connectOutput() {
          let t2 = this.ctx.createGain();
          t2.gain.value = 0, this.node.connect(t2).connect(this.ctx.destination);
        }
        wantsBackground() {
          return !!this.reference();
        }
        reference() {
          return Ne2(this.opts.voiceprint);
        }
        realtimeOptions() {
          return { pipeline: "wake", words: this.words, context: this.opts.context ?? "pause", trace: this.opts.trace, verify: !!this.reference() };
        }
        async start() {
          return await this.open(), this;
        }
      };
      z2 = class extends M2 {
        constructor(t2, e5) {
          super(t2);
          this.opts = t2;
          this.word = e5;
        }
        kind = "wake";
        models() {
          return ["spot"];
        }
        connectOutput() {
          let t2 = this.ctx.createGain();
          t2.gain.value = 0, this.node.connect(t2).connect(this.ctx.destination);
        }
        realtimeOptions() {
          return { pipeline: "enroll", enroll: { word: this.word } };
        }
        spotLangs() {
          return qe([this.word]);
        }
        async start() {
          return await this.open(), this;
        }
      };
    }
  });

  // ../../node_modules/alkove/dist/node-3YHT2KZ5.js
  var node_3YHT2KZ5_exports = {};
  __export(node_3YHT2KZ5_exports, {
    NodeBackend: () => X2
  });
  function ae3(i2) {
    let e5 = [], r4 = [], t2 = 0, n3 = () => {
      e5.length && (r4.push(Uint8Array.from(e5)), t2 += e5.length, e5.length = 0);
    }, a = (u2) => {
      n3(), r4.push(u2), t2 += u2.length;
    }, s = (u2) => e5.push(u2 & 255, u2 >>> 8 & 255, u2 >>> 16 & 255, u2 >>> 24), o = (u2) => {
      let d2 = te2.encode(u2);
      s(d2.length), a(d2);
    }, m = (u2) => {
      if (u2 == null) e5.push(0);
      else if (typeof u2 == "boolean") e5.push(u2 ? 2 : 1);
      else if (typeof u2 == "number") e5.push(3), a(new Uint8Array(Float64Array.of(u2).buffer));
      else if (typeof u2 == "string") e5.push(4), o(u2);
      else if (u2 instanceof Uint8Array) e5.push(7), s(u2.length), a(u2.slice());
      else if (u2 instanceof Float32Array) e5.push(8), s(u2.length), a(new Uint8Array(u2.slice().buffer));
      else if (Array.isArray(u2) || ArrayBuffer.isView(u2)) {
        let d2 = Array.from(u2);
        e5.push(5), s(d2.length);
        for (let f of d2) m(f);
      } else {
        let d2 = Object.entries(u2).filter(([, f]) => f !== void 0);
        e5.push(6), s(d2.length);
        for (let [f, O3] of d2) o(f), m(O3);
      }
    };
    m(i2), n3();
    let h2 = new Uint8Array(t2), c2 = 0;
    for (let u2 of r4) h2.set(u2, c2), c2 += u2.length;
    return h2;
  }
  function ie3(i2) {
    let e5 = new DataView(i2.buffer, i2.byteOffset, i2.byteLength), r4 = 0, t2 = () => (r4 += 4, e5.getUint32(r4 - 4, true)), n3 = () => {
      let s = t2();
      return r4 += s, ne2.decode(i2.subarray(r4 - s, r4));
    }, a = () => {
      switch (i2[r4++]) {
        case 0:
          return null;
        case 1:
          return false;
        case 2:
          return true;
        case 3:
          return r4 += 8, e5.getFloat64(r4 - 8, true);
        case 4:
          return n3();
        case 5:
          return Array.from({ length: t2() }, a);
        case 6:
          return Object.fromEntries(Array.from({ length: t2() }, () => [n3(), a()]));
        case 7: {
          let s = t2();
          return r4 += s, i2.slice(r4 - s, r4);
        }
        case 8: {
          let s = t2();
          return r4 += 4 * s, new Float32Array(i2.slice(r4 - 4 * s, r4).buffer);
        }
        default:
          throw new Error("bad value from the core");
      }
    };
    return a();
  }
  function b(i2, e5) {
    let r4 = ae3(e5), t2 = i2.x.alk_value_in(r4.length);
    new Uint8Array(i2.heap, t2, r4.length).set(r4);
  }
  function p(i2, e5) {
    let r4 = ie3(new Uint8Array(i2.heap, i2.x.alk_value_out(), i2.x.alk_value_len()).slice());
    if (e5 >= 0) return r4;
    let t2 = r4;
    throw t2.kind === "TypeError" ? new TypeError(t2.message) : t2.kind === "RangeError" ? new RangeError(t2.message) : t2.kind === "AlkoveError" ? new h(t2.code, t2.message) : new Error(t2.message);
  }
  function Q2(i2, e5, r4, t2, n3) {
    return b(i2, { text: r4, lang: t2, chain: n3 }), p(i2, i2.x.alk_compile(e5?.handle ?? 0));
  }
  function G3(i2, e5, r4, t2) {
    return b(i2, { spec: r4, langs: t2 }), p(i2, i2.x.alk_commands(e5.handle));
  }
  function Y3(i2, e5, r4, t2, n3, a) {
    b(i2, a);
    let s = p(i2, _3(i2, n3, (o, m) => i2.x.alk_recording_print(e5.ptr, r4.ptr, t2.ptr, o, m)));
    return s ? Array.from(s) : null;
  }
  function q2(i2, e5) {
    return b(i2, e5), p(i2, i2.x.alk_voiceprint());
  }
  function K3(i2) {
    let e5 = /* @__PURE__ */ new Map(), r4 = /* @__PURE__ */ new Map(), t2 = (n3, a, s) => {
      let o = n3.get(a);
      if (!o) throw new Error(`${s} ${a} is closed, or its worker was started again`);
      return o;
    };
    return { embed: (n3, a) => i2().timbre().embed(n3, a ?? "raw"), learnerOpen: (n3, a) => {
      let s = i2().learner("raw", a);
      return e5.set(n3, s), { progress: s.progress(), ready: s.ready(), voiceprint: s.voiceprint(true) };
    }, learnerOffer: (n3, a) => {
      let s = t2(e5, n3, "learner");
      return { ...s.offer(i2().timbre(), a), voiceprint: s.voiceprint(true) };
    }, learnerForget: (n3) => (e5.get(n3)?.forget(), null), learnerClose: (n3) => (e5.get(n3)?.release(), e5.delete(n3), null), phonemize: (n3, a) => i2().lex([a]).phonemize(n3, a), compile: (n3, a) => i2().compile(n3, a.lang === void 0 ? [] : [a.lang].flat(), a.chain).word, compileCommands: (n3, a) => i2().commands(n3, a), process: (n3, a, s) => {
      let o = wt(i2(), n3, { ...a, onProgress: s });
      return { audio: o.audio, raw: o.raw, speech: o.speech, wakes: o.wakes, diag: o.diag, trace: o.trace };
    }, streamOpen: (n3, a) => (r4.set(n3, new J(i2(), a)), null), streamPush: (n3, a) => t2(r4, n3, "stream").push(a), streamEnd: (n3) => {
      let a = t2(r4, n3, "stream");
      return r4.delete(n3), a.end();
    } };
  }
  var import_meta2, x2, k3, re2, J3, A2, te2, ne2, l, _3, F2, w, N2, M3, V2, L2, S2, E2, P3, C2, g3, T2, U2, R3, X2;
  var init_node_3YHT2KZ5 = __esm({
    "../../node_modules/alkove/dist/node-3YHT2KZ5.js"() {
      init_chunk_2PTYZFLZ();
      import_meta2 = {};
      x2 = class {
        constructor(e5) {
          this.size = e5;
          this.buf = new Float32Array(e5);
        }
        buf;
        fill = 0;
        push(e5, r4) {
          let t2 = 0;
          for (; t2 < e5.length; ) {
            let n3 = Math.min(this.size - this.fill, e5.length - t2);
            this.buf.set(e5.subarray(t2, t2 + n3), this.fill), this.fill += n3, t2 += n3, this.fill === this.size && (this.fill = 0, r4(this.buf));
          }
        }
        get pending() {
          return this.fill;
        }
        reset() {
          this.fill = 0;
        }
      };
      k3 = Re.chunk;
      re2 = ["silence", "forced", "wake"];
      J3 = (i2) => new Uint8Array(i2.buffer, i2.byteOffset, i2.byteLength);
      A2 = class {
        constructor(e5, r4, t2, n3 = {}) {
          this.alk = e5;
          let a = { gate: false, normalize: true, strength: 1, sleep: true, ...n3 }, s = { ...ae2, ...n3.speech }, o = n3.lowPower === void 0 ? -1 : +n3.lowPower, m = (c2, u2) => e5.x.alk_chain(r4.ptr, t2.ptr, +a.gate, +a.normalize, +a.sleep, a.strength, s.confidence, s.exitConfidence, s.startSecs, s.stopSecs, c2, u2, o), h2 = n3.print ? Float32Array.from(n3.print) : null;
          this.ptr = h2 ? e5.with(J3(h2), (c2) => m(c2, h2.length)) : m(0, 0), this.ptr || e5.fail("chain"), this.delay = e5.x.alk_chain_get(this.ptr, 4);
        }
        delay;
        ptr;
        hops = new x2(k3);
        mix = new Float32Array(k3);
        focusOut = new Float32Array(k3);
        onFocus = null;
        onCue = null;
        get speaking() {
          return this.alk.x.alk_chain_get(this.ptr, 0) === 1;
        }
        get sleeping() {
          return this.alk.x.alk_chain_get(this.ptr, 1) === 1;
        }
        get time() {
          return this.alk.x.alk_chain_get(this.ptr, 2);
        }
        get gainDb() {
          return this.alk.x.alk_chain_get(this.ptr, 3);
        }
        release() {
          this.ptr && this.alk.x.alk_chain_free(this.ptr), this.ptr = 0;
        }
        setPrint(e5) {
          let r4 = this.alk.x;
          if (!e5) r4.alk_chain_print(this.ptr, 0, 0);
          else {
            let t2 = Float32Array.from(e5);
            this.alk.with(J3(t2), (n3) => r4.alk_chain_print(this.ptr, n3, t2.length)) < 0 && this.alk.fail("print");
          }
        }
        setStrength(e5) {
          this.alk.x.alk_chain_strength(this.ptr, e5);
        }
        setEnabled(e5) {
          this.alk.x.alk_chain_enabled(this.ptr, +e5);
        }
        step(e5, r4) {
          if (this.hops.pending || e5.length !== k3) throw new RangeError("step() takes whole hops only");
          return this.hop(e5, r4);
        }
        push(e5, r4) {
          let t2 = new Float32Array(Math.floor((this.hops.pending + e5.length) / k3) * k3), n3 = 0;
          return this.hops.push(e5, (a) => {
            t2.set(this.hop(a, r4), n3), n3 += k3;
          }), t2;
        }
        hop(e5, r4) {
          let { alk: t2, ptr: n3 } = this, a = t2.x;
          new Float32Array(t2.heap, a.alk_chain_hop(n3), k3).set(e5);
          let s = a.alk_chain_step(n3);
          this.mix.set(new Float32Array(t2.heap, s, k3));
          let o = new Float64Array(t2.heap, a.alk_chain_events(n3), 4 * a.alk_chain_event_count(n3)).slice();
          for (let m = 0; m < o.length; m += 4) {
            let [h2, c2, u2] = [o[m + 1], o[m + 2], o[m + 3]];
            switch (o[m]) {
              case 0:
                r4({ type: "speechstart", start: h2 });
                break;
              case 1:
                r4({ type: "speechend", start: h2, end: c2 });
                break;
              case 2:
                r4({ type: "idle", asleep: h2 === 1, at: c2 });
                break;
              case 3:
                r4({ type: "diag", code: "focus.print", level: "info", data: { print: h2 === 1, after: c2, why: re2[u2] } });
                break;
              case 5:
                this.onFocus && (this.focusOut.set(new Float32Array(t2.heap, a.alk_chain_focus(n3), k3)), this.onFocus(this.focusOut, h2));
                break;
              case 6:
                this.onCue?.(h2, c2);
                break;
              case 10:
                r4({ type: "diag", code: "focus.mode", level: h2 === 1 && c2 === 1 ? "info" : "warn", data: { focus: h2 === 1, separator: c2 === 1, threads: u2 } });
            }
          }
          return this.mix;
        }
      };
      te2 = new TextEncoder();
      ne2 = new TextDecoder();
      l = (i2) => {
        if (!i2) throw new Error("used after release");
        return i2;
      };
      _3 = (i2, e5, r4) => i2.with(new Uint8Array(e5.buffer, e5.byteOffset, e5.byteLength), (t2) => r4(t2, e5.length));
      F2 = class {
        constructor(e5, r4) {
          this.alk = e5;
          this.ptr = e5.x.alk_lex(r4.ptr), this.ptr || e5.fail("lex");
        }
        ptr;
        get handle() {
          return this.ptr;
        }
        phonemize(e5, r4) {
          return b(this.alk, { texts: e5, lang: r4 }), p(this.alk, this.alk.x.alk_lex_phonemize(l(this.ptr)));
        }
        add(e5) {
          p(this.alk, this.alk.x.alk_lex_add(l(this.ptr), e5.ptr));
        }
        release() {
          this.ptr && this.alk.x.alk_lex_free(this.ptr), this.ptr = 0;
        }
      };
      w = class {
        constructor(e5, r4, t2) {
          this.alk = e5;
          this.ptr = e5.x.alk_spot(r4.ptr, t2.ptr), this.ptr || e5.fail("spot");
        }
        ptr;
        langs = [];
        all = [];
        head = false;
        get handle() {
          return l(this.ptr);
        }
        add(e5) {
          let r4 = p(this.alk, this.alk.x.alk_spot_add(l(this.ptr), e5.ptr));
          return this.langs.includes(r4) || this.langs.push(r4), this.all.includes(r4) || this.all.push(r4), r4;
        }
        addLangs(e5) {
          let r4 = e5.filter((t2) => !this.all.includes(t2));
          r4.length && (b(this.alk, r4), p(this.alk, this.alk.x.alk_spot_langs(l(this.ptr))), this.all.push(...r4));
        }
        setLang(e5) {
          p(this.alk, this.alk.x.alk_spot_lang(l(this.ptr), e5.ptr)), this.head = true;
        }
        release() {
          this.ptr && this.alk.x.alk_spot_free(this.ptr), this.ptr = 0;
        }
      };
      N2 = class {
        constructor(e5, r4, t2) {
          this.alk = e5;
          b(e5, t2), this.ptr = e5.x.alk_processor(r4.focus?.ptr ?? 0, r4.cue?.ptr ?? 0, r4.spot?.handle ?? 0, r4.timbre?.ptr ?? 0), this.ptr || e5.fail("processor");
        }
        ptr;
        part(e5) {
          let { x: r4 } = this.alk, t2 = p(this.alk, e5), n3 = new Float32Array(this.alk.heap, r4.alk_processor_audio(l(this.ptr)), r4.alk_processor_audio_len(l(this.ptr))).slice(), { start: a, ...s } = t2;
          return { start: a, audio: n3, ...s };
        }
        push(e5) {
          return this.part(_3(this.alk, e5, (r4, t2) => this.alk.x.alk_processor_push(l(this.ptr), r4, t2)));
        }
        end() {
          return this.part(this.alk.x.alk_processor_end(l(this.ptr)));
        }
        release() {
          this.ptr && this.alk.x.alk_processor_free(this.ptr), this.ptr = 0;
        }
      };
      M3 = class {
        constructor(e5, r4, t2, n3) {
          this.alk = e5;
          b(e5, { words: t2, context: n3 }), this.ptr = e5.x.alk_listener(r4.handle), this.ptr || e5.fail("listener");
        }
        ptr;
        setWords(e5, r4) {
          b(this.alk, { words: e5, context: r4 }), p(this.alk, this.alk.x.alk_listener_words(l(this.ptr)));
        }
        push(e5) {
          return p(this.alk, _3(this.alk, e5, (r4, t2) => this.alk.x.alk_listener_push(l(this.ptr), r4, t2)));
        }
        release() {
          this.ptr && this.alk.x.alk_listener_free(this.ptr), this.ptr = 0;
        }
      };
      V2 = class {
        constructor(e5, r4, t2, n3, a) {
          this.alk = e5;
          b(e5, { word: t2, takes: n3, chain: a }), this.ptr = e5.x.alk_enroller(r4.handle), this.ptr || e5.fail("enroller");
        }
        ptr;
        push(e5) {
          return p(this.alk, _3(this.alk, e5, (r4, t2) => this.alk.x.alk_enroller_push(l(this.ptr), r4, t2)));
        }
        result() {
          return p(this.alk, this.alk.x.alk_enroller_result(l(this.ptr)));
        }
        release() {
          this.ptr && this.alk.x.alk_enroller_free(this.ptr), this.ptr = 0;
        }
      };
      L2 = class {
        constructor(e5, r4) {
          this.alk = e5;
          this.ptr = e5.x.alk_timbre(r4.ptr), this.ptr || e5.fail("timbre");
        }
        ptr;
        get handle() {
          return this.ptr;
        }
        windows(e5) {
          return p(this.alk, _3(this.alk, e5, (r4, t2) => this.alk.x.alk_timbre_windows(l(this.ptr), r4, t2)));
        }
        embed(e5, r4) {
          return b(this.alk, { source: r4 }), p(this.alk, _3(this.alk, e5, (t2, n3) => this.alk.x.alk_timbre_embed(l(this.ptr), t2, n3)));
        }
        release() {
          this.ptr && this.alk.x.alk_timbre_free(this.ptr), this.ptr = 0;
        }
      };
      S2 = class {
        constructor(e5, r4, t2) {
          this.alk = e5;
          b(e5, { source: r4, start: t2 }), this.ptr = e5.x.alk_learner(), this.ptr || e5.fail("learner");
        }
        ptr;
        learn(e5, r4) {
          return p(this.alk, _3(this.alk, r4, (t2, n3) => this.alk.x.alk_learner_learn(l(this.ptr), e5.handle, t2, n3)));
        }
        offer(e5, r4) {
          return p(this.alk, _3(this.alk, r4, (t2, n3) => this.alk.x.alk_learner_offer(l(this.ptr), e5.handle, t2, n3)));
        }
        progress() {
          return p(this.alk, this.state()).progress;
        }
        ready() {
          return p(this.alk, this.state()).ready;
        }
        state() {
          return this.alk.x.alk_learner_state(l(this.ptr));
        }
        voiceprint(e5 = false) {
          return p(this.alk, this.alk.x.alk_learner_voiceprint(l(this.ptr), +e5));
        }
        forget() {
          this.alk.x.alk_learner_forget(l(this.ptr));
        }
        release() {
          this.ptr && this.alk.x.alk_learner_free(this.ptr), this.ptr = 0;
        }
      };
      E2 = class {
        constructor(e5, r4, t2) {
          this.alk = e5;
          b(e5, t2), this.ptr = e5.x.alk_pipeline(r4.focus?.ptr ?? 0, r4.cue?.ptr ?? 0, r4.spot?.handle ?? 0), this.ptr || e5.fail("pipeline");
        }
        ptr;
        out = new Float32Array(256);
        step(e5, r4) {
          let { alk: t2 } = this, n3 = l(this.ptr);
          new Float32Array(t2.heap, t2.x.alk_pipeline_hop(n3), 256).set(e5);
          let a = t2.x.alk_pipeline_step(n3, r4);
          return this.out.set(new Float32Array(t2.heap, a, 256)), this.out;
        }
        spent(e5) {
          this.alk.x.alk_pipeline_spent(l(this.ptr), e5);
        }
        spot(e5) {
          p(this.alk, this.alk.x.alk_pipeline_spot(l(this.ptr), e5.handle));
        }
        timbre(e5) {
          this.alk.x.alk_pipeline_timbre(l(this.ptr), e5.ptr) < 0 && this.alk.fail("pipeline.timbre");
        }
        raw(e5) {
          new Float32Array(this.alk.heap, this.alk.x.alk_pipeline_hop(l(this.ptr)), 256).set(e5), this.alk.x.alk_pipeline_raw(l(this.ptr));
        }
        outs() {
          return this.alk.x.alk_pipeline_pending(l(this.ptr)) ? p(this.alk, this.alk.x.alk_pipeline_outs(l(this.ptr))) : [];
        }
        verified(e5, r4, t2) {
          this.alk.x.alk_pipeline_verified(l(this.ptr), e5, +r4, t2);
        }
        set(e5) {
          b(this.alk, e5), p(this.alk, this.alk.x.alk_pipeline_set(l(this.ptr)));
        }
        record(e5) {
          p(this.alk, this.alk.x.alk_pipeline_record(l(this.ptr), e5));
        }
        recent() {
          return p(this.alk, this.alk.x.alk_pipeline_recent(l(this.ptr)));
        }
        stats() {
          return p(this.alk, this.alk.x.alk_pipeline_stats(l(this.ptr)));
        }
        get time() {
          return this.alk.x.alk_pipeline_get(l(this.ptr), 0);
        }
        get sleeping() {
          return this.alk.x.alk_pipeline_get(l(this.ptr), 1) === 1;
        }
        get gainDb() {
          return this.alk.x.alk_pipeline_get(l(this.ptr), 2);
        }
        get hops() {
          return this.alk.x.alk_pipeline_get(l(this.ptr), 3);
        }
        get chained() {
          return this.alk.x.alk_pipeline_get(l(this.ptr), 4) === 1;
        }
        release() {
          this.ptr && this.alk.x.alk_pipeline_free(this.ptr), this.ptr = 0;
        }
      };
      P3 = class {
        constructor(e5, r4) {
          this.alk = e5;
          b(e5, { reference: r4 }), this.ptr = e5.x.alk_coach(), this.ptr || e5.fail("coach");
        }
        ptr;
        learner(e5) {
          return b(this.alk, { start: e5 }), p(this.alk, this.alk.x.alk_coach_learner(l(this.ptr)));
        }
        forget() {
          this.alk.x.alk_coach_forget(l(this.ptr));
        }
        window(e5, r4, t2, n3) {
          return p(this.alk, _3(this.alk, r4, (a, s) => this.alk.x.alk_coach_window(l(this.ptr), e5.handle, a, s, t2, n3)));
        }
        verify(e5, r4) {
          return p(this.alk, _3(this.alk, r4, (t2, n3) => this.alk.x.alk_coach_verify(l(this.ptr), e5.handle, t2, n3)));
        }
        release() {
          this.ptr && this.alk.x.alk_coach_free(this.ptr), this.ptr = 0;
        }
      };
      C2 = class {
        constructor(e5, r4) {
          this.alk = e5;
          this.bytes = r4;
        }
        models = /* @__PURE__ */ new Map();
        calls = /* @__PURE__ */ new Map();
        lexer = null;
        spotter = null;
        bare = null;
        voices = null;
        has(e5) {
          return this.models.has(e5);
        }
        model(e5) {
          let r4 = this.models.get(e5);
          return r4 || this.models.set(e5, r4 = this.alk.model(this.bytes(e5))), r4;
        }
        langModel(e5) {
          try {
            return this.model(e5);
          } catch (r4) {
            throw new h("models.missing", `${e5} was not loaded: load the languages the words use.`, r4);
          }
        }
        stream(e5) {
          return this.model(e5).session();
        }
        chain(e5) {
          return new A2(this.alk, this.model("focus"), this.model("cue"), e5);
        }
        processor(e5) {
          let r4 = !!e5.focus, t2 = e5.spot ? this.bareSpot(qe(e5.spot.words ?? [])) : void 0, n3 = { focus: r4 ? this.model("focus") : void 0, cue: r4 || e5.cue ? this.model("cue") : void 0, spot: t2, timbre: r4 ? this.model("timbre") : void 0 };
          return new N2(this.alk, n3, e5);
        }
        recordingPrint(e5, r4) {
          return Y3(this.alk, this.model("focus"), this.model("cue"), this.model("timbre"), e5, r4);
        }
        listener(e5, r4) {
          return new M3(this.alk, this.bareSpot(qe(e5)), e5, r4);
        }
        enroller(e5, r4, t2) {
          return new V2(this.alk, this.bareSpot(qe([e5])), e5, r4, t2);
        }
        lex(e5) {
          for (let r4 of e5) this.lexer ? this.lexer.add(this.langModel(`lex-${r4}`)) : this.lexer = new F2(this.alk, this.langModel(`lex-${r4}`));
          if (!this.lexer) throw new h("models.missing", "Lex needs a language.");
          return this.lexer;
        }
        spot(e5, r4 = []) {
          let t2 = this.tops(this.spotter ??= new w(this.alk, this.model("cue"), this.model("spot")), e5);
          if (t2.addLangs(r4), !t2.head && t2.all.length > 1) {
            let n3 = this.sent("spot-lang");
            n3 && t2.setLang(n3);
          }
          return t2;
        }
        bareSpot(e5) {
          return this.tops(this.bare ??= new w(this.alk, this.model("cue"), this.model("spot")), e5);
        }
        tops(e5, r4) {
          for (let t2 of r4) e5.langs.includes(t2) || e5.add(this.langModel(`spot-${t2}`));
          return e5;
        }
        sent(e5) {
          try {
            return this.model(e5);
          } catch {
            return null;
          }
        }
        timbre() {
          return this.voices ??= new L2(this.alk, this.model("timbre"));
        }
        learner(e5, r4) {
          return new S2(this.alk, e5, r4);
        }
        pipeline(e5) {
          let r4 = !!e5.chain, t2 = [...e5.words ?? [], ...e5.enroll ? [e5.enroll.word] : []], n3 = e5.langs ?? [], a = t2.length || n3.length ? this.spot(qe(t2), n3) : void 0, s = new E2(this.alk, { focus: r4 ? this.model("focus") : void 0, cue: r4 ? this.model("cue") : void 0, spot: a }, e5);
          return r4 && s.timbre(this.model("timbre")), s;
        }
        coach(e5) {
          return new P3(this.alk, e5);
        }
        voiceprint(e5) {
          return q2(this.alk, e5);
        }
        compile(e5, r4, t2) {
          return Q2(this.alk, /^\s*\/.+\/\s*$/.test(e5) ? null : this.lex(r4), e5, r4, t2);
        }
        commands(e5, r4) {
          return G3(this.alk, this.lex(r4), e5, [...r4]);
        }
        net(e5, r4) {
          let t2 = `${e5} ${r4 ?? ""}`, n3 = this.calls.get(t2);
          n3 || this.calls.set(t2, n3 = this.model(e5).session(r4));
          let a = n3;
          return { run: (s, o) => a.call(s, o), reset: () => a.reset() };
        }
        release() {
          this.lexer?.release(), this.spotter?.release(), this.bare?.release(), this.voices?.release(), this.lexer = null, this.spotter = null, this.bare = null, this.voices = null;
          for (let e5 of this.calls.values()) e5.release();
          for (let e5 of this.models.values()) e5.release();
          this.calls.clear(), this.models.clear();
        }
      };
      g3 = class extends Error {
      };
      T2 = class i {
        constructor(e5) {
          this.x = e5;
        }
        static async create(e5) {
          let r4 = await WebAssembly.instantiate(e5, {});
          return new i(r4.exports);
        }
        get heap() {
          return this.x.memory.buffer;
        }
        with(e5, r4) {
          let t2 = this.x.alk_alloc(e5.length);
          new Uint8Array(this.heap, t2, e5.length).set(e5);
          try {
            return r4(t2, e5.length);
          } finally {
            this.x.alk_free(t2, e5.length);
          }
        }
        fail(e5) {
          let t2 = this.x.alk_alloc(512);
          try {
            let n3 = this.x.alk_error(t2, 512);
            throw new g3(`${e5}: ${new TextDecoder().decode(new Uint8Array(this.heap, t2, n3))}`);
          } finally {
            this.x.alk_free(t2, 512);
          }
        }
        model(e5) {
          return new U2(this, e5);
        }
      };
      U2 = class {
        constructor(e5, r4) {
          this.alk = e5;
          let t2 = e5.x;
          this.ptr = e5.with(r4, (s, o) => t2.alk_model(s, o)), this.ptr || e5.fail("model");
          let n3 = t2.alk_alloc(256), a = (s) => new TextDecoder().decode(new Uint8Array(e5.heap, n3, s));
          try {
            this.plans = Array.from({ length: t2.alk_plans(this.ptr) }, (s, o) => {
              let m = (c2) => Array.from({ length: t2.alk_io_count(this.ptr, o, c2) }, (u2, d2) => {
                let f = a(t2.alk_io_name(this.ptr, o, c2, d2, n3, 256)), O3 = t2.alk_io_shape(this.ptr, o, c2, d2, n3, 64), z4 = Array.from(new Uint32Array(e5.heap, n3, O3));
                return { name: f, dims: z4, size: z4.reduce((Z2, ee3) => Z2 * ee3, 1) };
              }), h2 = m(0);
              return { index: o, name: a(t2.alk_plan_name(this.ptr, o, n3, 256)), inputs: h2, outputs: m(1), variable: h2[t2.alk_variable(this.ptr, o)]?.name ?? null };
            });
          } finally {
            t2.alk_free(n3, 256);
          }
        }
        ptr;
        plans;
        session(e5) {
          let r4 = e5 === void 0 ? this.plans[0] : this.plans.find((t2) => t2.name === e5);
          if (!r4) throw new g3(`no plan named ${e5}`);
          return new R3(this, r4);
        }
        release() {
          this.alk.x.alk_model_free(this.ptr);
        }
      };
      R3 = class {
        constructor(e5, r4) {
          this.model = e5;
          this.plan = r4;
          let { alk: t2 } = e5, n3 = t2.x;
          this.ptr = n3.alk_session(e5.ptr, r4.index), this.ptr || t2.fail("session");
          let a = new TextEncoder();
          for (let [s, o] of [[r4.inputs, n3.alk_input], [r4.outputs, n3.alk_output]]) for (let m of s) this.at.set(m.name, { ...m, p: t2.with(a.encode(m.name), (h2, c2) => o(this.ptr, h2, c2)) });
        }
        ptr;
        at = /* @__PURE__ */ new Map();
        io(e5) {
          let r4 = this.at.get(e5);
          if (!r4) throw new g3(`no tensor named ${e5}`);
          return r4;
        }
        f32(e5) {
          let r4 = this.io(e5);
          return new Float32Array(this.model.alk.heap, r4.p, r4.size);
        }
        run() {
          this.model.alk.x.alk_run(this.ptr);
        }
        reset() {
          this.model.alk.x.alk_state_clear(this.ptr);
        }
        call(e5, r4 = this.plan.outputs.map((t2) => t2.name)) {
          let { alk: t2 } = this.model, { variable: n3 } = this.plan;
          for (let s of this.plan.inputs) {
            let o = e5[s.name];
            if (!o) throw new g3(`missing input ${s.name}`);
            if (s.name === n3) t2.x.alk_set_len(this.ptr, o.data.length) !== 0 && t2.fail(s.name);
            else if (o.data.length !== s.size) throw new g3(`${s.name}: ${o.data.length} values for ${s.size}`);
            this.f32(s.name).set(o.data);
          }
          this.run();
          let a = {};
          for (let s of r4) a[s] = { data: this.f32(s).slice(), dims: [...this.io(s).dims] };
          return a;
        }
        release() {
          this.model.alk.x.alk_session_free(this.ptr), this.at.clear();
        }
      };
      X2 = class {
        engine = null;
        boot = null;
        bytes = /* @__PURE__ */ new Map();
        calls = K3(() => this.engine);
        async ready(e5) {
          await (this.boot ??= (async () => {
            let r4 = await Pe(ie2, void 0, new URL("./alkove-engine.wasm", import_meta2.url).href), t2 = await T2.create(await WebAssembly.compile(r4));
            this.engine = new C2(t2, (n3) => this.bytes.get(n3));
          })().catch((r4) => {
            throw this.boot = null, r4;
          }));
          for (let r4 of e5) this.bytes.has(r4) || this.bytes.set(r4, await ct(r4));
          return this;
        }
      };
    }
  });

  // ../../node_modules/alkove/dist/chunk-N4S2422Z.js
  async function d(r4, e5) {
    if (X3()) {
      let n3 = await (ee2 ??= Promise.resolve().then(() => (init_node_3YHT2KZ5(), node_3YHT2KZ5_exports)).then((o) => new o.NodeBackend()));
      return await n3.ready(r4), { call: async (o, a, s, l2) => n3.calls[o](...a, l2), hold: () => () => {
      } };
    }
    let t2 = g2.get();
    return await t2.models("background", r4, e5), { call: async (n3, o, a = [], s) => (await t2.models("background", r4)).call(n3, o, a, s), hold: () => t2.hold() };
  }
  function re3(r4) {
    let e5 = r4.lang === void 0 ? [] : typeof r4.lang == "string" ? [r4.lang] : [...r4.lang], t2 = /* @__PURE__ */ new Set(), n3 = false;
    for (let o of r4.words) if (typeof o != "string" || o.trimStart().startsWith("{")) for (let a of qe([q(o).toJSON()])) t2.add(a);
    else /^\s*\/.+\/\s*$/.test(o) ? e5.slice(0, 1).forEach((a) => t2.add(a)) : (n3 = true, e5.forEach((a) => t2.add(a)));
    return { tops: [...t2], lex: n3 ? e5 : [] };
  }
  function j(r4, e5 = {}) {
    if (r4 === "wake") {
      let s = Ie(e5.langs ?? []);
      return e5.voiceprint && s.push("timbre"), e5.typedWords && s.push(...We(e5.langs ?? [])), s;
    }
    let t2 = r4 === "agent" && e5.wake ? re3(e5.wake) : { tops: [], lex: [] }, n3 = e5.langs ?? [], o = (/* @__PURE__ */ new Set([...t2.tops, ...n3])).size > 1, a = ["focus", "cue", "timbre", ...t2.tops.length || n3.length && o ? Ie(t2.tops) : [], ...o ? ["spot-lang"] : []];
    return e5.typedWords && a.push(...We(n3)), a.push(...We(t2.lex)), [...new Set(a)];
  }
  async function te3(r4) {
    if ("pcm" in r4 && "rate" in r4) return W2.all(r4.pcm, r4.rate, x);
    if (typeof AudioBuffer < "u" && r4 instanceof AudioBuffer) return W2.all(z3(r4), r4.sampleRate, x);
    let e5 = typeof Blob < "u" && r4 instanceof Blob ? new Uint8Array(await r4.arrayBuffer()) : r4 instanceof Uint8Array ? r4 : new Uint8Array(r4);
    if (String.fromCharCode(...e5.subarray(0, 4)) === "RIFF") {
      let { pcm: o, rate: a } = lt(e5);
      return W2.all(o, a, x);
    }
    if (typeof OfflineAudioContext > "u") throw new h("browser.unsupported", "Outside a browser only WAV is decoded: decode the file and pass { pcm, rate }.");
    let n3 = await new OfflineAudioContext(1, 1, 44100).decodeAudioData(e5.slice().buffer);
    return W2.all(z3(n3), n3.sampleRate, x);
  }
  function z3(r4) {
    if (r4.numberOfChannels === 1) return r4.getChannelData(0).slice();
    let e5 = new Float32Array(r4.length);
    for (let t2 = 0; t2 < r4.numberOfChannels; t2++) {
      let n3 = r4.getChannelData(t2);
      for (let o = 0; o < e5.length; o++) e5[o] += n3[o] / r4.numberOfChannels;
    }
    return e5;
  }
  function K4(r4) {
    let e5 = [];
    return r4.focus ? e5.push("focus", "cue", "timbre") : r4.cue && e5.push("cue"), r4.spot?.words.length && e5.push(...Ie(qe(r4.spot.words)).filter((t2) => t2 !== "spot-lang")), [...new Set(e5)];
  }
  function Q3(r4) {
    let { onProgress: e5, signal: t2, ...n3 } = r4;
    return { ...n3, focus: typeof r4.focus == "object" ? { ...r4.focus, voiceprint: r4.focus.voiceprint instanceof A ? r4.focus.voiceprint.toJSON() : r4.focus.voiceprint } : r4.focus, spot: r4.spot ? { ...r4.spot, words: r4.spot.words.map((o) => q(o).toJSON()) } : void 0 };
  }
  async function* ne3(r4, e5 = {}) {
    e5 = await yt(e5);
    let t2 = await d(K4(e5)), n3 = ++q3, o = t2.hold();
    await t2.call("streamOpen", [n3, Q3(e5)]).catch((f) => {
      throw o(), f;
    });
    let a = e5.rate ?? x, s = new W2(a, x, true), l2 = 0, i2 = 0, g4 = Symbol.asyncIterator in r4 ? r4 : oe2(r4);
    try {
      for await (let h2 of g4) {
        e5.signal?.throwIfAborted();
        let b2 = [];
        l2 += h2.length, s.push(h2, (Z2) => b2.push(Z2)), i2 += b2.length, b2.length && (yield await t2.call("streamPush", [n3, Float32Array.from(b2)]));
      }
      let f = [], x3 = Math.round(l2 * x / a) - i2;
      x3 > 0 && s.push(new Float32Array(W2.HALF * 2 + 8), (h2) => f.length < x3 && f.push(h2)), f.length && (yield await t2.call("streamPush", [n3, Float32Array.from(f)]));
    } finally {
      try {
        yield await t2.call("streamEnd", [n3]);
      } finally {
        o();
      }
    }
  }
  async function* oe2(r4) {
    let e5 = r4.getReader();
    try {
      for (; ; ) {
        let { done: t2, value: n3 } = await e5.read();
        if (t2) return;
        yield n3;
      }
    } finally {
      e5.releaseLock();
    }
  }
  async function Y(r4, e5, t2) {
    return A.fromJSON(await (t2 ?? await d(["timbre"])).call("embed", [r4, e5]));
  }
  async function ae(r4, e5, t2) {
    for (let a of [e5 ?? []].flat()) if (!c.langs.includes(a)) throw new h("lang.unsupported", `No ${a}: ${c.langs.join(", ")} only.`);
    let n3 = /^\s*\/.+\/\s*$/.test(r4), o = await d(n3 ? [] : We([e5 ?? []].flat()));
    return q(await o.call("compile", [r4, { lang: e5, chain: t2 }]));
  }
  async function se(r4, e5) {
    let t2 = [...new Set(e5?.langs ?? [])];
    if (!t2.length) throw new TypeError("Spot.commands: langs names the languages to compile");
    for (let n3 of t2) if (!c.langs.includes(n3)) throw new h("lang.unsupported", `No ${n3}: ${c.langs.join(", ")} only.`);
    return (await d(We(t2))).call("compileCommands", [r4, t2]);
  }
  var c, X3, q3, ee2, Ne, D, H, ie, G4, le2, ce2, _;
  var init_chunk_N4S2422Z = __esm({
    "../../node_modules/alkove/dist/chunk-N4S2422Z.js"() {
      init_chunk_C5QG5BVR();
      init_chunk_2PTYZFLZ();
      c = class {
        static langs = Ve.langs;
        static inventory = H2.map((e5) => e5.normalize("NFC"));
        static distance(e5, t2) {
          let n3 = typeof e5 == "string" ? _2(e5.replace(/^\/|\/$/g, "")) ?? [] : e5, o = typeof t2 == "string" ? _2(t2.replace(/^\/|\/$/g, "")) ?? [] : t2;
          if (!n3.length || !o.length) return n3.length === o.length ? 0 : 1;
          let a = Array.from({ length: o.length + 1 }, (s, l2) => l2);
          for (let s = 1; s <= n3.length; s++) {
            let l2 = [s];
            for (let i2 = 1; i2 <= o.length; i2++) {
              let g4 = n3[s - 1] === o[i2 - 1] ? 0 : $[n3[s - 1] - 1].includes(o[i2 - 1]) ? 0.5 : 1;
              l2.push(Math.min(a[i2] + 1, l2[i2 - 1] + 1, a[i2 - 1] + g4));
            }
            a = l2;
          }
          return a[o.length] / Math.max(n3.length, o.length);
        }
      };
      X3 = () => typeof process < "u" && !!process.versions?.node && typeof window > "u";
      q3 = 0;
      ee2 = null;
      Ne = { configure: rt, stream: ne3, supported: C, micPermission: Lt, onDiag: st, async preload(r4, e5 = {}) {
        let t2 = j(r4, e5);
        if (X3()) {
          await d(t2);
          return;
        }
        let n3 = g2.get(), o = t2.filter((i2) => i2 !== "timbre" && !i2.startsWith("lex-")), a = t2.filter((i2) => i2 === "timbre" || i2.startsWith("lex-")), s = [{ loaded: 0, total: 0 }, { loaded: 0, total: 0 }], l2 = (i2) => (g4) => {
          s[i2] = g4, e5.onProgress?.({ loaded: s[0].loaded + s[1].loaded, total: s[0].total + s[1].total });
        };
        await Promise.all([n3.models("realtime", o, l2(0)), a.length ? n3.models("background", a, l2(1)) : null]);
      }, async cached(r4, e5 = {}) {
        let t2 = [ie2, ...j(r4, e5).map((n3) => k[n3])];
        return (await Promise.all(t2.map(it))).every(Boolean);
      }, async process(r4, e5 = {}) {
        e5 = await yt(e5);
        let t2 = await te3(r4);
        e5.signal?.throwIfAborted();
        let o = await (await d(K4(e5))).call("process", [t2, Q3(e5)], [], e5.onProgress);
        return { ...o, toWav(a = "audio") {
          return oe(a === "both" ? [o.raw, o.audio] : [a === "raw" ? o.raw : o.audio], x);
        } };
      } };
      D = class r {
        constructor(e5) {
          this.b = e5;
        }
        static async create() {
          return new r(await d(["timbre"]));
        }
        async embed(e5) {
          return Y(e5, "raw", this.b);
        }
        verify(e5, t2, n3 = {}) {
          return K.verify(e5, t2, n3);
        }
        async identify(e5, t2, n3 = {}) {
          let o = e5 instanceof A ? e5 : await this.embed(e5);
          return K.identify(o, t2, n3);
        }
      };
      H = class r2 {
        static inventory = c.inventory;
        static langs = c.langs;
        static distance = c.distance;
        constructor() {
        }
        static async create(e5 = {}) {
          return await d(We(e5.langs ?? [])), new r2();
        }
        async phonemize(e5, t2) {
          if (!c.langs.includes(t2)) throw new h("lang.unsupported", `No ${t2}: ${c.langs.join(", ")} only.`);
          let o = (await (await d(We([t2]))).call("phonemize", [Array.isArray(e5) ? e5 : [e5], t2])).map((a) => a.map(({ ipa: s, p: l2 }) => ({ ipa: s, p: l2 })));
          return Array.isArray(e5) ? o : o[0];
        }
      };
      ie = { compile(r4, e5 = {}) {
        return ae(r4, e5.lang);
      }, commands(r4, e5) {
        return se(r4, e5);
      }, enroll(r4, e5 = {}) {
        return new O2({ compile: () => ie.compile(r4, e5), open: async (t2) => {
          let n3 = await Yt(e5, t2);
          return { on: n3.on.bind(n3), stop: () => n3.dispose(), source: "raw" };
        }, embed: (t2, n3) => Y(t2, n3) });
      } };
      G4 = (r4) => r4 ? new A(r4.centers, r4.source, r4.model, r4.windows) : null;
      le2 = (r4) => ({ alkove: "voiceprint", model: r4.model, source: r4.source, centers: r4.centers, windows: r4.windows });
      ce2 = typeof FinalizationRegistry > "u" ? null : new FinalizationRegistry((r4) => r4());
      _ = class r3 {
        constructor(e5, t2, n3, o) {
          this.b = e5;
          this.id = t2;
          this.state = { progress: n3.progress, ready: n3.ready, voiceprint: G4(n3.voiceprint) }, ce2?.register(this, () => void e5.call("learnerClose", [t2]).catch(() => {
          }).finally(o));
        }
        state;
        static async create(e5 = {}) {
          let t2 = await d(["timbre"]), n3 = ++q3, o = t2.hold();
          try {
            let a = await t2.call("learnerOpen", [n3, e5.voiceprint ? le2(e5.voiceprint) : null]);
            return new r3(t2, n3, a, o);
          } catch (a) {
            throw o(), a;
          }
        }
        get progress() {
          return this.state.progress;
        }
        get ready() {
          return this.state.ready;
        }
        get voiceprint() {
          return this.state.voiceprint;
        }
        async offer(e5) {
          let t2 = await this.b.call("learnerOffer", [this.id, e5]);
          return this.state = { progress: t2.progress, ready: t2.ready, voiceprint: G4(t2.voiceprint) }, { accepted: t2.accepted, rejected: t2.rejected, progress: t2.progress, ready: t2.ready };
        }
        forget() {
          this.state = { progress: 0, ready: false, voiceprint: null }, this.b.call("learnerForget", [this.id]);
        }
      };
    }
  });

  // ../../node_modules/alkove/dist/index.js
  init_chunk_N4S2422Z();
  init_chunk_C5QG5BVR();

  // static/alkove-wake-entry.js
  window.MycoMindAlkove = {
    async listen(text = "Hey MycoMind", onWake, onStatus = () => {
    }) {
      onStatus("Preparing on-device wake-word model\u2026");
      const word = await ie.compile(text, { lang: "en" });
      const listener = await Xt({ words: [word], context: "pause" });
      let fired = false;
      const off = listener.on("wake", (event) => {
        if (fired) return;
        fired = true;
        onWake({ word: event.word, score: event.score });
      });
      await listener.ready;
      onStatus("Listening locally for \u201C" + text + "\u201D");
      return { stop() {
        off();
        listener.dispose();
      }, listener };
    }
  };
})();
