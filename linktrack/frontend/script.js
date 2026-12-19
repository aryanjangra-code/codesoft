const state = {
  token: localStorage.getItem('linktrackToken'),
  page: 1,
  limit: 10,
  search: '',
  sortBy: 'createdAt',
  order: 'desc',
  analyticsId: null,
  analyticsDays: 7,
  links: [],
  totalPages: 0,
};

const elements = {
  authView: document.querySelector('#auth-view'),
  dashboardView: document.querySelector('#dashboard-view'),
  accountBar: document.querySelector('#account-bar'),
  welcomeUser: document.querySelector('#welcome-user'),
  loginForm: document.querySelector('#login-form'),
  registerForm: document.querySelector('#register-form'),
  loginError: document.querySelector('#login-error'),
  registerError: document.querySelector('#register-error'),
  createForm: document.querySelector('#create-form'),
  createError: document.querySelector('#create-error'),
  createSuccess: document.querySelector('#create-success'),
  createdShortUrl: document.querySelector('#created-short-url'),
  copyCreatedLink: document.querySelector('#copy-created-link'),
  linksStatus: document.querySelector('#links-status'),
  linksTableWrap: document.querySelector('#links-table-wrap'),
  linksTableBody: document.querySelector('#links-table-body'),
  linkCount: document.querySelector('#link-count'),
  pageStatus: document.querySelector('#page-status'),
  previousPage: document.querySelector('#previous-page'),
  nextPage: document.querySelector('#next-page'),
  analyticsDialog: document.querySelector('#analytics-dialog'),
  analyticsStatus: document.querySelector('#analytics-status'),
  analyticsContent: document.querySelector('#analytics-content'),
  analyticsTotal: document.querySelector('#analytics-total'),
  analyticsLastClicked: document.querySelector('#analytics-last-clicked'),
  clickChart: document.querySelector('#click-chart'),
  chartEmpty: document.querySelector('#chart-empty'),
  toast: document.querySelector('#toast'),
};

let searchTimer;
let toastTimer;

async function api(path, options = {}) {
  const headers = new Headers(options.headers || {});
  if (state.token) {
    headers.set('Authorization', `Bearer ${state.token}`);
  }
  if (options.body !== undefined) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(`${window.API_BASE_URL}${path}`, {
    ...options,
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });

  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new Error('The server returned an unreadable response.');
  }

  if (response.status === 401 && state.token) {
    logout(false);
    showToast('Your session expired. Please sign in again.', true);
  }

  if (!response.ok) {
    throw new Error(payload.message || 'The request could not be completed.');
  }

  return payload;
}

function showToast(message, isError = false) {
  elements.toast.textContent = message;
  elements.toast.classList.toggle('is-error', isError);
  elements.toast.hidden = false;
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    elements.toast.hidden = true;
  }, 3200);
}

function showAuth() {
  state.analyticsId = null;
  if (elements.analyticsDialog.open) {
    elements.analyticsDialog.close();
  }
  elements.authView.hidden = false;
  elements.dashboardView.hidden = true;
  elements.accountBar.hidden = true;
}

function showDashboard(user) {
  elements.authView.hidden = true;
  elements.dashboardView.hidden = false;
  elements.accountBar.hidden = false;
  elements.welcomeUser.textContent = `Hi, ${user.name}`;
  loadLinks();
}

function logout(showMessage = true) {
  state.token = null;
  localStorage.removeItem('linktrackToken');
  state.links = [];
  state.page = 1;
  showAuth();
  if (showMessage) {
    showToast('You have signed out.');
  }
}

function setFormMessage(element, message) {
  element.textContent = message;
  element.hidden = !message;
}

function setButtonBusy(button, busy, busyText) {
  if (busy) {
    button.dataset.originalText = button.textContent;
    button.textContent = busyText;
    button.disabled = true;
  } else {
    button.textContent = button.dataset.originalText || button.textContent;
    button.disabled = false;
  }
}

function formatDate(value, includeTime = false) {
  if (!value) {
    return 'Never';
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return 'Unknown';
  }
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    ...(includeTime ? { timeStyle: 'short' } : {}),
  }).format(date);
}

