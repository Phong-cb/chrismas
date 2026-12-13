/**
 * =========================================================================
 * CÂY THÔNG GIÁNG SINH & HỘP QUÀ TƯƠNG TÁC — LOGIC ỨNG DỤNG CHÍNH
 * Gồm:
 *  1. Khởi tạo bầu trời sao & tải cây thông từ URL hoặc bản nháp localStorage
 *  2. Điều khiển Nhạc nền, Hiệu ứng SFX & Tuyết rơi
 *  3. Chuỗi tương tác 5 bước mở hộp quà & đọc lá thư (ảnh, video, audio)
 *  4. Trình tạo "Tạo cây thông của tôi": thêm/sửa/xóa/xem trước hộp quà & chia sẻ link
 * =========================================================================
 */
(function () {
  "use strict";

  let activeTree = null;
  let builderTree = null;
  let openedGiftIds = new Set();

  // Trạng thái sân khấu mở quà hiện tại
  let currentGift = null;
  let currentSourceBtn = null;
  let toastTimer = null;

  // Trạng thái form đang thêm hay sửa hộp quà
  let editingGiftId = null;
  let draftMedia = { image: "", video: "", audio: "" };

  // =========================================================================
  // 1. TIỆN ÍCH CHUNG & THÔNG BÁO TOAST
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

  function cloneTree(tree) {
    return JSON.parse(JSON.stringify(tree));
  }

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

  // Phân tích link YouTube / Vimeo để nhúng an toàn khi có video URL
  function getEmbedVideoUrl(url) {
    const clean = (url || "").trim();
    if (!clean) return null;

    // YouTube watch?v=, youtu.be/, shorts/
    const ytMatch = clean.match(
      /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/
    );
    if (ytMatch) {
      return `https://www.youtube.com/embed/${ytMatch[1]}?rel=0`;
    }

    // Vimeo
    const vimeoMatch = clean.match(/vimeo\.com\/(?:video\/)?(\d+)/);
    if (vimeoMatch) {
      return `https://player.vimeo.com/video/${vimeoMatch[1]}`;
    }

    return null;
  }

  // =========================================================================
  // 2. RENDER CÂY THÔNG & CÁC HỘP QUÀ DƯỚI GỐC CÂY
  // =========================================================================
  function renderActiveTree() {
    if (!activeTree) return;
    const ownerEl = document.getElementById("ownerNameDisplay");
    const greetingEl = document.getElementById("treeGreetingDisplay");
    const hintEl = document.getElementById("giftCountHint");
    const container = document.getElementById("giftsContainer");

    if (ownerEl) ownerEl.textContent = activeTree.owner;
    if (greetingEl) greetingEl.textContent = activeTree.greeting;
    if (hintEl) {
      hintEl.textContent =
        activeTree.gifts.length > 0
          ? `Hiện có ${activeTree.gifts.length} hộp quà dưới gốc cây — hãy chạm vào hộp quà mang tên bạn!`
          : "Cây thông chưa có hộp quà nào. Hãy bấm 'Tạo cây thông của tôi' để thêm quà nhé!";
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
  // 3. CHUỖI TƯƠNG TÁC MỞ HỘP QUÀ & ĐỌC LÁ THƯ (5 BƯỚC BẮT BUỘC)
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

  let openLetterTimer = null;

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

  // BƯỚC 1 & BƯỚC 2: Nhấn hộp quà -> bay lại gần trung tâm, làm mờ nền & hỏi xác nhận
  function startGiftFlow(gift, sourceBtn) {
    if (!gift || !stageOverlay) return;
    currentGift = gift;
    currentSourceBtn = sourceBtn || null;

    resetStageVisuals();

    if (currentSourceBtn) {
      currentSourceBtn.classList.add("is-flying-source");
    }

    stageGiftBox?.setAttribute("data-color", gift.color || "crimson");
    if (confirmRecipientEl) {
      confirmRecipientEl.textContent = gift.recipient;
    }

    stageOverlay.classList.remove("hidden");
    // Kích hoạt lại animation bay tới trung tâm
    void centerGiftWrap?.offsetWidth;
    centerGiftWrap?.classList.add("is-zooming-in");

    window.HolidayAudio?.playWhoosh(true);
    confirmOpenBtn?.focus();
  }

  // BƯỚC 3: "Đây không phải quà của tôi, trả lại" -> thông báo dễ thương & bay về gốc cây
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

  // BƯỚC 4: "Là quà của tôi, hãy mở ra" -> bật nắp hộp & đưa lá thư lên
  function handleConfirmOpenGift() {
    if (!currentGift) return;
    window.HolidayAudio?.playPopOpen();

    confirmPanel?.classList.add("hidden");
    stageGiftBox?.classList.add("is-open");
    risingLetterBtn?.classList.remove("hidden");
    letterPrompt?.classList.remove("hidden");
    risingLetterBtn?.focus();
  }

  // BƯỚC 5: Nhấn vào lá thư -> mở nắp phong bì, rút tờ thư và phóng to lá thư nền trắng
  function handleOpenLetter() {
    if (!currentGift || !letterDetailCard) return;
    if (risingLetterBtn?.classList.contains("is-opening")) return;

    window.HolidayAudio?.playPaperOpen();

    openedGiftIds.add(currentGift.id);
    currentSourceBtn?.classList.add("is-opened");

    risingLetterBtn?.classList.add("is-opening");
    letterPrompt?.classList.add("hidden");

    document.getElementById("letterRecipientName").textContent = currentGift.recipient;
    document.getElementById("letterTitle").textContent = currentGift.title;
    document.getElementById("letterBody").textContent = currentGift.message;
    document.getElementById("letterFromName").textContent = activeTree?.owner || "Người tặng";

    renderLetterMedia(currentGift);

    // Chờ nắp phong bì mở ra (360ms) rồi thu hộp quà lại và phóng to lá thư nền trắng lên
    openLetterTimer = window.setTimeout(() => {
      openLetterTimer = null;
      centerGiftWrap?.classList.add("is-receded");
      letterDetailCard.classList.remove("hidden");
      document.getElementById("closeLetterBtn")?.focus();
    }, 360);
  }

  // Render an toàn ảnh / video / audio — chỉ hiển thị phần nào có dữ liệu
  function renderLetterMedia(gift) {
    const mediaStack = document.getElementById("letterMediaStack");
    const imgWrap = document.getElementById("letterImageWrap");
    const imgEl = document.getElementById("letterImage");
    const videoWrap = document.getElementById("letterVideoWrap");
    const audioWrap = document.getElementById("letterAudioWrap");
    const audioEl = document.getElementById("letterAudio");

    let hasAnyMedia = false;

    // 1) Hình ảnh
    if (gift.image && gift.image.trim()) {
      hasAnyMedia = true;
      imgWrap?.classList.remove("hidden");
      if (imgEl) {
        imgEl.classList.remove("hidden");
        imgWrap.querySelector(".media-fallback-note")?.remove();
        imgEl.onerror = () => {
          imgEl.classList.add("hidden");
          if (!imgWrap.querySelector(".media-fallback-note")) {
            const note = document.createElement("p");
            note.className = "media-fallback-note";
            note.textContent = "Không tải được hình ảnh từ đường dẫn đính kèm.";
            imgWrap.appendChild(note);
          }
        };
        imgEl.src = gift.image.trim();
      }
    } else {
      imgWrap?.classList.add("hidden");
      if (imgEl) imgEl.removeAttribute("src");
    }

    // 2) Video (hỗ trợ YouTube/Vimeo embed hoặc MP4/WebM/data URI)
    if (videoWrap) {
      videoWrap.innerHTML = "";
      if (gift.video && gift.video.trim()) {
        hasAnyMedia = true;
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

    // 3) Âm thanh riêng
    if (gift.audio && gift.audio.trim() && audioEl && audioWrap) {
      hasAnyMedia = true;
      audioWrap.classList.remove("hidden");
      audioWrap.querySelector(".media-fallback-note")?.remove();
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
      audioEl.src = gift.audio.trim();
    } else {
      audioWrap?.classList.add("hidden");
      audioEl?.removeAttribute("src");
    }

    mediaStack?.classList.toggle("hidden", !hasAnyMedia);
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

    // Đóng an toàn bằng phím Escape khi đang xem xác nhận hoặc thư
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
  // 4. TRÌNH TẠO CÂY THÔNG & HỘP QUÀ ("TẠO CÂY THÔNG CỦA TÔI")
  // =========================================================================
  function initTreeBuilder() {
    const builderModal = document.getElementById("builderModal");
    const openBuilderBtn = document.getElementById("openBuilderBtn");
    const closeBuilderBtn = document.getElementById("closeBuilderBtn");

    const ownerInput = document.getElementById("builderOwner");
    const greetingInput = document.getElementById("builderGreeting");
    const bgMusicUrlInput = document.getElementById("builderMusicUrl");
    const bgMusicFileInput = document.getElementById("builderMusicFile");
    const bgMusicStatus = document.getElementById("builderMusicStatus");

    const giftForm = document.getElementById("giftEditorForm");
    const giftFormHeading = document.getElementById("giftFormHeading");
    const resetGiftFormBtn = document.getElementById("resetGiftFormBtn");
    const saveGiftBtn = document.getElementById("saveGiftBtn");

    const recipientInput = document.getElementById("giftRecipient");
    const colorSelect = document.getElementById("giftColor");
    const titleInput = document.getElementById("giftTitle");
    const messageInput = document.getElementById("giftMessage");

    const imgUrlInput = document.getElementById("giftImageUrl");
    const imgFileInput = document.getElementById("giftImageFile");
    const imgStatus = document.getElementById("giftImageStatus");

    const vidUrlInput = document.getElementById("giftVideoUrl");
    const vidFileInput = document.getElementById("giftVideoFile");
    const vidStatus = document.getElementById("giftVideoStatus");

    const audUrlInput = document.getElementById("giftAudioUrl");
    const audFileInput = document.getElementById("giftAudioFile");
    const audStatus = document.getElementById("giftAudioStatus");

    const giftListEl = document.getElementById("builderGiftList");
    const giftCountEl = document.getElementById("builderGiftCount");
    const giftEmptyEl = document.getElementById("builderGiftEmpty");

    const shareWarningBox = document.getElementById("shareWarningBox");
    const shareUrlOutput = document.getElementById("shareUrlOutput");
    const shareFeedback = document.getElementById("shareFeedback");

    function syncBuilderHeaderFields() {
      ownerInput.value = builderTree.owner || "";
      greetingInput.value = builderTree.greeting || "";
      const bg = builderTree.bgMusic || "";
      if (bg.startsWith("data:")) {
        bgMusicUrlInput.value = "";
        bgMusicStatus.textContent = "Đang dùng file nhạc nền chọn từ máy.";
      } else {
        bgMusicUrlInput.value = bg;
        bgMusicStatus.textContent = bg ? "Đang dùng link nhạc nền riêng." : "Mặc định: Nhạc hộp nhạc Giáng sinh Web Audio.";
      }
    }

    function persistDraft() {
      window.TreeStorage.saveDraft(builderTree);
    }

    function resetGiftForm() {
      editingGiftId = null;
      giftForm.reset();
      draftMedia = { image: "", video: "", audio: "" };
      imgStatus.textContent = "";
      vidStatus.textContent = "";
      audStatus.textContent = "";
      giftFormHeading.textContent = "2. Thêm hộp quà mới dưới gốc cây";
      saveGiftBtn.textContent = "+ Thêm hộp quà vào cây thông";
      resetGiftFormBtn.classList.add("hidden");
    }

    function populateGiftFormForEdit(gift) {
      editingGiftId = gift.id;
      recipientInput.value = gift.recipient;
      colorSelect.value = gift.color || "crimson";
      titleInput.value = gift.title;
      messageInput.value = gift.message;

      draftMedia = {
        image: gift.image || "",
        video: gift.video || "",
        audio: gift.audio || ""
      };

      imgUrlInput.value = gift.image && !gift.image.startsWith("data:") ? gift.image : "";
      imgStatus.textContent = gift.image?.startsWith("data:") ? "Đang giữ ảnh tải lên từ máy." : "";

      vidUrlInput.value = gift.video && !gift.video.startsWith("data:") ? gift.video : "";
      vidStatus.textContent = gift.video?.startsWith("data:") ? "Đang giữ video tải lên từ máy." : "";

      audUrlInput.value = gift.audio && !gift.audio.startsWith("data:") ? gift.audio : "";
      audStatus.textContent = gift.audio?.startsWith("data:") ? "Đang giữ âm thanh tải lên từ máy." : "";

      giftFormHeading.textContent = `2. Đang sửa hộp quà của "${gift.recipient}"`;
      saveGiftBtn.textContent = "Lưu thay đổi hộp quà";
      resetGiftFormBtn.classList.remove("hidden");
      recipientInput.focus();
    }

    function renderBuilderGiftList() {
      giftListEl.innerHTML = "";
      giftCountEl.textContent = String(builderTree.gifts.length);
      giftEmptyEl.classList.toggle("hidden", builderTree.gifts.length > 0);

      const frag = document.createDocumentFragment();
      builderTree.gifts.forEach((gift) => {
        const li = document.createElement("li");
        li.className = "builder-gift-item";

        const info = document.createElement("div");
        info.className = "builder-gift-info";

        const titleStrong = document.createElement("strong");
        titleStrong.textContent = `🎁 ${gift.recipient} — ${gift.title}`;

        const attachments = [];
        if (gift.image) attachments.push("Ảnh");
        if (gift.video) attachments.push("Video");
        if (gift.audio) attachments.push("Âm thanh");

        const metaSpan = document.createElement("span");
        metaSpan.textContent =
          attachments.length > 0
            ? `Đính kèm: ${attachments.join(", ")}`
            : "Chỉ gồm lá thư chúc";

        info.appendChild(titleStrong);
        info.appendChild(metaSpan);

        const actions = document.createElement("div");
        actions.className = "builder-gift-actions";

        const previewBtn = document.createElement("button");
        previewBtn.type = "button";
        previewBtn.className = "btn-mini";
        previewBtn.textContent = "Xem trước";
        previewBtn.addEventListener("click", () => {
          builderModal.classList.add("hidden");
          activeTree = cloneTree(builderTree);
          renderActiveTree();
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
        delBtn.addEventListener("click", () => {
          builderTree.gifts = builderTree.gifts.filter((item) => item.id !== gift.id);
          if (editingGiftId === gift.id) resetGiftForm();
          persistDraft();
          renderBuilderGiftList();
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

    // Đồng bộ cài đặt cây thông
    ownerInput.addEventListener("input", () => {
      builderTree.owner = ownerInput.value.trim() || "Bạn thân mến";
      persistDraft();
    });

    greetingInput.addEventListener("input", () => {
      builderTree.greeting =
        greetingInput.value.trim() ||
        "Đêm tuyết an lành — hãy chọn hộp quà mang tên bạn dưới gốc cây nhé!";
      persistDraft();
    });

    bgMusicUrlInput.addEventListener("input", () => {
      builderTree.bgMusic = bgMusicUrlInput.value.trim();
      bgMusicStatus.textContent = builderTree.bgMusic
        ? "Đang dùng link nhạc nền riêng."
        : "Mặc định: Nhạc hộp nhạc Giáng sinh Web Audio.";
      persistDraft();
    });

    bgMusicFileInput.addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        builderTree.bgMusic = await window.TreeStorage.readFileAsDataUrl(file);
        bgMusicUrlInput.value = "";
        bgMusicStatus.textContent = `Đã chọn file nhạc "${file.name}" (${Math.round(file.size / 1024)} KB).`;
        persistDraft();
      } catch (_) {
        bgMusicStatus.textContent = "Không thể đọc file nhạc này.";
      }
    });

    // Chọn ảnh / video / audio cho từng lá thư
    imgUrlInput.addEventListener("input", () => {
      draftMedia.image = imgUrlInput.value.trim();
      if (draftMedia.image) imgStatus.textContent = "Đang dùng link ảnh ngoài.";
    });

    imgFileInput.addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      imgStatus.textContent = "Đang tối ưu kích thước ảnh...";
      try {
        draftMedia.image = await window.TreeStorage.compressImageFile(file);
        imgUrlInput.value = "";
        imgStatus.textContent = `Đã nạp ảnh "${file.name}" (đã nén nhẹ để chia sẻ mượt hơn).`;
      } catch (_) {
        imgStatus.textContent = "Không thể đọc file ảnh này.";
      }
    });

    vidUrlInput.addEventListener("input", () => {
      draftMedia.video = vidUrlInput.value.trim();
      if (draftMedia.video) vidStatus.textContent = "Đang dùng link video ngoài.";
    });

    vidFileInput.addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        draftMedia.video = await window.TreeStorage.readFileAsDataUrl(file);
        vidUrlInput.value = "";
        vidStatus.textContent =
          file.size > 150000
            ? `Đã nạp video "${file.name}" (${Math.round(file.size / 1024)} KB). Lưu ý: file lớn vượt giới hạn URL sẽ chỉ dùng được khi test cục bộ, nên ưu tiên link YouTube/MP4 khi chia sẻ.`
            : `Đã nạp video "${file.name}".`;
      } catch (_) {
        vidStatus.textContent = "Không thể đọc file video này.";
      }
    });

    audUrlInput.addEventListener("input", () => {
      draftMedia.audio = audUrlInput.value.trim();
      if (audMediaHasValue()) audStatus.textContent = "Đang dùng link âm thanh ngoài.";
    });

    function audMediaHasValue() {
      return Boolean(draftMedia.audio);
    }

    audFileInput.addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        draftMedia.audio = await window.TreeStorage.readFileAsDataUrl(file);
        audUrlInput.value = "";
        audStatus.textContent = `Đã nạp file âm thanh "${file.name}" (${Math.round(file.size / 1024)} KB).`;
      } catch (_) {
        audStatus.textContent = "Không thể đọc file âm thanh này.";
      }
    });

    resetGiftFormBtn.addEventListener("click", resetGiftForm);

    giftForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const recipient = recipientInput.value.trim();
      const title = titleInput.value.trim();
      const message = messageInput.value.trim();
      if (!recipient || !title || !message) {
        showToast("Vui lòng nhập đầy đủ Tên người nhận, Tiêu đề và Nội dung thư!");
        return;
      }

      const giftPayload = {
        id: editingGiftId || `gift_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        recipient,
        color: colorSelect.value,
        title,
        message,
        image: imgUrlInput.value.trim() || draftMedia.image || "",
        video: vidUrlInput.value.trim() || draftMedia.video || "",
        audio: audUrlInput.value.trim() || draftMedia.audio || ""
      };

      if (editingGiftId) {
        builderTree.gifts = builderTree.gifts.map((g) => (g.id === editingGiftId ? giftPayload : g));
        showToast(`Đã cập nhật hộp quà cho ${recipient}!`);
      } else {
        builderTree.gifts.push(giftPayload);
        showToast(`Đã thêm hộp quà cho ${recipient} dưới gốc cây!`);
      }

      persistDraft();
      renderBuilderGiftList();
      resetGiftForm();
    });

    // Khôi phục cây mẫu thử
    document.getElementById("restoreSampleBtn")?.addEventListener("click", () => {
      builderTree = window.TreeStorage.getDefaultTree();
      persistDraft();
      syncBuilderHeaderFields();
      renderBuilderGiftList();
      resetGiftForm();
      shareWarningBox.classList.add("hidden");
      shareUrlOutput.value = "";
      shareFeedback.textContent = "Đã khôi phục cây thông mẫu.";
    });

    // Tạo link chia sẻ
    document.getElementById("generateShareBtn")?.addEventListener("click", async () => {
      builderTree.owner = ownerInput.value.trim() || "Bạn thân mến";
      builderTree.greeting =
        greetingInput.value.trim() ||
        "Đêm tuyết an lành — hãy chọn hộp quà mang tên bạn dưới gốc cây nhé!";
      persistDraft();

      const result = await window.TreeStorage.buildShareUrl(builderTree);
      shareUrlOutput.value = result.url;

      if (result.warning) {
        shareWarningBox.textContent = result.warning;
        shareWarningBox.classList.remove("hidden");
      } else {
        shareWarningBox.classList.add("hidden");
      }

      shareFeedback.textContent = result.isLocalOnly
        ? "Đã tạo link cục bộ (test trên trình duyệt này)."
        : "Đã đóng gói cây thông thành đường link chia sẻ!";
    });

    // Sao chép link
    document.getElementById("copyShareBtn")?.addEventListener("click", async () => {
      if (!shareUrlOutput.value) {
        document.getElementById("generateShareBtn")?.click();
        return;
      }
      try {
        if (navigator.clipboard && window.isSecureContext) {
          await navigator.clipboard.writeText(shareUrlOutput.value);
        } else {
          shareUrlOutput.select();
          document.execCommand("copy");
        }
        shareFeedback.textContent = "Đã sao chép link chia sẻ vào bộ nhớ tạm!";
        showToast("Đã sao chép đường link cây thông! 🎄");
      } catch (_) {
        shareFeedback.textContent = "Hãy bôi đen và sao chép đường link ở ô bên cạnh nhé.";
      }
    });

    // Xem cây thông đang tạo ngay trên màn hình chính
    document.getElementById("previewTreeBtn")?.addEventListener("click", () => {
      builderTree.owner = ownerInput.value.trim() || "Bạn thân mến";
      builderTree.greeting =
        greetingInput.value.trim() ||
        "Đêm tuyết an lành — hãy chọn hộp quà mang tên bạn dưới gốc cây nhé!";
      persistDraft();
      activeTree = cloneTree(builderTree);
      openedGiftIds.clear();
      renderActiveTree();
      builderModal.classList.add("hidden");
      showToast("Đã hiển thị cây thông của bạn!");
    });

    openBuilderBtn?.addEventListener("click", () => {
      syncBuilderHeaderFields();
      renderBuilderGiftList();
      builderModal.classList.remove("hidden");
    });

    closeBuilderBtn?.addEventListener("click", () => {
      builderModal.classList.add("hidden");
    });

    builderModal?.addEventListener("click", (e) => {
      if (e.target === builderModal) {
        builderModal.classList.add("hidden");
      }
    });
  }

  // =========================================================================
  // 5. ĐIỀU KHIỂN NHẠC NỀN, HIỆU ỨNG ÂM THANH & TUYẾT RƠI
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
  // 6. KHỞI CHẠY ỨNG DỤNG
  // =========================================================================
  document.addEventListener("DOMContentLoaded", async () => {
    initStars();
    initAudioAndSnowControls();
    initGiftStageEvents();

    const loadedFromUrl = await window.TreeStorage.loadTreeFromUrl();
    const savedDraft = window.TreeStorage.loadDraft();

    if (loadedFromUrl && loadedFromUrl.tree) {
      activeTree = loadedFromUrl.tree;
      builderTree = savedDraft || cloneTree(window.TreeStorage.getDefaultTree());
    } else if (savedDraft) {
      activeTree = savedDraft;
      builderTree = cloneTree(savedDraft);
    } else {
      activeTree = window.TreeStorage.getDefaultTree();
      builderTree = cloneTree(activeTree);
    }

    renderActiveTree();
    initTreeBuilder();
  });
})();
