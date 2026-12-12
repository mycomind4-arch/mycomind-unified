/* MycoMind UI: chat, tool trace, files, terminal, preview, checkpoints,
   knowledge base and admin. No build step, no framework. */

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
};
const esc = (value) => String(value ?? '').replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));

const state = {
  conversation: null,
  conversations: [],
  models: [],
  health: null,
  pending: null,
  pane: 'files',
  previewSlug: null,
  labMissionId: '',
};

/* ------------------------------------------------------------------- api */

const key = () => localStorage.getItem('sa_key') || '';

async function api(path, options = {}) {
  const headers = { ...(options.headers || {}) };
  if (key()) headers['X-API-Key'] = key();
  if (options.body && typeof options.body !== 'string') {
    headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(options.body);
  }
  const res = await fetch(path, { ...options, headers });
  if (res.status === 401) {
    const supplied = prompt('This agent requires an API key. Paste it here:');
    if (supplied) {
      localStorage.setItem('sa_key', supplied.trim());
      return api(path, options);
    }
    throw new Error('unauthorized');
  }
  if (!res.ok) throw new Error((await res.text()).slice(0, 300) || res.statusText);
  const type = res.headers.get('content-type') || '';
  return type.includes('json') ? res.json() : res.text();
}

/* -------------------------------------------------------------- rendering */

function message(role, text) {
  const wrap = el('div', `msg ${role}`);
  wrap.appendChild(el('div', 'who', role === 'user' ? 'you' : 'agent'));
  const body = el('div', 'body');
  body.textContent = text || '';
  wrap.appendChild(body);
  $('log').appendChild(wrap);
  $('empty')?.remove();
  scroll();
  return body;
}

function scroll() {
  const log = $('log');
  log.scrollTop = log.scrollHeight;
}

function toolCard(name, args) {
  const details = el('details', 'tool');
  const summary = el('summary');
  summary.appendChild(el('b', '', name));
  summary.appendChild(document.createTextNode(' ' + JSON.stringify(args || {}).slice(0, 120)));
  details.appendChild(summary);
  const pre = el('pre', '', 'running…');
  details.appendChild(pre);
  let host = $('log').querySelector('.tools.live');
  if (!host) {
    host = el('div', 'tools live');
    $('log').appendChild(host);
  }
  host.appendChild(details);
  scroll();
  return pre;
}

function finishTool(pre, data) {
  const text = data.result || '';
  pre.textContent = text;
  if (text.startsWith('ERROR')) pre.parentElement.classList.add('err');
  if (pre.parentElement.parentElement) pre.parentElement.parentElement.classList.remove('live');
  scroll();
}

function approvalCard(data) {
  const card = el('div', 'approval');
  card.appendChild(el('b', '', `Approve ${data.tool}? (risk: ${data.risk || 'high'})`));
  card.appendChild(el('code', '', JSON.stringify(data.args || {}, null, 2).slice(0, 800)));
  const acts = el('div', 'acts');
  const yes = el('button', 'yes', 'Approve');
  const no = el('button', 'no', 'Deny');
  yes.onclick = () => decide(data.id, true, card);
  no.onclick = () => decide(data.id, false, card);
  acts.append(yes, no);
  card.appendChild(acts);
  $('log').appendChild(card);
  scroll();
}

function questionCard(data) {
  const card = el('div', 'approval');
  card.appendChild(el('b', '', 'The agent is asking'));
  card.appendChild(el('code', '', data.question));
  const reply = el('div', 'reply');
  const input = el('input');
  input.placeholder = 'Type your answer';
  const send = el('button', 'yes', 'Answer');
  send.onclick = async () => {
    await api(`/api/approvals/${data.id}`, { method: 'POST', body: { answer: input.value } });
    card.classList.add('done');
    input.disabled = send.disabled = true;
  };
  reply.append(input, send);
  card.appendChild(reply);
  $('log').appendChild(card);
  scroll();
}

async function decide(id, approved, card) {
  try {
    await api(`/api/approvals/${id}`, { method: 'POST', body: { approved } });
    card.classList.add('done');
  } catch (error) {
    card.appendChild(el('div', 'muted', String(error.message || error)));
  }
}

function planCard(content) {
  let box = $('log').querySelector('.planbox');
  if (!box) {
    box = el('div', 'planbox');
    $('log').appendChild(box);
  }
  box.innerHTML = '';
  box.appendChild(el('b', '', 'Plan'));
  box.appendChild(document.createTextNode(content));
  scroll();
}

