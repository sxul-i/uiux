document.addEventListener("DOMContentLoaded", () => {
  document.querySelectorAll('[role="tablist"]').forEach(initTabs);
  document.querySelectorAll(".accordion").forEach(initAccordion);
  const modal = initModal(document.getElementById("modal"));

  initConsultForm(modal);
});

/* =========================================================
   공통 컴포넌트: 탭
   ========================================================= */
function initTabs(tablist) {
  const tabs = Array.from(tablist.querySelectorAll('[role="tab"]'));

  function activateTab(tab, moveFocus = false) {
    tabs.forEach((t) => {
      const selected = t === tab;
      t.classList.toggle("is-active", selected);
      t.setAttribute("aria-selected", String(selected));
      t.tabIndex = selected ? 0 : -1;

      const panel = document.getElementById(t.getAttribute("aria-controls"));
      if (panel) panel.hidden = !selected;
    });
    if (moveFocus) tab.focus();
  }

  tabs.forEach((tab, i) => {
    tab.addEventListener("click", () => activateTab(tab));

    // 키보드: 좌/우 화살표로 탭 이동
    tab.addEventListener("keydown", (e) => {
      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
      const dir = e.key === "ArrowRight" ? 1 : -1;
      activateTab(tabs[(i + dir + tabs.length) % tabs.length], true);
    });
  });
}

/* =========================================================
   공통 컴포넌트: 아코디언
   ========================================================= */

function setAccordionItem(btn, open) {
  const panel = document.getElementById(btn.getAttribute("aria-controls"));
  btn.setAttribute("aria-expanded", String(open));
  btn.closest(".accordion-item").classList.toggle("is-open", open);
  btn.querySelector(".accordion-state").textContent = open ? "접기" : "펼치기";
  panel.hidden = !open;
}

function initAccordion(root) {
  const single = root.dataset.accordion === "single";
  const buttons = Array.from(root.querySelectorAll(".accordion-btn"));

  root.addEventListener("click", (e) => {
    const btn = e.target.closest(".accordion-btn");
    if (!btn) return;

    const willOpen = btn.getAttribute("aria-expanded") !== "true";

    if (single && willOpen) {
      buttons.forEach((b) => {
        if (b !== btn) setAccordionItem(b, false);
      });
    }
    setAccordionItem(btn, willOpen);
  });
}

/* =========================================================
   공통 컴포넌트: 모달
   ========================================================= */
function initModal(el) {
  if (!el) return null; // 모달이 없는 페이지

  const titleEl = el.querySelector(".modal-title");
  const descEl = el.querySelector(".modal-desc");
  const confirmBtn = el.querySelector(".modal-confirm");
  const cancelBtn = el.querySelector(".modal-cancel");

  let confirmAction = null; // 확인 버튼을 눌렀을 때 실행할 함수
  let returnFocus = null; // 닫은 뒤 포커스를 돌려줄 요소

  function open({
    title,
    message,
    confirmText = "확인",
    cancelText = "",
    danger = false,
    onConfirm = null,
    focusAfter = null,
  }) {
    titleEl.textContent = title;
    descEl.textContent = message;
    confirmBtn.textContent = confirmText;
    confirmBtn.classList.toggle("btn-danger", danger);

    cancelBtn.hidden = !cancelText;
    cancelBtn.textContent = cancelText;

    confirmAction = onConfirm;
    returnFocus = focusAfter || document.activeElement;

    el.hidden = false;
    document.body.classList.add("is-modal-open");

    (cancelText ? cancelBtn : confirmBtn).focus();
  }

  function close() {
    el.hidden = true;
    document.body.classList.remove("is-modal-open");
    if (returnFocus && returnFocus.isConnected && !returnFocus.disabled) {
      returnFocus.focus();
    }
  }

  // 배경, ×, 닫기 버튼 클릭
  el.addEventListener("click", (e) => {
    if (e.target.closest("[data-modal-close]")) close();
  });

  confirmBtn.addEventListener("click", () => {
    const action = confirmAction;
    close();
    if (action) action();
  });

  // Esc로 닫기, Tab 키는 모달 안에서만 순환
  document.addEventListener("keydown", (e) => {
    if (el.hidden) return;

    if (e.key === "Escape") {
      close();
      return;
    }
    if (e.key !== "Tab") return;

    const focusable = Array.from(el.querySelectorAll("button")).filter(
      (b) => !b.hidden,
    );
    const first = focusable[0];
    const last = focusable[focusable.length - 1];

    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  });

  return { open, close };
}

/* =========================================================
   고객센터: 상담 예약 폼
   ========================================================= */
