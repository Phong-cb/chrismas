/**
 * =========================================================================
 * LƯU TRỮ ĐA THIẾT BỊ: CLOUD FIRESTORE (VERCEL/WEB) + REST API (SERVER.PY)
 * & DỰ PHÒNG OFFLINE
 * =========================================================================
 */
(function () {
  "use strict";

  const DRAFT_KEY = "xmas_tree_draft_v4";
  const TOKENS_KEY = "xmas_tree_tokens_v4";
  const OWNED_TREES_KEY = "xmas_owned_trees_v3";
  const SAFE_URL_LIMIT = 14000;
  const MAX_CLOUD_DATA_URL_LEN = 950000; // ~700 KB binary sau base64 (< 1 MB giới hạn doc Firestore)
  const MAX_SUPABASE_FILE_BYTES = 45 * 1024 * 1024; // 45 MB (giới hạn free Supabase Storage là 50 MB)
  const FBMEDIA_PREFIX = "fbmedia://";

  let serverAvailableCache = null;
  const mediaToRefCache = new Map();
  const refToMediaCache = new Map();

  function generateTreeId() {
    return `tree_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  }

  function generateOwnerToken() {
    return `own_${Math.random().toString(36).slice(2)}_${Date.now().toString(36)}`;
  }

  function getDefaultTree() {
    return {
      treeId: "tree_demo_default",
      owner: "Cây Thông Ngôi Nhà Mùa Đông",
      greeting: "Đêm tuyết an lành — hãy chọn hộp quà mang tên bạn dưới gốc cây nhé!",
      bgMusic: "",
      gifts: [
        {
          id: "gift_minh",
          recipient: "Minh",
          senderName: "Ngôi Nhà Mùa Đông",
          hideSender: false,
          color: "crimson",
          title: "Chúc Minh một mùa Giáng sinh rực rỡ!",
          message:
            "Cảm ơn Minh đã luôn đồng hành cùng mọi người suốt một năm qua. Chúc bạn một mùa lễ hội thật ấm áp, tràn ngập tiếng cười bên gia đình và sớm đạt được mọi dự định trong năm mới!",
          theme: "festive-red",
          font: "serif",
          align: "left",
          stickers: ["🎄", "⭐"],
          photoItems: [],
          video: "",
          audio: ""
        },
        {
          id: "gift_lan",
          recipient: "Lan",
          senderName: "Ngôi Nhà Mùa Đông",
          hideSender: false,
          color: "emerald",
          title: "Gửi Lan chút hơi ấm giữa đêm tuyết",
          message:
            "Chúc Lan luôn giữ được sự dịu dàng, bình yên và nguồn năng lượng tích cực như ánh đèn vàng trên cây thông này. Mong những điều tốt đẹp nhất sẽ gõ cửa nhà bạn mùa Giáng sinh này!",
          theme: "pine-gold",
          font: "sans",
          align: "left",
          stickers: ["❄️", "🕯️"],
          photoItems: [],
          video: "",
          audio: "preset:silent"
        },
        {
          id: "gift_phong",
          recipient: "Phong",
          senderName: "Ngôi Nhà Mùa Đông",
          hideSender: false,
          color: "gold",
          title: "Hộp quà may mắn dành cho Phong",
          message:
            "Một năm bận rộn sắp khép lại rồi. Hãy tự thưởng cho mình một buổi tối thật thư giãn, một tách cacao nóng và thật nhiều niềm vui bất ngờ nhé!",
          theme: "classic",
          font: "sans",
          align: "left",
          stickers: ["🎁", "✨"],
          photoItems: [],
          video: "",
          audio: ""
        }
      ]
    };
  }

  const VALID_GIFT_COLORS = [
    "crimson", "emerald", "gold", "royal", "berry",
    "candy-stripe", "snow-mint", "velvet-plum", "ginger-craft", "midnight-star"
  ];

  function sanitizeGift(g, idx) {
    let photoItems = [];
    if (Array.isArray(g.photoItems)) {
      photoItems = g.photoItems
        .filter((p) => p && typeof p === "object" && (String(p.src || "").trim() || (p.kind === "decor" && p.icon)))
        .map((p, pIdx) => {
          const basePos = {
            x: Math.min(86, Math.max(0, Number(p.x ?? (6 + (pIdx * 24) % 58)))),
            y: Math.min(120, Math.max(0, Number(p.y ?? (6 + (pIdx * 16) % 52)))),
            w: Math.min(92, Math.max(12, Number(p.w ?? (p.kind === "decor" ? 18 : 38))))
          };
          if (p.kind === "decor") {
            return { kind: "decor", icon: String(p.icon).slice(0, 8), ...basePos };
          }
          return { kind: "image", src: String(p.src).trim(), ...basePos };
        });
    } else {
      const legacyImgs = Array.isArray(g.images)
        ? g.images.map((s) => String(s || "").trim()).filter(Boolean)
        : (g.image && String(g.image).trim() ? [String(g.image).trim()] : []);
      photoItems = legacyImgs.map((src, pIdx) => ({
        kind: "image",
        src,
        x: 6 + ((pIdx * 34) % 58),
        y: 8 + Math.floor(pIdx / 2) * 38,
        w: 38
      }));
    }

    const stickers = Array.isArray(g.stickers)
      ? g.stickers.map((s) => String(s)).slice(0, 12)
      : [];

    return {
      id: String(g.id || `gift_${Date.now()}_${idx}`),
      recipient: String(g.recipient || "Bạn thân mến").slice(0, 60),
      senderName: String(g.senderName || "").slice(0, 60),
      hideSender: Boolean(g.hideSender),
      color: VALID_GIFT_COLORS.includes(g.color) ? g.color : "crimson",
      charm: String(g.charm || "⛄").slice(0, 8),
      title: String(g.title || "Lời chúc Giáng sinh").slice(0, 120),
      message: String(g.message || "").slice(0, 1500),
      theme: ["classic", "festive-red", "pine-gold", "snow-frost"].includes(g.theme) ? g.theme : "classic",
      font: ["sans", "serif", "script"].includes(g.font) ? g.font : "sans",
      align: g.align === "center" ? "center" : "left",
      stickers,
      photoItems,
      video: String(g.video || ""),
      audio: String(g.audio || "")
    };
  }

  function sanitizeTree(raw) {
    const base = getDefaultTree();
    if (!raw || typeof raw !== "object") return base;

    const gifts = Array.isArray(raw.gifts)
      ? raw.gifts
          .filter((g) => g && typeof g === "object" && (g.recipient || g.title || g.message))
          .map((g, idx) => sanitizeGift(g, idx))
      : base.gifts;

    return {
      treeId: String(raw.treeId || generateTreeId()),
      owner: String(raw.owner || base.owner).slice(0, 60),
      greeting: String(raw.greeting || base.greeting).slice(0, 180),
      bgMusic: String(raw.bgMusic || ""),
      gifts
    };
  }

  // =========================================================================
  // QUẢN LÝ TOKEN CHỦ CÂY THÔNG
  // =========================================================================
  function getTokenMap() {
    try {
      const raw = window.localStorage.getItem(TOKENS_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch (_) {
      return {};
    }
  }

  function saveOwnerToken(treeId, token) {
    if (!treeId || !token) return;
    try {
      const map = getTokenMap();
      map[treeId] = token;
      window.localStorage.setItem(TOKENS_KEY, JSON.stringify(map));
    } catch (_) {}
  }

  function getOwnerToken(treeId) {
    if (!treeId) return "";
    return getTokenMap()[treeId] || "";
  }

  function getOwnedTreeIds() {
    try {
      const raw = window.localStorage.getItem(OWNED_TREES_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  }

  function markTreeAsOwned(treeId) {
    if (!treeId || treeId === "tree_demo_default") return;
    try {
      const list = getOwnedTreeIds();
      if (!list.includes(treeId)) {
        list.push(treeId);
        window.localStorage.setItem(OWNED_TREES_KEY, JSON.stringify(list));
      }
    } catch (_) {}
  }

  function isTreeOwned(treeId) {
    if (!treeId || treeId === "tree_demo_default") return false;
    return Boolean(getOwnerToken(treeId)) || getOwnedTreeIds().includes(treeId);
  }

  // =========================================================================
  // PHÁT HIỆN BACKEND: PYTHON SERVER.PY (LOCAL) HAY CLOUD FIRESTORE (VERCEL)
  // =========================================================================
  function isHttpOrigin() {
    return window.location.protocol === "http:" || window.location.protocol === "https:";
  }

  async function hasLocalServer() {
    if (!isHttpOrigin()) return false;
    if (window.AppFirebase?.hasLocalServer) {
      return window.AppFirebase.hasLocalServer();
    }
    return false;
  }

  async function getCloudContext() {
    if (await hasLocalServer()) return null;
    if (!window.AppFirebase?.isConfigured?.()) return null;
    try {
      await window.AppFirebase.ensureReady();
      const db = window.AppFirebase.getDb();
      const auth = window.AppFirebase.getAuth();
      if (!db || !auth) return null;
      return { db, auth };
    } catch (_) {
      return null;
    }
  }

  function explainFirestoreError(err) {
    const code = err?.code || "";
    const msg = String(err?.message || "");
    if (
      code === "failed-precondition" ||
      code === "not-found" ||
      msg.includes("Cloud Firestore API") ||
      msg.includes("does not exist")
    ) {
      return "Chưa bật Cloud Firestore trong Firebase Console (mục Build -> Firestore Database -> Create database).";
    }
    if (code === "permission-denied") {
      return "Firestore chưa mở quyền ghi (hãy kiểm tra tab Rules trong Firestore Database).";
    }
    return msg || "Không thể kết nối Cloud Firestore.";
  }

  async function fetchServerInfo() {
    if (!(await hasLocalServer())) return null;
    try {
      const res = await fetch("/api/server-info", { cache: "no-store" });
      if (!res.ok) return null;
      const data = await res.json();
      serverAvailableCache = Boolean(data?.ok);
      return data;
    } catch (_) {
      return null;
    }
  }

  function getAuthHeaders(extra = {}) {
    const headers = { ...extra };
    const authToken = window.AuthManager?.getToken?.() || "";
    if (authToken) {
      headers.Authorization = `Bearer ${authToken}`;
    }
    return headers;
  }

  // =========================================================================
  // TÁCH / KHÔI PHỤC MEDIA (ẢNH, ÂM THANH) CHO FIRESTORE (< 1MB / DOC)
  // =========================================================================
  async function storeDataUrlInFirestore(dataUrl, db, ownerUid) {
    if (typeof dataUrl !== "string" || !dataUrl.startsWith("data:") || dataUrl.length < 4096) {
      return dataUrl;
    }
    if (mediaToRefCache.has(dataUrl)) {
      return mediaToRefCache.get(dataUrl);
    }
    if (dataUrl.length > MAX_CLOUD_DATA_URL_LEN) {
      throw new Error("Có file đính kèm quá lớn (> 700KB) cho lưu trữ đám mây miễn phí. Hãy chọn file nhẹ hơn hoặc dùng link URL.");
    }

    const mediaId = `med_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    await db.collection("media").doc(mediaId).set({
      dataUrl,
      ownerUid,
      createdAt: Date.now()
    });
    const ref = `${FBMEDIA_PREFIX}${mediaId}`;
    mediaToRefCache.set(dataUrl, ref);
    refToMediaCache.set(ref, dataUrl);
    return ref;
  }

  async function dehydrateTreeMedia(tree, db, ownerUid) {
    const clone = sanitizeTree(tree);
    clone.bgMusic = await storeDataUrlInFirestore(clone.bgMusic, db, ownerUid);

    for (const gift of clone.gifts) {
      gift.audio = await storeDataUrlInFirestore(gift.audio, db, ownerUid);
      gift.video = await storeDataUrlInFirestore(gift.video, db, ownerUid);
      if (Array.isArray(gift.photoItems)) {
        for (const item of gift.photoItems) {
          if (item && item.kind !== "decor" && item.src) {
            item.src = await storeDataUrlInFirestore(item.src, db, ownerUid);
          }
        }
      }
    }
    return clone;
  }

  async function resolveFirestoreMediaRef(val, db) {
    if (typeof val !== "string" || !val.startsWith(FBMEDIA_PREFIX)) {
      return val;
    }
    if (refToMediaCache.has(val)) {
      return refToMediaCache.get(val);
    }
    const mediaId = val.slice(FBMEDIA_PREFIX.length);
    try {
      const snap = await db.collection("media").doc(mediaId).get();
      if (snap.exists) {
        const dataUrl = String(snap.data()?.dataUrl || "");
        if (dataUrl) {
          refToMediaCache.set(val, dataUrl);
          mediaToRefCache.set(dataUrl, val);
          return dataUrl;
        }
      }
    } catch (_) {}
    return "";
  }

  async function hydrateTreeMedia(tree, db) {
    const clone = sanitizeTree(tree);
    const refs = new Set();
    const collect = (v) => {
      if (typeof v === "string" && v.startsWith(FBMEDIA_PREFIX) && !refToMediaCache.has(v)) {
        refs.add(v);
      }
    };

    collect(clone.bgMusic);
    clone.gifts.forEach((g) => {
      collect(g.audio);
      collect(g.video);
      (g.photoItems || []).forEach((p) => {
        if (p && p.kind !== "decor") collect(p.src);
      });
    });

    if (refs.size > 0) {
      await Promise.all(Array.from(refs).map((ref) => resolveFirestoreMediaRef(ref, db)));
    }

    clone.bgMusic = refToMediaCache.get(clone.bgMusic) || clone.bgMusic;
    clone.gifts.forEach((g) => {
      g.audio = refToMediaCache.get(g.audio) || g.audio;
      g.video = refToMediaCache.get(g.video) || g.video;
      (g.photoItems || []).forEach((p) => {
        if (p && p.kind !== "decor" && p.src) {
          p.src = refToMediaCache.get(p.src) || p.src;
        }
      });
    });
    return clone;
  }

  // =========================================================================
  // TẠO / ĐỒNG BỘ / LẤY / XÓA CÂY THÔNG (SERVER.PY HOẶC CLOUD FIRESTORE)
  // =========================================================================
  async function createServerTree(tree) {
    if (await hasLocalServer()) {
      try {
        const res = await fetch("/api/trees", {
          method: "POST",
          headers: getAuthHeaders({ "Content-Type": "application/json" }),
          body: JSON.stringify({ tree: sanitizeTree(tree) })
        });
        if (res.status === 401) {
          return { authRequired: true };
        }
        if (!res.ok) return null;
        const data = await res.json();
        if (data?.id && data?.ownerToken) {
          serverAvailableCache = true;
          saveOwnerToken(data.id, data.ownerToken);
          markTreeAsOwned(data.id);
          return data;
        }
      } catch (_) {}
      return null;
    }

    const ctx = await getCloudContext();
    if (!ctx) return null;

    const fbUser = ctx.auth.currentUser;
    if (!fbUser) {
      return { authRequired: true };
    }

    try {
      const clean = sanitizeTree(tree);
      const ownerToken = generateOwnerToken();
      const payloadTree = await dehydrateTreeMedia(clean, ctx.db, fbUser.uid);
      const now = Date.now();

      await ctx.db.collection("trees").doc(clean.treeId).set({
        treeId: clean.treeId,
        ownerUid: fbUser.uid,
        ownerToken,
        owner: clean.owner,
        greeting: clean.greeting,
        giftCount: clean.gifts.length,
        tree: payloadTree,
        createdAt: now,
        updatedAt: now
      });

      serverAvailableCache = true;
      saveOwnerToken(clean.treeId, ownerToken);
      markTreeAsOwned(clean.treeId);
      return { id: clean.treeId, ownerToken, tree: clean };
    } catch (err) {
      return { error: explainFirestoreError(err) };
    }
  }

  async function syncServerTree(tree) {
    if (!tree || tree.treeId === "tree_demo_default") return null;

    if (await hasLocalServer()) {
      const token = getOwnerToken(tree.treeId);
      const authToken = window.AuthManager?.getToken?.() || "";
      if (!token && !authToken) return null;

      try {
        const headers = getAuthHeaders({ "Content-Type": "application/json" });
        if (token) headers["X-Owner-Token"] = token;

        const res = await fetch(`/api/trees/${encodeURIComponent(tree.treeId)}`, {
          method: "PUT",
          headers,
          body: JSON.stringify({ tree: sanitizeTree(tree) })
        });
        if (!res.ok) return null;
        const data = await res.json();
        return data?.tree ? sanitizeTree(data.tree) : null;
      } catch (_) {
        return null;
      }
    }

    const ctx = await getCloudContext();
    const fbUser = ctx?.auth?.currentUser;
    if (!ctx || !fbUser) return null;

    try {
      const clean = sanitizeTree(tree);
      const treeRef = ctx.db.collection("trees").doc(clean.treeId);
      const existingSnap = await treeRef.get();

      if (existingSnap.exists) {
        const existingData = existingSnap.data() || {};
        if (existingData.ownerUid && existingData.ownerUid !== fbUser.uid) {
          return null;
        }
      }

      const payloadTree = await dehydrateTreeMedia(clean, ctx.db, fbUser.uid);
      const ownerToken = getOwnerToken(clean.treeId) || generateOwnerToken();
      saveOwnerToken(clean.treeId, ownerToken);

      await treeRef.set(
        {
          treeId: clean.treeId,
          ownerUid: fbUser.uid,
          ownerToken,
          owner: clean.owner,
          greeting: clean.greeting,
          giftCount: clean.gifts.length,
          tree: payloadTree,
          updatedAt: Date.now()
        },
        { merge: true }
      );

      serverAvailableCache = true;
      return clean;
    } catch (err) {
      window.showAppToast?.(explainFirestoreError(err));
      return null;
    }
  }

  async function fetchMyTrees() {
    if (!window.AuthManager?.isLoggedIn?.()) return [];

    if (await hasLocalServer()) {
      try {
        const res = await fetch("/api/my-trees", {
          headers: getAuthHeaders(),
          cache: "no-store"
        });
        if (!res.ok) return [];
        const data = await res.json();
        return Array.isArray(data?.trees) ? data.trees : [];
      } catch (_) {
        return [];
      }
    }

    const ctx = await getCloudContext();
    const fbUser = ctx?.auth?.currentUser;
    if (!ctx || !fbUser) return [];

    try {
      const snap = await ctx.db.collection("trees").where("ownerUid", "==", fbUser.uid).get();
      const items = [];
      snap.forEach((doc) => {
        const d = doc.data() || {};
        items.push({
          id: d.treeId || doc.id,
          owner: d.owner || d.tree?.owner || "Cây thông",
          greeting: d.greeting || d.tree?.greeting || "",
          giftCount: Array.isArray(d.tree?.gifts) ? d.tree.gifts.length : Number(d.giftCount || 0),
          updatedAt: Number(d.updatedAt || 0)
        });
      });
      items.sort((a, b) => b.updatedAt - a.updatedAt);
      return items;
    } catch (err) {
      window.showAppToast?.(explainFirestoreError(err));
      return [];
    }
  }

  async function fetchTreeById(treeId) {
    if (!treeId) return null;

    if (await hasLocalServer()) {
      const token = getOwnerToken(treeId);
      try {
        const headers = getAuthHeaders();
        if (token) headers["X-Owner-Token"] = token;
        const res = await fetch(`/api/trees/${encodeURIComponent(treeId)}`, {
          headers,
          cache: "no-store"
        });
        if (!res.ok) return null;
        const data = await res.json();
        if (data?.tree) {
          serverAvailableCache = true;
          return {
            tree: sanitizeTree(data.tree),
            source: "server",
            isOwner: Boolean(data.isOwner)
          };
        }
      } catch (_) {}
      return null;
    }

    const ctx = await getCloudContext();
    if (!ctx) return null;

    try {
      const snap = await ctx.db.collection("trees").doc(treeId).get();
      if (!snap.exists) return null;
      const d = snap.data() || {};
      const fbUser = ctx.auth.currentUser;
      const localToken = getOwnerToken(treeId);
      const isOwner = Boolean(
        (fbUser && d.ownerUid === fbUser.uid) ||
          (localToken && d.ownerToken && localToken === d.ownerToken)
      );

      if (isOwner && d.ownerToken) {
        saveOwnerToken(treeId, d.ownerToken);
        markTreeAsOwned(treeId);
      }

      const hydrated = await hydrateTreeMedia(sanitizeTree(d.tree), ctx.db);
      serverAvailableCache = true;
      return {
        tree: hydrated,
        source: "server",
        isOwner
      };
    } catch (_) {
      return null;
    }
  }

  async function deleteServerTree(treeId, confirmName) {
    if (!treeId) return { error: "Thiếu mã cây thông." };

    if (await hasLocalServer()) {
      try {
        const res = await fetch(`/api/trees/${encodeURIComponent(treeId)}`, {
          method: "DELETE",
          headers: getAuthHeaders({ "Content-Type": "application/json" }),
          body: JSON.stringify({ confirmName })
        });
        const data = await res.json();
        if (!res.ok) {
          return { error: data?.error || "Không xóa được cây thông." };
        }
        return { ok: true };
      } catch (_) {
        return { error: "Lỗi kết nối máy chủ." };
      }
    }

    const ctx = await getCloudContext();
    const fbUser = ctx?.auth?.currentUser;
    if (!ctx || !fbUser) {
      return { error: "Vui lòng đăng nhập lại để xóa cây thông." };
    }

    try {
      const treeRef = ctx.db.collection("trees").doc(treeId);
      const snap = await treeRef.get();
      if (!snap.exists) {
        return { error: "Không tìm thấy cây thông này." };
      }
      const d = snap.data() || {};
      if (d.ownerUid && d.ownerUid !== fbUser.uid) {
        return { error: "Bạn không có quyền xóa cây thông của người khác." };
      }
      const expected = String(d.owner || d.tree?.owner || "").trim();
      const typed = String(confirmName || "").trim();
      if (!typed || typed.toLocaleLowerCase("vi") !== expected.toLocaleLowerCase("vi")) {
        return { error: "Tên cây thông xác nhận chưa khớp." };
      }

      await treeRef.delete();
      return { ok: true };
    } catch (err) {
      return { error: explainFirestoreError(err) };
    }
  }

  async function uploadToSupabaseStorage(file, kind = "image") {
    const cfg = window.APP_SUPABASE_CONFIG || {};
    const baseUrl = String(cfg.url || "")
      .trim()
      .replace(/\/+$/, "")
      .replace(/\/rest\/v1$/i, "");
    const anonKey = String(cfg.anonKey || "").trim();
    const bucket = String(cfg.bucket || "chrismas-media").trim();

    if (!baseUrl || !anonKey) return "";

    if (file.size > MAX_SUPABASE_FILE_BYTES) {
      throw new Error("File vượt quá 45MB (giới hạn gói miễn phí Supabase Storage).");
    }

    const mime = String(file.type || "").toLowerCase();
    let ext = (file.name && file.name.includes("."))
      ? file.name.split(".").pop().toLowerCase().replace(/[^a-z0-9]/g, "")
      : "";
    if (!ext) {
      if (mime.includes("png")) ext = "png";
      else if (mime.includes("webp")) ext = "webp";
      else if (mime.includes("gif")) ext = "gif";
      else if (mime.includes("mpeg") || mime.includes("mp3")) ext = "mp3";
      else if (mime.includes("ogg")) ext = "ogg";
      else if (mime.includes("wav")) ext = "wav";
      else if (mime.includes("mp4")) ext = "mp4";
      else if (mime.includes("webm")) ext = "webm";
      else ext = kind === "image" ? "jpg" : "bin";
    }

    const safeFolder = ["image", "audio", "video"].includes(kind) ? kind : "other";
    const objectPath = `${safeFolder}/${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const uploadEndpoint = `${baseUrl}/storage/v1/object/${encodeURIComponent(bucket)}/${objectPath}`;

    const uploadHeaders = {
      apikey: anonKey,
      "Content-Type": file.type || "application/octet-stream",
      "x-upsert": "true"
    };
    if (anonKey.startsWith("eyJ")) {
      uploadHeaders.Authorization = `Bearer ${anonKey}`;
    }

    const res = await fetch(uploadEndpoint, {
      method: "POST",
      headers: uploadHeaders,
      body: file
    });

    if (!res.ok) {
      let errMsg = "";
      try {
        const errData = await res.json();
        errMsg = errData?.message || errData?.error || "";
      } catch (_) {}
      const lower = String(errMsg).toLowerCase();
      if (res.status === 404 || lower.includes("bucket not found")) {
        throw new Error(`Chưa tạo bucket "${bucket}" trong Supabase Storage.`);
      }
      if (res.status === 403 || res.status === 401 || lower.includes("row-level security")) {
        throw new Error(`Supabase Storage chưa mở Policy cho phép tải lên bucket "${bucket}".`);
      }
      throw new Error(errMsg || `Upload Supabase thất bại (HTTP ${res.status}).`);
    }

    return `${baseUrl}/storage/v1/object/public/${encodeURIComponent(bucket)}/${objectPath}`;
  }

  async function uploadMediaFile(file, kind = "image") {
    // 1. Nếu có server.py local -> upload nhị phân qua /api/media
    if (await hasLocalServer()) {
      try {
        const res = await fetch("/api/media", {
          method: "POST",
          headers: {
            "Content-Type": file.type || "application/octet-stream",
            "X-Filename": encodeURIComponent(file.name || `${kind}.bin`)
          },
          body: file
        });
        if (res.ok) {
          const data = await res.json();
          if (data?.url) return data.url;
        }
      } catch (_) {}
    }

    // 2. Ưu tiên Supabase Storage nếu đã cấu hình url & anonKey trong js/config.js
    const supCfg = window.APP_SUPABASE_CONFIG || {};
    if (supCfg.url && supCfg.url.trim() && supCfg.anonKey && supCfg.anonKey.trim()) {
      return uploadToSupabaseStorage(file, kind);
    }

    // 3. Dự phòng nén ảnh / Data URL cho Firestore hoặc offline
    if (kind === "image") {
      return compressImageFile(file, 680, 0.74);
    }
    if (file && file.size > 680 * 1024) {
      throw new Error("File quá lớn (> 680KB). Hãy điền Supabase Storage vào js/config.js hoặc dán link URL!");
    }
    return readFileAsDataUrl(file);
  }

  // =========================================================================
  // MÃ HÓA URL DỰ PHÒNG (KHI KHÔNG CÓ BACKEND / CHƯA BẬT FIRESTORE)
  // =========================================================================
  function bytesToBase64Url(bytes) {
    let binary = "";
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }

  function base64UrlToBytes(b64u) {
    let b64 = b64u.replace(/-/g, "+").replace(/_/g, "/");
    while (b64.length % 4) b64 += "=";
    const binary = atob(b64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  }

  async function deflateBytes(bytes) {
    if (typeof CompressionStream === "undefined") return null;
    const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream("deflate-raw"));
    const buf = await new Response(stream).arrayBuffer();
    return new Uint8Array(buf);
  }

  async function inflateBytes(bytes) {
    if (typeof DecompressionStream === "undefined") return null;
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
    const buf = await new Response(stream).arrayBuffer();
    return new Uint8Array(buf);
  }

  async function buildShareUrl(tree) {
    const cleanTree = sanitizeTree(tree);

    // 1. Đồng bộ lên Cloud Firestore hoặc server.py để tạo link ngắn đa thiết bị
    const synced = await syncServerTree(cleanTree);
    const effectiveTree = synced || cleanTree;
    const token = getOwnerToken(effectiveTree.treeId);
    const isLocal = await hasLocalServer();

    if (isHttpOrigin() && (synced || (token && serverAvailableCache))) {
      const shareUrl = new URL(window.location.href);
      shareUrl.hash = "";
      shareUrl.search = "";
      shareUrl.searchParams.set("t", effectiveTree.treeId);

      let ownerEditUrl = "";
      let lanUrl = "";
      if (isLocal && token) {
        const editObj = new URL(shareUrl.toString());
        editObj.searchParams.set("edit", token);
        ownerEditUrl = editObj.toString();

        const info = await fetchServerInfo();
        if (
          info?.lanIp &&
          (window.location.hostname === "127.0.0.1" || window.location.hostname === "localhost")
        ) {
          const lanObj = new URL(shareUrl.toString());
          lanObj.hostname = info.lanIp;
          lanUrl = lanObj.toString();
        }
      }

      return {
        url: shareUrl.toString(),
        lanUrl,
        ownerEditUrl,
        syncedTree: effectiveTree,
        mode: "server",
        warning: ""
      };
    }

    // 2. Dự phòng khi mở dạng file tĩnh thuần (không có backend/Firestore)
    const jsonStr = JSON.stringify(cleanTree);
    const utf8 = new TextEncoder().encode(jsonStr);
    let paramKey = "d";
    let encoded = "";

    try {
      const compressed = await deflateBytes(utf8);
      if (compressed && compressed.length < utf8.length) {
        paramKey = "z";
        encoded = bytesToBase64Url(compressed);
      } else {
        encoded = bytesToBase64Url(utf8);
      }
    } catch (_) {
      encoded = bytesToBase64Url(utf8);
    }

    const fallbackUrl = new URL(window.location.href);
    fallbackUrl.search = "";
    fallbackUrl.hash = `${paramKey}=${encoded}`;
    const fullUrl = fallbackUrl.toString();

    return {
      url: fullUrl,
      lanUrl: "",
      ownerEditUrl: "",
      mode: "static-hash",
      warning:
        fullUrl.length > SAFE_URL_LIMIT
          ? "Chưa kết nối được Cloud Firestore nên đường link tĩnh hiện rất dài do chứa file đính kèm. Hãy bật Firestore Database trong Firebase Console nhé!"
          : ""
    };
  }

  async function loadTreeFromUrl() {
    const searchParams = new URLSearchParams(window.location.search);
    const rawHash = (window.location.hash || "").replace(/^#/, "");
    const hashParams = new URLSearchParams(rawHash);

    // 1. Tải cây thông từ Cloud Firestore / server qua ?t=<id>
    const serverTreeId = searchParams.get("t");
    const editTokenFromUrl = searchParams.get("edit");
    if (serverTreeId && isHttpOrigin()) {
      if (editTokenFromUrl) {
        saveOwnerToken(serverTreeId, editTokenFromUrl);
        markTreeAsOwned(serverTreeId);
        try {
          const cleanUrl = new URL(window.location.href);
          cleanUrl.searchParams.delete("edit");
          window.history.replaceState({}, "", cleanUrl.toString());
        } catch (_) {}
      }

      const loaded = await fetchTreeById(serverTreeId);
      if (loaded) return loaded;
    }

    // 2. Tương thích ngược với link #z= hoặc #d=
    const zVal = hashParams.get("z") || searchParams.get("z");
    const dVal = hashParams.get("d") || searchParams.get("d");

    if (zVal) {
      try {
        const compressed = base64UrlToBytes(zVal);
        const inflated = await inflateBytes(compressed);
        if (inflated) {
          const text = new TextDecoder().decode(inflated);
          return { tree: sanitizeTree(JSON.parse(text)), source: "url", isOwner: false };
        }
      } catch (_) {}
    }

    if (dVal) {
      try {
        const bytes = base64UrlToBytes(dVal);
        const text = new TextDecoder().decode(bytes);
        return { tree: sanitizeTree(JSON.parse(text)), source: "url", isOwner: false };
      } catch (_) {}
    }

    return null;
  }

  function saveDraft(tree) {
    try {
      window.localStorage.setItem(DRAFT_KEY, JSON.stringify(sanitizeTree(tree)));
      return true;
    } catch (_) {
      return false;
    }
  }

  function loadDraft() {
    try {
      const raw = window.localStorage.getItem(DRAFT_KEY);
      if (!raw) return null;
      return sanitizeTree(JSON.parse(raw));
    } catch (_) {
      return null;
    }
  }

  function compressImageFile(file, maxWidth = 680, quality = 0.74) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("Không đọc được file ảnh."));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error("File ảnh không hợp lệ."));
        img.onload = () => {
          const scale = Math.min(1, maxWidth / img.width);
          const w = Math.round(img.width * scale);
          const h = Math.round(img.height * scale);
          const c = document.createElement("canvas");
          c.width = w;
          c.height = h;
          const ctx = c.getContext("2d");
          ctx.drawImage(img, 0, 0, w, h);
          resolve(c.toDataURL("image/jpeg", quality));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function readFileAsDataUrl(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("Không đọc được file."));
      reader.onload = () => resolve(String(reader.result));
      reader.readAsDataURL(file);
    });
  }

  window.TreeStorage = {
    generateTreeId,
    getDefaultTree,
    sanitizeTree,
    markTreeAsOwned,
    isTreeOwned,
    createServerTree,
    syncServerTree,
    fetchMyTrees,
    fetchTreeById,
    deleteServerTree,
    uploadMediaFile,
    buildShareUrl,
    loadTreeFromUrl,
    saveDraft,
    loadDraft,
    compressImageFile,
    readFileAsDataUrl
  };
})();