function makeElement(tagName, className, text) {
  const element = document.createElement(tagName);
  if (className) {
    element.className = className;
  }
  if (text !== undefined) {
    element.textContent = text;
  }
  return element;
}

async function loadLinks() {
  elements.linksStatus.textContent = 'Loading your links...';
  elements.linksStatus.hidden = false;
  elements.linksTableWrap.hidden = true;

  const query = new URLSearchParams({
    page: String(state.page),
    limit: String(state.limit),
    sortBy: state.sortBy,
    order: state.order,
  });
  if (state.search) {
    query.set('search', state.search);
  }

  try {
    const result = await api(`/urls?${query.toString()}`);
    state.links = result.data;
    state.totalPages = result.pagination.totalPages;
    elements.linkCount.textContent = `${result.pagination.totalItems} ${
      result.pagination.totalItems === 1 ? 'link' : 'links'
    }`;
    elements.pageStatus.textContent = `Page ${state.page} of ${Math.max(state.totalPages, 1)}`;
    elements.previousPage.disabled = state.page <= 1;
    elements.nextPage.disabled = state.page >= state.totalPages;
    renderLinks(result.data);
  } catch (error) {
    elements.linksStatus.textContent = error.message;
    elements.linksStatus.classList.add('error-message');
    showToast(error.message, true);
  }
}

function renderLinks(links) {
  elements.linksTableBody.replaceChildren();
  elements.linksStatus.classList.remove('error-message');

  if (links.length === 0) {
    elements.linksStatus.textContent = state.search
      ? 'No links match your search.'
      : 'No links yet. Create your first short link above.';
    elements.linksStatus.hidden = false;
    elements.linksTableWrap.hidden = true;
    return;
  }

  elements.linksStatus.hidden = true;
  elements.linksTableWrap.hidden = false;

  for (const link of links) {
    const row = document.createElement('tr');

    const shortCell = document.createElement('td');
    const shortAnchor = makeElement('a', 'short-link', link.shortUrl);
    shortAnchor.href = link.shortUrl;
    shortAnchor.target = '_blank';
    shortAnchor.rel = 'noopener noreferrer';
    shortAnchor.title = link.shortUrl;
    shortCell.append(shortAnchor);

    const destinationCell = document.createElement('td');
    const destinationAnchor = makeElement('a', 'destination-link', link.originalUrl);
    destinationAnchor.href = link.originalUrl;
    destinationAnchor.target = '_blank';
    destinationAnchor.rel = 'noopener noreferrer';
    destinationAnchor.title = link.originalUrl;
    destinationCell.append(destinationAnchor);

    const clicksCell = makeElement('td', 'click-count', String(link.clickCount));
    const createdCell = makeElement('td', '', formatDate(link.createdAt));
    const lastClickedCell = makeElement('td', '', formatDate(link.lastClickedAt, true));

    const actionCell = document.createElement('td');
    const actions = makeElement('div', 'row-actions');
    const analyticsButton = makeElement('button', 'button button-secondary', 'Analytics');
    analyticsButton.type = 'button';
    analyticsButton.addEventListener('click', () => openAnalytics(link.id));
    const deleteButton = makeElement('button', 'button delete-button', 'Delete');
    deleteButton.type = 'button';
    deleteButton.addEventListener('click', () => deleteLink(link));
    actions.append(analyticsButton, deleteButton);
    actionCell.append(actions);

    row.append(shortCell, destinationCell, clicksCell, createdCell, lastClickedCell, actionCell);
    elements.linksTableBody.append(row);
  }
}

async function copyText(value) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(value);
    } else {
      const temporaryInput = document.createElement('textarea');
      temporaryInput.value = value;
      temporaryInput.setAttribute('readonly', '');
      temporaryInput.style.position = 'fixed';
      temporaryInput.style.opacity = '0';
      document.body.append(temporaryInput);
      temporaryInput.select();
      const copied = document.execCommand('copy');
      temporaryInput.remove();
      if (!copied) {
        throw new Error('Clipboard access is unavailable in this browser.');
      }
    }
    showToast('Short link copied to clipboard.');
  } catch (error) {
    showToast(error.message || 'Could not copy the short link.', true);
  }
}

