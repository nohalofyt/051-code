// 051 CODE — página de apresentação: pequenos aprimoramentos progressivos.
// A página funciona sem JavaScript; isto só adiciona polimento.
(() => {
  "use strict";

  // Cabeçalho ganha fundo de vidro depois de rolar um pouco.
  const nav = document.getElementById("nav");
  if (nav) {
    const onScroll = () => nav.classList.toggle("scrolled", window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
  }

  // Botões "Copiar" dos blocos de código, comandos e convite.
  const copyText = async (text) => {
    if (navigator.clipboard && window.isSecureContext) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch {
        // cai no fallback abaixo
      }
    }
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.top = "-1000px";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch {
      ok = false;
    }
    area.remove();
    return ok;
  };

  document.querySelectorAll("button.copy-btn[data-copy]").forEach((btn) => {
    const label = btn.querySelector(".copy-label");
    const original = label ? label.textContent : "";
    let timer = 0;
    btn.addEventListener("click", async () => {
      const ok = await copyText(btn.getAttribute("data-copy") || "");
      if (!label) return;
      window.clearTimeout(timer);
      if (ok) {
        label.textContent = "Copiado!";
        btn.classList.add("copied");
      } else {
        label.textContent = "Copie manualmente";
      }
      timer = window.setTimeout(() => {
        label.textContent = original;
        btn.classList.remove("copied");
      }, 1900);
    });
  });

  // Menu móvel: fecha ao escolher um destino ou clicar fora.
  const menu = document.querySelector(".nav-menu");
  if (menu) {
    menu.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", () => menu.removeAttribute("open"));
    });
    document.addEventListener("click", (event) => {
      if (menu.hasAttribute("open") && !menu.contains(event.target)) {
        menu.removeAttribute("open");
      }
    });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && menu.hasAttribute("open")) {
        menu.removeAttribute("open");
      }
    });
  }

  // Revelação suave das seções ao entrar na viewport.
  const revealItems = document.querySelectorAll(".reveal");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!("IntersectionObserver" in window) || reduceMotion) {
    revealItems.forEach((el) => el.classList.add("in"));
  } else {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("in");
            observer.unobserve(entry.target);
          }
        });
      },
      { rootMargin: "0px 0px -7% 0px", threshold: 0.05 },
    );
    revealItems.forEach((el) => observer.observe(el));
  }

  // Ano do rodapé.
  const year = document.getElementById("year");
  if (year) year.textContent = String(new Date().getFullYear());
})();