/* ------------------------------------------------------------------- chat */

async function send(text) {
  if (!text.trim()) return;
  message('user', text);
  $('input').value = '';
  $('send').disabled = true;
  const body = el('div', 'body typing');
  const wrap = el('div', 'msg agent');
  wrap.appendChild(el('div', 'who', 'agent'));
  wrap.appendChild(body);
  $('log').appendChild(wrap);

  const payload = { message: text, conversation_id: state.conversation };
  try {
    const res = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(key() ? { 'X-API-Key': key() } : {}) },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error((await res.text()).slice(0, 200));
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let event = null;
    let current = null;

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const frames = buffer.split('\n\n');
      buffer = frames.pop() || '';
      for (const frame of frames) {
        for (const line of frame.split('\n')) {
          if (line.startsWith('event:')) event = line.slice(6).trim();
          else if (line.startsWith('data:')) {
            let data = {};
            try { data = JSON.parse(line.slice(5).trim()); } catch { continue; }
            handleEvent(event, data, body, (pre) => { current = pre; });
          }
        }
      }
    }
  } catch (error) {
    body.classList.remove('typing');
    body.textContent = `Error: ${error.message || error}`;
  } finally {
    body.classList.remove('typing');
    $('send').disabled = false;
    loadConversations();
    refreshMeter();
  }
}

function handleEvent(event, data, body) {
  switch (event) {
    case 'conversation':
      state.conversation = data.id;
      break;
    case 'token':
      body.textContent += data.text;
      scroll();
      break;
    case 'tool_start':
      state.pending = toolCard(data.name, data.args);
      break;
    case 'tool_end':
      if (state.pending) { finishTool(state.pending, data); state.pending = null; }
      break;
    case 'approval':
      approvalCard(data);
      break;
    case 'question':
      questionCard(data);
      break;
    case 'notice': {
      const note = el('div', 'notice', data.message);
      $('log').appendChild(note);
      break;
    }
    case 'plan':
      planCard(data.content || (data.steps || []).map((step, i) => `${i + 1}. ${step}`).join('\n'));
      break;
    case 'snapshot':
      break;
    case 'usage':
      refreshMeter();
      break;
    case 'final':
      body.classList.remove('typing');
      if (!body.textContent) body.textContent = data.text || '';
      break;
    case 'error':
      body.classList.remove('typing');
      body.textContent = `Error: ${data.message}`;
      break;
    default:
      break;
  }
}

/* ---------------------------------------------------------- conversations */

async function loadConversations() {
  state.conversations = await api('/api/conversations');
  const host = $('convs');
  host.innerHTML = '';
  for (const conversation of state.conversations.slice(0, 60)) {
    const row = el('div', 'conv' + (conversation.id === state.conversation ? ' active' : ''));
    row.appendChild(el('span', '', conversation.title || 'Untitled'));
    row.onclick = () => openConversation(conversation.id);
    host.appendChild(row);
  }
}

async function openConversation(id) {
  state.conversation = id;
  $('log').innerHTML = '';
  const rows = await api(`/api/conversations/${id}/messages`);
  for (const row of rows) {
    if (row.role === 'user' || (row.role === 'assistant' && row.content)) {
      message(row.role, row.content);
    }
    if (row.role === 'tool') {
      const pre = toolCard(row.name || 'tool', {});
      finishTool(pre, { result: row.content || '' });
    }
  }
  const conversation = state.conversations.find((item) => item.id === id);
  if (conversation) {
    $('title').textContent = conversation.title;
    $('modelSelect').value = conversation.model || $('modelSelect').value;
  }
  const plan = await api(`/api/conversations/${id}/plan`);
  if (plan.content) planCard(plan.content);
  loadConversations();
}

async function newConversation() {
  const made = await api('/api/conversations', { method: 'POST', body: { title: 'New conversation' } });
  state.conversation = made.id;
  $('log').innerHTML = '';
  $('title').textContent = 'New conversation';
  await loadConversations();
  $('input').focus();
}

/* ---------------------------------------------------------------- header */

