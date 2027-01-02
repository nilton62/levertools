import { useQuery } from "@tanstack/react-query";
import {
  Check,
  Copy,
  Eye,
  Loader2,
  Monitor,
  Palette,
  RotateCcw,
  Smartphone,
  Tablet,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";

import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { CornerMarks } from "@/components/ui/corner-marks";
import { ApiError, api } from "@/lib/api/client";
import type {
  AdcomboOffer,
  FreeformArtifact,
  FreeformBlock,
  FreeformBlockRequest,
  FreeformField,
  FreeformPatch,
} from "@/lib/api/types";
import { FreeformPromptModal } from "./freeform-prompt-modal";

const MAX_IMAGE_BYTES = 250 * 1024;
const PALETTE_PATCH_NODE_ID = "__palette__";
const ADCOMBO_ORDER_ACTION = "/api/public/adcombo/orders";

const EDITOR_RUNTIME = String.raw`
(function () {
  var patches = window.__LT_PATCHES__ || [];
  function find(id) {
    if (!id) return null;
    var selector = '[data-lt-id="' + String(id).replace(/"/g, '\\"') + '"]';
    return document.querySelector(selector);
  }
  // Desplaza SOLO el documento del iframe. No usar scrollIntoView aqui: en un
  // iframe propaga el scroll a los contenedores del builder (main/ventana),
  // ocultando el header y dejando espacio vacio.
  function scrollInside(el) {
    if (!el) return;
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var rect = el.getBoundingClientRect();
    var offset = window.pageYOffset || document.documentElement.scrollTop || 0;
    var top = Math.max(0, rect.top + offset - 16);
    try {
      window.scrollTo({ top: top, behavior: reduce ? 'auto' : 'smooth' });
    } catch (error) {
      window.scrollTo(0, top);
    }
  }
  function scrollToAnchor(value) {
    if (!value || value.charAt(0) !== '#') return false;
    var target = document.getElementById(value.slice(1));
    if (!target) return false;
    scrollInside(target);
    return true;
  }

  var styleSources = Array.prototype.slice.call(document.querySelectorAll('style')).map(function (el) {
    return { el: el, text: el.textContent || '' };
  });
  var attrSnapshots = [];
  Array.prototype.forEach.call(document.querySelectorAll('[style],[fill],[stroke],[color],[bgcolor]'), function (el) {
    ['style', 'fill', 'stroke', 'color', 'bgcolor'].forEach(function (name) {
      if (el.hasAttribute(name)) attrSnapshots.push({ el: el, name: name, value: el.getAttribute(name) || '' });
    });
  });
  var colorTokenRe = /rgba?\([^)]*\)|hsla?\([^)]*\)|#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{4}|[0-9a-f]{3})(?![0-9a-f])/gi;
  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }
  function colorPart(value) {
    var rounded = Math.round(clamp(value, 0, 255)).toString(16);
    return rounded.length < 2 ? '0' + rounded : rounded;
  }
  function colorToHex(r, g, b) {
    return '#' + colorPart(r) + colorPart(g) + colorPart(b);
  }
  function hslToRgb(h, s, l) {
    var hue = (((h % 360) + 360) % 360) / 360;
    if (s === 0) return [l * 255, l * 255, l * 255];
    var q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    var p = 2 * l - q;
    function channel(t) {
      var value = t;
      if (value < 0) value += 1;
      if (value > 1) value -= 1;
      if (value < 1 / 6) return p + (q - p) * 6 * value;
      if (value < 1 / 2) return q;
      if (value < 2 / 3) return p + (q - p) * (2 / 3 - value) * 6;
      return p;
    }
    return [channel(hue + 1 / 3) * 255, channel(hue) * 255, channel(hue - 1 / 3) * 255];
  }
  function parseColorToken(token) {
    var text = String(token || '').trim();
    if (!text) return null;
    if (text.charAt(0) === '#') {
      var hex = text.slice(1);
      var r, g, b, a = 1;
      if (hex.length === 3 || hex.length === 4) {
        r = parseInt(hex.charAt(0) + hex.charAt(0), 16);
        g = parseInt(hex.charAt(1) + hex.charAt(1), 16);
        b = parseInt(hex.charAt(2) + hex.charAt(2), 16);
        if (hex.length === 4) a = parseInt(hex.charAt(3) + hex.charAt(3), 16) / 255;
      } else if (hex.length === 6 || hex.length === 8) {
        r = parseInt(hex.slice(0, 2), 16);
        g = parseInt(hex.slice(2, 4), 16);
        b = parseInt(hex.slice(4, 6), 16);
        if (hex.length === 8) a = parseInt(hex.slice(6, 8), 16) / 255;
      } else {
        return null;
      }
      if (isNaN(r) || isNaN(g) || isNaN(b) || isNaN(a)) return null;
      return { r: r, g: g, b: b, a: a, hex: colorToHex(r, g, b) };
    }
    var rgb = /^rgba?\(\s*([\d.]+%?)\s*[,\s]\s*([\d.]+%?)\s*[,\s]\s*([\d.]+%?)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/i.exec(text);
    if (rgb) {
      function channel(raw) {
        return raw.indexOf('%') >= 0 ? clamp(parseFloat(raw) * 2.55, 0, 255) : clamp(parseFloat(raw), 0, 255);
      }
      function alpha(raw) {
        if (raw === undefined) return 1;
        return raw.indexOf('%') >= 0 ? clamp(parseFloat(raw) / 100, 0, 1) : clamp(parseFloat(raw), 0, 1);
      }
      r = channel(rgb[1]);
      g = channel(rgb[2]);
      b = channel(rgb[3]);
      a = alpha(rgb[4]);
      if (isNaN(r) || isNaN(g) || isNaN(b) || isNaN(a)) return null;
      return { r: r, g: g, b: b, a: a, hex: colorToHex(r, g, b) };
    }
    var hsl = /^hsla?\(\s*([+-]?[\d.]+)(?:deg)?\s*[,\s]\s*([\d.]+)%\s*[,\s]\s*([\d.]+)%(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/i.exec(text);
    if (hsl) {
      var h = parseFloat(hsl[1]);
      var s = clamp(parseFloat(hsl[2]) / 100, 0, 1);
      var l = clamp(parseFloat(hsl[3]) / 100, 0, 1);
      var rawAlpha = hsl[4];
      a = rawAlpha === undefined ? 1 : rawAlpha.indexOf('%') >= 0 ? clamp(parseFloat(rawAlpha) / 100, 0, 1) : clamp(parseFloat(rawAlpha), 0, 1);
      if (isNaN(h) || isNaN(s) || isNaN(l) || isNaN(a)) return null;
      var parts = hslToRgb(h, s, l);
      return { r: parts[0], g: parts[1], b: parts[2], a: a, hex: colorToHex(parts[0], parts[1], parts[2]) };
    }
    return null;
  }
  function rewriteColors(text, map) {
    if (!text || !map) return text;
    if (!Object.keys(map).length) return text;
    return text.replace(colorTokenRe, function (token) {
      var color = parseColorToken(token);
      if (!color) return token;
      var nextHex = map[color.hex];
      if (!nextHex) return token;
      var next = parseColorToken(nextHex);
      if (!next) return token;
      if (color.a >= 0.999) return next.hex;
      return 'rgba(' + Math.round(next.r) + ', ' + Math.round(next.g) + ', ' + Math.round(next.b) + ', ' + String(Number(color.a.toFixed(3))) + ')';
    });
  }
  function applyPaletteMap(map) {
    var palette = map && typeof map === 'object' ? map : {};
    styleSources.forEach(function (source) {
      source.el.textContent = rewriteColors(source.text, palette);
    });
    attrSnapshots.forEach(function (item) {
      item.el.setAttribute(item.name, rewriteColors(item.value, palette));
    });
  }
  function applyAllPatches(list) {
    var palette = {};
    (list || []).forEach(function (patch) {
      if (patch && patch.field === 'palette' && patch.value && typeof patch.value === 'object') {
        palette = patch.value;
      }
    });
    applyPaletteMap(palette);
    (list || []).forEach(function (patch) {
      if (patch && patch.field !== 'palette') applyPatch(patch);
    });
  }

  function applyPatch(patch) {
    var el = find(patch.nodeId);
    if (!el || !patch) return;
    if (patch.field === 'text') {
      el.textContent = patch.value == null ? '' : String(patch.value);
    } else if (patch.field === 'image') {
      if (typeof patch.value === 'string') {
        el.setAttribute('src', patch.value);
      } else if (patch.value && typeof patch.value === 'object') {
        if (patch.value.src) el.setAttribute('src', String(patch.value.src));
        if (patch.value.alt) el.setAttribute('alt', String(patch.value.alt));
      }
    } else if (patch.field === 'video') {
      var src = typeof patch.value === 'string'
        ? patch.value
        : patch.value && typeof patch.value === 'object'
          ? patch.value.src
          : null;
      if (typeof src === 'string') {
        if (src) {
          el.setAttribute('src', src);
          if (el.tagName === 'VIDEO') {
            Array.prototype.slice.call(el.querySelectorAll('source')).forEach(function (child) {
              child.remove();
            });
          }
        } else {
          el.removeAttribute('src');
        }
      }
    } else if (patch.field === 'form') {
      var action = typeof patch.value === 'string'
        ? patch.value.trim()
        : patch.value && typeof patch.value === 'object' && typeof patch.value.action === 'string'
          ? patch.value.action.trim()
          : '';
      var integration = patch.value && typeof patch.value === 'object' && patch.value.integration === 'adcombo'
        ? 'adcombo'
        : '';
      var offerId = patch.value && typeof patch.value === 'object' && typeof patch.value.offerId === 'string'
        ? patch.value.offerId.trim()
        : '';
      if (!integration && (action === '/api/public/adcombo/orders' || action.indexOf('/api/public/adcombo/orders?') === 0)) integration = 'adcombo';
      if (!offerId && action.indexOf('?') >= 0) {
        var offerMatch = /(?:^|&)offer=([^&]+)/.exec(action.slice(action.indexOf('?') + 1));
        if (offerMatch) offerId = decodeURIComponent(offerMatch[1]);
      }
      if (integration === 'adcombo') {
        var safeOffer = /^[0-9a-fA-F-]{36}$/.test(offerId) ? offerId : '';
        el.setAttribute('action', safeOffer ? '/api/public/adcombo/orders?offer=' + encodeURIComponent(safeOffer) : '/api/public/adcombo/orders');
        el.setAttribute('data-lt-integration', 'adcombo');
        if (safeOffer) el.setAttribute('data-lt-adcombo-offer', safeOffer);
        else el.removeAttribute('data-lt-adcombo-offer');
        el.removeAttribute('data-lt-scroll');
      } else if (action) {
        el.removeAttribute('data-lt-integration');
        el.removeAttribute('data-lt-adcombo-offer');
        el.setAttribute('action', action);
        if (action.charAt(0) === '#') el.setAttribute('data-lt-scroll', 'true');
        else el.removeAttribute('data-lt-scroll');
      } else {
        el.removeAttribute('action');
        el.removeAttribute('data-lt-scroll');
        el.removeAttribute('data-lt-integration');
        el.removeAttribute('data-lt-adcombo-offer');
      }
    } else if (patch.field === 'link') {
      if (typeof patch.value === 'string') {
        if (el.tagName === 'A') el.setAttribute('href', patch.value);
        else if (patch.value) el.setAttribute('data-lt-href', patch.value);
        else el.removeAttribute('data-lt-href');
      } else if (patch.value && typeof patch.value === 'object') {
        if (patch.value.href) {
          if (el.tagName === 'A') el.setAttribute('href', String(patch.value.href));
          else el.setAttribute('data-lt-href', String(patch.value.href));
        }
        if (patch.value.text) el.textContent = String(patch.value.text);
      }
    } else if (patch.field === 'style' && patch.value && typeof patch.value === 'object') {
      Object.keys(patch.value).forEach(function (key) {
        var value = patch.value[key];
        if (value !== '' && value !== null && value !== undefined) {
          el.style[key] = String(value);
        }
      });
    }
  }
  applyAllPatches(patches);

  var toolbarEntries = [];
  var activeBlockId = null;
  var hoveredBlockId = null;
  function toolbarBlockSelector(id) {
    return '[data-lt-block][data-lt-id="' + String(id).replace(/"/g, '\\"') + '"]';
  }
  function positionToolbars() {
    if (!toolbarEntries.length) return;
    toolbarEntries.forEach(function (entry) {
      var rect = entry.block.getBoundingClientRect();
      var left = rect.left + window.pageXOffset;
      var top = rect.top + window.pageYOffset;
      var width = rect.width;
      var height = rect.height;
      var centerX = left + width / 2;
      entry.topBar.style.left = centerX + 'px';
      entry.topBar.style.top = top + 'px';
      entry.topBar.style.transform = 'translate(-50%, -50%)';
      entry.bottomBar.style.left = centerX + 'px';
      entry.bottomBar.style.top = (top + height) + 'px';
      entry.bottomBar.style.transform = 'translate(-50%, -50%)';
      var cornerWidth = entry.cornerBar.offsetWidth || 132;
      entry.cornerBar.style.left = Math.max(8, left + width - cornerWidth - 8) + 'px';
      entry.cornerBar.style.top = (top + 8) + 'px';
      entry.cornerBar.style.transform = 'none';
    });
  }
  function updateToolbars() {
    toolbarEntries.forEach(function (entry) {
      var visible = entry.blockId === activeBlockId || entry.blockId === hoveredBlockId;
      [entry.topBar, entry.bottomBar, entry.cornerBar].forEach(function (bar) {
        if (visible) bar.classList.add('lt-visible');
        else bar.classList.remove('lt-visible');
      });
    });
  }
  function setupToolbars() {
    var toolbarStyle = document.createElement('style');
    toolbarStyle.textContent = [
      '.lt-editor-toolbar{position:absolute;z-index:2147483000;display:flex;align-items:center;gap:2px;padding:3px;border-radius:8px;background:#080908;border:1px solid rgba(246,214,98,.55);box-shadow:0 12px 32px rgba(0,0,0,.5);opacity:0;pointer-events:none;transition:opacity .15s ease;font-family:monospace;}',
      '.lt-editor-toolbar.lt-visible{opacity:1;pointer-events:auto;}',
      '.lt-editor-toolbar button{display:inline-flex;align-items:center;justify-content:center;width:26px;height:26px;border:0;border-radius:4px;background:transparent;color:#f4f6ee;cursor:pointer;padding:0;line-height:1;}',
      '.lt-editor-toolbar button:hover{background:rgba(246,214,98,.18);color:#f6d662;}',
      '.lt-editor-toolbar button[data-lt-action="delete"]:hover{background:rgba(255,122,122,.18);color:#ff7a7a;}',
      '.lt-editor-toolbar button svg{width:14px;height:14px;display:block;}'
    ].join('');
    document.head.appendChild(toolbarStyle);

    var icons = {
      plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
      sparkles: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.7 4.3L18 9l-4.3 1.7L12 15l-1.7-4.3L6 9l4.3-1.7L12 3z"/><path d="M19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15z"/></svg>',
      up: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M6 11l6-6 6 6"/></svg>',
      down: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14M6 13l6 6 6-6"/></svg>',
      copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="10" height="10" rx="2"/><path d="M5 15V7a2 2 0 0 1 2-2h8"/></svg>',
      trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M9 7V4h6v3M7 7l1 13h8l1-13M10 11v6M14 11v6"/></svg>'
    };
    function makeButton(action, title, icon) {
      var button = document.createElement('button');
      button.type = 'button';
      button.setAttribute('data-lt-action', action);
      button.setAttribute('title', title);
      button.setAttribute('aria-label', title);
      button.innerHTML = icon;
      return button;
    }
    function makeBar(blockId, actions) {
      var bar = document.createElement('div');
      bar.className = 'lt-editor-toolbar';
      bar.setAttribute('data-lt-toolbar', 'true');
      bar.setAttribute('data-lt-for', blockId);
      actions.forEach(function (item) {
        bar.appendChild(makeButton(item[0], item[1], icons[item[2]]));
      });
      bar.addEventListener('click', function (event) {
        var button = event.target && event.target.closest ? event.target.closest('button[data-lt-action]') : null;
        if (!button) return;
        event.preventDefault();
        event.stopPropagation();
        parent.postMessage({
          type: 'lt:action',
          action: button.getAttribute('data-lt-action'),
          blockId: blockId
        }, '*');
      }, true);
      document.body.appendChild(bar);
      return bar;
    }
    Array.prototype.forEach.call(document.querySelectorAll('[data-lt-block][data-lt-id]'), function (block) {
      var blockId = block.getAttribute('data-lt-id');
      if (!blockId) return;
      var topBar = makeBar(blockId, [
        ['insert-before', 'Agregar sección arriba', 'plus'],
        ['improve', 'Mejorar sección con IA', 'sparkles']
      ]);
      var bottomBar = makeBar(blockId, [
        ['insert-after', 'Agregar sección abajo', 'plus'],
        ['improve', 'Mejorar sección con IA', 'sparkles']
      ]);
      var cornerBar = makeBar(blockId, [
        ['move-up', 'Mover arriba', 'up'],
        ['move-down', 'Mover abajo', 'down'],
        ['duplicate', 'Duplicar bloque', 'copy'],
        ['delete', 'Eliminar bloque', 'trash']
      ]);
      toolbarEntries.push({
        block: block,
        blockId: blockId,
        topBar: topBar,
        bottomBar: bottomBar,
        cornerBar: cornerBar
      });
    });
    positionToolbars();
    updateToolbars();
    window.addEventListener('resize', positionToolbars);
    window.addEventListener('load', positionToolbars);
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () { positionToolbars(); });
    }
    if (window.ResizeObserver) {
      try {
        new ResizeObserver(function () { positionToolbars(); }).observe(document.body);
      } catch (error) {}
    }
    Array.prototype.forEach.call(document.images || [], function (img) {
      if (!img.complete) img.addEventListener('load', positionToolbars);
    });
  }
  document.addEventListener('mouseover', function (event) {
    var target = event.target;
    if (!target || !target.closest) return;
    var bar = target.closest('[data-lt-toolbar]');
    if (bar) {
      var barId = bar.getAttribute('data-lt-for');
      if (barId && hoveredBlockId !== barId) {
        hoveredBlockId = barId;
        updateToolbars();
      }
      return;
    }
    var block = target.closest('[data-lt-block]');
    var id = block ? block.getAttribute('data-lt-id') : null;
    if (id && hoveredBlockId !== id) {
      hoveredBlockId = id;
      updateToolbars();
    }
  });
  document.addEventListener('mouseout', function (event) {
    if (!hoveredBlockId) return;
    var related = event.relatedTarget;
    if (related && related.closest) {
      var block = related.closest('[data-lt-block]');
      if (block && block.getAttribute('data-lt-id') === hoveredBlockId) return;
      var bar = related.closest('[data-lt-toolbar]');
      if (bar && bar.getAttribute('data-lt-for') === hoveredBlockId) return;
    }
    hoveredBlockId = null;
    updateToolbars();
  });
  setupToolbars();

  var selected = null;
  function clearOutline() {
    if (selected) {
      selected.style.outline = '';
      selected.style.outlineOffset = '';
    }
  }
  function highlight(id) {
    clearOutline();
    selected = find(id);
    if (selected) {
      selected.style.outline = '2px solid #f6d662';
      selected.style.outlineOffset = '2px';
    }
  }

  document.addEventListener('click', function (event) {
    var target = event.target && event.target.closest ? event.target.closest('[data-lt-id]') : null;
    if (!target) return;
    var block = target.closest('[data-lt-block]');
    event.preventDefault();
    event.stopPropagation();
    highlight(target.getAttribute('data-lt-id'));
    if (block) {
      activeBlockId = block.getAttribute('data-lt-id');
      updateToolbars();
    }
    parent.postMessage({
      type: 'lt:select',
      nodeId: target.getAttribute('data-lt-id'),
      blockId: block ? block.getAttribute('data-lt-id') : null,
      field: target.getAttribute('data-lt-field'),
    }, '*');
  }, true);

  document.addEventListener('dblclick', function (event) {
    var target = event.target && event.target.closest ? event.target.closest('[data-lt-field]') : null;
    if (!target) return;
    var tag = target.tagName;
    if (tag === 'IMG' || tag === 'VIDEO' || tag === 'IFRAME' || tag === 'FORM' || tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'BUTTON' || tag === 'LABEL') return;
    var editable = target.getAttribute('data-lt-editable');
    if (editable === 'image' || editable === 'video' || editable === 'form') return;
    event.preventDefault();
    event.stopPropagation();
    target.setAttribute('contenteditable', 'true');
    target.focus();
    var done = false;
    function finish() {
      if (done) return;
      done = true;
      target.removeAttribute('contenteditable');
      parent.postMessage({
        type: 'lt:patch',
        patch: {
          nodeId: target.getAttribute('data-lt-id'),
          field: 'text',
          value: target.textContent || '',
        },
      }, '*');
    }
    target.addEventListener('blur', finish, { once: true });
    target.addEventListener('keydown', function (keyboardEvent) {
      if (keyboardEvent.key === 'Enter' && !keyboardEvent.shiftKey) {
        keyboardEvent.preventDefault();
        target.blur();
      }
    });
  }, true);

  document.addEventListener('submit', function (event) {
    event.preventDefault();
    var form = event.target;
    if (!form || !form.getAttribute) return;
    var action = form.getAttribute('action') || '';
    if (action.charAt(0) === '#') scrollToAnchor(action);
    var formId = form.getAttribute('data-lt-id');
    if (!formId) return;
    highlight(formId);
    var block = form.closest ? form.closest('[data-lt-block]') : null;
    if (block) {
      activeBlockId = block.getAttribute('data-lt-id');
      updateToolbars();
    }
    parent.postMessage({
      type: 'lt:select',
      nodeId: formId,
      blockId: block ? block.getAttribute('data-lt-id') : null,
      field: form.getAttribute('data-lt-field'),
    }, '*');
  }, true);

  window.addEventListener('message', function (event) {
    var data = event.data || {};
    if (data.type === 'lt:apply' && data.patch) {
      if (data.patch.field === 'palette') {
        var current = (window.__LT_PATCHES__ || []).filter(function (patch) {
          return !patch || patch.field !== 'palette';
        });
        current.push(data.patch);
        window.__LT_PATCHES__ = current;
        applyAllPatches(current);
      } else {
        applyPatch(data.patch);
      }
      positionToolbars();
    }
    if (data.type === 'lt:sync' && Array.isArray(data.patches)) {
      window.__LT_PATCHES__ = data.patches;
      applyAllPatches(data.patches);
      positionToolbars();
    }
    if (data.type === 'lt:highlight') {
      highlight(data.nodeId);
      var highlighted = find(data.nodeId);
      var highlightedBlock = highlighted && highlighted.closest ? highlighted.closest('[data-lt-block]') : null;
      if (highlightedBlock) {
        activeBlockId = highlightedBlock.getAttribute('data-lt-id');
        updateToolbars();
        positionToolbars();
      }
    }
    if (data.type === 'lt:focus' && data.nodeId) {
      var focusEl = find(data.nodeId) || document.querySelector(toolbarBlockSelector(data.nodeId));
      if (focusEl) {
        highlight(data.nodeId);
        var focusBlock = focusEl.closest ? focusEl.closest('[data-lt-block]') : null;
        if (focusBlock) {
          activeBlockId = focusBlock.getAttribute('data-lt-id');
          updateToolbars();
          positionToolbars();
        }
        scrollInside(focusEl);
      }
    }
  });
})();
`;

function buildSrcDoc(artifact: FreeformArtifact, patches: FreeformPatch[]) {
  const patchesJson = JSON.stringify(patches ?? []).replace(/</g, "\\u003c");
  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<style>${artifact.css}</style>
</head>
<body>
${artifact.html}
<script>${artifact.js}</script>
<script>window.__LT_PATCHES__ = ${patchesJson}; ${EDITOR_RUNTIME}</script>
</body>
</html>`;
}

function patchKey(patch: Pick<FreeformPatch, "nodeId" | "field">) {
  return `${patch.nodeId}:${patch.field}`;
}

type AnchorOption = { id: string; label: string };

function ActionEditor({
  fieldName,
  nodeId,
  value,
  anchorOptions,
  hint,
  onChange,
  adcomboOffers = [],
}: {
  fieldName: "link" | "form";
  nodeId: string;
  value: string;
  anchorOptions: AnchorOption[];
  adcomboOffers?: AdcomboOffer[];
  hint: string;
  onChange: (patch: FreeformPatch) => void;
}) {
  const trimmed = value.trim();
  const isAdcombo =
    fieldName === "form" &&
    (trimmed === ADCOMBO_ORDER_ACTION || trimmed.startsWith(`${ADCOMBO_ORDER_ACTION}?`));
  const selectedOfferId = isAdcombo
    ? (() => {
        try {
          return new URL(trimmed, "https://local.invalid").searchParams.get("offer") ?? "";
        } catch {
          return "";
        }
      })()
    : "";
  const isSection = !isAdcombo && trimmed.startsWith("#");
  const currentMode: "section" | "external" | "adcombo" = isAdcombo
    ? "adcombo"
    : isSection
      ? "section"
      : "external";
  const anchorValue = isSection ? trimmed.slice(1) : "";
  const missingAnchor =
    isSection && anchorValue && !anchorOptions.some((option) => option.id === anchorValue)
      ? anchorValue
      : null;
  const modeOptions =
    fieldName === "form"
      ? ([
          ["section", "Sección"],
          ["external", "URL externa"],
          ["adcombo", "Adcombo"],
        ] as const)
      : ([
          ["section", "Sección"],
          ["external", "URL externa"],
        ] as const);

  const setMode = (mode: "section" | "external" | "adcombo") => {
    if (mode === "adcombo") {
      const firstOffer = adcomboOffers[0]?.id;
      onChange({
        nodeId,
        field: "form",
        value: {
          action: ADCOMBO_ORDER_ACTION,
          integration: "adcombo",
          ...(firstOffer ? { offerId: firstOffer } : {}),
        },
      });
    } else if (mode === "section") {
      const first = anchorOptions[0]?.id;
      onChange({ nodeId, field: fieldName, value: first ? `#${first}` : "#" });
    } else {
      onChange({ nodeId, field: fieldName, value: "" });
    }
  };

  return (
    <div className="space-y-2">
      <div
        className={`grid gap-1 rounded-control border border-border bg-elevated p-1 ${
          fieldName === "form" ? "grid-cols-3" : "grid-cols-2"
        }`}
      >
        {modeOptions.map(([mode, label]) => (
          <button
            key={mode}
            type="button"
            onClick={() => setMode(mode)}
            aria-pressed={currentMode === mode}
            className={`rounded-[4px] px-2 py-1 text-xs font-medium transition-colors ${
              currentMode === mode
                ? "bg-primary text-on-primary"
                : "text-muted hover:text-text"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {isAdcombo ? (
        <div className="space-y-2">
          <select
            value={selectedOfferId}
            onChange={(event) =>
              onChange({
                nodeId,
                field: "form",
                value: {
                  action: ADCOMBO_ORDER_ACTION,
                  integration: "adcombo",
                  ...(event.target.value ? { offerId: event.target.value } : {}),
                },
              })
            }
            disabled={!adcomboOffers.length}
            className="w-full rounded-control border border-border bg-surface-solid px-2.5 py-2 text-xs text-text outline-none transition focus:border-text focus:bg-surface-solid disabled:opacity-60"
          >
            <option value="">Selecciona una oferta...</option>
            {adcomboOffers.map((offer) => (
              <option key={offer.id} value={offer.id}>
                {offer.label} · #{offer.offerId} · {offer.countryCode} · {offer.price}{" "}
                {offer.currency ?? ""}
              </option>
            ))}
          </select>
          {!adcomboOffers.length ? (
            <p className="rounded-control border border-warning/35 bg-warning/10 px-3 py-2 text-xs leading-relaxed text-warning">
              No hay ofertas Adcombo. Añádelas en Integraciones → Adcombo → Ofertas.
            </p>
          ) : null}
          <div className="rounded-control border border-border bg-elevated px-3 py-2 text-xs leading-relaxed text-muted">
            El pedido se enviará a Adcombo desde el servidor usando la oferta seleccionada.
            El formulario debe incluir al menos los campos{" "}
            <code className="text-primary">phone</code> y{" "}
            <code className="text-primary">name</code> (también{" "}
            <code className="text-primary">email</code> y{" "}
            <code className="text-primary">address</code> si aplica).
          </div>
        </div>
      ) : isSection ? (
        anchorOptions.length > 0 || missingAnchor ? (
          <select
            value={anchorValue}
            onChange={(event) =>
              onChange({ nodeId, field: fieldName, value: `#${event.target.value}` })
            }
            className="w-full rounded-control border border-border bg-surface-solid px-2.5 py-2 text-xs text-text outline-none transition placeholder:text-subtle focus:border-text focus:bg-surface-solid"
          >
            {!anchorOptions.some((option) => option.id === anchorValue) ? (
              <option value={anchorValue} disabled>
                {missingAnchor ? `Sección actual (#${missingAnchor})` : "Selecciona una sección"}
              </option>
            ) : null}
            {anchorOptions.map((option) => (
              <option key={option.id} value={option.id}>
                {option.label} (#{option.id})
              </option>
            ))}
          </select>
        ) : (
          <p className="text-xs leading-relaxed text-muted">
            No hay secciones con ancla detectadas en esta landing.
          </p>
        )
      ) : (
        <input
          value={value}
          onChange={(event) => onChange({ nodeId, field: fieldName, value: event.target.value })}
          placeholder={fieldName === "form" ? "https://... o /gracias" : "https://..."}
          className="w-full rounded-control border border-border bg-surface-solid px-2.5 py-2 text-xs text-text outline-none transition placeholder:text-subtle focus:border-text focus:bg-surface-solid"
        />
      )}
      <p className="text-xs leading-relaxed text-subtle">
        {isAdcombo
          ? "Requiere API key de Adcombo y una oferta seleccionada. El formulario debe incluir teléfono."
          : hint}
      </p>
    </div>
  );
}

