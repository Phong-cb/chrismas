/**
 * =========================================================================
 * LƯU TRỮ, QUYỀN CHỦ CÂY THÔNG, MÃ HÓA URL & BẢN NHÁP LOCALSTORAGE
 * =========================================================================
 */
(function () {
  "use strict";

  const DRAFT_KEY = "xmas_tree_draft_v3";
  const OWNED_TREES_KEY = "xmas_owned_trees_v3";
  const LOCAL_TREES_KEY = "xmas_local_trees_v3";
  const SAFE_URL_LIMIT = 14000;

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
          color: "crimson",
          title: "Chúc Minh một mùa Giáng sinh rực rỡ!",
          message:
            "Cảm ơn Minh đã luôn đồng hành cùng mọi người suốt một năm qua. Chúc bạn một mùa lễ hội thật ấm áp, tràn ngập tiếng cười bên gia đình và sớm đạt được mọi dự định trong năm mới!",
          theme: "festive-red",
          font: "serif",
          align: "left",
          stickers: ["🎄", "⭐"],
          images: [],
          video: "",
          audio: ""
        },
        {
          id: "gift_lan",
          recipient: "Lan",
          color: "emerald",
          title: "Gửi Lan chút hơi ấm giữa đêm tuyết",
          message:
            "Chúc Lan luôn giữ được sự dịu dàng, bình yên và nguồn năng lượng tích cực như ánh đèn vàng trên cây thông này. Mong những điều tốt đẹp nhất sẽ gõ cửa nhà bạn mùa Giáng sinh này!",
          theme: "pine-gold",
          font: "sans",
          align: "left",
          stickers: ["❄️", "🕯️"],
          images: [],
          video: "",
          audio: "preset:silent"
        },
        {
          id: "gift_phong",
          recipient: "Phong",
          color: "gold",
          title: "Hộp quà may mắn dành cho Phong",
          message:
            "Một năm bận rộn sắp khép lại rồi. Hãy tự thưởng cho mình một buổi tối thật thư giãn, một tách cacao nóng và thật nhiều niềm vui bất ngờ nhé!",
          theme: "classic",
          font: "sans",
          align: "left",
          stickers: ["🎁", "✨"],
          images: [],
          video: "",
          audio: ""
        }
      ]
    };
  }

  function sanitizeGift(g, idx) {
    // Tương thích ngược nếu dữ liệu cũ dùng `images` hoặc `image`
    let photoItems = [];
    if (Array.isArray(g.photoItems)) {
      photoItems = g.photoItems
        .filter((p) => p && typeof p === "object" && String(p.src || "").trim())
        .map((p, pIdx) => ({
          src: String(p.src).trim(),
          x: Math.min(82, Math.max(0, Number(p.x ?? (6 + (pIdx * 24) % 58)))),
          y: Math.min(82, Math.max(0, Number(p.y ?? (6 + (pIdx * 16) % 52)))),
          w: Math.min(92, Math.max(18, Number(p.w ?? 38)))
        }));
    } else {
      const legacyImgs = Array.isArray(g.images)
        ? g.images.map((s) => String(s || "").trim()).filter(Boolean)
        : (g.image && String(g.image).trim() ? [String(g.image).trim()] : []);
      photoItems = legacyImgs.map((src, pIdx) => ({
        src,
        x: 6 + ((pIdx * 34) % 58),
        y: 8 + Math.floor(pIdx / 2) * 38,
        w: 38
      }));
    }

    const stickers = Array.isArray(g.stickers)
      ? g.stickers.map((s) => String(s)).slice(0, 10)
      : [];

    return {
      id: String(g.id || `gift_${Date.now()}_${idx}`),
      recipient: String(g.recipient || "Bạn thân mến").slice(0, 60),
      senderName: String(g.senderName || "").slice(0, 60),
      hideSender: Boolean(g.hideSender),
      color: ["crimson", "emerald", "gold", "royal", "berry"].includes(g.color) ? g.color : "crimson",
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

  // Quản lý danh sách treeId thuộc quyền sở hữu của người dùng hiện tại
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
    } catch (_) {
      // Bỏ qua nếu private mode chặn storage
    }
  }

  function isTreeOwned(treeId) {
    if (!treeId || treeId === "tree_demo_default") return false;
    return getOwnedTreeIds().includes(treeId);
  }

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

    const baseUrl = new URL(window.location.href);
    baseUrl.search = "";
    baseUrl.hash = `${paramKey}=${encoded}`;
    const fullUrl = baseUrl.toString();

    const hasLocalBinary =
      cleanTree.bgMusic.startsWith("data:") ||
      cleanTree.gifts.some(
        (g) =>
          g.photoItems.some((p) => p.src.startsWith("data:")) ||
          g.video.startsWith("data:") ||
          g.audio.startsWith("data:")
      );

    if (fullUrl.length <= SAFE_URL_LIMIT) {
      return {
        url: fullUrl,
        isLocalOnly: false,
        warning: hasLocalBinary
          ? "Mẹo: Bạn đang dùng file tải từ máy kích thước nhỏ nên link vẫn chia sẻ được, nhưng link sẽ khá dài. Để link gọn hơn, bạn có thể thay bằng URL ảnh/video/nhạc."
          : ""
      };
    }

    const localId = `loc_${Date.now().toString(36)}`;
    saveLocalTreeById(localId, cleanTree);

    baseUrl.hash = `local=${localId}`;
    return {
      url: baseUrl.toString(),
      isLocalOnly: true,
      warning:
        "File ảnh/video/âm thanh bạn chọn từ máy quá lớn so với giới hạn độ dài URL. Link hiện tại đã lưu cục bộ để test trên chính trình duyệt này; khi gửi cho bạn bè ở máy khác, hãy dùng link URL ngoài (ảnh/YouTube/MP3) hoặc ít ảnh nhẹ hơn nhé!"
    };
  }

  async function loadTreeFromUrl() {
    const rawHash = (window.location.hash || "").replace(/^#/, "");
    const searchParams = new URLSearchParams(window.location.search);

    const hashParams = new URLSearchParams(rawHash);
    const zVal = hashParams.get("z") || searchParams.get("z");
    const dVal = hashParams.get("d") || searchParams.get("d");
    const localId = hashParams.get("local") || searchParams.get("local");

    if (zVal) {
      try {
        const compressed = base64UrlToBytes(zVal);
        const inflated = await inflateBytes(compressed);
        if (inflated) {
          const text = new TextDecoder().decode(inflated);
          return { tree: sanitizeTree(JSON.parse(text)), source: "url" };
        }
      } catch (_) {}
    }

    if (dVal) {
      try {
        const bytes = base64UrlToBytes(dVal);
        const text = new TextDecoder().decode(bytes);
        return { tree: sanitizeTree(JSON.parse(text)), source: "url" };
      } catch (_) {}
    }

    if (localId) {
      const localTree = loadLocalTreeById(localId);
      if (localTree) {
        return { tree: sanitizeTree(localTree), source: "local-link" };
      }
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

  function saveLocalTreeById(id, tree) {
    try {
      const raw = window.localStorage.getItem(LOCAL_TREES_KEY);
      const map = raw ? JSON.parse(raw) : {};
      map[id] = tree;
      window.localStorage.setItem(LOCAL_TREES_KEY, JSON.stringify(map));
    } catch (_) {}
  }

  function loadLocalTreeById(id) {
    try {
      const raw = window.localStorage.getItem(LOCAL_TREES_KEY);
      if (!raw) return null;
      const map = JSON.parse(raw);
      return map[id] || null;
    } catch (_) {
      return null;
    }
  }

  function compressImageFile(file, maxWidth = 640, quality = 0.7) {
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
    buildShareUrl,
    loadTreeFromUrl,
    saveDraft,
    loadDraft,
    compressImageFile,
    readFileAsDataUrl
  };
})();
