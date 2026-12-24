const STORAGE_KEY = 'astra-web-log';
const SETTINGS_KEY = 'astra-web-settings';
const $ = (id) => document.getElementById(id);
const state = { entries: JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]'), settings: JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}') };

function save() { localStorage.setItem(STORAGE_KEY, JSON.stringify(state.entries)); }
function escapeHTML(value) { return value.replace(/[&<>'"]/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c])); }
function render() {
  $('emptyState').style.display = state.entries.length ? 'none' : 'block';
  $('log').innerHTML = state.entries.map((entry) => `<article class="entry ${entry.error ? 'error' : ''}"><div class="entry-command">${escapeHTML(entry.command)}</div><div class="entry-response">${escapeHTML(entry.response)}</div><div class="entry-time">${new Date(entry.createdAt).toLocaleString('ru-RU', {dateStyle:'short', timeStyle:'short'})}</div></article>`).join('');
}
function addEntry(command, response, error = false) { state.entries.unshift({ command, response, error, createdAt: new Date().toISOString() }); state.entries = state.entries.slice(0, 50); save(); render(); }
async function execute(command) {
  const baseURL = (state.settings.url || '').trim();
  if (!baseURL) return 'Демо-режим: укажи URL backend в настройках, чтобы отправлять реальные команды.';
  const headers = {'Content-Type':'application/json'};
  if (state.settings.token) headers.Authorization = `Bearer ${state.settings.token}`;
  const response = await fetch(baseURL, { method:'POST', headers, body:JSON.stringify({command, client:'Astra Web', platform:'mobile-web'}) });
  if (!response.ok) throw new Error(`Backend вернул HTTP ${response.status}.`);
  const data = await response.json();
  let text = data.message || 'Команда выполнена.';
  if (Array.isArray(data.actions) && data.actions.length) {
    for (const action of data.actions) {
      if (action.type === 'open_url' && action.value) { window.open(action.value, '_blank', 'noopener'); text += `\nОткрыт URL: ${action.value}`; }
      else if (action.type === 'open_youtube') { const query = action.value || ''; window.open(`https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`, '_blank', 'noopener'); text += `\nОткрыт поиск YouTube: ${query}`; }
      else text += `\nДействие ${action.type || 'без названия'} не поддерживается в браузере.`;
    }
  }
  return text;
}
async function send() {
  const input = $('commandInput'); const command = input.value.trim(); if (!command) return;
  $('sendButton').disabled = true; $('sendLabel').textContent = 'Отправка…';
  try { addEntry(command, await execute(command)); input.value = ''; }
  catch (error) { addEntry(command, error.message || 'Не удалось выполнить команду.', true); }
  finally { $('sendButton').disabled = false; $('sendLabel').textContent = 'Отправить'; }
}
$('sendButton').addEventListener('click', send);
$('commandInput').addEventListener('keydown', (event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); send(); } });
document.querySelectorAll('[data-command]').forEach((button) => button.addEventListener('click', () => { $('commandInput').value = button.dataset.command; $('commandInput').focus(); }));
$('clearButton').addEventListener('click', () => { state.entries = []; save(); render(); });
$('settingsButton').addEventListener('click', () => { $('backendUrl').value = state.settings.url || ''; $('backendToken').value = state.settings.token || ''; $('settingsDialog').showModal(); });
$('settingsForm').addEventListener('submit', (event) => { if (event.submitter?.value !== 'save') return; state.settings = {url:$('backendUrl').value.trim(), token:$('backendToken').value}; localStorage.setItem(SETTINGS_KEY, JSON.stringify(state.settings)); });
if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('sw.js'));
render();