async function loadHealth() {
  state.health = await api('/api/health');
  const health = state.health;
  $('modePill').textContent = health.mode;
  $('modeTag').textContent = health.mode;
  $('sandboxPill').textContent = health.sandbox?.confined ? 'sandboxed' : 'shell: unconfined';
  $('sandboxPill').className = 'pill ' + (health.sandbox?.confined ? 'ok' : 'warn');
  state.models = health.model_options || [];
  const select = $('modelSelect');
  select.innerHTML = '';
  for (const name of state.models) {
    const option = el('option', '', name);
    option.value = name;
    select.appendChild(option);
  }
  select.value = health.model;
  try {
    const codex = await api('/api/codex/status');
    const pill = $('codexPill');
    pill.textContent = codex.logged_in ? 'Codex connected' : 'Codex unavailable';
    pill.className = 'pill ' + (codex.logged_in ? 'ok' : 'warn');
    pill.title = codex.message || 'Codex CLI status';
  } catch {
    $('codexPill').textContent = 'Codex status unknown';
    $('codexPill').className = 'pill warn';
  }
}

async function refreshMeter() {
  try {
    const metrics = await api('/api/admin/metrics');
    $('meter').textContent = `${metrics.tool_total ?? metrics.tools_total} tools · ${metrics.model_calls_total} calls · $${Number(metrics.cost_total || 0).toFixed(4)}`;
  } catch {
    $('meter').textContent = '';
  }
}

/* ----------------------------------------------------------------- panel */

function openPane(pane) {
  state.pane = pane;
  $('work').classList.add('open');
  for (const button of document.querySelectorAll('.panel header [data-pane]')) {
    button.classList.toggle('on', button.dataset.pane === pane);
  }
  const body = $('panelbody');
  body.innerHTML = '';
  const render = {
    files: renderFiles,
    terminal: renderTerminal,
    preview: renderPreview,
    timeline: renderTimeline,
    knowledge: renderKnowledge,
    lab: renderLab,
    provider: renderProvider,
    admin: renderAdmin,
  }[pane];
  if (render) render(body);
}

async function renderFiles(body) {
  const path = state.filePath || '.';
  const data = await api(`/api/files?path=${encodeURIComponent(path)}`);
  const head = el('div', 'row');
  const up = el('button', '', '↑ up');
  up.onclick = () => { state.filePath = path.split('/').slice(0, -1).join('/') || '.'; openPane('files'); };
  const label = el('div', 'muted', path);
  head.append(up, label);
  body.appendChild(head);
  const tree = el('div', 'tree');
  for (const entry of data.entries) {
    const button = el('button', entry.dir ? 'dir' : '', (entry.dir ? '▸ ' : '  ') + entry.name);
    button.onclick = () => {
      if (entry.dir) { state.filePath = entry.path; openPane('files'); }
      else openFile(body, entry.path);
    };
    tree.appendChild(button);
  }
  body.appendChild(tree);
}

async function openFile(body, path) {
  const data = await api(`/api/files/content?path=${encodeURIComponent(path)}`);
  const editor = el('div', 'editor');
  editor.appendChild(el('h3', '', path));
  const area = el('textarea');
  area.value = data.content;
  const save = el('button', '', 'Save');
  save.onclick = async () => {
    await api('/api/files/content', { method: 'PUT', body: { path, content: area.value } });
    save.textContent = 'Saved';
    setTimeout(() => { save.textContent = 'Save'; }, 1500);
  };
  editor.append(area, save);
  body.prepend(editor);
}

function renderTerminal(body) {
  const row = el('div', 'row');
  const input = el('input');
  input.placeholder = 'ls -la, npm run build, git status…';
  const run = el('button', '', 'Run');
  const output = el('div', 'termout', 'Commands run in the workspace.');
  const exec = async () => {
    if (!input.value.trim()) return;
    output.textContent = `$ ${input.value}\n…`;
    try {
      const result = await api('/api/terminal', { method: 'POST', body: { command: input.value } });
      output.textContent = `$ ${input.value}\n${result.output}\n[exit ${result.exit}${result.confined ? '' : ' · unconfined'}]`;
    } catch (error) {
      output.textContent = `$ ${input.value}\n${error.message || error}`;
    }
  };
  run.onclick = exec;
  input.onkeydown = (event) => { if (event.key === 'Enter') exec(); };
  row.append(input, run);
  body.append(row, output);
}

