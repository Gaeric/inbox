const STEP_META = {
  E: {
    display: "E 步骤",
    options: ["瓶奶", "母乳", "流食", "固体食物"],
    itemPlaceholder: "请输入本次 E 的细则标题",
    detailPlaceholder: "补充本次 E 的详细说明、结果或备注...",
  },
  A: {
    display: "A 步骤",
    options: ["锻炼", "外出", "发呆"],
    itemPlaceholder: "请输入本次 A 的细则标题",
    detailPlaceholder: "补充本次 A 的详细说明、结果或备注...",
  },
  S: {
    display: "S 步骤",
    options: ["小睡", "长睡"],
    itemPlaceholder: "请输入本次 S 的细则标题",
    detailPlaceholder: "补充本次 S 的详细说明、结果或备注...",
  },
  Y: {
    display: "Y 步骤",
    options: [],
    itemPlaceholder: "请输入本次 Y 的细则标题",
    detailPlaceholder: "补充本次 Y 的详细说明、结果或备注...",
  },
};

const dial = document.getElementById("dial");
const dialTip = document.getElementById("dialTip");
const hourHand = document.getElementById("hourHand");
const minuteHand = document.getElementById("minuteHand");
const secondHand = document.getElementById("secondHand");

const nextStepBadge = document.getElementById("nextStepBadge");
const nextStepReason = document.getElementById("nextStepReason");

const reviewDateInput = document.getElementById("reviewDate");
const reviewBtn = document.getElementById("reviewBtn");
const reviewTodayBtn = document.getElementById("reviewTodayBtn");
const reviewTitle = document.getElementById("reviewTitle");
const recordList = document.getElementById("recordList");

const recordModal = document.getElementById("recordModal");
const modalTitle = document.getElementById("modalTitle");
const closeModalBtn = document.getElementById("closeModalBtn");
const cancelBtn = document.getElementById("cancelBtn");
const recordForm = document.getElementById("recordForm");

const stepInput = document.getElementById("stepInput");
const stepLabel = document.getElementById("stepLabel");
const presetChoiceInput = document.getElementById("presetChoiceInput");
const presetOptions = document.getElementById("presetOptions");
const presetHint = document.getElementById("presetHint");
const itemInput = document.getElementById("itemInput");
const detailInput = document.getElementById("detailInput");
const happenedAtInput = document.getElementById("happenedAtInput");

const toast = document.getElementById("toast");

let toastTimer = null;

// ------------------------
// 通用工具函数
// ------------------------

function pad(num) {
  return String(num).padStart(2, "0");
}

function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function nowDateTimeLocalStr() {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function formatDateTime(value) {
  if (!value) return "";
  return value.replace("T", " ").slice(0, 16);
}

function escapeHtml(value = "") {
  return value.replace(/[&<>"']/g, (char) => {
    const map = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return map[char];
  });
}

function nl2br(value = "") {
  return escapeHtml(value).replace(/\n/g, "<br>");
}

function showToast(message, isError = false) {
  clearTimeout(toastTimer);

  toast.textContent = message;
  toast.classList.remove("hidden");
  toast.classList.add("show");
  toast.classList.toggle("error", isError);

  toastTimer = setTimeout(() => {
    toast.classList.remove("show");
    setTimeout(() => {
      toast.classList.add("hidden");
    }, 180);
  }, 2200);
}

// ------------------------
// 时钟逻辑
// ------------------------

function updateClock() {
  const now = new Date();
  const second = now.getSeconds();
  const minute = now.getMinutes();
  const hour = now.getHours() % 12;

  const secondDeg = second * 6;
  const minuteDeg = minute * 6 + second * 0.1;
  const hourDeg = hour * 30 + minute * 0.5;

  hourHand.style.transform = `translateX(-50%) rotate(${hourDeg}deg)`;
  minuteHand.style.transform = `translateX(-50%) rotate(${minuteDeg}deg)`;
  secondHand.style.transform = `translateX(-50%) rotate(${secondDeg}deg)`;
}

// ------------------------
// 表盘展开 / 收起
// ------------------------

function setDialOpen(open) {
  dial.classList.toggle("expanded", open);
  dialTip.textContent = open
    ? "请选择一个步骤区域"
    : "点击表盘展开 E / A / S / Y 四个区域";
}

function toggleDial() {
  const isOpen = dial.classList.contains("expanded");
  setDialOpen(!isOpen);
}

function setSuggestedQuadrant(step) {
  document.querySelectorAll(".quadrant").forEach((btn) => {
    btn.classList.toggle("suggested", btn.dataset.step === step);
  });
}

function clearPresetSelection() {
  presetChoiceInput.value = "";
  document.querySelectorAll(".preset-option").forEach((btn) => {
    btn.classList.remove("active");
  });
}
function selectPresetOption(value) {
  presetChoiceInput.value = value;
  itemInput.value = value;
  document.querySelectorAll(".preset-option").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.value === value);
  });
}
function renderPresetOptions(step) {
  const meta = STEP_META[step] || STEP_META.E;
  const options = meta.options || [];
  presetOptions.innerHTML = "";
  presetHint.textContent = "";
  if (!options.length) {
    presetHint.textContent = "这个步骤当前没有预设选项，请直接手动输入。";
    return;
  }
  presetHint.textContent =
    "点选一个预设项可自动填入下方“细则标题”，也可以继续手动修改。";
  options.forEach((value) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "preset-option";
    btn.dataset.value = value;
    btn.textContent = value;
    btn.addEventListener("click", () => {
      selectPresetOption(value);
    });
    presetOptions.appendChild(btn);
  });
}

