(function () {
  "use strict";

  const CLOUDFLARE_TUNNEL_URL = "https://api.ialocalchile.cl";
  const IALOCAL_AUTH_KEY = "c7f3b890a1d64e8a";
  const WA_NUMBER = "56922138001";
  const WA_DEFAULT_TEXT = "Hola, tengo una clínica y quiero ver una demo de 10 minutos con IA Local Chile.";
  const CALENDAR_URL = "https://calendar.app.google/k1Hu8wGFyiWpxgQ6A";
  const MAX_MESSAGES = 6;
  const WELCOME_TEXT =
    "¡Hola! Soy el asistente de IA Local Chile. ¿Tienes una clínica y quieres atender WhatsApp 24/7 sin perder pacientes? Pregúntame por planes, horarios o agenda una demo de 10 min.";

  let msgCount = 0;
  let chatHistory = [];
  try {
    chatHistory = JSON.parse(sessionStorage.getItem("wa_chat_history") || "[]");
    if (!Array.isArray(chatHistory)) chatHistory = [];
  } catch (e) {
    chatHistory = [];
  }

  function escapeHtml(value) {
    return String(value || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatChatMessage(text) {
    let safe = escapeHtml(text);
    // Markdown links [label](https://...)
    safe = safe.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, function (_m, label, url) {
      if (url.includes("calendar.app.google") || url.includes("/agendar")) {
        return '<a href="' + url + '" target="_blank" rel="noopener noreferrer" class="chat-calendar-btn">Agendar Demo (10 min)</a>';
      }
      return '<a href="' + url + '" target="_blank" rel="noopener noreferrer" style="color:#2563eb;text-decoration:underline;">' + label + "</a>";
    });
    // Bare Google Calendar link
    safe = safe.replace(
      /(^|\s)(https:\/\/calendar\.app\.google\/[^\s<]+)/g,
      '$1<a href="$2" target="_blank" rel="noopener noreferrer" class="chat-calendar-btn">Agendar Demo (10 min)</a>'
    );
    // Phone number -> WhatsApp link
    safe = safe.replace(
      /(?:\+?56\s?9\s?2213\s?8001)/g,
      '<a href="https://wa.me/' + WA_NUMBER + "?text=" + encodeURIComponent(WA_DEFAULT_TEXT) + '" target="_blank" rel="noopener noreferrer" style="color:#059669;font-weight:700;text-decoration:underline;">+56 9 2213 8001</a>'
    );
    // Bold **text**
    safe = safe.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    // Line breaks
    safe = safe.replace(/\n/g, "<br>");
    return safe;
  }

  function renderHistory() {
    const container = document.getElementById("chat-messages");
    if (!container) return;
    container.innerHTML = "";
    if (chatHistory.length === 0) {
      container.innerHTML =
        '<div class="chat-bubble-ai">' + formatChatMessage(WELCOME_TEXT) + "</div>";
      return;
    }
    chatHistory.forEach(function (msg) {
      const bubble = document.createElement("div");
      if (msg.role === "user") {
        bubble.className = "chat-bubble-user";
        bubble.textContent = msg.content;
      } else {
        bubble.className = "chat-bubble-ai";
        bubble.innerHTML = formatChatMessage(msg.content);
      }
      container.appendChild(bubble);
    });
    container.scrollTop = container.scrollHeight;
  }

  async function sendMessage() {
    const input = document.getElementById("chat-input");
    const container = document.getElementById("chat-messages");
    const waLinkBtn = document.getElementById("wa-link-btn");
    const sendBtn = document.getElementById("wa-chat-send");
    if (!input || !container) return;

    const text = input.value.trim();
    if (!text) return;

    if (msgCount >= MAX_MESSAGES) {
      if (waLinkBtn) waLinkBtn.style.display = "block";
      return;
    }

    input.value = "";
    msgCount += 1;
    chatHistory.push({ role: "user", content: text });
    try {
      sessionStorage.setItem("wa_chat_history", JSON.stringify(chatHistory));
    } catch (e) {}

    const userBubble = document.createElement("div");
    userBubble.className = "chat-bubble-user";
    userBubble.textContent = text;
    container.appendChild(userBubble);

    const typing = document.createElement("div");
    typing.className = "chat-bubble-ai";
    typing.style.color = "#64748b";
    typing.style.fontStyle = "italic";
    typing.textContent = "Escribiendo...";
    container.appendChild(typing);
    container.scrollTop = container.scrollHeight;

    if (sendBtn) sendBtn.disabled = true;

    try {
      const recent = chatHistory.slice(-5).map(function (m) {
        return {
          role: m.role === "ai" ? "assistant" : "user",
          content: m.content,
        };
      });

      const response = await fetch(CLOUDFLARE_TUNNEL_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Bypass-Tunnel-Reminder": "true",
          "X-IALocal-Auth": IALOCAL_AUTH_KEY,
        },
        body: JSON.stringify({ messages: recent }),
      });

      const data = await response.json();
      let botResponse = data.message
        ? data.message.content
        : data.error || "Tuvimos un inconveniente temporal. Escríbenos por WhatsApp al +56 9 2213 8001.";

      const wantsDemo = /^(s[ií]|dale|bueno|ok|agendemos|me interesa|claro|demo|agendar|reuni[oó]n)/i.test(text);
      const mentionsDemo = /agend|reuni[oó]n|cita|demo|calendario/i.test(botResponse);
      if ((wantsDemo || mentionsDemo) && !botResponse.includes("calendar.app.google")) {
        botResponse += "\n\nPuedes elegir tu horario aquí: " + CALENDAR_URL;
      }

      chatHistory.push({ role: "ai", content: botResponse });
      try {
        sessionStorage.setItem("wa_chat_history", JSON.stringify(chatHistory));
      } catch (e) {}

      typing.remove();
      const aiBubble = document.createElement("div");
      aiBubble.className = "chat-bubble-ai";
      aiBubble.innerHTML = formatChatMessage(botResponse);
      container.appendChild(aiBubble);
      container.scrollTop = container.scrollHeight;

      if (msgCount >= MAX_MESSAGES && waLinkBtn) {
        waLinkBtn.style.display = "block";
      }
    } catch (err) {
      typing.remove();
      const errBubble = document.createElement("div");
      errBubble.className = "chat-bubble-ai";
      errBubble.innerHTML = formatChatMessage(
        "No pudimos conectar en este momento. Puedes escribirnos directo por WhatsApp al +56 9 2213 8001."
      );
      container.appendChild(errBubble);
      if (waLinkBtn) waLinkBtn.style.display = "block";
    } finally {
      if (sendBtn) sendBtn.disabled = false;
    }
  }

  function init() {
    renderHistory();

    const waBtn = document.getElementById("wa-btn");
    const waChat = document.getElementById("wa-chat");
    const closeBtn = document.getElementById("wa-chat-close");
    const sendBtn = document.getElementById("wa-chat-send");
    const chatInput = document.getElementById("chat-input");

    if (waBtn && waChat) {
      waBtn.addEventListener("click", function () {
        const isOpen = waChat.style.display === "flex";
        waChat.style.display = isOpen ? "none" : "flex";
        if (!isOpen && chatInput) {
          setTimeout(function () {
            chatInput.focus();
          }, 50);
        }
      });
    }

    if (closeBtn && waChat) {
      closeBtn.addEventListener("click", function () {
        waChat.style.display = "none";
      });
    }

    if (sendBtn) {
      sendBtn.addEventListener("click", sendMessage);
    }

    if (chatInput) {
      chatInput.addEventListener("keydown", function (e) {
        if (e.key === "Enter") {
          e.preventDefault();
          sendMessage();
        }
      });
    }

    // Dismiss bottom-left badge
    const badgeClose = document.getElementById("local-badge-close");
    const badge = document.getElementById("local-badge");
    if (badgeClose && badge) {
      badgeClose.addEventListener("click", function () {
        badge.style.display = "none";
      });
    }

    // QR modal
    const qrModal = document.getElementById("wa-qr-modal");
    const qrOpen = document.getElementById("open-wa-qr");
    const qrClose = document.getElementById("close-wa-qr");
    const qrBackdrop = document.getElementById("wa-qr-backdrop");
    if (qrModal && qrOpen) {
      qrOpen.addEventListener("click", function () {
        qrModal.classList.add("open");
      });
    }
    function closeQr() {
      if (qrModal) qrModal.classList.remove("open");
    }
    if (qrClose) qrClose.addEventListener("click", closeQr);
    if (qrBackdrop) qrBackdrop.addEventListener("click", closeQr);

    // Track booking intent clicks
    document.addEventListener("click", function (e) {
      const target = e.target.closest(".chat-calendar-btn, [data-agendar-track]");
      if (target) {
        try {
          fetch(CLOUDFLARE_TUNNEL_URL + "/api/agendar-intent", {
            method: "POST",
            mode: "no-cors",
            keepalive: true,
          });
        } catch (err) {}
      }
    });

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") closeQr();
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