function renderPreview(body) {
  const row = el('div', 'row');
  const input = el('input');
  input.placeholder = 'published slug, e.g. demo';
  input.value = state.previewSlug || '';
  const go = el('button', '', 'Open');
  go.onclick = () => {
    state.previewSlug = input.value.trim();
    openPane('preview');
  };
  row.append(input, go);
  body.appendChild(row);
  if (state.previewSlug) {
    const frame = el('iframe', 'preview');
    frame.src = `/p/${encodeURIComponent(state.previewSlug)}/`;
    frame.style.height = '70vh';
    body.appendChild(frame);
  } else {
    body.appendChild(el('p', 'muted', 'Publish something with publish_site or preview_app, then open its slug here.'));
  }
}

async function renderTimeline(body) {
  const rows = await api('/api/snapshots');
  if (!rows.length) {
    body.appendChild(el('p', 'muted', 'No checkpoints yet. One is taken automatically before the first change in each turn.'));
    return;
  }
  const list = el('div', 'list');
  for (const row of rows) {
    const card = el('div', 'card');
    card.appendChild(el('b', '', row.label || 'checkpoint'));
    card.appendChild(el('small', '', `${row.created_at} · ${row.files} files · ${row.id}`));
    const restore = el('button', '', 'Restore');
    restore.onclick = async () => {
      if (!confirm('Restore the workspace to this checkpoint? Later changes are discarded.')) return;
      await api(`/api/snapshots/${row.id}/restore`, { method: 'POST' });
      restore.textContent = 'Restored';
      openPane('files');
    };
    card.appendChild(restore);
    list.appendChild(card);
  }
  body.appendChild(list);
}

async function renderKnowledge(body) {
  const data = await api('/api/kb');
  body.appendChild(el('h3', '', `Knowledge (${data.stats.documents} docs, ${data.stats.chunks} chunks)`));
  const row = el('div', 'row');
  const title = el('input');
  title.placeholder = 'title';
  const add = el('button', '', 'Add note');
  row.append(title, add);
  const text = el('textarea');
  text.placeholder = 'Paste text to index…';
  text.style.minHeight = '90px';
  add.onclick = async () => {
    if (!text.value.trim()) return;
    await api('/api/kb', { method: 'POST', body: { title: title.value || 'note', text: text.value } });
    openPane('knowledge');
  };
  const searchRow = el('div', 'row');
  const query = el('input');
  query.placeholder = 'search the knowledge base';
  const search = el('button', '', 'Search');
  const results = el('div', 'list');
  search.onclick = async () => {
    results.innerHTML = '';
    const found = await api(`/api/kb/search?q=${encodeURIComponent(query.value)}`);
    for (const hit of found.results) {
      const card = el('div', 'card');
      card.appendChild(el('b', '', `${hit.title} (${hit.score})`));
      card.appendChild(el('small', '', hit.text.slice(0, 400)));
      results.appendChild(card);
    }
    if (!found.results.length) results.appendChild(el('p', 'muted', 'No matches.'));
  };
  searchRow.append(query, search);
  body.append(row, text, searchRow, results);
  for (const doc of data.documents) {
    body.appendChild(el('div', 'card', `${doc.title} — ${doc.chars} chars`));
  }
}

