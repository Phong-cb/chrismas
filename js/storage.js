/**
 * =========================================================================
 * LƯU TRỮ ĐA THIẾT BỊ (REST API + SQLITE) & DỰ PHÒNG OFFLINE
 * =========================================================================
 */
(function () {
  "use strict";

  const DRAFT_KEY = "xmas_tree_draft_v4";
  const TOKENS_KEY = "xmas_tree_tokens_v4";
  const OWNED_TREES_KEY = "xmas_owned_trees_v3";
  const SAFE_URL_LIMIT = 14000;

  let serverAvailableCache = null;

  function generateTreeId() {
    return `tree_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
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
  // GIAO TIẾP API MÁY CHỦ (/api/trees, /api/media, /api/server-info)
  // =========================================================================
  function isHttpOrigin() {
    return window.location.protocol === "http:" || window.location.protocol === "https:";
  }

  async function fetchServerInfo() {
    if (!isHttpOrigin()) return null;
    try {
      const res = await fetch("/api/server-info", { cache: "no-store" });
      if (!res.ok) return null;
      const data = await res.json();
      serverAvailableCache = Boolean(data?.ok);
      return data;
    } catch (_) {
      serverAvailableCache = false;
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

  async function createServerTree(tree) {
    if (!isHttpOrigin()) return null;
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

  async function syncServerTree(tree) {
    if (!isHttpOrigin() || !tree || tree.treeId === "tree_demo_default") return null;

    const token = getOwnerToken(tree.treeId);
    const authToken = window.AuthManager?.getToken?.() || "";
    if (!token && !authToken) {
      return null;
    }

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

  async function fetchMyTrees() {
    if (!isHttpOrigin() || !window.AuthManager?.isLoggedIn?.()) return [];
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

  async function fetchTreeById(treeId) {
    if (!isHttpOrigin() || !treeId) return null;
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

  async function deleteServerTree(treeId, confirmName) {
    if (!isHttpOrigin() || !treeId) return { error: "Không kết nối được máy chủ." };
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

  async function uploadMediaFile(file, kind = "image") {
    // 1. Ưu tiên upload trực tiếp lên máy chủ (/api/media) để mọi thiết bị đều truy cập được
    if (isHttpOrigin()) {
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

    // 2. Dự phòng offline nếu chạy file://
    if (kind === "image") {
      return compressImageFile(file);
    }
    return readFileAsDataUrl(file);
  }

  // =========================================================================
  // MÃ HÓA URL DỰ PHÒNG (KHI KHÔNG CÓ BACKEND)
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

    // 1. Đồng bộ lên server để tạo đường link ngắn dùng được trên mọi thiết bị
    const synced = await syncServerTree(cleanTree);
    const effectiveTree = synced || cleanTree;
    const token = getOwnerToken(effectiveTree.treeId);

    if (token && isHttpOrigin() && (synced || serverAvailableCache)) {
      const shareUrl = new URL(window.location.href);
      shareUrl.hash = "";
      shareUrl.search = "";
      shareUrl.searchParams.set("t", effectiveTree.treeId);

      const ownerEditUrl = new URL(shareUrl.toString());
      ownerEditUrl.searchParams.set("edit", token);

      let lanUrl = "";
      const info = await fetchServerInfo();
      if (
        info?.lanIp &&
        (window.location.hostname === "127.0.0.1" || window.location.hostname === "localhost")
      ) {
        const lanObj = new URL(shareUrl.toString());
        lanObj.hostname = info.lanIp;
        lanUrl = lanObj.toString();
      }

      return {
        url: shareUrl.toString(),
        lanUrl,
        ownerEditUrl: ownerEditUrl.toString(),
        syncedTree: effectiveTree,
        mode: "server",
        warning: ""
      };
    }

    // 2. Dự phòng khi mở dạng file tĩnh thuần (không có backend)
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
          ? "Chưa kết nối được máy chủ lưu trữ nên đường link tĩnh hiện rất dài do chứa file đính kèm. Hãy chạy qua server.py để có link ngắn truy cập đa thiết bị nhé!"
          : ""
    };
  }

  async function loadTreeFromUrl() {
    const searchParams = new URLSearchParams(window.location.search);
    const rawHash = (window.location.hash || "").replace(/^#/, "");
    const hashParams = new URLSearchParams(rawHash);

    // 1. Tải cây thông từ server qua ?t=<id>
    const serverTreeId = searchParams.get("t");
    const editTokenFromUrl = searchParams.get("edit");
    if (serverTreeId && isHttpOrigin()) {
      if (editTokenFromUrl) {
        saveOwnerToken(serverTreeId, editTokenFromUrl);
        markTreeAsOwned(serverTreeId);
        // Xóa tham số edit khỏi thanh địa chỉ để người dùng không lỡ copy nhầm link có quyền sửa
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

  function compressImageFile(file, maxWidth = 720, quality = 0.78) {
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
