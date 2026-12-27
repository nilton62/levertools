(function () {
  function pad(value) {
    return String(Math.max(0, Math.floor(value))).padStart(2, "0");
  }

  document.querySelectorAll("[data-countdown]").forEach(function (element) {
    var target = new Date(element.getAttribute("data-target") || "").getTime();
    if (!isFinite(target)) return;

    function tick() {
      var diff = Math.max(0, target - Date.now());
      var days = Math.floor(diff / 86400000);
      var hours = Math.floor((diff % 86400000) / 3600000);
      var minutes = Math.floor((diff % 3600000) / 60000);
      var seconds = Math.floor((diff % 60000) / 1000);

      var values = {
        days: days,
        hours: hours,
        minutes: minutes,
        seconds: seconds,
      };

      Object.keys(values).forEach(function (unit) {
        var node = element.querySelector('[data-countdown-unit="' + unit + '"]');
        if (node) node.textContent = pad(values[unit]);
      });
    }

    tick();
    window.setInterval(tick, 1000);
  });

  document.querySelectorAll("[data-lp-modal]").forEach(function (button) {
    button.addEventListener("click", function () {
      var dialog = document.getElementById(button.getAttribute("data-lp-modal"));
      if (!dialog) return;
      if (typeof dialog.showModal === "function") dialog.showModal();
      else dialog.setAttribute("open", "");
    });
  });

  document.querySelectorAll("dialog.lp-modal").forEach(function (dialog) {
    dialog.addEventListener("click", function (event) {
      if (event.target === dialog) dialog.close();
    });

    var close = dialog.querySelector("[data-lp-modal-close]");
    if (close) close.addEventListener("click", function () {
      dialog.close();
    });
  });

  document.querySelectorAll('form[data-lp-form="true"]').forEach(function (form) {
    form.addEventListener("submit", function (event) {
      event.preventDefault();

      var input = form.querySelector('input[name="email"]');
      var status = form.querySelector("[data-lp-status]");
      if (!input || !status) return;

      var value = input.value.trim();
      var valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

      if (!valid) {
        status.textContent = "Revisa tu email.";
        status.setAttribute("data-error", "true");
        input.focus();
        return;
      }

      var webhook = form.getAttribute("data-lp-webhook") || "";
      var successMessage =
        form.getAttribute("data-success-message") || "¡Listo! Revisa tu correo.";

      function showSuccess() {
        status.removeAttribute("data-error");
        status.textContent = successMessage;
        form.reset();
      }

      if (!webhook) {
        showSuccess();
        return;
      }

      status.removeAttribute("data-error");
      status.textContent = "Enviando...";

      var consent = form.querySelector('input[name="consent"]');
      fetch(webhook, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: value,
          consent: consent ? consent.checked : undefined,
          page: window.location.href,
        }),
      })
        .then(function (response) {
          if (!response.ok) throw new Error("webhook");
          showSuccess();
        })
        .catch(function () {
          status.textContent = "No pudimos enviar. Intenta de nuevo.";
          status.setAttribute("data-error", "true");
        });
    });
  });
})();