async function renderLab(body) {
  const all = await api('/api/lab/dashboard?limit=100');
  const data = state.labMissionId
    ? await api(`/api/lab/dashboard?mission_id=${encodeURIComponent(state.labMissionId)}&limit=100`)
    : all;

  body.appendChild(el('h2', 'lab-title', 'Research & Engineering Lab'));
  body.appendChild(el('p', 'muted', 'Persistent missions, specialist reviews, prioritized improvements and safe virtual simulations.'));

  const controls = el('div', 'row lab-controls');
  const select = el('select');
  const every = el('option', '', 'All missions');
  every.value = '';
  select.appendChild(every);
  for (const mission of all.missions || []) {
    const option = el('option', '', mission.title);
    option.value = mission.id;
    select.appendChild(option);
  }
  select.value = state.labMissionId;
  select.onchange = () => { state.labMissionId = select.value; openPane('lab'); };
  const refresh = el('button', '', 'Refresh');
  refresh.onclick = () => openPane('lab');
  const newMission = el('button', '', '+ Mission');
  newMission.onclick = () => {
    $('input').value = 'Create a persistent Research and Engineering Lab mission for: ';
    $('input').focus();
  };
  controls.append(select, refresh, newMission);
  body.appendChild(controls);

  const metrics = el('div', 'lab-metrics');
  const counts = [
    ['Missions', (data.missions || []).length],
    ['Open improvements', (data.prioritized_work || []).length],
    ['Specialist reviews', (data.specialist_reviews || []).length],
    ['Simulations', (data.simulations || []).length],
    ['Capability proposals', (data.capability_pipeline || []).length],
  ];
  for (const [label, value] of counts) {
    const metric = el('div', 'lab-metric');
    metric.append(el('b', '', String(value)), el('small', '', label));
    metrics.appendChild(metric);
  }
  body.appendChild(metrics);

  function section(title, rows, empty, renderRow) {
    body.appendChild(el('h3', 'lab-section-title', title));
    if (!rows || !rows.length) {
      body.appendChild(el('p', 'muted', empty));
      return;
    }
    const list = el('div', 'list');
    for (const row of rows) list.appendChild(renderRow(row));
    body.appendChild(list);
  }

  section('Persistent missions', data.missions, 'No missions yet. Ask the agent to create one.', (mission) => {
    const card = el('div', 'card lab-card');
    const heading = el('div', 'lab-card-head');
    heading.append(el('b', '', mission.title), el('span', 'lab-status', mission.status || 'active'));
    card.append(heading);
    card.appendChild(el('p', '', mission.goal || ''));
    card.appendChild(el('small', '', `Priority ${mission.priority || 3} · ${mission.open_items ?? 0} open work items`));
    const act = el('button', '', 'Convene 4 specialists');
    act.onclick = () => {
      $('input').value = `For Lab mission ${mission.id}, convene the research, engineering, testing and security specialists. Save their findings and update the improvement queue based on evidence.`;
      $('input').focus();
    };
    card.appendChild(act);
    return card;
  });

  section('Prioritized improvement queue', data.prioritized_work, 'No queued work. Add an improvement through the agent.', (item) => {
    const card = el('div', 'card lab-card');
    const heading = el('div', 'lab-card-head');
    heading.append(el('b', '', item.title), el('span', 'lab-score', `Score ${item.usefulness_score}`));
    card.append(heading);
    card.appendChild(el('p', '', item.problem || ''));
    card.appendChild(el('small', '', `Impact ${item.impact}/5 · Frequency ${item.frequency}/5 · Confidence ${item.confidence}/5 · Effort ${item.effort}/5 · Risk ${item.risk}/5`));
    if (item.evidence) card.appendChild(el('small', 'lab-evidence', `Evidence: ${item.evidence}`));
    return card;
  });

  section('Specialist reviews', data.specialist_reviews, 'No specialist reports yet. Select a mission and convene the panel.', (review) => {
    const card = el('div', 'card lab-card');
    const heading = el('div', 'lab-card-head');
    heading.append(el('b', '', review.specialist || review.role), el('span', 'lab-status', review.status || 'saved'));
    card.append(heading);
    card.appendChild(el('p', '', (review.report || '').slice(0, 900)));
    card.appendChild(el('small', '', review.created_at || ''));
    return card;
  });

  section('Capability development pipeline', data.capability_pipeline, 'No capability proposals yet.', (proposal) => {
    const card = el('div', 'card lab-card');
    const heading = el('div', 'lab-card-head');
    heading.append(el('b', '', proposal.name), el('span', 'lab-status', proposal.status || 'proposed'));
    card.append(heading);
    card.appendChild(el('p', '', proposal.problem || proposal.behavior || ''));
    card.appendChild(el('small', '', proposal.activation || 'Owner review required before activation'));
    return card;
  });

  section('Simulations', data.simulations, 'No simulations yet. Ask the agent to create a virtual simulation.', (sim) => {
    const card = el('div', 'card lab-card');
    const heading = el('div', 'lab-card-head');
    heading.append(el('b', '', sim.name), el('span', 'lab-status', sim.status || 'ready'));
    card.append(heading);
    card.appendChild(el('p', '', sim.description || ''));
    card.appendChild(el('small', '', `${Object.keys(sim.virtual_files || {}).length} virtual files · no host access`));
    return card;
  });

  const lessons = [...(data.shared_memory || []), ...(data.discovery_experiments || []), ...(data.evolution_outcomes || [])]
    .sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')))
    .slice(0, 12);
  section('Shared experiments & lessons', lessons, 'No experiment outcomes saved yet.', (lesson) => {
    const card = el('div', 'card lab-card');
    const label = lesson.title || lesson.role || lesson.category || lesson.outcome || 'Lab record';
    card.appendChild(el('b', '', label));
    card.appendChild(el('p', '', (lesson.content || lesson.result || lesson.report || lesson.observed_result || '').slice(0, 700)));
    card.appendChild(el('small', '', `${lesson.outcome || lesson.status || lesson.category || 'recorded'} · ${lesson.created_at || ''}`));
    return card;
  });
}