async function deleteLink(link) {
  if (!window.confirm(`Delete ${link.shortUrl}? This also removes its click history.`)) {
    return;
  }

  try {
    await api(`/urls/${encodeURIComponent(link.id)}`, { method: 'DELETE' });
    showToast('Link deleted.');
    await loadLinks();
  } catch (error) {
    showToast(error.message, true);
  }
}

async function openAnalytics(id) {
  state.analyticsId = id;
  if (!elements.analyticsDialog.open) {
    elements.analyticsDialog.showModal();
  }
  await loadAnalytics();
}

async function loadAnalytics() {
  if (!state.analyticsId) {
    return;
  }

  elements.analyticsStatus.textContent = 'Loading analytics...';
  elements.analyticsStatus.hidden = false;
  elements.analyticsContent.hidden = true;

  try {
    const result = await api(
      `/urls/${encodeURIComponent(state.analyticsId)}/analytics?days=${state.analyticsDays}`,
    );
    renderAnalytics(result.data);
    elements.analyticsStatus.hidden = true;
    elements.analyticsContent.hidden = false;
  } catch (error) {
    elements.analyticsStatus.textContent = error.message;
    elements.analyticsContent.hidden = true;
  }
}

function renderAnalytics(data) {
  elements.analyticsTotal.textContent = String(data.totalClicks);
  elements.analyticsLastClicked.textContent = formatDate(data.lastClickedAt, true);
  elements.clickChart.replaceChildren();
  const maximum = Math.max(...data.clicksByDay.map((day) => day.clicks), 0);
  const hasClicks = maximum > 0;
  elements.chartEmpty.hidden = hasClicks;
  elements.clickChart.hidden = !hasClicks;

  for (const day of data.clicksByDay) {
    const dayColumn = makeElement('div', 'chart-day');
    const track = makeElement('div', 'chart-bar-track');
    const bar = makeElement('div', 'chart-bar');
    const height = maximum === 0 ? 0 : (day.clicks / maximum) * 100;
    bar.style.height = `${height}%`;
    bar.title = `${day.date}: ${day.clicks} ${day.clicks === 1 ? 'click' : 'clicks'}`;
    track.append(bar);
    const dateLabel = makeElement('span', 'chart-label', day.date.slice(5));
    dayColumn.append(track, dateLabel);
    elements.clickChart.append(dayColumn);
  }
}

function switchAuthMode(mode) {
  const isLogin = mode === 'login';
  elements.loginForm.hidden = !isLogin;
  elements.registerForm.hidden = isLogin;
  document.querySelector('#show-login').classList.toggle('is-active', isLogin);
  document.querySelector('#show-login').setAttribute('aria-pressed', String(isLogin));
  document.querySelector('#show-register').classList.toggle('is-active', !isLogin);
  document.querySelector('#show-register').setAttribute('aria-pressed', String(!isLogin));
  setFormMessage(elements.loginError, '');
  setFormMessage(elements.registerError, '');
}

document.querySelector('#show-login').addEventListener('click', () => switchAuthMode('login'));
document.querySelector('#show-register').addEventListener('click', () => switchAuthMode('register'));
document.querySelector('#logout-button').addEventListener('click', () => logout());
elements.loginForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const button = elements.loginForm.querySelector('button[type="submit"]');
  setButtonBusy(button, true, 'Signing in...');
  setFormMessage(elements.loginError, '');

  try {
    const formData = new FormData(elements.loginForm);
    const result = await api('/auth/login', {
      method: 'POST',
      body: { email: formData.get('email'), password: formData.get('password') },
    });
    state.token = result.data.token;
    localStorage.setItem('linktrackToken', state.token);
    showDashboard(result.data.user);
    showToast('Welcome back.');
  } catch (error) {
    setFormMessage(elements.loginError, error.message);
  } finally {
    setButtonBusy(button, false);
  }
});

elements.registerForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const button = elements.registerForm.querySelector('button[type="submit"]');
  setButtonBusy(button, true, 'Creating account...');
  setFormMessage(elements.registerError, '');

  try {
    const formData = new FormData(elements.registerForm);
    const result = await api('/auth/register', {
      method: 'POST',
      body: {
        name: formData.get('name'),
        email: formData.get('email'),
        password: formData.get('password'),
      },
    });
    state.token = result.data.token;
    localStorage.setItem('linktrackToken', state.token);
    showDashboard(result.data.user);
    showToast('Your account is ready.');
  } catch (error) {
    setFormMessage(elements.registerError, error.message);
  } finally {
    setButtonBusy(button, false);
  }
});

