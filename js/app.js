/**
 * =========================================================================
 * CÂY THÔNG GIÁNG SINH & HỘP QUÀ TƯƠNG TÁC — LOGIC ỨNG DỤNG CHÍNH
 * =========================================================================
 */
(function () {
  "use strict";

  const INSPIRATION_WISHES = [
    { cat: "friend", text: "Chúc bạn một mùa Giáng sinh thật bình yên, ấm áp bên gia đình và những người thương yêu. Mong năm mới mang đến cho bạn thật nhiều sức khỏe và niềm vui!" },
    { cat: "friend", text: "Cảm ơn bạn vì đã luôn đồng hành, lắng nghe và làm cho năm vừa qua trở nên thật đáng nhớ. Chúc mọi ước mơ ấp ủ của bạn sẽ sớm thành hiện thực!" },
    { cat: "friend", text: "Giữa đêm đông se lạnh, mong ánh đèn ấm của cây thông này sẽ gửi đến bạn thật nhiều năng lượng tích cực và những điều bất ngờ dịu dàng nhất." },
    { cat: "friend", text: "Chúc hội bạn thân của chúng ta Giáng sinh năm nào cũng còn ngồi lại cười nói rôm rả bên nhau, dù bận rộn đến đâu vẫn không quên hẹn nhau đi uống trà nóng." },
    { cat: "love", text: "Giáng sinh này không cần điều ước nào quá lớn lao, chỉ mong mỗi mùa đông đi qua đều có chúng ta nắm tay nhau thật chặt và bình an bên cạnh." },
    { cat: "love", text: "Cảm ơn người đã mang lại cho mình cảm giác ấm áp hơn cả lò sưởi mùa đông. Chúc em/anh một đêm Giáng sinh thật ngọt ngào và ngập tràn hạnh phúc!" },
    { cat: "love", text: "Gửi người thương: dù ngoài kia tuyết rơi hay gió lạnh thế nào, chỉ cần nhớ luôn có một người ở đây sẵn sàng lắng nghe và ôm bạn thật chặt nhé." },
    { cat: "love", text: "Mùa Noel đầu tiên hay thứ bao nhiêu đi nữa, mong từng khoảnh khắc chúng ta cùng nhau đón năm mới đều rực rỡ như ánh sao trên đỉnh cây thông." },
    { cat: "family", text: "Chúc bố mẹ và cả gia đình mình một mùa Giáng sinh thật nhiều sức khỏe, bình an, lúc nào căn nhà cũng rộn rã tiếng cười và bữa cơm sum vầy ấm cúng." },
    { cat: "family", text: "Cảm ơn gia đình vì luôn là bến đỗ dịu dàng nhất sau những ngày mệt mỏi. Chúc mọi người đón một Giáng sinh an lành và năm mới vạn sự như ý!" },
    { cat: "family", text: "Dù ở xa hay đang ở gần, trái tim con vẫn luôn hướng về nhà trong đêm Giáng sinh này. Mong ông bà, bố mẹ luôn khỏe mạnh và vui vẻ mỗi ngày." },
    { cat: "family", text: "Chúc nhà mình mùa lễ hội thật trọn vẹn yêu thương, mọi lo toan năm cũ nhẹ nhàng khép lại để đón thật nhiều may mắn đang chờ phía trước." },
    { cat: "cute", text: "Chúc bạn có một buổi tối Giáng sinh thật chill bên tách cacao nóng, nghe bản nhạc mình thích, ăn thật ngon mà không lo tăng cân nhé!" },
    { cat: "cute", text: "Ông già Noel báo tin là năm nay bạn đã rất cố gắng rồi, nên phần thưởng của bạn là một mùa lễ hội ngủ ngon, ví dày và nụ cười luôn nở trên môi!" },
    { cat: "cute", text: "Chúc bạn Giáng sinh không chỉ có quà dưới gốc cây, mà còn nhận được thật nhiều tin nhắn dễ thương, deadline tự biến mất và niềm vui tự tìm đến." },
    { cat: "cute", text: "Ting ting! Món quà mang tên 'May mắn & Bình yên' vừa được giao tới trước cửa nhà bạn rồi đấy. Mở lòng ra nhận ngay thôi nào!" }
  ];

  const ORNAMENT_CHARMS = [
    { icon: "⛄", name: "Người tuyết" },
    { icon: "🔴", name: "Quả châu đỏ" },
    { icon: "🔵", name: "Quả châu xanh" },
    { icon: "🔔", name: "Chuông nơ đỏ" },
    { icon: "🍬", name: "Kẹo gậy" },
    { icon: "❄️", name: "Bông tuyết" },
    { icon: "🍪", name: "Bánh quy gừng" },
    { icon: "🦌", name: "Tuần lộc" },
    { icon: "🧦", name: "Tất Giáng sinh" },
    { icon: "🎅", name: "Ông già Noel" },
    { icon: "🕯️", name: "Ánh nến ấm" },
    { icon: "⭐", name: "Ngôi sao vàng" }
  ];

  const GIFT_STYLES = [
    { id: "crimson", name: "Đỏ Nhung" },
    { id: "emerald", name: "Xanh Thông" },
    { id: "gold", name: "Vàng Nến" },
    { id: "royal", name: "Xanh Đêm" },
    { id: "berry", name: "Hồng Mận" },
    { id: "candy-stripe", name: "Sọc Kẹo" },
    { id: "snow-mint", name: "Tuyết Băng" },
    { id: "velvet-plum", name: "Tím Mận" },
    { id: "ginger-craft", name: "Kraft Ấm" },
    { id: "midnight-star", name: "Sao Đêm" }
  ];

  let activeTree = null;
  let serverVerifiedOwner = null; // null = kiểm tra localStorage, true/false = phản hồi từ API server
  let openedGiftIds = new Set();
  let pendingTreeCreation = null;

  // Trạng thái sân khấu mở quà hiện tại
  let currentGift = null;
  let currentSourceBtn = null;
  let toastTimer = null;
  let openLetterTimer = null;

  // Trạng thái trình soạn thảo 3 bước
  let currentComposerStep = 1;
  let editingGiftId = null;
  let draftPhotoItems = []; // [{ kind: "image"|"decor", src?, icon?, x, y, w }]
  let selectedPhotoIndex = -1;
  let draftCharm = "⛄";
  let draftStickers = ["🎄", "✨"];
  let draftVideo = "";
  let draftAudio = "";
  let inspirationIndex = 0;
  let activeInspCat = "all";
  let createTreeMode = "new";

  // =========================================================================
  // 1. TIỆN ÍCH CHUNG & BẦU TRỜI SAO
  // =========================================================================
  function showToast(message, durationMs = 3400) {
    const toast = document.getElementById("toastBanner");
    if (!toast) return;
    toast.textContent = message;
    toast.classList.remove("hidden");
    if (toastTimer) window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      toast.classList.add("hidden");
    }, durationMs);
  }
  window.showAppToast = showToast;

  function initStars() {
    const container = document.getElementById("twinklingStars");
    if (!container) return;
    const count = window.innerWidth < 600 ? 32 : 58;
    const frag = document.createDocumentFragment();
    for (let i = 0; i < count; i++) {
      const star = document.createElement("span");
      star.className = "sky-star";
      const size = 1.4 + (i % 3) * 0.9;
      star.style.width = `${size}px`;
      star.style.height = `${size}px`;
      star.style.left = `${(i * 37 + 13) % 97}%`;
      star.style.top = `${(i * 53 + 7) % 89}%`;
      star.style.animationDelay = `${((i * 0.41) % 3.4).toFixed(2)}s`;
      frag.appendChild(star);
    }
    container.appendChild(frag);
  }

  function getEmbedVideoUrl(url) {
    const clean = (url || "").trim();
    if (!clean) return null;
    const ytMatch = clean.match(
      /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/
    );
    if (ytMatch) return `https://www.youtube.com/embed/${ytMatch[1]}?rel=0`;
    const vimeoMatch = clean.match(/vimeo\.com\/(?:video\/)?(\d+)/);
    if (vimeoMatch) return `https://player.vimeo.com/video/${vimeoMatch[1]}`;
    return null;
  }

  function isCurrentUserTreeOwner() {
    if (!activeTree) return false;
    if (new URLSearchParams(window.location.search).get("guest") === "1") {
      return false;
    }
    if (serverVerifiedOwner !== null) {
      return serverVerifiedOwner;
    }
    return window.TreeStorage.isTreeOwned(activeTree.treeId);
  }

  async function persistAndSyncActiveTree() {
    if (!activeTree) return;
    window.TreeStorage.saveDraft(activeTree);
    const synced = await window.TreeStorage.syncServerTree(activeTree);
    if (synced) {
      activeTree = synced;
      serverVerifiedOwner = true;
      window.TreeStorage.saveDraft(activeTree);
      try {
        const u = new URL(window.location.href);
        u.hash = "";
        u.searchParams.set("t", activeTree.treeId);
        window.history.replaceState({}, "", u.toString());
      } catch (_) {}
    }
  }

  // =========================================================================
  // 2. RENDER CÂY THÔNG, QUYỀN CHỦ CÂY & CÁC HỘP QUÀ DƯỚI GỐC CÂY
  // =========================================================================
  function renderActiveTree() {
    if (!activeTree) return;

    const ownerEl = document.getElementById("ownerNameDisplay");
    const greetingEl = document.getElementById("treeGreetingDisplay");
    const hintEl = document.getElementById("giftCountHint");
    const ownerActionsBar = document.getElementById("ownerActionsBar");
    const container = document.getElementById("giftsContainer");

    const isOwner = isCurrentUserTreeOwner();

    if (ownerEl) ownerEl.textContent = activeTree.owner;
    if (greetingEl) greetingEl.textContent = activeTree.greeting;
    ownerActionsBar?.classList.toggle("hidden", !isOwner);

    if (hintEl) {
      if (activeTree.gifts.length > 0) {
        hintEl.textContent = `Hiện có ${activeTree.gifts.length} hộp quà dưới gốc cây — hãy chạm vào hộp quà mang tên bạn!`;
      } else if (isOwner) {
        hintEl.textContent = "Cây thông của bạn vừa được tạo! Hãy bấm '🎁 Tạo hộp quà' để thêm món quà đầu tiên.";
      } else {
        hintEl.textContent = "Cây thông này hiện chưa có hộp quà nào.";
      }
    }

    window.HolidayAudio?.setCustomBgTrack(activeTree.bgMusic || "");

    if (!container) return;
    container.innerHTML = "";
    const frag = document.createDocumentFragment();

    activeTree.gifts.forEach((gift) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "gift-item-btn";
      if (openedGiftIds.has(gift.id)) {
        btn.classList.add("is-opened");
      }
      btn.setAttribute("role", "listitem");
      btn.setAttribute("data-color", gift.color || "crimson");
      btn.setAttribute("data-gift-id", gift.id);
      btn.setAttribute("aria-label", `Hộp quà dành cho ${gift.recipient}`);

      const box = document.createElement("div");
      box.className = "mini-gift-box";
      box.innerHTML = '<div class="mini-lid"></div><div class="mini-body"></div>';

      const charmBadge = document.createElement("span");
      charmBadge.className = "mini-gift-charm";
      charmBadge.textContent = gift.charm || "⛄";
      box.appendChild(charmBadge);

      const tag = document.createElement("span");
      tag.className = "gift-tag-pill";
      tag.textContent = gift.recipient;

      btn.appendChild(box);
      btn.appendChild(tag);
      btn.addEventListener("click", () => startGiftFlow(gift, btn));
      frag.appendChild(btn);
    });

    container.appendChild(frag);
  }

  // =========================================================================
  // 3. CHUỖI TƯƠNG TÁC MỞ HỘP QUÀ & ĐỌC LÁ THƯ (5 BƯỚC + NỀN TRẮNG PHÓNG TO)
  // =========================================================================
  const stageOverlay = document.getElementById("giftStageOverlay");
  const centerGiftWrap = document.getElementById("centerGiftWrap");
  const stageGiftBox = document.getElementById("stageGiftBox");
  const risingLetterBtn = document.getElementById("risingLetterBtn");
  const confirmPanel = document.getElementById("confirmPanel");
  const confirmRecipientEl = document.getElementById("confirmRecipient");
  const confirmOpenBtn = document.getElementById("confirmOpenBtn");
  const confirmReturnBtn = document.getElementById("confirmReturnBtn");
  const letterPrompt = document.getElementById("letterPrompt");
  const letterDetailCard = document.getElementById("letterDetailCard");

  function stopStageMediaPlayback() {
    window.HolidayAudio?.stopLetterPreset();

    const audioEl = document.getElementById("letterAudio");
    if (audioEl) {
      audioEl.pause();
      audioEl.removeAttribute("src");
      audioEl.load();
    }
    const videoWrap = document.getElementById("letterVideoWrap");
    if (videoWrap) {
      videoWrap.querySelectorAll("video").forEach((v) => v.pause());
      videoWrap.innerHTML = "";
    }
  }

  function resetStageVisuals() {
    if (openLetterTimer) {
      window.clearTimeout(openLetterTimer);
      openLetterTimer = null;
    }
    stopStageMediaPlayback();
    stageOverlay?.classList.remove("is-returning");
    centerGiftWrap?.classList.remove("is-zooming-in", "is-flying-back", "is-receded");
    stageGiftBox?.classList.remove("is-open");
    risingLetterBtn?.classList.add("hidden");
    risingLetterBtn?.classList.remove("is-opening");
    confirmPanel?.classList.remove("hidden");
    letterPrompt?.classList.add("hidden");
    letterDetailCard?.classList.add("hidden");
  }

  function startGiftFlow(gift, sourceBtn) {
    if (!gift || !stageOverlay) return;
    currentGift = gift;
    currentSourceBtn = sourceBtn || null;

    resetStageVisuals();

    if (currentSourceBtn) {
      currentSourceBtn.classList.add("is-flying-source");
    }

    stageGiftBox?.setAttribute("data-color", gift.color || "crimson");
    const stageCharmEl = document.getElementById("stageGiftCharm");
    if (stageCharmEl) stageCharmEl.textContent = gift.charm || "⛄";
    if (confirmRecipientEl) {
      confirmRecipientEl.textContent = gift.recipient;
    }

    stageOverlay.classList.remove("hidden");
    void centerGiftWrap?.offsetWidth;
    centerGiftWrap?.classList.add("is-zooming-in");

    window.HolidayAudio?.playWhoosh(true);
    confirmOpenBtn?.focus();
  }

  function handleReturnGift() {
    if (!currentGift || !stageOverlay) return;
    const recipientName = currentGift.recipient;

    window.HolidayAudio?.playReturnChime();
    window.HolidayAudio?.playWhoosh(false);

    centerGiftWrap?.classList.remove("is-zooming-in");
    centerGiftWrap?.classList.add("is-flying-back");
    stageOverlay.classList.add("is-returning");

    showToast(`Hộp quà này dành cho ${recipientName} nhé! 🎁`);

    window.setTimeout(() => {
      stageOverlay.classList.add("hidden");
      if (currentSourceBtn) {
        currentSourceBtn.classList.remove("is-flying-source");
      }
      resetStageVisuals();
      currentGift = null;
      currentSourceBtn = null;
    }, 460);
  }

  function handleConfirmOpenGift() {
    if (!currentGift) return;
    window.HolidayAudio?.playPopOpen();

    confirmPanel?.classList.add("hidden");
    stageGiftBox?.classList.add("is-open");
    risingLetterBtn?.classList.remove("hidden");
    letterPrompt?.classList.remove("hidden");
    risingLetterBtn?.focus();
  }

  function handleOpenLetter() {
    if (!currentGift || !letterDetailCard) return;
    if (risingLetterBtn?.classList.contains("is-opening")) return;

    window.HolidayAudio?.playPaperOpen();

    openedGiftIds.add(currentGift.id);
    currentSourceBtn?.classList.add("is-opened");

    risingLetterBtn?.classList.add("is-opening");
    letterPrompt?.classList.add("hidden");

    letterDetailCard.setAttribute("data-theme", currentGift.theme || "classic");
    letterDetailCard.setAttribute("data-font", currentGift.font || "sans");
    letterDetailCard.setAttribute("data-align", currentGift.align || "left");

    const stickersBar = document.getElementById("letterStickersTop");
    if (stickersBar) {
      stickersBar.innerHTML = "";
      (currentGift.stickers || []).forEach((s) => {
        const span = document.createElement("span");
        span.textContent = s;
        stickersBar.appendChild(span);
      });
    }
    const cornerCharmEl = document.getElementById("letterCornerCharm");
    if (cornerCharmEl) cornerCharmEl.textContent = currentGift.charm || "⛄";

    document.getElementById("letterRecipientName").textContent = currentGift.recipient;
    document.getElementById("letterTitle").textContent = currentGift.title;
    document.getElementById("letterBody").textContent = currentGift.message;

    const senderDisplay = currentGift.hideSender
      ? "Một người bí mật"
      : (currentGift.senderName || activeTree?.owner || "Người tặng");
    document.getElementById("letterFromName").textContent = senderDisplay;

    renderLetterMedia(currentGift);

    openLetterTimer = window.setTimeout(() => {
      openLetterTimer = null;
      centerGiftWrap?.classList.add("is-receded");
      letterDetailCard.classList.remove("hidden");
      document.getElementById("closeLetterBtn")?.focus();

      if (currentGift?.audio?.startsWith("preset:")) {
        const started = window.HolidayAudio?.startLetterPreset(currentGift.audio);
        const togglePresetBtn = document.getElementById("toggleLetterPresetAudioBtn");
        if (togglePresetBtn) {
          togglePresetBtn.textContent = started ? "⏸ Tạm dừng giai điệu" : "▶ Nghe giai điệu thư";
        }
      }
    }, 360);
  }

  function renderLetterMedia(gift) {
    const mediaStack = document.getElementById("letterMediaStack");
    const freePhotosEl = document.getElementById("letterFreePhotos");
    const videoWrap = document.getElementById("letterVideoWrap");
    const audioWrap = document.getElementById("letterAudioWrap");
    const audioTitle = document.getElementById("letterAudioTitle");
    const togglePresetBtn = document.getElementById("toggleLetterPresetAudioBtn");
    const audioEl = document.getElementById("letterAudio");

    let hasExtraMedia = false;

    // 1) Ảnh tự do vị trí & kích thước nằm ngay trong tờ giấy trắng
    if (freePhotosEl) {
      freePhotosEl.innerHTML = "";
      const items = Array.isArray(gift.photoItems) ? gift.photoItems : [];
      if (items.length > 0) {
        freePhotosEl.classList.remove("hidden");

        const syncOpenedPhotosLayout = () => {
          const w = Math.max(240, freePhotosEl.clientWidth || 580);
          let maxBottom = 210;
          freePhotosEl.querySelectorAll(".letter-free-photo-view").forEach((box, idx) => {
            const p = items[idx];
            if (!p) return;
            box.style.top = `${Math.round((p.y / 100) * w)}px`;
            if (p.kind === "decor") {
              const glyph = box.querySelector(".letter-free-decor-glyph");
              if (glyph) glyph.style.fontSize = `${Math.max(28, Math.round((p.w / 100) * w * 0.72))}px`;
            }
            const bottom = box.offsetTop + box.offsetHeight + 16;
            if (bottom > maxBottom) maxBottom = bottom;
          });
          freePhotosEl.style.height = `${Math.ceil(maxBottom)}px`;
        };

        items.forEach((p) => {
          const box = document.createElement("figure");
          box.className = "letter-free-photo-view";
          if (p.kind === "decor") box.classList.add("letter-free-decor-view");
          box.style.left = `${p.x}%`;
          box.style.width = `${p.w}%`;

          if (p.kind === "decor") {
            const glyph = document.createElement("span");
            glyph.className = "letter-free-decor-glyph";
            glyph.textContent = p.icon || "⛄";
            box.appendChild(glyph);
          } else {
            const img = document.createElement("img");
            img.alt = "Hình ảnh kỷ niệm trong lá thư Giáng sinh";
            img.loading = "lazy";
            img.onload = syncOpenedPhotosLayout;
            img.onerror = () => {
              img.remove();
              const note = document.createElement("p");
              note.className = "media-fallback-note";
              note.textContent = "Không tải được ảnh";
              box.appendChild(note);
              syncOpenedPhotosLayout();
            };
            img.src = p.src;
            box.appendChild(img);
          }
          freePhotosEl.appendChild(box);
        });

        window.requestAnimationFrame(syncOpenedPhotosLayout);
      } else {
        freePhotosEl.classList.add("hidden");
        freePhotosEl.style.height = "";
      }
    }

    // 2) Video
    if (videoWrap) {
      videoWrap.innerHTML = "";
      if (gift.video && gift.video.trim()) {
        hasExtraMedia = true;
        videoWrap.classList.remove("hidden");
        const videoSrc = gift.video.trim();
        const embedUrl = getEmbedVideoUrl(videoSrc);

        if (embedUrl) {
          const iframe = document.createElement("iframe");
          iframe.className = "video-embed-frame";
          iframe.src = embedUrl;
          iframe.title = "Video đính kèm trong lá thư";
          iframe.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture";
          iframe.allowFullscreen = true;
          videoWrap.appendChild(iframe);
        } else {
          const video = document.createElement("video");
          video.controls = true;
          video.playsInline = true;
          video.preload = "metadata";
          video.src = videoSrc;
          video.onerror = () => {
            video.remove();
            const note = document.createElement("p");
            note.className = "media-fallback-note";
            note.textContent = "Không phát được video đính kèm từ liên kết này.";
            videoWrap.appendChild(note);
          };
          videoWrap.appendChild(video);
        }
      } else {
        videoWrap.classList.add("hidden");
      }
    }

    // 3) Nhạc riêng cho lá thư
    if (gift.audio && gift.audio.trim() && audioWrap) {
      hasExtraMedia = true;
      audioWrap.classList.remove("hidden");
      audioWrap.querySelector(".media-fallback-note")?.remove();

      const audioVal = gift.audio.trim();
      if (audioVal.startsWith("preset:")) {
        const names = {
          "preset:jingle": "Jingle Bells (Hộp nhạc)",
          "preset:silent": "Silent Night (Dịu êm)",
          "preset:wish": "We Wish You a Merry Christmas"
        };
        if (audioTitle) audioTitle.textContent = `🎵 Nhạc riêng: ${names[audioVal] || "Giai điệu Giáng sinh"}`;
        audioEl?.classList.add("hidden");
        audioEl?.removeAttribute("src");
        togglePresetBtn?.classList.remove("hidden");
      } else {
        if (audioTitle) audioTitle.textContent = "🎧 Nhạc / lời nhắn thoại riêng cho lá thư";
        togglePresetBtn?.classList.add("hidden");
        if (audioEl) {
          audioEl.classList.remove("hidden");
          audioEl.onerror = () => {
            audioEl.classList.add("hidden");
            if (!audioWrap.querySelector(".media-fallback-note")) {
              const note = document.createElement("p");
              note.className = "media-fallback-note";
              note.textContent = "Không tải được đoạn âm thanh đính kèm.";
              audioWrap.appendChild(note);
            }
          };
          audioEl.src = audioVal;
        }
      }
    } else {
      audioWrap?.classList.add("hidden");
      togglePresetBtn?.classList.add("hidden");
      audioEl?.removeAttribute("src");
    }

    mediaStack?.classList.toggle("hidden", !hasExtraMedia);
  }

  function closeLetterAndReturn() {
    window.HolidayAudio?.playWhoosh(false);
    stageOverlay?.classList.add("hidden");
    if (currentSourceBtn) {
      currentSourceBtn.classList.remove("is-flying-source");
    }
    resetStageVisuals();
    currentGift = null;
    currentSourceBtn = null;
  }

  function initGiftStageEvents() {
    confirmReturnBtn?.addEventListener("click", handleReturnGift);
    confirmOpenBtn?.addEventListener("click", handleConfirmOpenGift);
    risingLetterBtn?.addEventListener("click", handleOpenLetter);
    document.getElementById("closeLetterBtn")?.addEventListener("click", closeLetterAndReturn);

    document.getElementById("toggleLetterPresetAudioBtn")?.addEventListener("click", (e) => {
      const btn = e.currentTarget;
      if (window.HolidayAudio?.isLetterPresetPlaying()) {
        window.HolidayAudio.stopLetterPreset();
        btn.textContent = "▶ Nghe giai điệu thư";
      } else if (currentGift?.audio?.startsWith("preset:")) {
        window.HolidayAudio?.startLetterPreset(currentGift.audio);
        btn.textContent = "⏸ Tạm dừng giai điệu";
      }
    });

    document.addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;
      if (stageOverlay && !stageOverlay.classList.contains("hidden")) {
        if (!confirmPanel?.classList.contains("hidden")) {
          handleReturnGift();
        } else {
          closeLetterAndReturn();
        }
      }
    });
  }

  // =========================================================================
  // 4. MODAL "TẠO CÂY THÔNG CỦA TÔI" (NHẬP TÊN CÂY THÔNG & LỜI NHẮN CHUNG)
  // =========================================================================
  function initCreateTreeModal() {
    const modal = document.getElementById("createTreeModal");
    const modalTitle = document.getElementById("createTreeModalTitle");
    const confirmBtn = document.getElementById("confirmCreateTreeBtn");
    const form = document.getElementById("createTreeForm");
    const nameInput = document.getElementById("createTreeName");
    const greetingInput = document.getElementById("createTreeGreeting");
    const musicInput = document.getElementById("createTreeMusicUrl");
    const musicFileInput = document.getElementById("createTreeMusicFile");
    const musicStatus = document.getElementById("createTreeMusicStatus");
    let draftTreeBgMusic = "";

    function openCreateModal(mode) {
      createTreeMode = mode;
      if (mode === "edit" && activeTree) {
        if (modalTitle) modalTitle.textContent = "Chỉnh Sửa Tên & Lời Nhắn";
        if (confirmBtn) confirmBtn.textContent = "💾 Lưu thay đổi";
        nameInput.value = activeTree.owner || "";
        greetingInput.value = activeTree.greeting || "";
        draftTreeBgMusic = activeTree.bgMusic || "";
        if (draftTreeBgMusic.startsWith("data:")) {
          musicInput.value = "";
          if (musicStatus) musicStatus.textContent = "Đang dùng file nhạc nền tải lên từ máy.";
        } else {
          musicInput.value = draftTreeBgMusic;
          if (musicStatus) musicStatus.textContent = draftTreeBgMusic ? "Đang dùng link nhạc nền riêng." : "";
        }
      } else {
        if (modalTitle) modalTitle.textContent = "Tạo Cây Thông Của Tôi";
        if (confirmBtn) confirmBtn.textContent = "🎄 Xác nhận tạo cây thông";
        nameInput.value = "";
        greetingInput.value = "";
        musicInput.value = "";
        draftTreeBgMusic = "";
        if (musicStatus) musicStatus.textContent = "";
      }
      if (musicFileInput) musicFileInput.value = "";
      modal?.classList.remove("hidden");
      nameInput?.focus();
    }

    musicInput?.addEventListener("input", () => {
      draftTreeBgMusic = musicInput.value.trim();
      if (musicStatus) {
        musicStatus.textContent = draftTreeBgMusic ? "Đang dùng link nhạc nền riêng." : "";
      }
    });

    musicFileInput?.addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      if (musicStatus) musicStatus.textContent = "Đang tải file nhạc lên máy chủ...";
      try {
        draftTreeBgMusic = await window.TreeStorage.uploadMediaFile(file, "audio");
        musicInput.value = "";
        if (musicStatus) {
          musicStatus.textContent = `Đã tải lên file nhạc "${file.name}" (${Math.round(file.size / 1024)} KB).`;
        }
      } catch (err) {
        if (musicStatus) musicStatus.textContent = err?.message || "Không thể tải file nhạc này.";
      }
    });

    const closeModal = () => modal?.classList.add("hidden");

    document.getElementById("openCreateTreeBtn")?.addEventListener("click", () => openCreateModal("new"));
    document.getElementById("editTreeInfoBtn")?.addEventListener("click", () => openCreateModal("edit"));
    document.getElementById("closeCreateTreeBtn")?.addEventListener("click", closeModal);
    document.getElementById("cancelCreateTreeBtn")?.addEventListener("click", closeModal);
    modal?.addEventListener("click", (e) => {
      if (e.target === modal) closeModal();
    });

    async function executeTreeCreation(treeDraft) {
      confirmBtn.disabled = true;
      const newTreeDraft = {
        treeId: window.TreeStorage.generateTreeId(),
        owner: treeDraft.owner,
        greeting: treeDraft.greeting,
        bgMusic: treeDraft.bgMusic || "",
        gifts: []
      };

      const created = await window.TreeStorage.createServerTree(newTreeDraft);
      confirmBtn.disabled = false;

      if (created && created.error) {
        showToast(created.error);
        return;
      }

      if (created && created.authRequired) {
        pendingTreeCreation = treeDraft;
        closeModal();
        window.AuthManager?.openAuthModal({
          pendingTree: true,
          onSuccess: async () => {
            if (!pendingTreeCreation) return;
            const draft = pendingTreeCreation;
            pendingTreeCreation = null;
            await executeTreeCreation(draft);
          }
        });
        return;
      }

      if (created && created.tree) {
        activeTree = window.TreeStorage.sanitizeTree(created.tree);
        serverVerifiedOwner = true;
      } else {
        activeTree = newTreeDraft;
        serverVerifiedOwner = true;
        window.TreeStorage.markTreeAsOwned(activeTree.treeId);
      }

      openedGiftIds.clear();
      window.TreeStorage.saveDraft(activeTree);

      try {
        const u = new URL(window.location.href);
        u.hash = "";
        u.search = "";
        if (created?.id) {
          u.searchParams.set("t", created.id);
        }
        window.history.replaceState({}, "", u.toString());
      } catch (_) {}

      renderActiveTree();
      closeModal();
      showToast(`Đã tạo "${treeDraft.owner}"! Link của bạn đã sẵn sàng chia sẻ đa thiết bị 🎄`);
    }

    form?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const treeName = nameInput.value.trim();
      const greeting = greetingInput.value.trim();
      const bgMusic = musicInput.value.trim() || draftTreeBgMusic || "";

      if (!treeName || !greeting) {
        showToast("Vui lòng nhập đầy đủ Tên cây thông và Lời nhắn chung!");
        return;
      }

      if (createTreeMode === "edit" && activeTree) {
        activeTree.owner = treeName;
        activeTree.greeting = greeting;
        activeTree.bgMusic = bgMusic;
        await persistAndSyncActiveTree();
        renderActiveTree();
        closeModal();
        showToast("Đã cập nhật thông tin cây thông!");
        return;
      }

      // Chỉ tài khoản đã đăng nhập mới tạo được cây thông: nếu chưa đăng nhập -> giữ thông tin & bật pop-up đăng nhập
      if (!window.AuthManager?.isLoggedIn()) {
        pendingTreeCreation = { owner: treeName, greeting, bgMusic };
        closeModal();
        window.AuthManager?.openAuthModal({
          pendingTree: true,
          onSuccess: async () => {
            if (!pendingTreeCreation) return;
            const draft = pendingTreeCreation;
            pendingTreeCreation = null;
            await executeTreeCreation(draft);
          }
        });
        return;
      }

      await executeTreeCreation({ owner: treeName, greeting, bgMusic });
    });
  }

  // =========================================================================
  // 5. COMPOSER SOẠN THƯ 3 BƯỚC + KÉO THẢ VỊ TRÍ & KÍCH THƯỚC ẢNH TỰ DO
  // =========================================================================
  function initGiftDesignerModal() {
    const modal = document.getElementById("giftDesignerModal");
    const openBtn = document.getElementById("openGiftDesignerBtn");
    const closeBtn = document.getElementById("closeGiftDesignerBtn");
    const backBtn = document.getElementById("composerBackBtn");

    const step1El = document.getElementById("composerStep1");
    const step2El = document.getElementById("composerStep2");
    const step3El = document.getElementById("composerStep3");
    const stepLabelEl = document.getElementById("composerStepLabel");
    const stepBars = document.querySelectorAll("[data-step-bar]");
    const recipientHeadingEl = document.getElementById("composerRecipientHeading");

    const giftForm = document.getElementById("giftEditorForm");
    const resetGiftFormBtn = document.getElementById("resetGiftFormBtn");
    const saveGiftBtn = document.getElementById("saveGiftBtn");

    const recipientInput = document.getElementById("giftRecipient");
    const colorSelect = document.getElementById("giftColor");
    const titleInput = document.getElementById("giftTitle");
    const messageInput = document.getElementById("giftMessage");
    const senderNameInput = document.getElementById("giftSenderName");
    const hideSenderCheckbox = document.getElementById("giftHideSender");
    const charCountEl = document.getElementById("giftCharCount");
    const step1PhotoCountEl = document.getElementById("step1PhotoCount");
    const step1AudioLabelEl = document.getElementById("step1AudioLabel");

    const themeSelect = document.getElementById("letterThemeSelect");
    const fontSelect = document.getElementById("letterFontSelect");
    const alignSelect = document.getElementById("letterAlignSelect");
    const stickerButtons = document.querySelectorAll("#stickerPicker .sticker-chip");

    const step1CornerCharm = document.getElementById("step1CornerCharm");
    const previewCornerCharm = document.getElementById("previewCornerCharm");
    const charmPreviewIcon = document.getElementById("selectedCharmPreviewIcon");
    const charmPreviewName = document.getElementById("selectedCharmPreviewName");
    const ornamentCharmStrip = document.getElementById("ornamentCharmStrip");
    const giftStyleStrip = document.getElementById("giftStyleStrip");

    const inspirationDrawer = document.getElementById("inspirationDrawer");
    const inspirationList = document.getElementById("inspirationList");
    const inspirationTabs = document.querySelectorAll("#inspirationTabs .insp-tab");

    const paperStage = document.getElementById("interactivePaperStage");
    const previewStickers = document.getElementById("previewStickers");
    const previewRecipient = document.getElementById("previewRecipient");
    const previewTitle = document.getElementById("previewTitle");
    const previewMessage = document.getElementById("previewMessage");
    const previewSender = document.getElementById("previewSender");
    const freePhotosLayer = document.getElementById("freePhotosEditorLayer");

    const imgUrlInput = document.getElementById("giftImageUrlInput");
    const imgFileInput = document.getElementById("giftImageFileInput");
    const imgStatus = document.getElementById("giftImageStatus");

    const vidUrlInput = document.getElementById("giftVideoUrl");
    const vidFileInput = document.getElementById("giftVideoFile");
    const vidStatus = document.getElementById("giftVideoStatus");

    const musicPresetSelect = document.getElementById("giftMusicPreset");
    const audUrlInput = document.getElementById("giftAudioUrl");
    const audFileInput = document.getElementById("giftAudioFile");
    const audPreviewEl = document.getElementById("draftAudioPreview");
    const audStatus = document.getElementById("giftAudioStatus");

    const giftListEl = document.getElementById("builderGiftList");
    const giftCountEl = document.getElementById("builderGiftCount");
    const giftEmptyEl = document.getElementById("builderGiftEmpty");

    function goToStep(stepNum) {
      currentComposerStep = Math.min(3, Math.max(1, stepNum));
      step1El?.classList.toggle("hidden", currentComposerStep !== 1);
      step2El?.classList.toggle("hidden", currentComposerStep !== 2);
      step3El?.classList.toggle("hidden", currentComposerStep !== 3);

      if (stepLabelEl) stepLabelEl.textContent = `${currentComposerStep} / 3`;
      stepBars.forEach((bar) => {
        const idx = Number(bar.getAttribute("data-step-bar"));
        bar.classList.toggle("is-active", idx <= currentComposerStep);
      });

      if (currentComposerStep === 2) {
        updateStagePreview();
        renderOrnamentCharmStrip();
        renderGiftStyleStrip();
        renderFreePhotosEditor();
      }
    }

    function syncCharmEverywhere() {
      const found = ORNAMENT_CHARMS.find((c) => c.icon === draftCharm) || ORNAMENT_CHARMS[0];
      if (step1CornerCharm) step1CornerCharm.textContent = found.icon;
      if (previewCornerCharm) previewCornerCharm.textContent = found.icon;
      if (charmPreviewIcon) charmPreviewIcon.textContent = found.icon;
      if (charmPreviewName) charmPreviewName.textContent = found.name;
    }

    function renderOrnamentCharmStrip() {
      if (!ornamentCharmStrip) return;
      ornamentCharmStrip.innerHTML = "";
      ORNAMENT_CHARMS.forEach((charm) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "ornament-option";
        if (charm.icon === draftCharm) btn.classList.add("is-selected");
        btn.setAttribute("role", "radio");
        btn.setAttribute("aria-checked", String(charm.icon === draftCharm));
        btn.innerHTML = `<span class="ornament-opt-icon">${charm.icon}</span><span class="ornament-opt-label">${charm.name}</span>`;
        btn.addEventListener("click", () => {
          draftCharm = charm.icon;
          syncCharmEverywhere();
          renderOrnamentCharmStrip();
        });
        ornamentCharmStrip.appendChild(btn);
      });
      syncCharmEverywhere();
    }

    function renderGiftStyleStrip() {
      if (!giftStyleStrip) return;
      giftStyleStrip.innerHTML = "";
      GIFT_STYLES.forEach((style) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "gift-swatch-btn";
        btn.setAttribute("data-color", style.id);
        if (colorSelect.value === style.id) btn.classList.add("is-selected");
        btn.setAttribute("role", "radio");
        btn.setAttribute("aria-checked", String(colorSelect.value === style.id));
        btn.innerHTML = `
          <div class="swatch-mini-box"><div class="mini-lid"></div><div class="mini-body"></div></div>
          <span class="swatch-label">${style.name}</span>
        `;
        btn.addEventListener("click", () => {
          colorSelect.value = style.id;
          renderGiftStyleStrip();
        });
        giftStyleStrip.appendChild(btn);
      });
    }

    function renderInspirationList() {
      if (!inspirationList) return;
      inspirationList.innerHTML = "";
      const filtered = activeInspCat === "all"
        ? INSPIRATION_WISHES
        : INSPIRATION_WISHES.filter((w) => w.cat === activeInspCat);

      filtered.forEach((item) => {
        const li = document.createElement("li");
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "insp-item-btn";
        btn.textContent = item.text;
        btn.addEventListener("click", () => {
          messageInput.value = item.text;
          syncStep1Meta();
          updateStagePreview();
          inspirationDrawer?.classList.add("hidden");
        });
        li.appendChild(btn);
        inspirationList.appendChild(li);
      });
    }

    function syncStep1Meta() {
      const rec = recipientInput.value.trim();
      if (recipientHeadingEl) recipientHeadingEl.textContent = rec || "bạn thân";
      if (charCountEl) charCountEl.textContent = `${messageInput.value.length}/1000`;
      if (step1PhotoCountEl) step1PhotoCountEl.textContent = String(draftPhotoItems.length);

      if (step1AudioLabelEl) {
        const audioVal = audUrlInput.value.trim() || musicPresetSelect.value || draftAudio;
        step1AudioLabelEl.textContent = audioVal
          ? "Đã chọn nhạc / âm thanh riêng ✓"
          : "Thêm lời nhắn thoại / nhạc riêng";
      }
    }

    function updateStagePreview() {
      if (!paperStage) return;
      paperStage.setAttribute("data-theme", themeSelect.value);
      paperStage.setAttribute("data-font", fontSelect.value);
      paperStage.setAttribute("data-align", alignSelect.value);

      if (previewRecipient) previewRecipient.textContent = recipientInput.value.trim() || "Người nhận";
      if (previewTitle) previewTitle.textContent = titleInput.value.trim() || "Tiêu đề lá thư";
      if (previewMessage) {
        previewMessage.textContent = messageInput.value.trim() || "Nội dung lời chúc sẽ hiện tại đây...";
      }
      if (previewSender) {
        previewSender.textContent = hideSenderCheckbox.checked
          ? "Một người bí mật"
          : (senderNameInput.value.trim() || activeTree?.owner || "Tên của bạn");
      }

      if (previewStickers) {
        previewStickers.innerHTML = "";
        draftStickers.forEach((s) => {
          const span = document.createElement("span");
          span.textContent = s;
          previewStickers.appendChild(span);
        });
      }
    }

    // Render các ảnh & đồ trang trí có thể kéo thả vị trí & kích thước tự do trên lá thư trắng
    function syncEditorLayerHeight() {
      if (!freePhotosLayer) return;
      const w = Math.max(240, freePhotosLayer.clientWidth || 640);
      let maxBottom = 220;
      freePhotosLayer.querySelectorAll(".free-photo-item").forEach((card, idx) => {
        const item = draftPhotoItems[idx];
        if (!item) return;
        card.style.top = `${Math.round((item.y / 100) * w)}px`;
        if (item.kind === "decor") {
          const glyph = card.querySelector(".free-decor-glyph");
          if (glyph) glyph.style.fontSize = `${Math.max(28, Math.round((item.w / 100) * w * 0.72))}px`;
        }
        const bottom = card.offsetTop + card.offsetHeight + 18;
        if (bottom > maxBottom) maxBottom = bottom;
      });
      freePhotosLayer.style.height = `${Math.ceil(maxBottom)}px`;
    }

    function renderFreePhotosEditor() {
      if (!freePhotosLayer) return;
      freePhotosLayer.innerHTML = "";
      const layerWidth = Math.max(240, freePhotosLayer.clientWidth || 640);

      draftPhotoItems.forEach((item, index) => {
        const card = document.createElement("div");
        card.className = "free-photo-item";
        if (item.kind === "decor") card.classList.add("free-decor-item");
        if (index === selectedPhotoIndex) card.classList.add("is-selected");
        card.style.left = `${item.x}%`;
        card.style.top = `${Math.round((item.y / 100) * layerWidth)}px`;
        card.style.width = `${item.w}%`;
        card.setAttribute("data-photo-idx", String(index));

        if (item.kind === "decor") {
          const glyph = document.createElement("span");
          glyph.className = "free-decor-glyph";
          glyph.textContent = item.icon || "⛄";
          glyph.style.fontSize = `${Math.max(28, Math.round((item.w / 100) * layerWidth * 0.72))}px`;
          card.appendChild(glyph);
        } else {
          const img = document.createElement("img");
          img.src = item.src;
          img.alt = `Ảnh trang trí ${index + 1}`;
          img.draggable = false;
          img.onload = syncEditorLayerHeight;
          card.appendChild(img);
        }

        const removeBtn = document.createElement("button");
        removeBtn.type = "button";
        removeBtn.className = "free-photo-remove";
        removeBtn.textContent = "×";
        removeBtn.setAttribute("aria-label", `Xóa mục trang trí ${index + 1}`);
        removeBtn.addEventListener("pointerdown", (ev) => ev.stopPropagation());
        removeBtn.addEventListener("click", (ev) => {
          ev.stopPropagation();
          draftPhotoItems.splice(index, 1);
          selectedPhotoIndex = -1;
          syncStep1Meta();
          renderFreePhotosEditor();
        });

        const resizeHandle = document.createElement("div");
        resizeHandle.className = "free-photo-resize";
        resizeHandle.textContent = "↘";
        resizeHandle.title = "Kéo để đổi kích thước";
        resizeHandle.setAttribute("aria-label", `Thay đổi kích thước mục ${index + 1}`);

        resizeHandle.addEventListener("pointerdown", (e) => {
          e.preventDefault();
          e.stopPropagation();
          selectedPhotoIndex = index;
          const layerRect = freePhotosLayer.getBoundingClientRect();
          const startX = e.clientX;
          const startW = item.w;

          const onMove = (moveEvent) => {
            const deltaPct = ((moveEvent.clientX - startX) / Math.max(1, layerRect.width)) * 100;
            const maxAllowedW = Math.max(14, 98 - item.x);
            item.w = Math.round(Math.min(maxAllowedW, Math.max(12, startW + deltaPct)) * 10) / 10;
            card.style.width = `${item.w}%`;
            syncEditorLayerHeight();
          };

          const onUp = () => {
            window.removeEventListener("pointermove", onMove);
            window.removeEventListener("pointerup", onUp);
            renderFreePhotosEditor();
          };

          window.addEventListener("pointermove", onMove);
          window.addEventListener("pointerup", onUp);
        });

        card.addEventListener("pointerdown", (e) => {
          if (e.target === removeBtn || e.target === resizeHandle) return;
          e.preventDefault();
          selectedPhotoIndex = index;
          freePhotosLayer.querySelectorAll(".free-photo-item").forEach((el) => el.classList.remove("is-selected"));
          card.classList.add("is-selected");

          const layerRect = freePhotosLayer.getBoundingClientRect();
          const startX = e.clientX;
          const startY = e.clientY;
          const origX = item.x;
          const origY = item.y;

          const onMove = (moveEvent) => {
            const dxPct = ((moveEvent.clientX - startX) / Math.max(1, layerRect.width)) * 100;
            const dyPct = ((moveEvent.clientY - startY) / Math.max(1, layerRect.width)) * 100;
            item.x = Math.round(Math.min(Math.max(0, 98 - item.w), Math.max(0, origX + dxPct)) * 10) / 10;
            item.y = Math.round(Math.min(120, Math.max(0, origY + dyPct)) * 10) / 10;
            card.style.left = `${item.x}%`;
            card.style.top = `${Math.round((item.y / 100) * layerRect.width)}px`;
            syncEditorLayerHeight();
          };

          const onUp = () => {
            window.removeEventListener("pointermove", onMove);
            window.removeEventListener("pointerup", onUp);
            renderFreePhotosEditor();
          };

          window.addEventListener("pointermove", onMove);
          window.addEventListener("pointerup", onUp);
        });

        card.appendChild(removeBtn);
        card.appendChild(resizeHandle);
        freePhotosLayer.appendChild(card);
      });

      window.requestAnimationFrame(syncEditorLayerHeight);
      if (imgStatus) {
        imgStatus.textContent =
          draftPhotoItems.length > 0
            ? `Đang có ${draftPhotoItems.length} ảnh/đồ trang trí — kéo để dời vị trí, kéo góc ↘ để đổi kích thước tự do.`
            : "Mẹo: Tải ảnh hoặc bấm '+ Đặt món này lên tờ thư' để kéo đổi vị trí & kích thước tự do.";
      }
    }

    function syncDraftAudioPreview(src) {
      if (!audPreviewEl) return;
      if (src && !src.startsWith("preset:")) {
        audPreviewEl.src = src;
        audPreviewEl.classList.remove("hidden");
      } else {
        audPreviewEl.pause();
        audPreviewEl.removeAttribute("src");
        audPreviewEl.classList.add("hidden");
      }
    }

    function syncStickerChips() {
      stickerButtons.forEach((btn) => {
        const val = btn.getAttribute("data-sticker");
        btn.classList.toggle("is-selected", draftStickers.includes(val));
      });
    }

    function addPhotoSrc(src) {
      const idx = draftPhotoItems.length;
      draftPhotoItems.push({
        kind: "image",
        src,
        x: Math.min(58, 6 + (idx * 28) % 56),
        y: Math.min(56, 6 + Math.floor(idx / 2) * 34),
        w: 36
      });
      selectedPhotoIndex = draftPhotoItems.length - 1;
      syncStep1Meta();
      renderFreePhotosEditor();
    }

    function addDecorCharmToLetter(icon) {
      const idx = draftPhotoItems.length;
      draftPhotoItems.push({
        kind: "decor",
        icon: icon || draftCharm || "⛄",
        x: Math.min(72, 10 + (idx * 22) % 62),
        y: Math.min(58, 8 + Math.floor(idx / 3) * 24),
        w: 18
      });
      selectedPhotoIndex = draftPhotoItems.length - 1;
      syncStep1Meta();
      renderFreePhotosEditor();
    }

    function resetGiftForm() {
      editingGiftId = null;
      giftForm.reset();
      draftPhotoItems = [];
      selectedPhotoIndex = -1;
      draftCharm = "⛄";
      draftStickers = ["🎄", "✨"];
      draftVideo = "";
      draftAudio = "";
      if (senderNameInput && activeTree?.owner) {
        senderNameInput.value = activeTree.owner;
      }
      vidStatus.textContent = "";
      audStatus.textContent = "";
      syncDraftAudioPreview("");
      saveGiftBtn.textContent = "🎁 Lưu hộp quà vào cây thông";
      resetGiftFormBtn.classList.add("hidden");
      syncCharmEverywhere();
      syncStickerChips();
      syncStep1Meta();
      updateStagePreview();
      renderOrnamentCharmStrip();
      renderGiftStyleStrip();
      renderFreePhotosEditor();
      goToStep(1);
    }

    function populateGiftFormForEdit(gift) {
      editingGiftId = gift.id;
      recipientInput.value = gift.recipient;
      colorSelect.value = gift.color || "crimson";
      draftCharm = gift.charm || "⛄";
      titleInput.value = gift.title;
      messageInput.value = gift.message;
      senderNameInput.value = gift.senderName || activeTree?.owner || "";
      hideSenderCheckbox.checked = Boolean(gift.hideSender);

      themeSelect.value = gift.theme || "classic";
      fontSelect.value = gift.font || "sans";
      alignSelect.value = gift.align || "left";
      draftStickers = Array.isArray(gift.stickers) ? [...gift.stickers] : [];
      draftPhotoItems = Array.isArray(gift.photoItems)
        ? gift.photoItems.map((p) => ({ ...p }))
        : [];
      selectedPhotoIndex = draftPhotoItems.length > 0 ? 0 : -1;

      draftVideo = gift.video || "";
      vidUrlInput.value = gift.video && !gift.video.startsWith("data:") ? gift.video : "";
      vidStatus.textContent = gift.video?.startsWith("data:") ? "Đang giữ video tải lên từ máy." : "";

      draftAudio = gift.audio || "";
      if (draftAudio.startsWith("preset:")) {
        musicPresetSelect.value = draftAudio;
        audUrlInput.value = "";
        audStatus.textContent = "Đang chọn giai điệu hộp nhạc có sẵn.";
        syncDraftAudioPreview("");
      } else if (draftAudio.startsWith("data:")) {
        musicPresetSelect.value = "";
        audUrlInput.value = "";
        audStatus.textContent = "Đang giữ file nhạc tải lên từ máy.";
        syncDraftAudioPreview(draftAudio);
      } else {
        musicPresetSelect.value = "";
        audUrlInput.value = draftAudio;
        audStatus.textContent = draftAudio ? "Đang dùng link nhạc riêng." : "";
        syncDraftAudioPreview(draftAudio);
      }

      saveGiftBtn.textContent = "💾 Lưu thay đổi hộp quà";
      resetGiftFormBtn.classList.remove("hidden");

      syncCharmEverywhere();
      syncStickerChips();
      syncStep1Meta();
      updateStagePreview();
      renderOrnamentCharmStrip();
      renderGiftStyleStrip();
      renderFreePhotosEditor();
      goToStep(1);
      recipientInput.focus();
    }

    function renderBuilderGiftList() {
      if (!activeTree) return;
      giftListEl.innerHTML = "";
      giftCountEl.textContent = String(activeTree.gifts.length);
      giftEmptyEl.classList.toggle("hidden", activeTree.gifts.length > 0);

      const frag = document.createDocumentFragment();
      activeTree.gifts.forEach((gift) => {
        const li = document.createElement("li");
        li.className = "builder-gift-item";

        const info = document.createElement("div");
        info.className = "builder-gift-info";

        const titleStrong = document.createElement("strong");
        titleStrong.textContent = `🎁 ${gift.recipient} — ${gift.title}`;

        const attachments = [];
        if (gift.photoItems?.length) attachments.push(`${gift.photoItems.length} ảnh`);
        if (gift.video) attachments.push("Video");
        if (gift.audio) attachments.push("Nhạc riêng");

        const metaSpan = document.createElement("span");
        metaSpan.textContent = attachments.length ? `Đính kèm: ${attachments.join(", ")}` : "Thư giấy trắng kẻ ngang";

        info.appendChild(titleStrong);
        info.appendChild(metaSpan);

        const actions = document.createElement("div");
        actions.className = "builder-gift-actions";

        const previewBtn = document.createElement("button");
        previewBtn.type = "button";
        previewBtn.className = "btn-mini";
        previewBtn.textContent = "Xem trước";
        previewBtn.addEventListener("click", () => {
          modal.classList.add("hidden");
          const btnOnTree = document.querySelector(`[data-gift-id="${gift.id}"]`);
          startGiftFlow(gift, btnOnTree);
        });

        const editBtn = document.createElement("button");
        editBtn.type = "button";
        editBtn.className = "btn-mini";
        editBtn.textContent = "Sửa";
        editBtn.addEventListener("click", () => populateGiftFormForEdit(gift));

        const delBtn = document.createElement("button");
        delBtn.type = "button";
        delBtn.className = "btn-mini danger";
        delBtn.textContent = "Xóa";
        delBtn.addEventListener("click", async () => {
          activeTree.gifts = activeTree.gifts.filter((item) => item.id !== gift.id);
          if (editingGiftId === gift.id) resetGiftForm();
          await persistAndSyncActiveTree();
          renderBuilderGiftList();
          renderActiveTree();
          showToast(`Đã xóa hộp quà của ${gift.recipient}.`);
        });

        actions.appendChild(previewBtn);
        actions.appendChild(editBtn);
        actions.appendChild(delBtn);

        li.appendChild(info);
        li.appendChild(actions);
        frag.appendChild(li);
      });

      giftListEl.appendChild(frag);
    }

    // Các nút chuyển bước 1 <-> 2 <-> 3
    function validateStep1AndGo(nextStep) {
      if (!recipientInput.value.trim() || !messageInput.value.trim()) {
        showToast("Hãy nhập tên người nhận và viết lời chúc ấm áp trước nhé!");
        recipientInput.value.trim() ? messageInput.focus() : recipientInput.focus();
        return;
      }
      if (!titleInput.value.trim()) {
        titleInput.value = `Lời chúc Giáng sinh gửi ${recipientInput.value.trim()}`;
      }
      goToStep(nextStep);
    }

    document.getElementById("toStep2Btn")?.addEventListener("click", () => validateStep1AndGo(2));
    document.getElementById("jumpToStep2Btn")?.addEventListener("click", () => validateStep1AndGo(2));
    document.getElementById("jumpToStep3Btn")?.addEventListener("click", () => validateStep1AndGo(3));
    document.getElementById("backToStep1Btn")?.addEventListener("click", () => goToStep(1));
    document.getElementById("toStep3Btn")?.addEventListener("click", () => goToStep(3));
    document.getElementById("backToStep2Btn")?.addEventListener("click", () => goToStep(2));

    backBtn?.addEventListener("click", () => {
      if (currentComposerStep > 1) {
        goToStep(currentComposerStep - 1);
      } else {
        modal?.classList.add("hidden");
      }
    });

    // Tìm cảm hứng viết lời chúc (bảng 16 mẫu câu + gợi ý ngẫu nhiên)
    document.getElementById("inspireWishBtn")?.addEventListener("click", () => {
      renderInspirationList();
      inspirationDrawer?.classList.toggle("hidden");
    });

    document.getElementById("randomWishBtn")?.addEventListener("click", () => {
      const picked = INSPIRATION_WISHES[inspirationIndex % INSPIRATION_WISHES.length];
      messageInput.value = picked.text;
      inspirationIndex += 1;
      syncStep1Meta();
      updateStagePreview();
    });

    inspirationTabs.forEach((tab) => {
      tab.addEventListener("click", () => {
        activeInspCat = tab.getAttribute("data-cat") || "all";
        inspirationTabs.forEach((t) => t.classList.toggle("is-active", t === tab));
        renderInspirationList();
      });
    });

    document.getElementById("dropCharmToLetterBtn")?.addEventListener("click", () => {
      addDecorCharmToLetter(draftCharm);
    });

    colorSelect?.addEventListener("change", renderGiftStyleStrip);

    [recipientInput, titleInput, messageInput, senderNameInput].forEach((el) => {
      el?.addEventListener("input", () => {
        syncStep1Meta();
        updateStagePreview();
      });
    });

    hideSenderCheckbox?.addEventListener("change", updateStagePreview);
    [themeSelect, fontSelect, alignSelect].forEach((el) => {
      el?.addEventListener("change", updateStagePreview);
    });

    stickerButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        const sticker = btn.getAttribute("data-sticker");
        if (draftStickers.includes(sticker)) {
          draftStickers = draftStickers.filter((s) => s !== sticker);
        } else {
          draftStickers.push(sticker);
        }
        syncStickerChips();
        updateStagePreview();
      });
    });

    // Thêm ảnh (URL hoặc tải file từ máy) -> đưa lên lá thư kéo thả tự do
    document.getElementById("addImageUrlBtn")?.addEventListener("click", () => {
      const url = imgUrlInput.value.trim();
      if (!url) return;
      addPhotoSrc(url);
      imgUrlInput.value = "";
    });

    imgFileInput?.addEventListener("change", async (e) => {
      const files = Array.from(e.target.files || []);
      if (files.length === 0) return;
      if (imgStatus) imgStatus.textContent = "Đang tải ảnh lên máy chủ...";
      for (const file of files) {
        try {
          const uploadedUrl = await window.TreeStorage.uploadMediaFile(file, "image");
          addPhotoSrc(uploadedUrl);
        } catch (err) {
          if (imgStatus) imgStatus.textContent = err?.message || "Không thể tải ảnh này.";
        }
      }
      imgFileInput.value = "";
    });

    // Video
    vidUrlInput?.addEventListener("input", () => {
      draftVideo = vidUrlInput.value.trim();
      if (draftVideo) vidStatus.textContent = "Đang dùng link video ngoài.";
    });

    vidFileInput?.addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      vidStatus.textContent = "Đang tải video lên máy chủ...";
      try {
        draftVideo = await window.TreeStorage.uploadMediaFile(file, "video");
        vidUrlInput.value = "";
        vidStatus.textContent = `Đã tải lên video "${file.name}" (${Math.round(file.size / 1024)} KB).`;
      } catch (err) {
        vidStatus.textContent = err?.message || "Không thể tải file video này.";
      }
    });

    // Nhạc riêng cho lá thư
    musicPresetSelect?.addEventListener("change", () => {
      if (musicPresetSelect.value) {
        draftAudio = musicPresetSelect.value;
        audUrlInput.value = "";
        syncDraftAudioPreview("");
        audStatus.textContent = "Đã chọn giai điệu Giáng sinh có sẵn cho lá thư.";
      } else if (!audUrlInput.value.trim()) {
        draftAudio = "";
        syncDraftAudioPreview("");
        audStatus.textContent = "";
      }
      syncStep1Meta();
    });

    audUrlInput?.addEventListener("input", () => {
      const val = audUrlInput.value.trim();
      if (val) {
        musicPresetSelect.value = "";
        draftAudio = val;
        syncDraftAudioPreview(val);
        audStatus.textContent = "Đang dùng link nhạc riêng cho lá thư.";
      } else if (!musicPresetSelect.value) {
        draftAudio = "";
        syncDraftAudioPreview("");
        audStatus.textContent = "";
      }
      syncStep1Meta();
    });

    audFileInput?.addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      audStatus.textContent = "Đang tải file nhạc lên máy chủ...";
      try {
        draftAudio = await window.TreeStorage.uploadMediaFile(file, "audio");
        musicPresetSelect.value = "";
        audUrlInput.value = "";
        syncDraftAudioPreview(draftAudio);
        audStatus.textContent = `Đã tải lên file nhạc "${file.name}" (${Math.round(file.size / 1024)} KB).`;
        syncStep1Meta();
      } catch (err) {
        audStatus.textContent = err?.message || "Không thể tải file âm thanh này.";
      }
    });

    resetGiftFormBtn?.addEventListener("click", resetGiftForm);

    giftForm?.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!isCurrentUserTreeOwner()) {
        showToast("Chỉ chủ cây thông mới có thể thêm hộp quà!");
        return;
      }

      const recipient = recipientInput.value.trim();
      const message = messageInput.value.trim();
      const title = titleInput.value.trim() || `Lời chúc Giáng sinh gửi ${recipient}`;

      if (!recipient || !message) {
        goToStep(1);
        showToast("Vui lòng nhập Tên người nhận và Nội dung lời chúc!");
        return;
      }

      if (imgUrlInput?.value.trim()) {
        addPhotoSrc(imgUrlInput.value.trim());
        imgUrlInput.value = "";
      }

      const finalAudio = audUrlInput.value.trim() || musicPresetSelect.value || draftAudio || "";

      const giftPayload = {
        id: editingGiftId || `gift_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        recipient,
        senderName: senderNameInput.value.trim(),
        hideSender: Boolean(hideSenderCheckbox.checked),
        color: colorSelect.value,
        charm: draftCharm,
        title,
        message,
        theme: themeSelect.value,
        font: fontSelect.value,
        align: alignSelect.value,
        stickers: [...draftStickers],
        photoItems: draftPhotoItems.map((p) => ({ ...p })),
        video: vidUrlInput.value.trim() || draftVideo || "",
        audio: finalAudio
      };

      if (editingGiftId) {
        activeTree.gifts = activeTree.gifts.map((g) => (g.id === editingGiftId ? giftPayload : g));
        showToast(`Đã cập nhật hộp quà cho ${recipient}!`);
      } else {
        activeTree.gifts.push(giftPayload);
        showToast(`Đã thêm hộp quà cho ${recipient} dưới gốc cây! 🎁`);
      }

      await persistAndSyncActiveTree();
      renderBuilderGiftList();
      renderActiveTree();
      resetGiftForm();
    });

    openBtn?.addEventListener("click", () => {
      if (!isCurrentUserTreeOwner()) return;
      if (!editingGiftId && senderNameInput && !senderNameInput.value) {
        senderNameInput.value = activeTree?.owner || "";
      }
      renderBuilderGiftList();
      syncCharmEverywhere();
      syncStickerChips();
      syncStep1Meta();
      updateStagePreview();
      renderOrnamentCharmStrip();
      renderGiftStyleStrip();
      renderFreePhotosEditor();
      goToStep(1);
      modal?.classList.remove("hidden");
    });

    closeBtn?.addEventListener("click", () => modal?.classList.add("hidden"));
    modal?.addEventListener("click", (e) => {
      if (e.target === modal) modal.classList.add("hidden");
    });
  }

  // =========================================================================
  // 6. MODAL CHIA SẺ CÂY THÔNG (LINK ĐA THIẾT BỊ + WI-FI LAN + LINK CHỦ CÂY)
  // =========================================================================
  function initShareModal() {
    const shareModal = document.getElementById("shareModal");
    const modeBadge = document.getElementById("shareModeBadge");
    const warningBox = document.getElementById("shareWarningBox");
    const urlOutput = document.getElementById("shareUrlOutput");
    const feedback = document.getElementById("shareFeedback");
    const lanBlock = document.getElementById("lanShareBlock");
    const lanOutput = document.getElementById("lanShareUrlOutput");
    const ownerEditDetails = document.getElementById("ownerEditLinkDetails");
    const ownerEditOutput = document.getElementById("ownerEditUrlOutput");

    async function copyTextSafe(inputEl, successMsg) {
      if (!inputEl?.value) return;
      try {
        if (navigator.clipboard && window.isSecureContext) {
          await navigator.clipboard.writeText(inputEl.value);
        } else {
          inputEl.select();
          document.execCommand("copy");
        }
        feedback.textContent = successMsg;
        showToast("Đã sao chép đường link! 🎄");
      } catch (_) {
        feedback.textContent = "Hãy bôi đen và sao chép đường link ở ô phía trên nhé.";
      }
    }

    document.getElementById("openShareModalBtn")?.addEventListener("click", async () => {
      if (!isCurrentUserTreeOwner() || !activeTree) return;
      shareModal?.classList.remove("hidden");
      feedback.textContent = "";
      if (modeBadge) modeBadge.textContent = "☁️ Đang đồng bộ cây thông lên máy chủ...";

      const result = await window.TreeStorage.buildShareUrl(activeTree);
      if (result.syncedTree) {
        activeTree = result.syncedTree;
      }

      urlOutput.value = result.url;

      if (result.mode === "server") {
        if (modeBadge) {
          modeBadge.textContent =
            "✅ Đã lưu trên máy chủ — mở link này trên mọi thiết bị đều giữ nguyên đầy đủ ảnh, nhạc và video!";
        }
      } else if (modeBadge) {
        modeBadge.textContent = "🔗 Link tĩnh dự phòng (chạy không có máy chủ)";
      }

      if (result.lanUrl && lanBlock && lanOutput) {
        lanOutput.value = result.lanUrl;
        lanBlock.classList.remove("hidden");
      } else {
        lanBlock?.classList.add("hidden");
      }

      if (result.ownerEditUrl && ownerEditDetails && ownerEditOutput) {
        ownerEditOutput.value = result.ownerEditUrl;
        ownerEditDetails.classList.remove("hidden");
      } else {
        ownerEditDetails?.classList.add("hidden");
      }

      if (result.warning) {
        warningBox.textContent = result.warning;
        warningBox.classList.remove("hidden");
      } else {
        warningBox.classList.add("hidden");
      }
    });

    document.getElementById("copyShareBtn")?.addEventListener("click", () =>
      copyTextSafe(urlOutput, "Đã sao chép đường link cây thông vào bộ nhớ tạm!")
    );
    document.getElementById("copyLanShareBtn")?.addEventListener("click", () =>
      copyTextSafe(lanOutput, "Đã sao chép link Wi-Fi nội bộ cho điện thoại / máy khác!")
    );
    document.getElementById("copyOwnerEditBtn")?.addEventListener("click", () =>
      copyTextSafe(ownerEditOutput, "Đã sao chép link quản lý dành riêng cho chủ cây!")
    );

    document.getElementById("closeShareModalBtn")?.addEventListener("click", () => shareModal?.classList.add("hidden"));
    shareModal?.addEventListener("click", (e) => {
      if (e.target === shareModal) shareModal.classList.add("hidden");
    });
  }

  // =========================================================================
  // 7. DANH SÁCH CÂY THÔNG CỦA TÔI & XÓA XÁC NHẬN TÊN (KHÔNG PHÂN BIỆT HOA/THƯỜNG)
  // =========================================================================
  function initMyTreesModal() {
    const modal = document.getElementById("myTreesModal");
    const listEl = document.getElementById("myTreesList");
    const countEl = document.getElementById("myTreesCount");
    const emptyEl = document.getElementById("myTreesEmpty");

    const delModal = document.getElementById("deleteTreeModal");
    const delTargetNameEl = document.getElementById("deleteTargetTreeName");
    const delInput = document.getElementById("deleteConfirmInput");
    const delFeedback = document.getElementById("deleteTreeFeedback");
    let targetDeleteTree = null;

    async function refreshMyTrees() {
      if (!listEl || !window.AuthManager?.isLoggedIn()) return;
      listEl.innerHTML = "";
      if (countEl) countEl.textContent = "...";
      const trees = await window.TreeStorage.fetchMyTrees();

      if (countEl) countEl.textContent = String(trees.length);
      emptyEl?.classList.toggle("hidden", trees.length > 0);

      const frag = document.createDocumentFragment();
      trees.forEach((item) => {
        const li = document.createElement("li");
        li.className = "builder-gift-item";

        const info = document.createElement("div");
        info.className = "builder-gift-info";

        const titleStrong = document.createElement("strong");
        titleStrong.textContent = `🎄 ${item.owner}`;

        const metaSpan = document.createElement("span");
        metaSpan.textContent = `${item.giftCount} hộp quà • ${item.greeting}`;

        info.appendChild(titleStrong);
        info.appendChild(metaSpan);

        const actions = document.createElement("div");
        actions.className = "builder-gift-actions";

        const openTreeBtn = document.createElement("button");
        openTreeBtn.type = "button";
        openTreeBtn.className = "btn-mini";
        openTreeBtn.textContent = "Mở cây";
        openTreeBtn.addEventListener("click", async () => {
          const loaded = await window.TreeStorage.fetchTreeById(item.id);
          if (!loaded || !loaded.tree) {
            showToast("Không tải được cây thông này.");
            return;
          }
          activeTree = loaded.tree;
          serverVerifiedOwner = Boolean(loaded.isOwner);
          openedGiftIds.clear();
          window.TreeStorage.saveDraft(activeTree);
          try {
            const u = new URL(window.location.href);
            u.hash = "";
            u.search = "";
            u.searchParams.set("t", item.id);
            window.history.replaceState({}, "", u.toString());
          } catch (_) {}
          renderActiveTree();
          modal?.classList.add("hidden");
          showToast(`Đã mở "${item.owner}"!`);
        });

        const copyBtn = document.createElement("button");
        copyBtn.type = "button";
        copyBtn.className = "btn-mini";
        copyBtn.textContent = "Sao chép link";
        copyBtn.addEventListener("click", async () => {
          const u = new URL(window.location.href);
          u.hash = "";
          u.search = "";
          u.searchParams.set("t", item.id);
          try {
            await navigator.clipboard.writeText(u.toString());
            showToast(`Đã sao chép link của "${item.owner}"!`);
          } catch (_) {
            showToast(u.toString());
          }
        });

        const delBtn = document.createElement("button");
        delBtn.type = "button";
        delBtn.className = "btn-mini danger";
        delBtn.textContent = "Xóa";
        delBtn.addEventListener("click", () => {
          targetDeleteTree = item;
          if (delTargetNameEl) delTargetNameEl.textContent = item.owner;
          if (delInput) delInput.value = "";
          if (delFeedback) delFeedback.textContent = "";
          delModal?.classList.remove("hidden");
          delInput?.focus();
        });

        actions.appendChild(openTreeBtn);
        actions.appendChild(copyBtn);
        actions.appendChild(delBtn);

        li.appendChild(info);
        li.appendChild(actions);
        frag.appendChild(li);
      });

      listEl.appendChild(frag);
    }

    document.getElementById("menuMyTreesBtn")?.addEventListener("click", async () => {
      document.getElementById("userDropdown")?.classList.add("hidden");
      modal?.classList.remove("hidden");
      await refreshMyTrees();
    });

    document.getElementById("createFromMyTreesBtn")?.addEventListener("click", () => {
      modal?.classList.add("hidden");
      document.getElementById("openCreateTreeBtn")?.click();
    });

    const closeMyTrees = () => modal?.classList.add("hidden");
    document.getElementById("closeMyTreesBtn")?.addEventListener("click", closeMyTrees);
    modal?.addEventListener("click", (e) => {
      if (e.target === modal) closeMyTrees();
    });

    const closeDelModal = () => {
      delModal?.classList.add("hidden");
      targetDeleteTree = null;
    };
    document.getElementById("closeDeleteTreeBtn")?.addEventListener("click", closeDelModal);
    document.getElementById("cancelDeleteTreeBtn")?.addEventListener("click", closeDelModal);
    delModal?.addEventListener("click", (e) => {
      if (e.target === delModal) closeDelModal();
    });

    document.getElementById("deleteTreeForm")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!targetDeleteTree) return;
      const typed = (delInput?.value || "").trim();
      const expected = (targetDeleteTree.owner || "").trim();

      // Kiểm tra tên không phân biệt chữ hoa / chữ thường
      if (!typed || typed.toLocaleLowerCase("vi") !== expected.toLocaleLowerCase("vi")) {
        if (delFeedback) delFeedback.textContent = "Tên cây thông chưa khớp, vui lòng nhập lại (không phân biệt hoa/thường).";
        return;
      }

      const deletedId = targetDeleteTree.id;
      const deletedName = targetDeleteTree.owner;
      const res = await window.TreeStorage.deleteServerTree(deletedId, typed);
      if (res.error) {
        if (delFeedback) delFeedback.textContent = res.error;
        return;
      }

      closeDelModal();
      showToast(`Đã xóa cây thông "${deletedName}"!`);

      if (activeTree && activeTree.treeId === deletedId) {
        activeTree = window.TreeStorage.getDefaultTree();
        serverVerifiedOwner = false;
        openedGiftIds.clear();
        window.TreeStorage.saveDraft(activeTree);
        try {
          const u = new URL(window.location.href);
          u.searchParams.delete("t");
          u.hash = "";
          window.history.replaceState({}, "", u.toString());
        } catch (_) {}
        renderActiveTree();
      }

      await refreshMyTrees();
    });
  }

  // =========================================================================
  // 8. ĐIỀU KHIỂN NHẠC (MẶC ĐỊNH BẬT), SFX & TUYẾT RƠI
  // =========================================================================
  function initAudioAndSnowControls() {
    const musicBtn = document.getElementById("toggleMusicBtn");
    const sfxBtn = document.getElementById("toggleSfxBtn");
    const snowBtn = document.getElementById("toggleSnowBtn");

    function updateButtonLabel(btn, active, onText, offText) {
      if (!btn) return;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", String(active));
      const textEl = btn.querySelector(".ctrl-text");
      if (textEl) textEl.textContent = active ? onText : offText;
    }

    window.HolidayAudio?.setupDefaultMusicAutoUnlock();
    updateButtonLabel(musicBtn, true, "Nhạc: Bật", "Nhạc: Tắt");

    musicBtn?.addEventListener("click", () => {
      const playing = window.HolidayAudio?.toggleMusic();
      updateButtonLabel(musicBtn, Boolean(playing), "Nhạc: Bật", "Nhạc: Tắt");
    });

    sfxBtn?.addEventListener("click", () => {
      const enabled = window.HolidayAudio?.toggleSfx();
      updateButtonLabel(sfxBtn, Boolean(enabled), "Hiệu ứng: Bật", "Hiệu ứng: Tắt");
    });

    if (window.SnowEngine) {
      updateButtonLabel(snowBtn, window.SnowEngine.isActive(), "Tuyết: Bật", "Tuyết: Tắt");
    }

    snowBtn?.addEventListener("click", () => {
      if (!window.SnowEngine) return;
      const active = window.SnowEngine.toggle();
      updateButtonLabel(snowBtn, active, "Tuyết: Bật", "Tuyết: Tắt");
    });
  }

  // =========================================================================
  // 9. KHỞI CHẠY ỨNG DỤNG
  // =========================================================================
  document.addEventListener("DOMContentLoaded", async () => {
    initStars();
    initAudioAndSnowControls();
    initGiftStageEvents();
    initCreateTreeModal();
    initGiftDesignerModal();
    initShareModal();
    initMyTreesModal();

    await window.AuthManager?.restoreSession();

    // Khi trạng thái đăng nhập thay đổi, kiểm tra lại quyền chủ cây thông hiện tại
    window.AuthManager?.onAuthChanged(async () => {
      if (activeTree && activeTree.treeId && activeTree.treeId !== "tree_demo_default") {
        const refreshed = await window.TreeStorage.fetchTreeById(activeTree.treeId);
        if (refreshed) {
          serverVerifiedOwner = Boolean(refreshed.isOwner);
          renderActiveTree();
        }
      }
    });

    const loadedFromUrl = await window.TreeStorage.loadTreeFromUrl();
    const savedDraft = window.TreeStorage.loadDraft();

    if (loadedFromUrl && loadedFromUrl.tree) {
      activeTree = loadedFromUrl.tree;
      if (typeof loadedFromUrl.isOwner === "boolean") {
        serverVerifiedOwner = loadedFromUrl.isOwner;
      }
    } else if (savedDraft) {
      activeTree = savedDraft;
      serverVerifiedOwner = null;
    } else {
      activeTree = window.TreeStorage.getDefaultTree();
      serverVerifiedOwner = false;
    }

    renderActiveTree();
  });
})();