async function renderProvider(body) {
  const status = await api('/api/settings/provider');
  body.appendChild(el('h2', 'lab-title', 'API keys & model'));
  body.appendChild(el('p', 'muted', 'MycoMind uses your ChatGPT-authenticated Codex CLI for app-building requests. An API key is not required for that coding path. Other general agent tasks can use an optional model API provider.'));
  try {
    const codex = await api('/api/codex/status');
    const codexState = el('div', 'provider-state', 'Codex CLI: ' + (codex.installed ? (codex.logged_in ? 'logged in with ChatGPT' : 'installed, not logged in') : 'not installed') + ' · ' + (codex.message || ''));
    body.appendChild(codexState);
  } catch {}
  const form = el('div', 'provider-form');

  const providerLabel = el('label', 'provider-label', 'Provider');
  const provider = el('select', 'provider-control');
  for (const [value, label] of [['gemini', 'Google Gemini'], ['openai', 'OpenAI'], ['anthropic', 'Anthropic']]) {
    const option = el('option', '', label);
    option.value = value;
    provider.appendChild(option);
  }
  provider.value = status.provider;
  providerLabel.appendChild(provider);

  const modelLabel = el('label', 'provider-label', 'Model ID');
  const model = el('input', 'provider-control');
  model.value = status.model || '';
  model.placeholder = 'gemini-2.5-flash';
  model.autocomplete = 'off';
  modelLabel.appendChild(model);

  const keyLabel = el('label', 'provider-label', 'API key');
  const secret = el('input', 'provider-control');
  secret.type = 'password';
  secret.placeholder = status.configured[provider.value] ? 'Saved key — leave blank to keep it' : 'Paste your API key here';
  secret.autocomplete = 'new-password';
  secret.spellcheck = false;
  keyLabel.appendChild(secret);

  const note = el('p', 'muted provider-note', 'The key is written to this Mac only. It is not displayed again, added to chat history, or committed to Git.');
  const stateLine = el('div', 'provider-state', '');
  const updateState = (data) => {
    stateLine.textContent = data.configured[data.provider]
      ? `${data.provider} key saved · ${data.mock ? 'model is still in mock mode' : 'real model enabled'}`
      : `No ${data.provider} key saved · chat remains in mock mode`;
  };
  updateState(status);

  provider.onchange = () => {
    const defaults = { gemini: 'gemini-2.5-flash', openai: 'gpt-4o-mini', anthropic: 'claude-3-5-haiku-latest' };
    model.value = defaults[provider.value];
    secret.value = '';
    secret.placeholder = status.configured[provider.value] ? 'Saved key — leave blank to keep it' : 'Paste your API key here';
  };

  const actions = el('div', 'row provider-actions');
  const save = el('button', '', 'Save settings');
  const test = el('button', '', 'Test connection');
  const clear = el('button', 'provider-clear', 'Clear this provider key');
  const result = el('div', 'provider-result', '');
  save.onclick = async () => {
    save.disabled = true;
    result.textContent = 'Saving locally…';
    try {
      const payload = { provider: provider.value, model: model.value.trim() };
      if (secret.value.trim()) payload.api_key = secret.value.trim();
      const saved = await api('/api/settings/provider', { method: 'POST', body: payload });
      secret.value = '';
      status.provider = saved.provider;
      status.configured = saved.configured;
      status.mock = saved.mock;
      updateState(saved);
      result.textContent = saved.mock
        ? 'Settings saved, but no key is configured for this provider yet.'
        : 'Saved. The selected provider is now active.';
      await loadHealth();
    } catch (error) {
      result.textContent = `Could not save: ${error.message || error}`;
    } finally {
      save.disabled = false;
    }
  };
  test.onclick = async () => {
    test.disabled = true;
    result.textContent = 'Testing provider connection…';
    try {
      const checked = await api('/api/settings/provider/test', { method: 'POST', body: {} });
      result.textContent = `Connection successful · ${checked.provider} · ${checked.model} · ${checked.reply || 'Provider responded'}`;
    } catch (error) {
      result.textContent = `Connection test failed: ${error.message || error}`;
    } finally {
      test.disabled = false;
    }
  };
  clear.onclick = async () => {
    if (!confirm(`Remove the saved ${provider.value} API key from this Mac?`)) return;
    clear.disabled = true;
    try {
      const saved = await api('/api/settings/provider', {
        method: 'POST', body: { provider: provider.value, model: model.value.trim(), clear_key: true },
      });
      status.configured = saved.configured;
      status.mock = saved.mock;
      secret.value = '';
      updateState(saved);
      result.textContent = 'Provider key cleared from the local .env file.';
      await loadHealth();
    } catch (error) {
      result.textContent = `Could not clear key: ${error.message || error}`;
    } finally {
      clear.disabled = false;
    }
  };
  actions.append(save, test, clear);
  form.append(providerLabel, modelLabel, keyLabel, note, stateLine, actions, result);
  body.appendChild(form);
}