elements.createForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  setFormMessage(elements.createError, '');
  elements.createSuccess.hidden = true;

  const originalUrlInput = document.querySelector('#original-url');
  const customAliasInput = document.querySelector('#custom-alias');
  let parsedUrl;
  try {
    parsedUrl = new URL(originalUrlInput.value.trim());
  } catch {
    setFormMessage(elements.createError, 'Enter a complete destination URL, including http:// or https://.');
    originalUrlInput.focus();
    return;
  }
  if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
    setFormMessage(elements.createError, 'Only http and https destination URLs are allowed.');
    originalUrlInput.focus();
    return;
  }
  if (parsedUrl.username || parsedUrl.password) {
    setFormMessage(elements.createError, 'URLs containing a username or password are not allowed.');
    originalUrlInput.focus();
    return;
  }
  if (customAliasInput.value && !/^[A-Za-z0-9_-]{3,30}$/.test(customAliasInput.value)) {
    setFormMessage(elements.createError, 'Custom aliases must be 3-30 letters, numbers, underscores, or hyphens.');
    customAliasInput.focus();
    return;
  }

  const button = document.querySelector('#create-button');
  setButtonBusy(button, true, 'Creating...');
  try {
    const body = { originalUrl: originalUrlInput.value.trim() };
    if (customAliasInput.value.trim()) {
      body.customAlias = customAliasInput.value.trim();
    }
    const result = await api('/urls', { method: 'POST', body });
    elements.createdShortUrl.textContent = result.data.shortUrl;
    elements.createdShortUrl.href = result.data.shortUrl;
    elements.copyCreatedLink.dataset.url = result.data.shortUrl;
    elements.createSuccess.hidden = false;
    elements.createForm.reset();
    showToast('Short link created.');
    state.page = 1;
    await loadLinks();
  } catch (error) {
    setFormMessage(elements.createError, error.message);
  } finally {
    setButtonBusy(button, false);
  }
});

elements.copyCreatedLink.addEventListener('click', () => {
  copyText(elements.copyCreatedLink.dataset.url || '');
});
document.querySelector('#search-input').addEventListener('input', (event) => {
  window.clearTimeout(searchTimer);
  searchTimer = window.setTimeout(() => {
    state.search = event.target.value.trim();
    state.page = 1;
    loadLinks();
  }, 250);
});
document.querySelector('#sort-select').addEventListener('change', (event) => {
  state.sortBy = event.target.value;
  state.page = 1;
  loadLinks();
});
document.querySelector('#order-select').addEventListener('change', (event) => {
  state.order = event.target.value;
  state.page = 1;
  loadLinks();
});
elements.previousPage.addEventListener('click', () => {
  if (state.page > 1) {
    state.page -= 1;
    loadLinks();
  }
});
elements.nextPage.addEventListener('click', () => {
  if (state.page < state.totalPages) {
    state.page += 1;
    loadLinks();
  }
});
document.querySelector('#close-analytics').addEventListener('click', () => {
  elements.analyticsDialog.close();
});
document.querySelectorAll('.range-button').forEach((button) => {
  button.addEventListener('click', () => {
    state.analyticsDays = Number(button.dataset.days);
    document.querySelectorAll('.range-button').forEach((rangeButton) => {
      const isActive = rangeButton === button;
      rangeButton.classList.toggle('is-active', isActive);
      rangeButton.setAttribute('aria-pressed', String(isActive));
    });
    loadAnalytics();
  });
});
elements.analyticsDialog.addEventListener('close', () => {
  state.analyticsId = null;
});

async function restoreSession() {
  if (!state.token) {
    showAuth();
    return;
  }

  try {
    const result = await api('/auth/me');
    showDashboard(result.data.user);
  } catch (error) {
    if (state.token) {
      showAuth();
      showToast(error.message, true);
    }
  }
}

restoreSession();
