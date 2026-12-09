document.addEventListener("DOMContentLoaded", () => {
  document.querySelectorAll('[role="tablist"]').forEach(initTabs);
  document.querySelectorAll(".accordion").forEach(initAccordion);
  const modal = initModal(document.getElementById("modal"));
  initConsultForm(modal);
});

// 저장소
function load(storage, key) {
  try {
    return JSON.parse(storage.getItem(key));
  } catch {
    return null;
  }
}

function save(storage, key, value) {
  storage.setItem(key, JSON.stringify(value));
}

function make(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  el.textContent = text;
  return el;
}

// 탭
function initTabs(tablist) {
  const tabs = [...tablist.querySelectorAll('[role="tab"]')];
  const key = "tab-" + tablist.getAttribute("aria-label");

  function activate(tab, focus = false) {
    tabs.forEach((t) => {
      const on = t === tab;
      t.classList.toggle("is-active", on);
      t.setAttribute("aria-selected", on);
      t.tabIndex = on ? 0 : -1;
      document.getElementById(t.getAttribute("aria-controls")).hidden = !on;
    });
    save(sessionStorage, key, tab.id);
    if (focus) tab.focus();
  }

  tabs.forEach((tab, i) => {
    tab.addEventListener("click", () => activate(tab));
    tab.addEventListener("keydown", (e) => {
      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
      const next = e.key === "ArrowRight" ? i + 1 : i - 1;
      activate(tabs[(next + tabs.length) % tabs.length], true);
    });
  });

  // 새로고침 전에 보던 탭
  const saved = tabs.find((t) => t.id === load(sessionStorage, key));
  if (saved) activate(saved);
}

// 아코디언
function toggleItem(btn, open) {
  btn.setAttribute("aria-expanded", open);
  btn.closest(".accordion-item").classList.toggle("is-open", open);
  btn.querySelector(".accordion-state").textContent = open ? "접기" : "펼치기";
  document.getElementById(btn.getAttribute("aria-controls")).hidden = !open;
}

function initAccordion(list) {
  const single = list.dataset.accordion === "single";
  const buttons = list.querySelectorAll(".accordion-btn");

  list.addEventListener("click", (e) => {
    const btn = e.target.closest(".accordion-btn");
    if (!btn) return;
    const open = btn.getAttribute("aria-expanded") !== "true";

    // single이면 나머지는 닫기
    if (single && open) buttons.forEach((b) => b !== btn && toggleItem(b, false));
    toggleItem(btn, open);
  });
}

// 모달
function initModal(el) {
  if (!el) return null;

  const title = el.querySelector(".modal-title");
  const desc = el.querySelector(".modal-desc");
  const okBtn = el.querySelector(".modal-confirm");
  const cancelBtn = el.querySelector(".modal-cancel");
  const dialog = el.querySelector(".modal-dialog");
  const page = document.querySelector(".wrap");
  let onOk = null;
  let lastFocus = null;

  function open(opt) {
    title.textContent = opt.title;
    desc.textContent = opt.message;
    okBtn.textContent = opt.okText || "확인";
    okBtn.classList.toggle("btn-danger", !!opt.danger);
    cancelBtn.hidden = !opt.cancelText;
    cancelBtn.textContent = opt.cancelText || "";
    onOk = opt.onOk;
    lastFocus = opt.returnTo || document.activeElement;

    el.hidden = false;
    document.body.classList.add("is-modal-open");
    // 모달이 열린 동안 뒤쪽 화면은 클릭·포커스·스크린리더에서 제외
    if (page) page.inert = true;
    (opt.cancelText ? cancelBtn : okBtn).focus();
  }

  function close() {
    el.hidden = true;
    document.body.classList.remove("is-modal-open");
    if (page) page.inert = false;
    if (lastFocus && !lastFocus.disabled) lastFocus.focus();
  }

  el.addEventListener("click", (e) => {
    if (e.target.closest("[data-modal-close]")) close();
  });

  okBtn.addEventListener("click", () => {
    close();
    if (onOk) onOk();
  });

  document.addEventListener("keydown", (e) => {
    if (el.hidden) return;
    if (e.key === "Escape") return close();
    if (e.key !== "Tab") return;

    // Tab 키 포커스가 모달 밖으로 나가지 않도록 처음↔끝을 순환
    const items = [...dialog.querySelectorAll("button")].filter((b) => !b.hidden);
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  });

  return { open };
}