async function renderAdmin(body) {
  let overview;
  try {
    overview = await api('/api/admin/overview');
  } catch (error) {
    body.appendChild(el('p', 'muted', `Admin requires an admin key. ${error.message || ''}`));
    return;
  }
  const kv = el('div', 'kv');
  const pairs = [
    ['mode', overview.mode], ['model', `${overview.model} (${overview.provider})`],
    ['tools', overview.tools], ['conversations', overview.conversations],
    ['messages', overview.messages], ['checkpoints', overview.snapshots],
    ['knowledge', `${overview.knowledge.documents} docs`],
    ['spend', `$${Number(overview.usage.cost).toFixed(4)} (today $${Number(overview.usage.today_cost).toFixed(4)})`],
    ['tokens', `${overview.usage.prompt_tokens} in / ${overview.usage.completion_tokens} out`],
    ['sandbox', overview.sandbox.mode], ['auth', overview.auth.required ? 'required' : 'off'],
    ['database', `${overview.database_bytes} bytes`],
  ];
  for (const [name, value] of pairs) {
    kv.appendChild(el('div', '', name));
    kv.appendChild(el('div', '', String(value)));
  }
  body.appendChild(kv);

  body.appendChild(el('h3', '', 'Settings'));
  const modeRow = el('div', 'row');
  const mode = el('select');
  for (const name of ['auto', 'ask', 'plan']) {
    const option = el('option', '', name);
    option.value = name;
    mode.appendChild(option);
  }
  mode.value = overview.mode;
  const save = el('button', '', 'Apply mode');
  save.onclick = async () => {
    await api('/api/admin/settings', { method: 'POST', body: { mode: mode.value } });
    await loadHealth();
    openPane('admin');
  };
  modeRow.append(mode, save);
  body.appendChild(modeRow);

  body.appendChild(el('h3', '', 'Recent audit'));
  const audit = await api('/api/admin/audit?limit=15');
  for (const row of audit) {
    body.appendChild(el('div', 'card', `${row.created_at} · ${row.action} · ${row.detail || ''}`));
  }
}

/* ------------------------------------------------------------------ boot */

function wire() {
  $('form').onsubmit = (event) => {
    event.preventDefault();
    send($('input').value);
  };
  $('input').onkeydown = (event) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      send($('input').value);
    }
  };
  $('newConv').onclick = newConversation;
  $('panelToggle').onclick = () => {
    $('work').classList.toggle('open');
    if ($('work').classList.contains('open')) openPane(state.pane);
  };
  $('panelClose').onclick = () => $('work').classList.remove('open');
  for (const button of document.querySelectorAll('.panel header [data-pane]')) {
    button.onclick = () => openPane(button.dataset.pane);
  }
  for (const button of document.querySelectorAll('.sidefoot [data-drawer]')) {
    button.onclick = () => openPane(button.dataset.drawer === 'files' ? 'files' : button.dataset.drawer);
  }
  for (const button of document.querySelectorAll('[data-prompt]')) {
    button.onclick = () => send(button.dataset.prompt);
  }
  $('modelSelect').onchange = async (event) => {
    if (!state.conversation) return;
    try {
      await api(`/api/conversations/${state.conversation}/model`, {
        method: 'POST', body: { model: event.target.value },
      });
    } catch (error) {
      alert(error.message || error);
    }
  };
}

(async function boot() {
  wire();
  try {
    await loadHealth();
    await loadConversations();
    refreshMeter();
  } catch (error) {
    $('log').prepend(el('div', 'notice', `Cannot reach the agent: ${error.message || error}`));
  }
})();