function initConsultForm(modal) {
  const form = document.getElementById("consult-form");
  if (!form) return; // 상담 폼이 없는 페이지

  const typeSelect = document.getElementById("type");
  const typeHint = document.getElementById("type-hint");
  const tel = document.getElementById("tel");
  const telMsg = document.getElementById("tel-msg");
  const submitBtn = document.getElementById("submit-btn");
  const formStatus = document.getElementById("form-status");
  const myList = document.getElementById("my-list");
  const listEmpty = document.getElementById("list-empty");
  const reservation = document.getElementById("reservation");

  const TYPE_INFO = {
    학적: "학적 상담 · 평일 09:00~18:00",
    수강: "수강·출석 상담 · 평일 09:00~18:00",
    성적: "성적·학점 상담 · 평일 10:00~17:00",
    시스템: "시스템 상담 · 평일 09:00~21:00",
  };
  const PHONE_RE = /^01[016789]-\d{3,4}-\d{4}$/;

  // 예약 내역 (새로고침하면 초기화)
  let list = [];

  function formatPhone(value) {
    const d = value.replace(/\D/g, "").slice(0, 11);
    if (d.length < 4) return d;
    if (d.length < 8) return `${d.slice(0, 3)}-${d.slice(3)}`;
    if (d.length <= 10)
      return `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}`;
    return `${d.slice(0, 3)}-${d.slice(3, 7)}-${d.slice(7)}`;
  }

  function setMsg(el, text, kind) {
    el.textContent = text;
    el.classList.toggle("is-valid", kind === "valid");
    el.classList.toggle("is-invalid", kind === "invalid");
  }

  // 연락처 검사
  function checkTel() {
    const empty = tel.value === "";
    const valid = PHONE_RE.test(tel.value);

    tel.classList.toggle("is-valid", valid);
    tel.classList.toggle("is-invalid", !empty && !valid);
    submitBtn.disabled = !valid;

    if (empty) setMsg(telMsg, "연락처를 입력해 주세요.");
    else if (valid) setMsg(telMsg, "올바른 연락처입니다.", "valid");
    else
      setMsg(
        telMsg,
        "휴대폰 번호 형식(010-1234-5678)에 맞게 입력해 주세요.",
        "invalid",
      );
  }

  // 예약 내역 목록 그리기
  function showList() {
    myList.innerHTML = "";
    list.forEach((r, i) => {
      const li = document.createElement("li");
      li.className = r.canceled ? "list-item is-canceled" : "list-item";
      li.innerHTML = `
        <span class="badge">${r.canceled ? "취소됨" : "예약중"}</span>
        <strong>${r.label} 상담</strong>
        <span class="tel">${r.tel}</span>
        <button type="button" data-i="${i}">${r.canceled ? "다시 예약" : "예약 취소"}</button>`;
      myList.appendChild(li);
    });
    listEmpty.hidden = list.length > 0; // 내역이 없으면 안내 표시
  }

  typeSelect.addEventListener("change", () => {
    typeHint.textContent = TYPE_INFO[typeSelect.value];
    setMsg(formStatus, "");
  });

  tel.addEventListener("input", () => {
    tel.value = formatPhone(tel.value);
    setMsg(formStatus, "");
    checkTel();
  });

  // 예약 버튼
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!PHONE_RE.test(tel.value)) return;

    const type = typeSelect.value;
    const label = typeSelect.options[typeSelect.selectedIndex].text;

    const dup = list.some((r) => r.type === type && !r.canceled);
    if (dup) {
      setMsg(
        formStatus,
        `이미 예약중인 ${label} 상담이 있습니다. 다른 유형을 선택하거나 아래에서 기존 예약을 취소해 주세요.`,
        "invalid",
      );
      return;
    }

    const savedTel = tel.value;
    list.unshift({ type, label, tel: savedTel, canceled: false });
    showList();
    setMsg(formStatus, `${label} 상담이 예약되었습니다.`, "valid");

    // 다음 예약을 위해 연락처 초기화
    tel.value = "";
    checkTel();

    // 모달(알림형): 예약 내용 안내
    if (modal) {
      modal.open({
        title: "상담 예약 완료",
        message: `${label} 상담이 예약되었습니다.\n연락처: ${savedTel}\n운영시간: ${TYPE_INFO[type]}`,
        confirmText: "확인",
        focusAfter: tel,
      });
    }
  });

  // 실제로 예약을 취소하는 함수
  function cancelReservation(i) {
    list[i].canceled = true;
    showList();
    setMsg(formStatus, `${list[i].label} 상담 예약이 취소되었습니다.`);
    myList.querySelector(`[data-i="${i}"]`).focus();
  }

  // 예약 취소 다시 예약
  myList.addEventListener("click", (e) => {
    const btn = e.target.closest("button");
    if (!btn) return;
    const i = Number(btn.dataset.i);
    const r = list[i];

    if (!r.canceled) {
      if (!modal) return cancelReservation(i);
      modal.open({
        title: "예약을 취소할까요?",
        message: `${r.label} 상담 (${r.tel}) 예약을 취소합니다.\n취소한 예약은 '다시 예약'으로 폼에 불러올 수 있습니다.`,
        confirmText: "예약 취소",
        cancelText: "닫기",
        danger: true,
        onConfirm: () => cancelReservation(i),
      });
    } else {
      typeSelect.value = r.type;
      typeHint.textContent = TYPE_INFO[r.type];
      tel.value = r.tel;
      checkTel();
      setMsg(
        formStatus,
        "예약 정보를 불러왔습니다. '상담 예약'을 눌러 주세요.",
      );
      tel.focus();
    }
  });

  // 내역이 없을 때 다음 행동: 폼으로 이동
  reservation.addEventListener("click", () => typeSelect.focus());

  showList();
}
