const accounts = (() => {
  const prefix = 'formula-account:';
  const sessionKey = 'formula-local-session';

  function current() {
    try {
      const key = sessionStorage.getItem(sessionKey);
      if (!key) return null;
      const account = JSON.parse(localStorage.getItem(prefix + key));
      return account ? {key, username: account.username} : null;
    } catch {
      return null;
    }
  }

  async function hash(password, salt) {
    const material = await crypto.subtle.importKey(
      'raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']
    );
    const result = await crypto.subtle.deriveBits(
      {name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 600000}, material, 256
    );
    return Array.from(new Uint8Array(result), byte => byte.toString(16).padStart(2, '0')).join('');
  }

  async function authenticate(username, password, create) {
    const key = username.toLowerCase();
    const storageKey = prefix + key;
    const account = JSON.parse(localStorage.getItem(storageKey));

    if (create) {
      if (account) return 'That username already exists on this browser.';
      const salt = crypto.getRandomValues(new Uint8Array(16));
      const digest = await hash(password, salt);
      if (localStorage.getItem(storageKey)) return 'That username already exists on this browser.';
      localStorage.setItem(storageKey, JSON.stringify({username, salt: Array.from(salt), digest}));
    } else if (!account || await hash(password, Uint8Array.from(account.salt)) !== account.digest) {
      return 'Username or password is incorrect.';
    }

    sessionStorage.setItem(sessionKey, key);
    return '';
  }

  return {current, authenticate, signOut: () => sessionStorage.removeItem(sessionKey)};
})();