// 고객센터 상담 예약
function initConsultForm(modal) {
  const form = document.getElementById("consult-form");
  if (!form) return;

  const typeSelect = document.getElementById("type");
  const typeHint = document.getElementById("type-hint");
  const tel = document.getElementById("tel");
  const telMsg = document.getElementById("tel-msg");
  const submitBtn = document.getElementById("submit-btn");
  const status = document.getElementById("form-status");
  const myList = document.getElementById("my-list");
  const listEmpty = document.getElementById("list-empty");
  const banner = document.getElementById("draft-banner");
  const bannerText = document.getElementById("draft-text");
  const steps = document.querySelectorAll(".form-step");

  const TYPE_INFO = {
    학적: "학적 상담 · 평일 09:00~18:00",
    수강: "수강·출석 상담 · 평일 09:00~18:00",
    성적: "성적·학점 상담 · 평일 10:00~17:00",
    시스템: "시스템 상담 · 평일 09:00~21:00",
  };
  const PHONE_RE = /^01[016789]-\d{3,4}-\d{4}$/;

  // 작성 중인 값은 sessionStorage, 예약 내역은 localStorage
  const DRAFT = "consult-draft";
  const LIST = "consult-list";

  let list = load(localStorage, LIST) || [];
  let typeChanged = false;

  function formatPhone(value) {
    const d = value.replace(/\D/g, "").slice(0, 11);
    if (d.length < 4) return d;
    if (d.length < 8) return `${d.slice(0, 3)}-${d.slice(3)}`;
    if (d.length < 11) return `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}`;
    return `${d.slice(0, 3)}-${d.slice(3, 7)}-${d.slice(7)}`;
  }

  function setMsg(el, text, kind) {
    el.textContent = text;
    el.classList.toggle("is-valid", kind === "valid");
    el.classList.toggle("is-invalid", kind === "invalid");
  }

  function checkTel() {
    const empty = tel.value === "";
    const valid = PHONE_RE.test(tel.value);

    tel.classList.toggle("is-valid", valid);
    tel.classList.toggle("is-invalid", !empty && !valid);
    submitBtn.disabled = !valid;

    if (empty) setMsg(telMsg, "연락처를 입력해 주세요.");
    else if (valid) setMsg(telMsg, "올바른 연락처입니다.", "valid");
    else setMsg(telMsg, "휴대폰 번호 형식(010-1234-5678)에 맞게 입력해 주세요.", "invalid");
  }

  function setType(type) {
    typeSelect.value = type;
    typeHint.textContent = TYPE_INFO[type];
  }

  // 1 유형 선택 → 2 연락처 입력 → 3 예약하기
  function updateStep() {
    let step = 1;
    if (PHONE_RE.test(tel.value)) step = 3;
    else if (tel.value || typeChanged) step = 2;

    steps.forEach((li) => {
      const n = Number(li.dataset.step);
      li.classList.toggle("is-done", n < step);
      li.classList.toggle("is-current", n === step);
      if (n === step) li.setAttribute("aria-current", "step");
      else li.removeAttribute("aria-current");
    });
    return step;
  }

  function showBanner(text) {
    banner.hidden = !text;
    bannerText.textContent = text || "";
  }

  // 임시 저장
  function saveDraft() {
    const step = updateStep();
    if (!typeChanged && !tel.value) return clearDraft();

    save(sessionStorage, DRAFT, {
      type: typeSelect.value,
      tel: tel.value,
      typeChanged,
      step,
      msg: status.textContent,
      msgClass: status.className,
    });
    showBanner("작성 중인 내용이 임시 저장되고 있습니다.");
  }

  function clearDraft() {
    sessionStorage.removeItem(DRAFT);
    showBanner("");
  }

  function restoreDraft() {
    const draft = load(sessionStorage, DRAFT);
    if (!draft || !TYPE_INFO[draft.type]) return;

    setType(draft.type);
    tel.value = draft.tel;
    typeChanged = draft.typeChanged;
    checkTel();
    status.textContent = draft.msg;
    status.className = draft.msgClass;
    showBanner("새로고침 전에 작성하던 내용을 복구했습니다.");
  }

  function restart() {
    setType("학적");
    tel.value = "";
    typeChanged = false;
    checkTel();
    clearDraft();
    updateStep();
    setMsg(status, "처음부터 다시 작성합니다. 상담 유형을 선택해 주세요.");
    typeSelect.focus();
  }

  function showList() {
    myList.innerHTML = "";
    list.forEach((r, i) => {
      const li = document.createElement("li");
      li.className = r.canceled ? "list-item is-canceled" : "list-item";
      // 저장된 값을 innerHTML로 넣지 않고 textContent로 넣어 HTML 삽입을 막음
      li.append(
        make("span", "badge", r.canceled ? "취소됨" : "예약중"),
        make("strong", "", `${r.label} 상담`),
        make("span", "tel", r.tel),
      );
      const btn = make("button", "", r.canceled ? "다시 예약" : "예약 취소");
      btn.type = "button";
      btn.dataset.i = i;
      btn.setAttribute("aria-label", `${r.label} 상담 ${btn.textContent}`);
      li.append(btn);
      myList.appendChild(li);
    });
    listEmpty.hidden = list.length > 0;
    save(localStorage, LIST, list);
  }

  typeSelect.addEventListener("change", () => {
    typeChanged = true;
    setType(typeSelect.value);
    setMsg(status, "");
    saveDraft();
  });

  tel.addEventListener("input", () => {
    tel.value = formatPhone(tel.value);
    setMsg(status, "");
    checkTel();
    saveDraft();
  });

  document.getElementById("restart-btn").addEventListener("click", restart);

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!PHONE_RE.test(tel.value)) return;

    const type = typeSelect.value;
    const label = typeSelect.selectedOptions[0].text;

    if (list.some((r) => r.type === type && !r.canceled)) {
      setMsg(status, `이미 예약중인 ${label} 상담이 있습니다. 다른 유형을 선택하거나 아래에서 기존 예약을 취소해 주세요.`, "invalid");
      saveDraft();
      return;
    }

    const savedTel = tel.value;
    list.unshift({ type, label, tel: savedTel, canceled: false });
    showList();

    // 예약이 끝났으니 임시값 삭제
    tel.value = "";
    typeChanged = false;
    checkTel();
    clearDraft();
    updateStep();
    setMsg(status, `${label} 상담이 예약되었습니다.`, "valid");

    modal?.open({
      title: "상담 예약 완료",
      message: `${label} 상담이 예약되었습니다.\n연락처: ${savedTel}\n운영시간: ${TYPE_INFO[type]}`,
      returnTo: tel,
    });
  });

  function cancel(i) {
    list[i].canceled = true;
    showList();
    setMsg(status, `${list[i].label} 상담 예약이 취소되었습니다.`);
    myList.querySelector(`[data-i="${i}"]`).focus();
  }

  myList.addEventListener("click", (e) => {
    const btn = e.target.closest("button");
    if (!btn) return;
    const i = Number(btn.dataset.i);
    const r = list[i];

    if (!r.canceled) {
      if (!modal) return cancel(i);
      modal.open({
        title: "예약을 취소할까요?",
        message: `${r.label} 상담 (${r.tel}) 예약을 취소합니다.\n취소한 예약은 '다시 예약'으로 불러올 수 있습니다.`,
        okText: "예약 취소",
        cancelText: "예약 유지",
        danger: true,
        onOk: () => cancel(i),
      });
      return;
    }

    // 다시 예약: 취소한 내용을 폼에 채움
    setType(r.type);
    tel.value = r.tel;
    typeChanged = true;
    checkTel();
    setMsg(status, "예약 정보를 불러왔습니다. '상담 예약'을 눌러 주세요.");
    saveDraft();
    tel.focus();
  });

  document.getElementById("reservation").addEventListener("click", () => typeSelect.focus());

  showList();
  restoreDraft();
  updateStep();
}