export function FreeformCanvas({
  artifact,
  patches,
  onChange,
  onArtifactChange,
  onPreview,
}: {
  artifact: FreeformArtifact;
  patches: FreeformPatch[];
  onChange: (patches: FreeformPatch[]) => void;
  onArtifactChange: (artifact: FreeformArtifact) => void;
  onPreview: () => void;
}) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const integrationsQuery = useQuery({
    queryKey: ["integrations"],
    queryFn: api.integrations.list,
    staleTime: 30_000,
  });
  const adcomboOffers =
    integrationsQuery.data?.find((integration) => integration.key === "adcombo")?.offers ?? [];
  const [device, setDevice] = useState<"desktop" | "tablet" | "mobile">("desktop");
  const [selectedBlockId, setSelectedBlockId] = useState<string | null>(
    artifact.manifest.blocks[0]?.id ?? null,
  );
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [rightTab, setRightTab] = useState<"content" | "style" | "palette">("content");
  const rightTabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const rightTabs: Array<{ id: "content" | "style" | "palette"; label: string }> = [
    { id: "content", label: "Contenido" },
    { id: "style", label: "Estilo" },
    { id: "palette", label: "Diseño" },
  ];
  const onRightTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const count = rightTabs.length;
    const next = event.key === "ArrowRight" ? (index + 1) % count : (index - 1 + count) % count;
    const nextTab = rightTabs[next]?.id;
    if (!nextTab) return;
    setRightTab(nextTab);
    rightTabRefs.current[nextTab]?.focus();
  };
  const canvasPanelRef = useRef<HTMLDivElement | null>(null);

  /**
   * Enfoca un bloque dentro del iframe. Si el lienzo no está visible dentro del
   * scroller del builder (layout apilado < xl), desplaza SOLO ese scroller
   * (main) hasta el lienzo; nunca la ventana ni el contenedor raíz. Después
   * pide al iframe que haga su propio scroll interno al bloque.
   */
  const focusBlockInCanvas = (blockId: string) => {
    const postFocus = () => {
      iframeRef.current?.contentWindow?.postMessage({ type: "lt:focus", nodeId: blockId }, "*");
    };
    const panel = canvasPanelRef.current;
    const scroller = panel?.closest("main") as HTMLElement | null;
    const reduce =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (panel && scroller && scroller.scrollHeight > scroller.clientHeight + 4) {
      const mainRect = scroller.getBoundingClientRect();
      const panelRect = panel.getBoundingClientRect();
      const canvasVisible =
        panelRect.top >= mainRect.top - 8 && panelRect.top <= mainRect.bottom - 120;
      if (!canvasVisible) {
        const top = scroller.scrollTop + (panelRect.top - mainRect.top) - 8;
        scroller.scrollTo({ top: Math.max(0, top), behavior: reduce ? "auto" : "smooth" });
        window.setTimeout(postFocus, reduce ? 0 : 380);
        return;
      }
    }
    postFocus();
  };

  const [uploadError, setUploadError] = useState<{ nodeId: string; message: string } | null>(
    null,
  );
  const [blockBusy, setBlockBusy] = useState(false);
  const [blockActionError, setBlockActionError] = useState<string | null>(null);
  const [promptModal, setPromptModal] = useState<{
    mode: "insert" | "improve";
    blockId: string;
    position?: "before" | "after";
  } | null>(null);
  const [promptError, setPromptError] = useState<string | null>(null);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [copiedColorKey, setCopiedColorKey] = useState<string | null>(null);
  const pendingSelection = useRef<{ artifactId: string; blockId: string | null } | null>(null);

  const sourcePatches = useRef({ artifactId: artifact.id, patches });
  if (sourcePatches.current.artifactId !== artifact.id) {
    sourcePatches.current = { artifactId: artifact.id, patches };
  }
  const srcDoc = useMemo(
    () => buildSrcDoc(artifact, sourcePatches.current.patches),
    [artifact.id],
  );

  useEffect(() => {
    const blocks = artifact.manifest.blocks;
    const pending = pendingSelection.current;
    if (pending && pending.artifactId === artifact.id) {
      const nextId =
        pending.blockId && blocks.some((block) => block.id === pending.blockId)
          ? pending.blockId
          : blocks[0]?.id ?? null;
      setSelectedBlockId(nextId);
      setSelectedNodeId(nextId);
      pendingSelection.current = null;
      return;
    }
    if (selectedBlockId && blocks.some((block) => block.id === selectedBlockId)) return;
    setSelectedBlockId(blocks[0]?.id ?? null);
    setSelectedNodeId(null);
  }, [artifact.id, artifact.manifest.blocks, selectedBlockId]);

  const selectedBlock: FreeformBlock | null =
    artifact.manifest.blocks.find((block) => block.id === selectedBlockId) ?? null;

  const anchorOptions = useMemo(() => {
    const seen = new Set<string>();
    const options: AnchorOption[] = [];
    for (const block of artifact.manifest.blocks) {
      const id = block.anchorId || block.id;
      if (!id || seen.has(id)) continue;
      seen.add(id);
      options.push({ id, label: block.label });
    }
    return options;
  }, [artifact.manifest.blocks]);

  const upsertPatch = (patch: FreeformPatch) => {
    const next = [...patches];
    const index = next.findIndex((item) => patchKey(item) === patchKey(patch));
    if (index >= 0) next[index] = patch;
    else next.push(patch);
    onChange(next);
    iframeRef.current?.contentWindow?.postMessage({ type: "lt:apply", patch }, "*");
  };

  const runBlockOperation = async (
    input: Omit<FreeformBlockRequest, "artifactId" | "patches">,
  ) => {
    if (blockBusy) return;
    setBlockBusy(true);
    setBlockActionError(null);
    const isPromptAction = input.action === "insert" || input.action === "improve";
    if (isPromptAction) setPromptError(null);
    try {
      const result = await api.ai.freeformBlock({
        ...input,
        artifactId: artifact.id,
        patches,
      });
      pendingSelection.current = {
        artifactId: result.artifact.id,
        blockId: result.blockId,
      };
      onArtifactChange(result.artifact);
      setPromptModal(null);
      setDeleteTargetId(null);
    } catch (cause) {
      const message =
        cause instanceof ApiError
          ? cause.message
          : "No pudimos actualizar la sección. Intenta de nuevo.";
      if (isPromptAction) {
        setPromptError(message);
      } else {
        setBlockActionError(message);
        setDeleteTargetId(null);
      }
    } finally {
      setBlockBusy(false);
    }
  };

  const handleBlockAction = (action: string, blockId: string) => {
    if (blockBusy) return;
    if (action === "insert-before" || action === "insert-after") {
      setPromptError(null);
      setPromptModal({
        mode: "insert",
        blockId,
        position: action === "insert-before" ? "before" : "after",
      });
      return;
    }
    if (action === "improve") {
      setPromptError(null);
      setPromptModal({ mode: "improve", blockId });
      return;
    }
    if (action === "move-up" || action === "move-down") {
      void runBlockOperation({
        action: "move",
        blockId,
        direction: action === "move-up" ? "up" : "down",
      });
      return;
    }
    if (action === "duplicate") {
      void runBlockOperation({ action: "duplicate", blockId });
      return;
    }
    if (action === "delete") {
      setBlockActionError(null);
      setDeleteTargetId(blockId);
    }
  };

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      const data = event.data as
        | {
            type?: string;
            nodeId?: string;
            blockId?: string | null;
            patch?: FreeformPatch;
            action?: string;
          }
        | undefined;
      if (!data?.type) return;
      if (data.type === "lt:select") {
        if (data.nodeId) setSelectedNodeId(data.nodeId);
        if (data.blockId) setSelectedBlockId(data.blockId);
        // Si el usuario venía de la pestaña global de Diseño, al elegir un
        // bloque en el lienzo volvemos a su inspector.
        setRightTab((current) => (current === "palette" ? "content" : current));
      }
      if (data.type === "lt:patch" && data.patch) upsertPatch(data.patch);
      if (data.type === "lt:action" && data.action && data.blockId) {
        handleBlockAction(data.action, data.blockId);
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [patches, blockBusy, artifact, onArtifactChange]);

  useEffect(() => {
    iframeRef.current?.contentWindow?.postMessage({ type: "lt:sync", patches }, "*");
  }, [patches]);

  useEffect(() => {
    iframeRef.current?.contentWindow?.postMessage(
      { type: "lt:highlight", nodeId: selectedNodeId },
      "*",
    );
  }, [selectedNodeId]);

  const styleValue = (patches.find(
    (patch) => patch.nodeId === selectedBlockId && patch.field === "style",
  )?.value ?? {}) as Record<string, string>;
  const blockStyleOverridden = Object.values(styleValue).some(
    (value) => typeof value === "string" && value.trim() !== "",
  );

  const paletteEntries = artifact.manifest.palette ?? [];
  const palettePatch = patches.find(
    (patch) => patch.nodeId === PALETTE_PATCH_NODE_ID && patch.field === "palette",
  );
  const paletteOverrides =
    palettePatch?.value && typeof palettePatch.value === "object"
      ? (palettePatch.value as Record<string, string>)
      : {};
  const hasPaletteOverrides = Object.keys(paletteOverrides).length > 0;

  const paletteValue = (entry: { key: string; value: string }) => {
    const raw = paletteOverrides[entry.key];
    return typeof raw === "string" && /^#[0-9a-f]{6}$/i.test(raw)
      ? raw.toLowerCase()
      : entry.value.toLowerCase();
  };

  const setPaletteColor = (key: string, value: string, original: string) => {
    const next = { ...paletteOverrides };
    if (value.toLowerCase() === original.toLowerCase()) delete next[key];
    else next[key] = value.toLowerCase();
    const nextPatches = patches.filter((item) => patchKey(item) !== patchKey(
      { nodeId: PALETTE_PATCH_NODE_ID, field: "palette" },
    ));
    if (Object.keys(next).length > 0) {
      nextPatches.push({
        nodeId: PALETTE_PATCH_NODE_ID,
        field: "palette",
        value: next,
      });
    }
    onChange(nextPatches);
    iframeRef.current?.contentWindow?.postMessage(
      { type: "lt:sync", patches: nextPatches },
      "*",
    );
  };

  const resetPalette = () => {
    const nextPatches = patches.filter((item) => patchKey(item) !== patchKey(
      { nodeId: PALETTE_PATCH_NODE_ID, field: "palette" },
    ));
    onChange(nextPatches);
    iframeRef.current?.contentWindow?.postMessage(
      { type: "lt:sync", patches: nextPatches },
      "*",
    );
  };

  const copyPaletteColor = async (entry: { key: string; value: string }) => {
    const current = paletteValue(entry);
    try {
      await navigator.clipboard.writeText(current);
      setCopiedColorKey(entry.key);
      window.setTimeout(
        () => setCopiedColorKey((key) => (key === entry.key ? null : key)),
        1500,
      );
    } catch {
      setCopiedColorKey(null);
    }
  };

  const fieldValue = (field: FreeformField) => {
    const patch = patches.find(
      (item) => item.nodeId === field.nodeId && item.field === field.field,
    );
    if (!patch) return field.value;
    if (typeof patch.value === "string") return patch.value;
    if (patch.value && typeof patch.value === "object") {
      const value = patch.value as Record<string, unknown>;
      if ((field.kind === "image" || field.kind === "video") && typeof value.src === "string") {
        return value.src;
      }
      if (field.kind === "link" && typeof value.href === "string") return value.href;
      if (field.kind === "form" && typeof value.action === "string") {
        const offerId = typeof value.offerId === "string" ? value.offerId : "";
        if (!offerId) return value.action;
        const separator = value.action.includes("?") ? "&" : "?";
        return `${value.action}${separator}offer=${encodeURIComponent(offerId)}`;
      }
    }
    return field.value;
  };

  const uploadImage = (field: FreeformField, file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setUploadError({ nodeId: field.nodeId, message: "Selecciona un archivo de imagen." });
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setUploadError({
        nodeId: field.nodeId,
        message: "La imagen supera 250 KB. Usa una imagen más ligera o una URL https.",
      });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== "string") return;
      setUploadError(null);
      upsertPatch({ nodeId: field.nodeId, field: "image", value: reader.result });
    };
    reader.onerror = () => {
      setUploadError({ nodeId: field.nodeId, message: "No pudimos leer la imagen." });
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="flex w-full flex-col gap-3 xl:h-full xl:min-h-0 xl:flex-1">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-3">
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-2.5">
            <span className="font-display text-2xl leading-none text-text">Landing libre</span>
            <span className="rounded-[4px] border border-border bg-surface px-2 py-0.5 font-mono text-[11px] leading-4 text-muted">
              {artifact.manifest.blocks.length} bloques detectados
            </span>
          </p>
          <p className="mt-2 max-w-[72ch] text-xs leading-relaxed text-muted">
            Ajusta la paleta global o pasa el cursor sobre un bloque para agregar secciones con IA, mejorarlo, moverlo, duplicarlo o eliminarlo. Haz clic en la lista para ir a un bloque.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onPreview}
            aria-label="Abrir vista previa del landing"
            title="Vista previa del landing"
            className="inline-flex h-9 items-center gap-1.5 rounded-control border border-border bg-surface px-3 text-xs font-medium text-text transition-colors duration-150 hover:border-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
          >
            <Eye className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">Vista previa</span>
          </button>
          <div className="flex items-center rounded-control border border-border bg-surface p-0.5">
            {(
              [
                ["desktop", "Desktop", Monitor],
                ["tablet", "Tablet", Tablet],
                ["mobile", "Móvil", Smartphone],
              ] as const
            ).map(([id, label, Icon]) => (
              <button
                key={id}
                type="button"
                onClick={() => setDevice(id)}
                aria-label={label}
                aria-pressed={device === id}
                className={`inline-flex items-center gap-1.5 rounded-[4px] px-2.5 py-1.5 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 ${
                  device === id
                    ? "bg-primary text-on-primary"
                    : "text-muted hover:text-text"
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">{label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {blockBusy ? (
        <p
          role="status"
          className="flex items-center gap-2 rounded-control border border-primary/35 bg-primary/10 px-3 py-2 text-xs font-medium text-primary"
        >
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          Actualizando la landing...
        </p>
      ) : null}
      {blockActionError ? (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-control border border-danger/35 bg-danger/10 px-3 py-2 text-xs text-danger"
        >
          <span>{blockActionError}</span>
          <button
            type="button"
            onClick={() => setBlockActionError(null)}
            className="font-semibold underline"
          >
            Cerrar
          </button>
        </div>
      ) : null}

      <div className="grid gap-3 xl:min-h-0 xl:flex-1 xl:grid-cols-[240px_minmax(0,1fr)_324px] xl:grid-rows-[minmax(0,1fr)]">
        <aside className="flex min-h-0 flex-col gap-1 overflow-y-auto rounded-card border border-border bg-surface p-3 xl:max-h-full">
          <div className="flex items-center justify-between px-1 pb-2">
            <h2 className="font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-subtle">
              Bloques detectados
            </h2>
            <span className="rounded-[4px] border border-border bg-surface-solid px-2 py-0.5 font-mono text-[11px] leading-4 text-muted">
              {artifact.manifest.blocks.length}
            </span>
          </div>
          {artifact.manifest.blocks.map((block) => {
            const active = selectedBlockId === block.id;
            return (
              <button
                key={block.id}
                type="button"
                onClick={() => {
                  setSelectedBlockId(block.id);
                  setSelectedNodeId(block.id);
                  setRightTab((current) => (current === "palette" ? "content" : current));
                  focusBlockInCanvas(block.id);
                }}
                aria-pressed={active}
                className={`group rounded-control border px-3 py-2.5 text-left text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 ${
                  active
                    ? "border-primary/60 bg-primary/10 text-text"
                    : "border-transparent text-muted hover:bg-elevated hover:text-text"
                }`}
              >
                <span className="flex items-center justify-between gap-2">
                  <span className="truncate">{block.label}</span>
                  <span className="shrink-0 font-mono text-[11px] font-normal uppercase tracking-[0.05em] text-subtle">
                    {block.type}
                  </span>
                </span>
                <span className="mt-1 block truncate font-mono text-[11px] font-normal text-subtle">
                  #{block.anchorId ?? block.id}
                </span>
              </button>
            );
          })}
        </aside>

        <div
          ref={canvasPanelRef}
          className="flex min-h-[460px] min-w-0 flex-col overflow-hidden rounded-card border border-border bg-bg xl:min-h-0"
        >
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-border px-3 py-2">
            <p className="truncate font-mono text-[11px] uppercase tracking-[0.05em] text-subtle">
              Lienzo · {device === "mobile" ? "390" : device === "tablet" ? "820" : "Desktop"} · Vista en vivo
            </p>
            <p className="hidden shrink-0 font-mono text-[11px] text-subtle sm:block">
              iframe aislado
            </p>
          </div>
          <div className="flex min-h-0 flex-1 justify-center overflow-auto bg-bg p-4 sm:p-5">
            <div
              className="relative h-full shrink-0"
              style={{
                width: device === "mobile" ? "390px" : device === "tablet" ? "820px" : "100%",
              }}
            >
              <CornerMarks className="-inset-1.5" />
              <iframe
                ref={iframeRef}
                title="Landing libre"
                sandbox="allow-scripts allow-forms"
                srcDoc={srcDoc}
                className="block h-full min-h-[420px] w-full border-0 bg-white xl:min-h-0"
                onLoad={() => {
                  const win = iframeRef.current?.contentWindow;
                  win?.postMessage({ type: "lt:sync", patches }, "*");
                  if (selectedNodeId) {
                    win?.postMessage({ type: "lt:focus", nodeId: selectedNodeId }, "*");
                  }
                }}
              />
            </div>
          </div>
        </div>

        <aside className="flex min-h-0 flex-col overflow-y-auto rounded-card border border-border bg-surface xl:max-h-full">
          <div className="sticky top-0 z-10 border-b border-border bg-surface px-3.5 pb-3 pt-3.5">
            <div
              role="tablist"
              aria-label="Panel de edición de la landing"
              className="grid grid-cols-3 gap-1 rounded-control border border-border bg-elevated p-1"
            >
              {rightTabs.map((item, index) => {
                const active = rightTab === item.id;
                const hasDot =
                  (item.id === "palette" && hasPaletteOverrides) ||
                  (item.id === "style" && blockStyleOverridden);
                return (
                  <button
                    key={item.id}
                    ref={(node) => {
                      rightTabRefs.current[item.id] = node;
                    }}
                    id={`right-tab-${item.id}`}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    aria-controls={`right-panel-${item.id}`}
                    tabIndex={active ? 0 : -1}
                    onClick={() => setRightTab(item.id)}
                    onKeyDown={(event) => onRightTabKeyDown(event, index)}
                    className={`relative h-8 cursor-pointer whitespace-nowrap rounded-[6px] px-2 text-xs font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 ${
                      active
                        ? "bg-primary text-on-primary"
                        : "text-muted hover:bg-surface-solid hover:text-text"
                    }`}
                  >
                    {item.label}
                    {hasDot ? (
                      <span
                        aria-hidden="true"
                        title="Con cambios"
                        className={`absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full ${
                          active ? "bg-on-primary" : "bg-primary"
                        }`}
                      />
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex-1 p-3.5">
            {rightTab === "content" ? (
              <div
                role="tabpanel"
                id="right-panel-content"
                aria-labelledby="right-tab-content"
                className="space-y-3"
              >
                {selectedBlock ? (
                  <>
                    <div>
                      <h2 className="font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-subtle">
                        Contenido del bloque
                      </h2>
                      <p className="mt-1.5 font-display text-xl leading-tight text-text">
                        {selectedBlock.label}
                      </p>
                      <p className="mt-1 font-mono text-[11px] uppercase tracking-[0.05em] text-subtle">
                        {selectedBlock.type} · #{selectedBlock.anchorId ?? selectedBlock.id}
                      </p>
                    </div>

                    {selectedBlock.fields.length > 0 ? (
                      selectedBlock.fields.map((field) => {
                        const value = fieldValue(field);
                        return (
                          <div key={field.key} className="block text-xs text-muted">
                            <span className="mb-1 block font-medium text-text">{field.label}</span>
                            {field.kind === "text" ? (
                              <textarea
                                value={value}
                                onChange={(event) =>
                                  upsertPatch({
                                    nodeId: field.nodeId,
                                    field: "text",
                                    value: event.target.value,
                                  })
                                }
                                rows={3}
                                className="w-full rounded-control border border-border bg-surface-solid px-2.5 py-2 text-xs text-text outline-none transition placeholder:text-subtle focus:border-text focus:bg-surface-solid"
                              />
                            ) : field.kind === "image" ? (
                              <div className="space-y-1.5">
                                <input
                                  value={value}
                                  onChange={(event) =>
                                    upsertPatch({
                                      nodeId: field.nodeId,
                                      field: "image",
                                      value: event.target.value,
                                    })
                                  }
                                  placeholder="https://..."
                                  className="w-full rounded-control border border-border bg-surface-solid px-2.5 py-2 text-xs text-text outline-none transition placeholder:text-subtle focus:border-text focus:bg-surface-solid"
                                />
                                <div className="flex flex-wrap items-center gap-2">
                                  <label className="inline-flex cursor-pointer items-center rounded-control border border-border px-2.5 py-1.5 text-[11px] font-semibold text-text transition hover:border-primary/60 hover:text-primary">
                                    Subir imagen
                                    <input
                                      type="file"
                                      accept="image/*"
                                      className="sr-only"
                                      onChange={(event) => {
                                        const file = event.target.files?.[0];
                                        event.target.value = "";
                                        uploadImage(field, file);
                                      }}
                                    />
                                  </label>
                                  <span className="text-[11px] text-subtle">URL https o archivo hasta 250 KB</span>
                                </div>
                                {uploadError?.nodeId === field.nodeId ? (
                                  <span className="block text-[11px] text-danger">{uploadError.message}</span>
                                ) : null}
                              </div>
                            ) : field.kind === "video" ? (
                              <div className="space-y-1.5">
                                <input
                                  value={value}
                                  onChange={(event) =>
                                    upsertPatch({
                                      nodeId: field.nodeId,
                                      field: "video",
                                      value: event.target.value,
                                    })
                                  }
                                  placeholder="https://... .mp4 o YouTube/Vimeo"
                                  className="w-full rounded-control border border-border bg-surface-solid px-2.5 py-2 text-xs text-text outline-none transition placeholder:text-subtle focus:border-text focus:bg-surface-solid"
                                />
                                <span className="block text-[11px] text-subtle">
                                  Pega la URL del nuevo video (.mp4 o enlace de YouTube/Vimeo).
                                </span>
                              </div>
                            ) : field.kind === "link" ? (
                              <ActionEditor
                                fieldName="link"
                                nodeId={field.nodeId}
                                value={value}
                                anchorOptions={anchorOptions}
                                hint="Los enlaces y botones pueden desplazar a una sección o abrir una URL externa."
                                onChange={upsertPatch}
                              />
                            ) : field.kind === "form" ? (
                              <ActionEditor
                                fieldName="form"
                                nodeId={field.nodeId}
                                value={value}
                                anchorOptions={anchorOptions}
                                adcomboOffers={adcomboOffers}
                                hint="Al enviar, el formulario redirige a la URL externa, hace scroll a una sección o crea un pedido Adcombo."
                                onChange={upsertPatch}
                              />
                            ) : (
                              <input
                                value={value}
                                onChange={(event) =>
                                  upsertPatch({
                                    nodeId: field.nodeId,
                                    field: field.field,
                                    value: event.target.value,
                                  })
                                }
                                className="w-full rounded-control border border-border bg-surface-solid px-2.5 py-2 text-xs text-text outline-none transition placeholder:text-subtle focus:border-text focus:bg-surface-solid"
                              />
                            )}
                          </div>
                        );
                      })
                    ) : (
                      <p className="rounded-control border border-dashed border-border px-3 py-4 text-xs leading-relaxed text-muted">
                        Este bloque no tiene campos de contenido editables. Puedes ajustar su estilo en la
                        pestaña Estilo.
                      </p>
                    )}
                  </>
                ) : (
                  <p className="rounded-control border border-dashed border-border px-3 py-6 text-center text-xs leading-relaxed text-muted">
                    Selecciona un bloque en la lista o en el canvas para editar sus textos, imágenes,
                    enlaces y formularios.
                  </p>
                )}
              </div>
            ) : null}

            {rightTab === "style" ? (
              <div
                role="tabpanel"
                id="right-panel-style"
                aria-labelledby="right-tab-style"
                className="space-y-3"
              >
                {selectedBlock && selectedBlockId ? (
                  <>
                    <div>
                      <h2 className="font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-subtle">
                        Estilo del bloque
                      </h2>
                      <p className="mt-1.5 font-display text-xl leading-tight text-text">
                        {selectedBlock.label}
                      </p>
                    </div>
                    <div className="space-y-2.5">
                      {(
                        [
                          ["color", "Color de texto", "#eef4ff"],
                          ["backgroundColor", "Fondo", "#101826"],
                          ["padding", "Padding", "56px 24px"],
                          ["borderRadius", "Radio", "16px"],
                        ] as const
                      ).map(([key, label, placeholder]) => (
                        <label key={key} className="block text-xs text-muted">
                          <span className="mb-1 block font-medium text-text">{label}</span>
                          <input
                            value={styleValue[key] ?? ""}
                            placeholder={placeholder}
                            onChange={(event) =>
                              upsertPatch({
                                nodeId: selectedBlockId,
                                field: "style",
                                value: { ...styleValue, [key]: event.target.value },
                              })
                            }
                            className="w-full rounded-control border border-border bg-surface-solid px-2.5 py-2 text-xs text-text outline-none transition placeholder:text-subtle focus:border-text focus:bg-surface-solid"
                          />
                        </label>
                      ))}
                    </div>
                    <p className="text-xs leading-relaxed text-muted">
                      Los cambios se aplican al instante en el lienzo. Déjalos vacíos para usar el
                      estilo original de la landing.
                    </p>
                  </>
                ) : (
                  <p className="rounded-control border border-dashed border-border px-3 py-6 text-center text-xs leading-relaxed text-muted">
                    Selecciona un bloque para ajustar su color de texto, fondo, padding y radio.
                  </p>
                )}
              </div>
            ) : null}

            {rightTab === "palette" ? (
              <div
                role="tabpanel"
                id="right-panel-palette"
                aria-labelledby="right-tab-palette"
                className="space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <h2 className="font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-subtle">
                      Paleta de la landing
                    </h2>
                    {paletteEntries.length > 0 ? (
                      <span className="tabular rounded-[4px] border border-border bg-elevated px-1.5 py-0.5 font-mono text-[11px] leading-none text-muted">
                        {paletteEntries.length}
                      </span>
                    ) : null}
                  </div>
                  {hasPaletteOverrides ? (
                    <button
                      type="button"
                      onClick={resetPalette}
                      className="inline-flex shrink-0 items-center gap-1 rounded-control px-1.5 py-1 text-xs font-medium text-primary transition-colors duration-150 hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
                    >
                      <RotateCcw className="h-3 w-3" aria-hidden="true" />
                      Restablecer
                    </button>
                  ) : null}
                </div>

                {paletteEntries.length > 0 ? (
                  <div className="grid grid-cols-2 gap-x-3 gap-y-3">
                    {paletteEntries.map((entry) => {
                      const current = paletteValue(entry);
                      const isModified = Boolean(paletteOverrides[entry.key]);
                      const copied = copiedColorKey === entry.key;
                      const detail = entry.variable
                        ? entry.variable.replace(/^--/, "")
                        : entry.count
                          ? `${entry.count} usos`
                          : "";
                      return (
                        <div key={entry.key} className="group min-w-0">
                          <label
                            className={`relative block h-14 w-full cursor-pointer overflow-hidden rounded-control border transition-colors duration-150 focus-within:ring-2 focus-within:ring-primary/60 focus-within:ring-offset-2 focus-within:ring-offset-surface ${
                              isModified
                                ? "border-primary/60"
                                : "border-border hover:border-primary/40"
                            }`}
                            title={`${entry.label}: ${current}`}
                          >
                            <span
                              className="absolute inset-0"
                              style={{ backgroundColor: current }}
                              aria-hidden="true"
                            />
                            <input
                              type="color"
                              value={current}
                              onChange={(event) =>
                                setPaletteColor(entry.key, event.target.value, entry.value)
                              }
                              aria-label={`Cambiar color ${entry.label}`}
                              className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                            />
                          </label>
                          <div className="mt-1.5 flex items-start justify-between gap-1">
                            <div className="min-w-0">
                              <p className="flex items-center gap-1.5 text-xs font-medium leading-4 text-text">
                                {isModified ? (
                                  <span
                                    className="h-1.5 w-1.5 shrink-0 rounded-full bg-primary"
                                    title="Color ajustado"
                                    aria-hidden="true"
                                  />
                                ) : null}
                                <span className="truncate">{entry.label}</span>
                              </p>
                              <p className="tabular mt-0.5 truncate font-mono text-[11px] leading-4 text-muted">
                                {current}
                              </p>
                              {detail ? (
                                <p className="mt-0.5 truncate font-mono text-[11px] leading-4 text-subtle">
                                  {detail}
                                </p>
                              ) : null}
                            </div>
                            <div className="flex shrink-0 items-center gap-0.5">
                              {isModified ? (
                                <button
                                  type="button"
                                  onClick={() => setPaletteColor(entry.key, entry.value, entry.value)}
                                  aria-label={`Restablecer color ${entry.label}`}
                                  title="Restablecer este color"
                                  className="rounded p-1 text-subtle transition-colors duration-150 hover:bg-elevated hover:text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
                                >
                                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                                </button>
                              ) : null}
                              <button
                                type="button"
                                onClick={() => void copyPaletteColor(entry)}
                                aria-label={`Copiar ${current} de ${entry.label}`}
                                title="Copiar hex"
                                className="rounded p-1 text-subtle transition-colors duration-150 hover:bg-elevated hover:text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
                              >
                                {copied ? (
                                  <Check className="h-3 w-3 text-success" aria-hidden="true" />
                                ) : (
                                  <Copy className="h-3 w-3" aria-hidden="true" />
                                )}
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="rounded-control border border-dashed border-border px-3 py-5 text-center">
                    <Palette className="mx-auto h-4 w-4 text-subtle" aria-hidden="true" />
                    <p className="mt-2 text-xs leading-relaxed text-muted">
                      No se detectaron colores en esta landing.
                    </p>
                  </div>
                )}
                <p className="text-xs leading-relaxed text-muted">
                  Toca un color para ajustarlo en toda la landing. Los cambios se aplican al
                  instante en el lienzo y se guardan con el funnel.
                </p>
              </div>
            ) : null}
          </div>
        </aside>
      </div>

      <FreeformPromptModal
        open={Boolean(promptModal)}
        mode={promptModal?.mode ?? "insert"}
        targetLabel={
          promptModal
            ? artifact.manifest.blocks.find((block) => block.id === promptModal.blockId)?.label ??
              promptModal.blockId
            : ""
        }
        {...(promptModal?.position ? { position: promptModal.position } : {})}
        isLoading={blockBusy}
        error={promptError}
        onClose={() => {
          if (!blockBusy) {
            setPromptModal(null);
            setPromptError(null);
          }
        }}
        onSubmit={(prompt) => {
          if (!promptModal) return;
          void runBlockOperation({
            action: promptModal.mode,
            blockId: promptModal.blockId,
            prompt,
            ...(promptModal.mode === "insert"
              ? { position: promptModal.position ?? "after" }
              : {}),
          });
        }}
      />

      <ConfirmDialog
        open={Boolean(deleteTargetId)}
        title="Eliminar bloque"
        theme="darkroom"
        description={`Se eliminará el bloque «${
          deleteTargetId
            ? artifact.manifest.blocks.find((block) => block.id === deleteTargetId)?.label ??
              deleteTargetId
            : ""
        }» de la landing. Esta acción no se puede deshacer.`}
        confirmLabel="Eliminar"
        isLoading={blockBusy}
        onClose={() => {
          if (!blockBusy) setDeleteTargetId(null);
        }}
        onConfirm={() => {
          if (deleteTargetId) {
            void runBlockOperation({ action: "delete", blockId: deleteTargetId });
          }
        }}
      />
    </div>
  );
}
