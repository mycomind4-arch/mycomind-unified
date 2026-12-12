(() => {
  const $ = (id) => document.getElementById(id);
  const root = $("adaptiveWorkspace");
  if (!root) return;

  const defaults = {
    writing: ["editor", "outline", "research", "notes"],
    image: ["prompt", "references", "gallery", "settings"],
    video: ["preview", "timeline", "media", "audio", "export"],
    development: ["brief", "files", "preview", "agents"],
  };
  const modes = {
    writing: {
      title: "Writing studio",
      subtitle: "Plan, draft, research and refine long-form work.",
      rail: [["editor","✎","Manuscript"],["outline","☷","Chapter outline"],["research","⌕","Research"],["notes","▤","Notes"]],
      panels: defaults.writing,
    },
    image: {
      title: "Image creation studio",
      subtitle: "Shape prompts, collect references and review visual assets.",
      rail: [["prompt","✧","Prompt studio"],["references","▧","Reference board"],["gallery","▦","Image gallery"],["settings","⚙","Generation settings"]],
      panels: defaults.image,
    },
    video: {
      title: "Video editing studio",
      subtitle: "Bring footage, audio, preview and a multi-track timeline into one focused workspace.",
      rail: [["preview","▣","Video preview"],["timeline","▤","Timeline"],["media","▧","Media bin"],["audio","♫","Audio"],["export","↗","Export"]],
      panels: defaults.video,
    },
    development: {
      title: "App development studio",
      subtitle: "Keep the build brief, project files, live preview and agent activity close together.",
      rail: [["brief","⌘","Build brief"],["files","▤","Project files"],["preview","▣","Live preview"],["agents","◈","Agent activity"]],
      panels: defaults.development,
    },
  };

  const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({
    "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;",
  }[c]));
  const readPanels = (mode) => {
    try {
      const parsed = JSON.parse(localStorage.getItem("mycomind.adaptive.panels." + mode) || "null");
      if (Array.isArray(parsed)) return new Set(parsed.filter((id) => defaults[mode].includes(id)));
    } catch { /* use defaults */ }
    return new Set(defaults[mode]);
  };
  const state = {
    mode: modes[localStorage.getItem("mycomind.adaptive.mode")] ? localStorage.getItem("mycomind.adaptive.mode") : "writing",
    railCollapsed: localStorage.getItem("mycomind.adaptive.rail") === "1",
    contextCollapsed: localStorage.getItem("mycomind.adaptive.context") === "1",
    section: "editor",
    visiblePanels: new Set(),
    videoAssets: [],
    imageUrls: [],
  };
  state.visiblePanels = readPanels(state.mode);
  state.section = modes[state.mode].rail[0][0];

  function persistPanels() {
    localStorage.setItem("mycomind.adaptive.panels." + state.mode, JSON.stringify([...state.visiblePanels]));
  }
  function setMode(mode) {
    if (!modes[mode]) return;
    state.mode = mode;
    state.section = modes[mode].rail[0][0];
    state.visiblePanels = readPanels(mode);
    localStorage.setItem("mycomind.adaptive.mode", mode);
    $("workspaceMode").value = mode;
    $("adaptiveTitle").textContent = modes[mode].title;
    render();
  }
  function panel(title, body, id, wide = false) {
    if (!state.visiblePanels.has(id)) return "";
    return '<section class="adaptive-panel' + (wide ? ' adaptive-panel-wide' : '') + '" data-panel="' + id + '"><div class="adaptive-panel-title"><span>' + title + '</span><small>' + esc(id.toUpperCase()) + '</small></div>' + body + '</section>';
  }
  function renderRail() {
    const config = modes[state.mode];
    $("adaptiveRailItems").innerHTML = config.rail.map(([id, icon, label]) =>
      '<button type="button" class="adaptive-rail-item ' + (state.section === id ? "active" : "") + '" data-section="' + id + '" title="' + esc(label) + '"><span class="adaptive-rail-icon">' + icon + '</span><span>' + esc(label) + '</span></button>'
    ).join("");
    $("adaptiveRailItems").querySelectorAll("[data-section]").forEach((button) => button.addEventListener("click", () => {
      state.section = button.dataset.section;
      renderRail();
      const target = $("adaptiveCanvas").querySelector('[data-panel="' + state.section + '"]');
      target?.scrollIntoView({behavior:"smooth",block:"start"});
    }));
  }
  function renderContext() {
    const config = modes[state.mode];
    $("adaptiveContext").innerHTML =
      '<h3>Task context</h3>' +
      '<div class="adaptive-context-card"><b>' + esc(config.title) + '</b><p>' + esc(config.subtitle) + '</p></div>' +
      '<span class="adaptive-context-label">WORKSPACE PANELS</span>' +
      config.panels.map((id) => '<div class="adaptive-context-card"><b>' + esc(id[0].toUpperCase()+id.slice(1)) + '</b><p>' + (state.visiblePanels.has(id) ? "Visible in this workspace." : "Hidden from the current workspace.") + '</p><button type="button" class="adaptive-button ' + (state.visiblePanels.has(id) ? "secondary" : "") + '" data-toggle-panel="' + id + '">' + (state.visiblePanels.has(id) ? "Hide panel" : "Show panel") + '</button></div>').join("");
    $("adaptiveContext").querySelectorAll("[data-toggle-panel]").forEach((button) => button.addEventListener("click", () => {
      const id = button.dataset.togglePanel;
      if (state.visiblePanels.has(id)) state.visiblePanels.delete(id); else state.visiblePanels.add(id);
      persistPanels();
      render();
    }));
  }
  function renderWriting() {
    const saved = localStorage.getItem("mycomind.adaptive.book") || "";
    const outline = '<div class="adaptive-grid"><div class="adaptive-tile"><span class="adaptive-tile-icon">01</span><b>Opening</b><small>Set the premise and establish the voice.</small></div><div class="adaptive-tile"><span class="adaptive-tile-icon">02</span><b>First turning point</b><small>Introduce the central conflict.</small></div><div class="adaptive-tile"><span class="adaptive-tile-icon">03</span><b>Development</b><small>Build the argument or story.</small></div><div class="adaptive-tile"><span class="adaptive-tile-icon">04</span><b>Resolution</b><small>Bring the work to a satisfying close.</small></div></div>';
    return '<div class="adaptive-section-head"><div><h3>Your manuscript</h3><p>Draft locally in this browser on this Mac. This prototype does not yet sync documents to a project.</p></div><span class="adaptive-pill">WRITING MODE</span></div>' +
      panel("Manuscript editor", '<textarea id="bookEditor" class="adaptive-editor" placeholder="Start writing your book…">' + esc(saved) + '</textarea><div class="adaptive-button-row"><button class="adaptive-button" id="saveBook">Save draft</button><span class="adaptive-muted" id="bookSaveStatus">Autosaves as you type</span></div>', "editor", true) +
      panel("Chapter outline", outline, "outline") +
      panel("Research desk", '<input class="adaptive-field" id="researchQuestion" placeholder="Add a research question or source URL"><p class="adaptive-muted">Research sources and citations will be connected in a later integration.</p>', "research") +
      panel("Writer notes", '<textarea id="writerNotes" class="adaptive-editor adaptive-editor-short" placeholder="Ideas, reminders and passages to revisit…">' + esc(localStorage.getItem("mycomind.adaptive.notes") || "") + '</textarea>', "notes");
  }
  function renderImage() {
    return '<div class="adaptive-section-head"><div><h3>Image workspace</h3><p>Build prompts, collect visual references and review assets.</p></div><span class="adaptive-pill">IMAGE MODE</span></div>' +
      panel("Prompt studio", '<textarea id="imagePrompt" class="adaptive-editor" style="min-height:150px" placeholder="Describe the image you want to create…">' + esc(localStorage.getItem("mycomind.adaptive.imagePrompt") || "") + '</textarea><div class="adaptive-button-row"><button class="adaptive-button" id="copyImagePrompt">Copy prompt</button><span class="adaptive-muted" id="imagePromptStatus">No image provider connected</span></div>', "prompt", true) +
      panel("Reference board", '<div class="adaptive-asset-drop"><div><b>Choose reference images</b><br>Previewed locally in this browser<input id="referenceFiles" type="file" accept="image/*" multiple></div></div><div class="adaptive-preview-grid" id="referencePreview"><div class="adaptive-preview-cell">＋</div><div class="adaptive-preview-cell">＋</div><div class="adaptive-preview-cell">＋</div></div>', "references") +
      panel("Image gallery", '<div class="adaptive-preview-grid"><div class="adaptive-preview-cell">✧</div><div class="adaptive-preview-cell">✧</div><div class="adaptive-preview-cell">✧</div></div><p class="adaptive-muted">Generated images will appear here after a provider is connected. This prototype does not generate images.</p>', "gallery") +
      panel("Generation settings", '<label class="adaptive-context-label">ASPECT RATIO</label><select class="adaptive-field"><option>Square · 1:1</option><option>Landscape · 16:9</option><option>Portrait · 4:5</option><option>Vertical · 9:16</option></select><label class="adaptive-context-label">QUALITY</label><select class="adaptive-field"><option>Standard</option><option>High detail</option></select><p class="adaptive-muted">Provider, model, and API credentials belong in the Integrations Center—not in this workspace or its saved layouts.</p>', "settings");
  }
  function renderVideo() {
    const preview = state.videoAssets.find((asset) => asset.kind === "video");
    const mediaRows = state.videoAssets.length
      ? state.videoAssets.map((asset, index) => '<div class="adaptive-media-row"><span class="adaptive-media-kind">' + (asset.kind === "video" ? "▶" : asset.kind === "audio" ? "♫" : "▧") + '</span><span class="adaptive-media-name">' + esc(asset.file.name) + '</span><small>' + Math.max(1, Math.round(asset.file.size / 1024)) + ' KB</small></div>').join("")
      : '<p class="adaptive-muted">Your imported footage, audio and still images will appear here.</p>';
    const tracks = ["VIDEO 1","VIDEO 2","AUDIO 1","AUDIO 2"].map((name, index) =>
      '<div class="adaptive-timeline-track"><span>' + name + '</span><div class="adaptive-track-lane">' +
      (state.videoAssets[index] ? '<span class="adaptive-clip" style="width:' + (22 + (index * 9)) + '%">' + esc(state.videoAssets[index].file.name) + '</span>' : '<span class="adaptive-track-empty">Drop a clip here</span>') +
      '</div></div>'
    ).join("");
    return '<div class="adaptive-section-head"><div><h3>Video production workspace</h3><p>A layout prototype for editing workflows. It previews local media and organizes tracks; it does not yet render or export edited video.</p></div><span class="adaptive-pill">VIDEO MODE</span></div>' +
      panel("Video preview", preview ? '<video class="adaptive-video-preview" controls preload="metadata" src="' + preview.url + '"></video><p class="adaptive-muted">' + esc(preview.file.name) + '</p>' : '<div class="adaptive-video-placeholder"><span>▶</span><b>Preview monitor</b><small>Import a video file to preview it here.</small></div>', "preview", true) +
      panel("Timeline", '<div class="adaptive-timeline-ruler"><span>00:00</span><span>00:15</span><span>00:30</span><span>00:45</span><span>01:00</span></div>' + tracks + '<p class="adaptive-muted">Track arrangement is a visual prototype. Real trimming, transitions, keyframes and rendering are not implemented yet.</p>', "timeline", true) +
      panel("Media bin", '<div class="adaptive-asset-drop"><div><b>Import media from this Mac</b><br>Video, audio and image files<input id="videoFiles" type="file" accept="video/*,audio/*,image/*" multiple></div></div><div class="adaptive-media-list">' + mediaRows + '</div>', "media") +
      panel("Audio mixer", '<div class="adaptive-audio-row"><span>Dialogue</span><input type="range" min="0" max="100" value="85" aria-label="Dialogue volume"></div><div class="adaptive-audio-row"><span>Music</span><input type="range" min="0" max="100" value="35" aria-label="Music volume"></div><div class="adaptive-audio-row"><span>Effects</span><input type="range" min="0" max="100" value="50" aria-label="Effects volume"></div><p class="adaptive-muted">Mixer controls are illustrative and do not alter media files.</p>', "audio") +
      panel("Export settings", '<label class="adaptive-context-label">OUTPUT SIZE</label><select class="adaptive-field"><option>1080p · Full HD</option><option>4K · Ultra HD</option><option>720p · HD</option></select><label class="adaptive-context-label">FORMAT</label><select class="adaptive-field"><option>MP4 · H.264</option><option>WebM</option><option>MOV</option></select><p class="adaptive-muted">Export is a placeholder. A real editor/rendering engine and provider connection must be integrated separately.</p>', "export");
  }
  function renderDevelopment() {
    const active = document.getElementById("projectTitle")?.textContent || "No project selected";
    return '<div class="adaptive-section-head"><div><h3>Development workspace</h3><p>Keep the build brief, source tree, live result and agent activity close together.</p></div><span class="adaptive-pill">DEVELOPMENT MODE</span></div>' +
      panel("Build brief", '<textarea class="adaptive-editor" style="min-height:150px" placeholder="Describe the feature, bug or application you want to build…"></textarea><div class="adaptive-button-row"><button class="adaptive-button" id="returnToBuilder">Continue in MycoMind chat</button></div>', "brief", true) +
      panel("Project files", '<div class="adaptive-code-preview">PROJECT CONTEXT\n  ' + esc(active) + '\n\nSelect a project in the main app-builder view to inspect its actual files.\nThis is a layout prototype, not a file editor.</div>', "files") +
      panel("Live preview", '<div class="adaptive-asset-drop">Live project preview panel<br><span class="adaptive-muted">Open a project preview from the app-builder view.</span></div>', "preview") +
      panel("Agent activity", '<div class="adaptive-context-card"><b>Coordinator</b><p>Ready for a task. Agent execution remains managed by MycoMind.</p></div><div class="adaptive-context-card"><b>QA reviewer</b><p>Waiting for a build to review.</p></div><div class="adaptive-context-card"><b>Security reviewer</b><p>Waiting for a build to review.</p></div>', "agents");
  }
  function render() {
    document.body.classList.toggle("adaptive-rail-collapsed", state.railCollapsed);
    document.body.classList.toggle("adaptive-context-collapsed", state.contextCollapsed);
    $("adaptiveRailToggle").textContent = state.railCollapsed ? "⇥" : "⇤";
    $("adaptiveRailToggle").setAttribute("aria-label", state.railCollapsed ? "Expand navigation" : "Collapse navigation");
    $("toggleContext").setAttribute("aria-pressed", state.contextCollapsed ? "true" : "false");
    renderRail();
    renderContext();
    $("adaptiveCanvas").innerHTML = state.mode === "writing" ? renderWriting() : state.mode === "image" ? renderImage() : state.mode === "video" ? renderVideo() : renderDevelopment();

    $("bookEditor")?.addEventListener("input", (event) => {
      localStorage.setItem("mycomind.adaptive.book", event.target.value);
      $("bookSaveStatus").textContent = "Saved locally";
    });
    $("saveBook")?.addEventListener("click", () => {
      localStorage.setItem("mycomind.adaptive.book", $("bookEditor").value);
      $("bookSaveStatus").textContent = "Draft saved in this browser";
    });
    $("writerNotes")?.addEventListener("input", (event) => localStorage.setItem("mycomind.adaptive.notes", event.target.value));
    $("imagePrompt")?.addEventListener("input", (event) => localStorage.setItem("mycomind.adaptive.imagePrompt", event.target.value));
    $("copyImagePrompt")?.addEventListener("click", async () => {
      try { await navigator.clipboard.writeText($("imagePrompt").value); $("imagePromptStatus").textContent = "Prompt copied"; }
      catch { $("imagePromptStatus").textContent = "Clipboard access unavailable"; }
    });
    $("referenceFiles")?.addEventListener("change", (event) => {
      state.imageUrls.forEach((url) => URL.revokeObjectURL(url));
      state.imageUrls = Array.from(event.target.files || []).slice(0, 9).map((file) => URL.createObjectURL(file));
      const host = $("referencePreview");
      host.innerHTML = "";
      state.imageUrls.forEach((url, index) => {
        const cell = document.createElement("div");
        cell.className = "adaptive-preview-cell";
        const img = document.createElement("img");
        img.alt = "Reference image " + (index + 1);
        img.src = url;
        cell.append(img);
        host.append(cell);
      });
    });
    $("videoFiles")?.addEventListener("change", (event) => {
      state.videoAssets.forEach((asset) => URL.revokeObjectURL(asset.url));
      state.videoAssets = Array.from(event.target.files || []).slice(0, 20).map((file) => ({
        file, url: URL.createObjectURL(file),
        kind: file.type.startsWith("video/") ? "video" : file.type.startsWith("audio/") ? "audio" : "image",
      }));
      render();
    });
    $("returnToBuilder")?.addEventListener("click", leave);
  }
  function detectMode(task) {
    const value = task.toLowerCase();
    if (/\b(videos?|films?|footage|clips?|timelines?|montages?|shorts|reels?|soundtracks?)\b/.test(value)) return "video";
    if (/\b(images?|pictures?|illustrations?|artwork|photos?|posters?|logos?|visuals?|generate art)\b/.test(value)) return "image";
    if (/\b(books?|novels?|chapters?|manuscripts?|write|writing|essays?|stories|screenplays?|ebooks?)\b/.test(value)) return "writing";
    if (/\b(apps?|applications?|websites?|web apps?|code|coding|programs?|software|developers?|debug|build)\b/.test(value)) return "development";
    return "";
  }
  function adaptToTask() {
    const task = $("workspaceTask").value.trim();
    const mode = detectMode(task);
    const notice = $("adaptiveNotice");
    if (!task) {
      notice.textContent = "Describe what you want to do, then I'll arrange the workspace.";
      $("workspaceTask").focus();
      return;
    }
    if (!mode) {
      notice.textContent = "I couldn't confidently classify that task. Choose a workspace mode above.";
      return;
    }
    setMode(mode);
    notice.textContent = "Workspace adapted for: " + task.slice(0, 90);
  }
  function loadLayouts() {
    let layouts = [];
    try { layouts = JSON.parse(localStorage.getItem("mycomind.adaptive.layouts") || "[]"); } catch { layouts = []; }
    const picker = $("savedWorkspaceLayouts");
    picker.innerHTML = '<option value="">Saved layouts…</option>' + layouts.map((item, index) => '<option value="' + index + '">' + esc(item.name) + '</option>').join("");
  }
  function saveLayout() {
    const name = window.prompt("Name this workspace layout:");
    if (!name || !name.trim()) return;
    let layouts = [];
    try { layouts = JSON.parse(localStorage.getItem("mycomind.adaptive.layouts") || "[]"); } catch { layouts = []; }
    layouts = layouts.filter((item) => item.name.toLowerCase() !== name.trim().toLowerCase());
    layouts.push({name: name.trim().slice(0, 60), mode: state.mode, panels: [...state.visiblePanels], railCollapsed: state.railCollapsed, contextCollapsed: state.contextCollapsed});
    localStorage.setItem("mycomind.adaptive.layouts", JSON.stringify(layouts.slice(-20)));
    loadLayouts();
    $("adaptiveNotice").textContent = 'Saved layout "' + name.trim().slice(0, 60) + '".';
  }
  function applySavedLayout(index) {
    if (index === "") return;
    let layouts = [];
    try { layouts = JSON.parse(localStorage.getItem("mycomind.adaptive.layouts") || "[]"); } catch { layouts = []; }
    const layout = layouts[Number(index)];
    if (!layout || !modes[layout.mode]) return;
    state.railCollapsed = !!layout.railCollapsed;
    state.contextCollapsed = !!layout.contextCollapsed;
    setMode(layout.mode);
    state.visiblePanels = new Set(layout.panels.filter((id) => defaults[layout.mode].includes(id)));
    persistPanels();
    render();
    $("adaptiveNotice").textContent = 'Loaded layout "' + layout.name + '".';
  }
  function resetLayout() {
    state.railCollapsed = false;
    state.contextCollapsed = false;
    state.visiblePanels = new Set(defaults[state.mode]);
    localStorage.removeItem("mycomind.adaptive.panels." + state.mode);
    localStorage.setItem("mycomind.adaptive.rail", "0");
    localStorage.setItem("mycomind.adaptive.context", "0");
    render();
    $("adaptiveNotice").textContent = "Restored the default " + modes[state.mode].title.toLowerCase() + " layout.";
  }
  function enter() {
    root.hidden = false;
    document.body.classList.add("adaptive-mode");
    $("workspaceMode").value = state.mode;
    $("adaptiveTitle").textContent = modes[state.mode].title;
    render();
  }
  function leave() {
    root.hidden = true;
    document.body.classList.remove("adaptive-mode");
  }

  $("adaptiveWorkspaceToggle")?.addEventListener("click", enter);
  $("adaptiveBack")?.addEventListener("click", leave);
  $("workspaceMode").addEventListener("change", (event) => setMode(event.target.value));
  $("adaptWorkspace").addEventListener("click", adaptToTask);
  $("workspaceTask").addEventListener("keydown", (event) => {
    if (event.key === "Enter") { event.preventDefault(); adaptToTask(); }
  });
  $("adaptiveRailToggle").addEventListener("click", () => {
    state.railCollapsed = !state.railCollapsed;
    localStorage.setItem("mycomind.adaptive.rail", state.railCollapsed ? "1" : "0");
    render();
  });
  $("toggleContext").addEventListener("click", () => {
    state.contextCollapsed = !state.contextCollapsed;
    localStorage.setItem("mycomind.adaptive.context", state.contextCollapsed ? "1" : "0");
    render();
  });
  $("saveWorkspaceLayout").addEventListener("click", saveLayout);
  $("savedWorkspaceLayouts").addEventListener("change", (event) => applySavedLayout(event.target.value));
  $("resetWorkspaceLayout").addEventListener("click", resetLayout);
  loadLayouts();
  render();
})();