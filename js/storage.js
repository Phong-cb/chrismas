/**
 * =========================================================================
 * LƯU TRỮ, MÃ HÓA CÂY THÔNG VÀO URL (HASH/DEFLATE) & LOCALSTORAGE DRAFT
 * =========================================================================
 */
(function () {
  "use strict";

  const DRAFT_KEY = "xmas_tree_draft_v2";
  const LOCAL_TREES_KEY = "xmas_local_trees_v2";
  const SAFE_URL_LIMIT = 14000;

  function getDefaultTree() {
    return {
      owner: "Ngôi Nhà Mùa Đông",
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
          image: "",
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
          image: "",
          video: "",
          audio: ""
        },
        {
          id: "gift_phong",
          recipient: "Phong",
          color: "gold",
          title: "Hộp quà may mắn dành cho Phong",
          message:
            "Một năm bận rộn sắp khép lại rồi. Hãy tự thưởng cho mình một buổi tối thật thư giãn, một tách cacao nóng và thật nhiều niềm vui bất ngờ nhé!",
          image: "",
          video: "",
          audio: ""
        }
      ]
    };
  }

  function sanitizeTree(raw) {
    const base = getDefaultTree();
    if (!raw || typeof raw !== "object") return base;

    const gifts = Array.isArray(raw.gifts)
      ? raw.gifts
          .filter((g) => g && typeof g === "object" && (g.recipient || g.title || g.message))
          .map((g, idx) => ({
            id: String(g.id || `gift_${Date.now()}_${idx}`),
            recipient: String(g.recipient || "Bạn thân mến").slice(0, 60),
            color: ["crimson", "emerald", "gold", "royal", "berry"].includes(g.color) ? g.color : "crimson",
            title: String(g.title || "Lời chúc Giáng sinh").slice(0, 120),
            message: String(g.message || "").slice(0, 1500),
            image: String(g.image || ""),
            video: String(g.video || ""),
            audio: String(g.audio || "")
          }))
      : base.gifts;

    return {
      owner: String(raw.owner || base.owner).slice(0, 60),
      greeting: String(raw.greeting || base.greeting).slice(0, 180),
      bgMusic: String(raw.bgMusic || ""),
      gifts
    };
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

  // Đóng gói cây thông thành URL chia sẻ (kèm kiểm tra giới hạn file đính kèm)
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
        (g) => g.image.startsWith("data:") || g.video.startsWith("data:") || g.audio.startsWith("data:")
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

    // Nếu file đính kèm từ máy làm URL vượt ngưỡng an toàn: lưu cục bộ để test cùng trình duyệt + cảnh báo rõ
    const localId = `loc_${Date.now().toString(36)}`;
    saveLocalTreeById(localId, cleanTree);

    // Tạo thêm bản gọn loại bỏ data: URI lớn hoặc cảnh báo người dùng
    baseUrl.hash = `local=${localId}`;
    return {
      url: baseUrl.toString(),
      isLocalOnly: true,
      warning:
        "File ảnh/video/âm thanh bạn chọn từ máy quá lớn so với giới hạn độ dài URL (trình duyệt hoặc ứng dụng nhắn tin có thể cắt mất link). Link hiện tại đã lưu cục bộ để bạn test trên chính trình duyệt này; khi gửi cho bạn bè ở máy khác, hãy dùng link URL ngoài (ảnh/YouTube/MP3) hoặc file nhẹ hơn nhé!"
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
      } catch (_) {
        // Bỏ qua nếu link hỏng
      }
    }

    if (dVal) {
      try {
        const bytes = base64UrlToBytes(dVal);
        const text = new TextDecoder().decode(bytes);
        return { tree: sanitizeTree(JSON.parse(text)), source: "url" };
      } catch (_) {
        // Bỏ qua nếu link hỏng
      }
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
    } catch (_) {
      // Nếu vượt dung lượng localStorage, bỏ qua nhẹ nhàng
    }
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

  // Nén nhẹ ảnh upload từ máy bằng Canvas để giữ dung lượng nhỏ gọn
  function compressImageFile(file, maxWidth = 720, quality = 0.72) {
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
    getDefaultTree,
    sanitizeTree,
    buildShareUrl,
    loadTreeFromUrl,
    saveDraft,
    loadDraft,
    compressImageFile,
    readFileAsDataUrl
  };
})();
