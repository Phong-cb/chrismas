/**
 * =========================================================================
 * HỆ THỐNG ĐĂNG NHẬP FIREBASE (GOOGLE, FACEBOOK, GITHUB, EMAIL)
 * + HỒ SƠ CLOUD FIRESTORE (VERCEL/STATIC) HOẶC SERVER.PY (LOCAL)
 * + KHÔI PHỤC MẬT KHẨU QUA FIREBASE sendPasswordResetEmail
 * =========================================================================
 */
(function () {
  "use strict";

  const LOCAL_TOKEN_KEY = "xmas_auth_token_v1";
  const FB_PROFILE_PREFIX = "xmas_fb_profile_v1_";

  let currentUser = null;
  let currentToken = "";
  let firebaseAuth = null;
  let firebaseDb = null;
  let firebaseInitialized = false;
  let localServerProbePromise = null;
  let authListeners = [];
  let pendingSuccessCallback = null;
  let authMode = "login"; // "login" | "register"

  function isFirebaseConfigured() {
    const cfg = window.APP_FIREBASE_CONFIG || {};
    return Boolean(cfg.apiKey && cfg.apiKey.trim());
  }

  function isHttpOrigin() {
    return window.location.protocol === "http:" || window.location.protocol === "https:";
  }

  async function readJsonSafe(res) {
    const text = await res.text();
    if (!text) return {};
    try {
      return JSON.parse(text);
    } catch (_) {
      const contentType = res.headers.get("content-type") || "";
      if (!contentType.includes("application/json")) {
        throw new Error(`Máy chủ không phản hồi JSON (HTTP ${res.status}).`);
      }
      throw new Error("Dữ liệu phản hồi từ máy chủ không hợp lệ.");
    }
  }

  async function hasLocalServer() {
    if (!isHttpOrigin()) return false;
    if (localServerProbePromise) return localServerProbePromise;

    localServerProbePromise = (async () => {
      try {
        const res = await fetch("/api/server-info", { cache: "no-store" });
        const contentType = res.headers.get("content-type") || "";
        if (!res.ok || !contentType.includes("application/json")) {
          return false;
        }
        const data = await res.json();
        return Boolean(data && data.ok === true);
      } catch (_) {
        return false;
      }
    })();

    return localServerProbePromise;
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
    if (firebaseInitialized && firebaseAuth && firebaseDb) return true;

    await loadExternalScript("https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js");
    await loadExternalScript("https://www.gstatic.com/firebasejs/10.14.1/firebase-auth-compat.js");
    await loadExternalScript("https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore-compat.js");

    if (!window.firebase.apps.length) {
      window.firebase.initializeApp(window.APP_FIREBASE_CONFIG);
    }
    firebaseAuth = window.firebase.auth();
    firebaseDb = window.firebase.firestore();
    firebaseInitialized = true;
    return true;
  }

  function formatAuthError(err) {
    const code = err?.code || "";
    const map = {
      "auth/unauthorized-domain":
        "Tên miền này chưa được cấp phép trong Firebase Console -> Authentication -> Settings -> Authorized domains.",
      "auth/popup-closed-by-user": "Bạn đã đóng cửa sổ đăng nhập trước khi hoàn tất.",
      "auth/cancelled-popup-request": "Yêu cầu đăng nhập trước đó đã bị hủy, hãy thử lại.",
      "auth/popup-blocked": "Trình duyệt đang chặn cửa sổ pop-up. Hãy cho phép pop-up cho trang này rồi thử lại.",
      "auth/account-exists-with-different-credential":
        "E-mail này đã được đăng ký bằng phương thức đăng nhập khác. Hãy dùng đúng phương thức ban đầu.",
      "auth/invalid-credential": "E-mail hoặc mật khẩu chưa chính xác.",
      "auth/wrong-password": "Mật khẩu chưa chính xác.",
      "auth/user-not-found": "Không tìm thấy tài khoản với địa chỉ E-mail này.",
      "auth/email-already-in-use": "Địa chỉ E-mail này đã được đăng ký trước đó.",
      "auth/weak-password": "Mật khẩu cần tối thiểu 6 ký tự.",
      "auth/invalid-email": "Địa chỉ E-mail không đúng định dạng.",
      "auth/operation-not-allowed":
        "Phương thức đăng nhập này chưa được bật trong Firebase Console -> Authentication -> Sign-in method."
    };
    return map[code] || err?.message || "Đăng nhập thất bại.";
  }

  function loadLocalProfile(uid) {
    try {
      const raw = window.localStorage.getItem(`${FB_PROFILE_PREFIX}${uid}`);
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }

  function saveLocalProfile(uid, profile) {
    try {
      window.localStorage.setItem(`${FB_PROFILE_PREFIX}${uid}`, JSON.stringify(profile));
    } catch (_) {}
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

  async function syncFirebaseUser(fbUser) {
    const idToken = await fbUser.getIdToken();

    // 1. Nếu đang chạy kèm python server.py ở local -> đồng bộ vào SQLite local
    if (await hasLocalServer()) {
      const res = await fetch("/api/auth/session", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${idToken}`,
          "Content-Type": "application/json"
        }
      });
      const data = await readJsonSafe(res);
      if (!res.ok) throw new Error(data.error || "Không đồng bộ được tài khoản.");
      return { user: data.user, token: idToken, needsBackupPrompt: Boolean(data.needsBackupPrompt) };
    }

    // 2. Chế độ Web Cloud (Vercel / hosting tĩnh) -> dùng Firestore + localStorage dự phòng
    const provider = fbUser.providerData?.[0]?.providerId || "password";
    const fallbackName = fbUser.displayName || (fbUser.email ? fbUser.email.split("@")[0] : "Người dùng");
    const cachedProfile = loadLocalProfile(fbUser.uid) || {};
    let profile = {
      uid: fbUser.uid,
      displayName: fallbackName,
      primaryEmail: fbUser.email || "",
      provider,
      backupEmail: cachedProfile.backupEmail || "",
      backupPrompted: Boolean(cachedProfile.backupPrompted)
    };
    let isFirstLogin = !cachedProfile.uid;

    try {
      const userRef = firebaseDb.collection("users").doc(fbUser.uid);
      const snap = await userRef.get();
      if (snap.exists) {
        const d = snap.data() || {};
        profile = {
          uid: fbUser.uid,
          displayName: fbUser.displayName || d.displayName || fallbackName,
          primaryEmail: fbUser.email || d.primaryEmail || "",
          provider,
          backupEmail: d.backupEmail || profile.backupEmail || "",
          backupPrompted: Boolean(d.backupPrompted || profile.backupPrompted)
        };
        isFirstLogin = false;
      } else {
        await userRef.set({
          ...profile,
          createdAt: Date.now(),
          updatedAt: Date.now()
        });
        isFirstLogin = true;
      }
    } catch (_) {
      // Nếu Firestore chưa tạo hoặc rules chưa mở, vẫn cho đăng nhập bình thường bằng hồ sơ cục bộ
    }

    saveLocalProfile(fbUser.uid, profile);
    const needsBackupPrompt = (isFirstLogin || !profile.backupPrompted) && !profile.backupEmail;
    return { user: profile, token: idToken, needsBackupPrompt };
  }

  async function saveBackupEmailChoice(backupEmail, skip) {
    if (!currentUser) return null;

    if (await hasLocalServer()) {
      const res = await apiFetch("/api/account/backup-email", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ backupEmail, skip })
      });
      const data = await readJsonSafe(res);
      if (!res.ok) throw new Error(data.error || "Không lưu được e-mail dự phòng.");
      return data.user;
    }

    const updated = {
      ...currentUser,
      backupEmail: skip ? "" : backupEmail,
      backupPrompted: true,
      updatedAt: Date.now()
    };
    saveLocalProfile(currentUser.uid, updated);

    if (firebaseDb) {
      try {
        await firebaseDb.collection("users").doc(currentUser.uid).set(
          {
            uid: currentUser.uid,
            displayName: updated.displayName || "",
            primaryEmail: updated.primaryEmail || "",
            provider: updated.provider || "password",
            backupEmail: updated.backupEmail,
            backupPrompted: true,
            updatedAt: updated.updatedAt
          },
          { merge: true }
        );
      } catch (_) {}
    }

    return updated;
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
        const synced = await syncFirebaseUser(cred.user);
        await handlePostAuthSuccess(synced.user, synced.token, synced.needsBackupPrompt);
        return;
      }

      if (!(await hasLocalServer())) {
        throw new Error("Thiếu cấu hình Firebase trong js/config.js.");
      }

      // Chế độ xem trước local khi Firebase API Key đang để trống
      const res = await fetch("/api/auth/login-local", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider: providerName })
      });
      const data = await readJsonSafe(res);
      if (!res.ok) throw new Error(data.error || "Đăng nhập thất bại.");
      await handlePostAuthSuccess(data.user, data.token, Boolean(data.needsBackupPrompt));
    } catch (err) {
      if (feedback) feedback.textContent = formatAuthError(err);
    }
  }

  async function logout() {
    if (await hasLocalServer()) {
      try {
        await apiFetch("/api/auth/logout", { method: "POST" });
      } catch (_) {}
    }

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
    // 1. Khôi phục từ Firebase Auth nếu đã điền API Key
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
          const synced = await syncFirebaseUser(fbUser);
          currentUser = synced.user;
          currentToken = synced.token;
          notifyAuthChange();
          return;
        }
      } catch (_) {}
    }

    // 2. Thử khôi phục phiên cục bộ khi chạy server.py
    let savedToken = "";
    try {
      savedToken = window.localStorage.getItem(LOCAL_TOKEN_KEY) || "";
    } catch (_) {}

    if (savedToken && (await hasLocalServer())) {
      currentToken = savedToken;
      try {
        const res = await apiFetch("/api/auth/me");
        if (res.ok) {
          const data = await readJsonSafe(res);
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
          const synced = await syncFirebaseUser(cred.user);
          await handlePostAuthSuccess(synced.user, synced.token, synced.needsBackupPrompt);
          return;
        }

        if (!(await hasLocalServer())) {
          throw new Error("Thiếu cấu hình Firebase trong js/config.js.");
        }

        const endpoint = authMode === "register" ? "/api/auth/register-local" : "/api/auth/login-local";
        const res = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password, displayName, provider: "password" })
        });
        const data = await readJsonSafe(res);
        if (!res.ok) throw new Error(data.error || "Xác thực thất bại.");
        await handlePostAuthSuccess(data.user, data.token, Boolean(data.needsBackupPrompt));
      } catch (err) {
        if (feedback) feedback.textContent = formatAuthError(err);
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
        const updated = await saveBackupEmailChoice("", true);
        if (updated) {
          currentUser = updated;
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

      try {
        const updated = await saveBackupEmailChoice(backupEmail, false);
        if (updated) {
          currentUser = updated;
          notifyAuthChange();
        }
        closeBackupModal();
        window.showAppToast?.("Đã lưu E-mail dự phòng thành công!");
      } catch (err) {
        if (feedback) feedback.textContent = err?.message || "Không lưu được email dự phòng.";
      }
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

      try {
        const updated = await saveBackupEmailChoice(backupEmail, false);
        if (updated) {
          currentUser = updated;
          notifyAuthChange();
        }
        if (feedback) feedback.textContent = "Đã cập nhật E-mail dự phòng!";
        window.showAppToast?.("Đã cập nhật E-mail dự phòng!");
      } catch (err) {
        if (feedback) feedback.textContent = err?.message || "Không thể cập nhật.";
      }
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
          feedback.textContent = formatAuthError(err);
        }
      }
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    bindUiEvents();
  });

  window.AppFirebase = {
    isConfigured: isFirebaseConfigured,
    hasLocalServer,
    ensureReady: ensureFirebaseReady,
    getAuth: () => firebaseAuth,
    getDb: () => firebaseDb,
    readJsonSafe
  };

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
