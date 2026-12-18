import axios from 'axios';

// The login session in the browser:
// - access token (15 min): only in memory, so it is never saved where a script could find it later
// - refresh token (days): an httpOnly cookie that JavaScript can't read; the browser sends it to /auth only
// localStorage only holds the logged-in user's id, so tabs can tell that someone logged in or out.

const USER_KEY = 'sms_session_user';
localStorage.removeItem('sms_token'); // saved by older versions

// Not the shared api client: its interceptors call refreshSession() themselves.
const http = axios.create({ baseURL: import.meta.env.VITE_API_URL, timeout: 20000, withCredentials: true });

let accessToken = null;
let userId = null; // who this tab is showing
let refreshing = null;

export const getAccessToken = () => accessToken;
export const mayHaveSession = () => Boolean(localStorage.getItem(USER_KEY));

export function setSession(token, user) {
  accessToken = token;
  userId = String(user.id);
  localStorage.setItem(USER_KEY, userId);
}

export function clearSession() {
  accessToken = null;
  userId = null;
  localStorage.removeItem(USER_KEY);
}

/** The server says the session is over: start again at the login page. */
function sessionEnded() {
  clearSession();
  if (window.location.pathname !== '/login') window.location.assign('/login?expired=1');
}

async function requestRefresh() {
  try {
    const { data } = await http.post('/auth/refresh');
    const { token, user } = data.data;
    if (userId && userId !== String(user.id)) {
      // Another person logged in in a different tab: don't mix two users on one page.
      window.location.assign('/');
      throw new Error('You are now logged in as another user');
    }
    setSession(token, user);
    return { token, user };
  } catch (error) {
    if (error.response) {
      throw Object.assign(new Error(error.response.data?.message || 'Request failed'), { status: error.response.status });
    }
    throw error.request ? new Error('Cannot reach the server') : error;
  }
}

/** New access token from the refresh cookie. Simultaneous callers share one request. */
export function refreshSession() {
  if (!refreshing) {
    refreshing = requestRefresh().finally(() => {
      refreshing = null;
    });
  }
  return refreshing;
}

/**
 * Like refreshSession, for a page that is already open: goes to the login page when the session
 * is really over. A network problem does not log the user out.
 */
export async function renewOrEnd() {
  const before = userId;
  try {
    return await refreshSession();
  } catch (error) {
    if (error.status === 401 && before && before === userId) sessionEnded();
    throw error;
  }
}

/** Ends the session on the server and deletes the cookie. Needs no access token. */
export const logoutOnServer = () => http.post('/auth/logout');

// Logged out, or logged in as someone else, in another tab → this tab follows.
window.addEventListener('storage', (event) => {
  if ((event.key === USER_KEY || event.key === null) && userId && localStorage.getItem(USER_KEY) !== userId) {
    accessToken = null;
    window.location.assign('/');
  }
});