// ------------------------
// 弹窗逻辑
// ------------------------
function openRecordModal(step) {
  const meta = STEP_META[step] || STEP_META.E;
  stepInput.value = step;
  stepLabel.value = meta.display;
  modalTitle.textContent = `记录 ${step} 步骤`;
  presetChoiceInput.value = "";
  itemInput.value = "";
  detailInput.value = "";
  itemInput.placeholder = meta.itemPlaceholder;
  detailInput.placeholder = meta.detailPlaceholder;
  happenedAtInput.value = nowDateTimeLocalStr();
  renderPresetOptions(step);
  recordModal.classList.remove("hidden");
  setDialOpen(false);
  setTimeout(() => {
    itemInput.focus();
  }, 50);
}

function closeRecordModal() {
  recordModal.classList.add("hidden");
}

// ------------------------
// API：建议下一步
// ------------------------

async function loadNextStep() {
  try {
    const response = await fetch(
      `/api/next-step?date=${encodeURIComponent(todayStr())}`,
    );
    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "获取建议步骤失败");
    }

    const step = data.suggested_step;

    nextStepBadge.textContent = step;
    nextStepBadge.className = `step-badge step-${step.toLowerCase()}`;
    nextStepReason.textContent = data.reason;
    setSuggestedQuadrant(step);
  } catch (error) {
    nextStepBadge.textContent = "?";
    nextStepBadge.className = "step-badge neutral";
    nextStepReason.textContent = error.message || "获取建议失败";
  }
}

// ------------------------
// API：读取某天记录
// ------------------------

function renderRecords(records, date) {
  reviewTitle.textContent = `${date} 记录（${records.length}）`;

  if (!records.length) {
    recordList.innerHTML = `<div class="empty-card">这一天还没有记录</div>`;
    return;
  }

  recordList.innerHTML = records
    .map((record) => {
      const step = (record.step || "").toUpperCase();
      const stepClass = ["E", "A", "S", "Y"].includes(step)
        ? `step-${step.toLowerCase()}`
        : "neutral";

      const item = escapeHtml(record.item || "");
      const detail = record.detail
        ? `<div class="record-detail">${nl2br(record.detail)}</div>`
        : "";

      const time = escapeHtml(formatDateTime(record.created_at || ""));

      return `
                <div class="record-card">
                    <div class="record-card-top">
                        <span class="step-badge ${stepClass}">${escapeHtml(step)}</span>
                        <span class="record-time">${time}</span>
                    </div>
                    <div class="record-item">${item}</div>
                    ${detail}
                </div>
            `;
    })
    .join("");
}

async function fetchRecords(date) {
  const queryDate = date || todayStr();

  try {
    const response = await fetch(
      `/api/records?date=${encodeURIComponent(queryDate)}`,
    );
    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "获取记录失败");
    }

    renderRecords(data.records || [], queryDate);
  } catch (error) {
    reviewTitle.textContent = `${queryDate} 记录`;
    recordList.innerHTML = `<div class="empty-card">${escapeHtml(error.message || "读取失败")}</div>`;
  }
}

// ------------------------
// API：新增记录
// ------------------------

async function submitRecord(event) {
  event.preventDefault();

  const payload = {
    step: stepInput.value.trim(),
    preset_choice: presetChoiceInput.value.trim(),
    item: itemInput.value.trim(),
    detail: detailInput.value.trim(),
    happened_at: happenedAtInput.value.trim(),
  };

  if (!payload.item) {
    showToast("请填写细则标题", true);
    return;
  }

  try {
    const response = await fetch("/api/records", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "保存失败");
    }

    showToast("记录已保存");
    recordForm.reset();
    closeRecordModal();

    await loadNextStep();

    const activeDate = reviewDateInput.value || todayStr();
    await fetchRecords(activeDate);
  } catch (error) {
    showToast(error.message || "保存失败", true);
  }
}

// ------------------------
// 事件绑定
// ------------------------
itemInput.addEventListener("input", () => {
  const selected = presetChoiceInput.value.trim();
  const current = itemInput.value.trim();
  if (selected && current !== selected) {
    clearPresetSelection();
  }
});

dial.addEventListener("click", () => {
  toggleDial();
});

dial.addEventListener("keydown", (event) => {
  if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    toggleDial();
  }
});

document.querySelectorAll(".quadrant").forEach((btn) => {
  btn.addEventListener("click", (event) => {
    event.stopPropagation();
    const step = btn.dataset.step;
    openRecordModal(step);
  });
});

document.addEventListener("click", (event) => {
  if (!dial.contains(event.target)) {
    setDialOpen(false);
  }
});

closeModalBtn.addEventListener("click", closeRecordModal);
cancelBtn.addEventListener("click", closeRecordModal);

recordModal.addEventListener("click", (event) => {
  if (event.target.dataset.close === "1") {
    closeRecordModal();
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    closeRecordModal();
    setDialOpen(false);
  }
});

recordForm.addEventListener("submit", submitRecord);

reviewBtn.addEventListener("click", () => {
  const date = reviewDateInput.value || todayStr();
  fetchRecords(date);
});

reviewTodayBtn.addEventListener("click", () => {
  reviewDateInput.value = todayStr();
  fetchRecords(reviewDateInput.value);
});

reviewDateInput.addEventListener("change", () => {
  const date = reviewDateInput.value || todayStr();
  fetchRecords(date);
});

// ------------------------
// 初始化
// ------------------------

function init() {
  reviewDateInput.value = todayStr();

  updateClock();
  setInterval(updateClock, 1000);

  loadNextStep();
  fetchRecords(reviewDateInput.value);
}

init();
