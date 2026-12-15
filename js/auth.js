/**
 * =========================================================================
 * HỆ THỐNG ĐĂNG NHẬP FIREBASE (GOOGLE, FACEBOOK, GITHUB, EMAIL)
 * + E-MAIL DỰ PHÒNG + QUÊN MẬT KHẨU GỬI OTP QUA RESEND
 * =========================================================================
 */
(function () {
  "use strict";

  const LOCAL_TOKEN_KEY = "xmas_auth_token_v1";

  let currentUser = null;
  let currentToken = "";
  let firebaseAuth = null;
  let firebaseInitialized = false;
  let authListeners = [];
  let pendingSuccessCallback = null;
  let authMode = "login"; // "login" | "register"
  let activeForgotEmail = "";

  function isFirebaseConfigured() {
    const cfg = window.APP_FIREBASE_CONFIG || {};
    return Boolean(cfg.apiKey && cfg.apiKey.trim());
  }

  function loadExternalScript(src) {
    return new Promise((resolve, reject) => {
      if (document.querySelector(`script[src="${src}"]`)) {
        resolve();
        return;
      }
      const s = document.createElement("script");
      s.src = src;
      s.async = true;
      s.onload = resolve;
      s.onerror = () => reject(new Error(`Không tải được SDK: ${src}`));
      document.head.appendChild(s);
    });
  }

  async function ensureFirebaseReady() {
    if (!isFirebaseConfigured()) return false;
    if (firebaseInitialized && firebaseAuth) return true;

    await loadExternalScript("https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js");
    await loadExternalScript("https://www.gstatic.com/firebasejs/10.14.1/firebase-auth-compat.js");

    if (!window.firebase.apps.length) {
      window.firebase.initializeApp(window.APP_FIREBASE_CONFIG);
    }
    firebaseAuth = window.firebase.auth();
    firebaseInitialized = true;
    return true;
  }

  function notifyAuthChange() {
    syncAuthUi();
    authListeners.forEach((cb) => {
      try {
        cb(currentUser);
      } catch (_) {}
    });
  }

  async function apiFetch(url, options = {}) {
    const headers = { ...(options.headers || {}) };
    if (currentToken) {
      headers.Authorization = `Bearer ${currentToken}`;
    }
    return fetch(url, { ...options, headers, cache: "no-store" });
  }

  function syncAuthUi() {
    const openAuthBtn = document.getElementById("openAuthBtn");
    const userMenuWrap = document.getElementById("userMenuWrap");
    const userLabel = document.getElementById("userDisplayNameLabel");
    const dropdownName = document.getElementById("dropdownUserName");
    const dropdownEmail = document.getElementById("dropdownUserEmail");

    if (currentUser) {
      openAuthBtn?.classList.add("hidden");
      userMenuWrap?.classList.remove("hidden");
      if (userLabel) userLabel.textContent = currentUser.displayName || "Tài khoản";
      if (dropdownName) dropdownName.textContent = currentUser.displayName || "Người dùng";
      if (dropdownEmail) dropdownEmail.textContent = currentUser.primaryEmail || currentUser.provider;
    } else {
      openAuthBtn?.classList.remove("hidden");
      userMenuWrap?.classList.add("hidden");
      document.getElementById("userDropdown")?.classList.add("hidden");
    }
  }

  async function handlePostAuthSuccess(user, token, needsBackupPrompt) {
    currentUser = user;
    currentToken = token;
    if (token && token.startsWith("locsess_")) {
      try {
        window.localStorage.setItem(LOCAL_TOKEN_KEY, token);
      } catch (_) {}
    }

    document.getElementById("authModal")?.classList.add("hidden");
    document.getElementById("pendingTreeNotice")?.classList.add("hidden");
    notifyAuthChange();

    if (typeof pendingSuccessCallback === "function") {
      const cb = pendingSuccessCallback;
      pendingSuccessCallback = null;
      await cb(user);
    }

    if (needsBackupPrompt) {
      openBackupEmailModal();
    }
  }

  async function syncFirebaseUserWithServer(fbUser) {
    const idToken = await fbUser.getIdToken();
    const res = await fetch("/api/auth/session", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${idToken}`,
        "Content-Type": "application/json"
      }
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Không đồng bộ được tài khoản.");
    return { user: data.user, token: idToken, needsBackupPrompt: Boolean(data.needsBackupPrompt) };
  }

  function openAuthModal(options = {}) {
    const modal = document.getElementById("authModal");
    const pendingNotice = document.getElementById("pendingTreeNotice");
    const feedback = document.getElementById("authFeedback");

    pendingSuccessCallback = options.onSuccess || null;
    pendingNotice?.classList.toggle("hidden", !options.pendingTree);
    if (feedback) feedback.textContent = "";

    setAuthTab(options.mode || "login");
    modal?.classList.remove("hidden");
    document.getElementById("authEmail")?.focus();
  }

  function setAuthTab(mode) {
    authMode = mode === "register" ? "register" : "login";
    const tabLogin = document.getElementById("authTabLogin");
    const tabRegister = document.getElementById("authTabRegister");
    const nameField = document.getElementById("authNameField");
    const submitBtn = document.getElementById("emailAuthSubmitBtn");
    const titleEl = document.getElementById("authModalTitle");

    tabLogin?.classList.toggle("is-active", authMode === "login");
    tabRegister?.classList.toggle("is-active", authMode === "register");
    nameField?.classList.toggle("hidden", authMode !== "register");
    if (titleEl) titleEl.textContent = authMode === "register" ? "Đăng Ký Tài Khoản" : "Đăng Nhập";
    if (submitBtn) {
      submitBtn.textContent = authMode === "register" ? "Tạo tài khoản bằng E-mail" : "Đăng nhập bằng E-mail";
    }
  }

  function openBackupEmailModal() {
    const modal = document.getElementById("backupEmailModal");
    const input = document.getElementById("promptBackupEmailInput");
    const feedback = document.getElementById("backupPromptFeedback");
    if (input) input.value = currentUser?.backupEmail || "";
    if (feedback) feedback.textContent = "";
    modal?.classList.remove("hidden");
    input?.focus();
  }

  function openAccountSettingsModal() {
    if (!currentUser) {
      openAuthModal();
      return;
    }
    const modal = document.getElementById("accountSettingsModal");
    document.getElementById("settingsDisplayName").textContent = currentUser.displayName || "-";
    document.getElementById("settingsPrimaryEmail").textContent =
      `${currentUser.primaryEmail || "(OAuth)"} • ${currentUser.provider}`;
    document.getElementById("settingsBackupEmail").value = currentUser.backupEmail || "";
    document.getElementById("settingsFeedback").textContent = "";
    modal?.classList.remove("hidden");
  }

  function openForgotPasswordModal() {
    document.getElementById("authModal")?.classList.add("hidden");
    const modal = document.getElementById("forgotPasswordModal");
    document.getElementById("forgotFeedback").textContent = "";
    const emailInput = document.getElementById("forgotEmail");
    if (emailInput) {
      emailInput.value = document.getElementById("authEmail")?.value?.trim() || "";
    }
    modal?.classList.remove("hidden");
    emailInput?.focus();
  }

  async function signInWithOAuth(providerName) {
    const feedback = document.getElementById("authFeedback");
    if (feedback) feedback.textContent = "Đang kết nối đăng nhập...";

    try {
      if (isFirebaseConfigured()) {
        await ensureFirebaseReady();
        let provider;
        if (providerName === "google.com") provider = new window.firebase.auth.GoogleAuthProvider();
        else if (providerName === "facebook.com") provider = new window.firebase.auth.FacebookAuthProvider();
        else provider = new window.firebase.auth.GithubAuthProvider();

        const cred = await firebaseAuth.signInWithPopup(provider);
        const synced = await syncFirebaseUserWithServer(cred.user);
        await handlePostAuthSuccess(synced.user, synced.token, synced.needsBackupPrompt);
        return;
      }

      // Chế độ xem trước khi Firebase API Key đang để trống
      const res = await fetch("/api/auth/login-local", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider: providerName })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Đăng nhập thất bại.");
      await handlePostAuthSuccess(data.user, data.token, Boolean(data.needsBackupPrompt));
    } catch (err) {
      if (feedback) feedback.textContent = err?.message || "Đăng nhập thất bại.";
    }
  }

  async function logout() {
    try {
      await apiFetch("/api/auth/logout", { method: "POST" });
    } catch (_) {}

    if (firebaseAuth) {
      try {
        await firebaseAuth.signOut();
      } catch (_) {}
    }

    currentUser = null;
    currentToken = "";
    try {
      window.localStorage.removeItem(LOCAL_TOKEN_KEY);
    } catch (_) {}
    notifyAuthChange();
  }

  async function restoreSession() {
    // 1. Thử khôi phục từ Firebase Auth nếu đã điền API Key
    if (isFirebaseConfigured()) {
      try {
        await ensureFirebaseReady();
        const fbUser = await new Promise((resolve) => {
          const unsub = firebaseAuth.onAuthStateChanged((u) => {
            unsub();
            resolve(u);
          });
        });
        if (fbUser) {
          const synced = await syncFirebaseUserWithServer(fbUser);
          currentUser = synced.user;
          currentToken = synced.token;
          notifyAuthChange();
          return;
        }
      } catch (_) {}
    }

    // 2. Thử khôi phục phiên cục bộ
    let savedToken = "";
    try {
      savedToken = window.localStorage.getItem(LOCAL_TOKEN_KEY) || "";
    } catch (_) {}

    if (savedToken) {
      currentToken = savedToken;
      try {
        const res = await apiFetch("/api/auth/me");
        if (res.ok) {
          const data = await res.json();
          currentUser = data.user;
          notifyAuthChange();
          return;
        }
      } catch (_) {}
      currentToken = "";
      try {
        window.localStorage.removeItem(LOCAL_TOKEN_KEY);
      } catch (_) {}
    }
    notifyAuthChange();
  }

  function bindUiEvents() {
    const openAuthBtn = document.getElementById("openAuthBtn");
    const userMenuTrigger = document.getElementById("userMenuTrigger");
    const userDropdown = document.getElementById("userDropdown");

    openAuthBtn?.addEventListener("click", () => openAuthModal());

    userMenuTrigger?.addEventListener("click", (e) => {
      e.stopPropagation();
      const isHidden = userDropdown?.classList.contains("hidden");
      userDropdown?.classList.toggle("hidden", !isHidden);
      userMenuTrigger.setAttribute("aria-expanded", String(isHidden));
    });

    document.addEventListener("click", (e) => {
      if (userDropdown && !userDropdown.classList.contains("hidden")) {
        if (!e.target.closest("#userMenuWrap")) {
          userDropdown.classList.add("hidden");
          userMenuTrigger?.setAttribute("aria-expanded", "false");
        }
      }
    });

    document.getElementById("menuAccountSettingsBtn")?.addEventListener("click", () => {
      userDropdown?.classList.add("hidden");
      openAccountSettingsModal();
    });

    document.getElementById("menuLogoutBtn")?.addEventListener("click", async () => {
      userDropdown?.classList.add("hidden");
      await logout();
      window.showAppToast?.("Đã đăng xuất tài khoản.");
    });

    // Tabs Đăng nhập / Đăng ký Email
    document.getElementById("authTabLogin")?.addEventListener("click", () => setAuthTab("login"));
    document.getElementById("authTabRegister")?.addEventListener("click", () => setAuthTab("register"));
    document.getElementById("closeAuthModalBtn")?.addEventListener("click", () => {
      pendingSuccessCallback = null;
      document.getElementById("authModal")?.classList.add("hidden");
    });

    // Submit form Email/Password
    document.getElementById("emailAuthForm")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const email = document.getElementById("authEmail").value.trim();
      const password = document.getElementById("authPassword").value;
      const displayName = document.getElementById("authDisplayName").value.trim();
      const feedback = document.getElementById("authFeedback");

      if (feedback) feedback.textContent = "Đang xử lý...";

      try {
        if (isFirebaseConfigured()) {
          await ensureFirebaseReady();
          let cred;
          if (authMode === "register") {
            cred = await firebaseAuth.createUserWithEmailAndPassword(email, password);
            if (displayName) {
              await cred.user.updateProfile({ displayName });
            }
          } else {
            cred = await firebaseAuth.signInWithEmailAndPassword(email, password);
          }
          const synced = await syncFirebaseUserWithServer(cred.user);
          await handlePostAuthSuccess(synced.user, synced.token, synced.needsBackupPrompt);
          return;
        }

        const endpoint = authMode === "register" ? "/api/auth/register-local" : "/api/auth/login-local";
        const res = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password, displayName, provider: "password" })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Xác thực thất bại.");
        await handlePostAuthSuccess(data.user, data.token, Boolean(data.needsBackupPrompt));
      } catch (err) {
        if (feedback) feedback.textContent = err?.message || "Đăng nhập / đăng ký thất bại.";
      }
    });

    // Các nút OAuth
    document.getElementById("oauthGoogleBtn")?.addEventListener("click", () => signInWithOAuth("google.com"));
    document.getElementById("oauthFacebookBtn")?.addEventListener("click", () => signInWithOAuth("facebook.com"));
    document.getElementById("oauthGithubBtn")?.addEventListener("click", () => signInWithOAuth("github.com"));

    // Pop-up Email dự phòng sau khi tạo tài khoản
    const closeBackupModal = () => document.getElementById("backupEmailModal")?.classList.add("hidden");
    document.getElementById("closeBackupModalBtn")?.addEventListener("click", closeBackupModal);

    document.getElementById("skipBackupEmailBtn")?.addEventListener("click", async () => {
      try {
        const res = await apiFetch("/api/account/backup-email", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ skip: true })
        });
        if (res.ok) {
          const data = await res.json();
          currentUser = data.user;
          notifyAuthChange();
        }
      } catch (_) {}
      closeBackupModal();
    });

    document.getElementById("backupEmailPromptForm")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const backupEmail = document.getElementById("promptBackupEmailInput").value.trim();
      const feedback = document.getElementById("backupPromptFeedback");
      if (!backupEmail) {
        if (feedback) feedback.textContent = "Hãy nhập E-mail dự phòng hoặc bấm Bỏ qua.";
        return;
      }

      const res = await apiFetch("/api/account/backup-email", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ backupEmail, skip: false })
      });
      const data = await res.json();
      if (!res.ok) {
        if (feedback) feedback.textContent = data.error || "Không lưu được email dự phòng.";
        return;
      }
      currentUser = data.user;
      notifyAuthChange();
      closeBackupModal();
      window.showAppToast?.("Đã lưu E-mail dự phòng thành công!");
    });

    // Cài đặt tài khoản (cập nhật email dự phòng)
    const closeSettingsModal = () => document.getElementById("accountSettingsModal")?.classList.add("hidden");
    document.getElementById("closeAccountSettingsBtn")?.addEventListener("click", closeSettingsModal);
    document.getElementById("cancelSettingsBtn")?.addEventListener("click", closeSettingsModal);

    document.getElementById("accountSettingsForm")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const backupEmail = document.getElementById("settingsBackupEmail").value.trim();
      const feedback = document.getElementById("settingsFeedback");
      if (!backupEmail) {
        if (feedback) feedback.textContent = "Vui lòng nhập địa chỉ E-mail dự phòng.";
        return;
      }

      const res = await apiFetch("/api/account/backup-email", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ backupEmail, skip: false })
      });
      const data = await res.json();
      if (!res.ok) {
        if (feedback) feedback.textContent = data.error || "Không thể cập nhật.";
        return;
      }
      currentUser = data.user;
      notifyAuthChange();
      if (feedback) feedback.textContent = "Đã cập nhật E-mail dự phòng!";
      window.showAppToast?.("Đã cập nhật E-mail dự phòng!");
    });

    // Quên mật khẩu qua Firebase sendPasswordResetEmail
    document.getElementById("openForgotPwBtn")?.addEventListener("click", openForgotPasswordModal);
    document.getElementById("closeForgotPwBtn")?.addEventListener("click", () => {
      document.getElementById("forgotPasswordModal")?.classList.add("hidden");
    });

    document.getElementById("forgotRequestForm")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const email = document.getElementById("forgotEmail").value.trim();
      const feedback = document.getElementById("forgotFeedback");
      if (!email) return;
      if (feedback) feedback.textContent = "Đang gửi link đặt lại mật khẩu...";

      try {
        if (isFirebaseConfigured()) {
          await ensureFirebaseReady();
          await firebaseAuth.sendPasswordResetEmail(email);
          if (feedback) {
            feedback.textContent = `✅ Đã gửi link đặt lại mật khẩu tới ${email}. Hãy kiểm tra hộp thư (kể cả mục Spam) nhé!`;
          }
          window.showAppToast?.("Đã gửi email đặt lại mật khẩu qua Firebase!");
          return;
        }

        if (feedback) {
          feedback.textContent = "Vui lòng điền Firebase Config trong js/config.js để kích hoạt gửi email đặt lại mật khẩu.";
        }
      } catch (err) {
        if (feedback) {
          feedback.textContent = err?.message || "Không gửi được email đặt lại mật khẩu.";
        }
      }
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    bindUiEvents();
  });

  window.AuthManager = {
    restoreSession,
    getUser: () => currentUser,
    getToken: () => currentToken,
    isLoggedIn: () => Boolean(currentUser && currentToken),
    onAuthChanged: (cb) => {
      if (typeof cb === "function") authListeners.push(cb);
    },
    openAuthModal,
    openBackupEmailModal,
    openAccountSettingsModal,
    openForgotPasswordModal,
    logout
  };
})();
