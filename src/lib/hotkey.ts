/**
 * Utility functions for recording, parsing, matching, and displaying keyboard hotkeys.
 */

export const isMac = (): boolean => {
  if (typeof navigator === 'undefined') return false;
  return /Mac|iPod|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
};

export interface HotkeyCombination {
  ctrl: boolean;
  alt: boolean;
  shift: boolean;
  meta: boolean;
  key: string;
}

/**
 * Normalizes a keyboard event into a standardized hotkey string,
 * e.g. "ctrl+k", "ctrl+shift+f", "alt+s", or "/".
 */
export function normalizeHotkeyFromEvent(e: KeyboardEvent): string | null {
  const key = e.key;
  if (!key) return null;

  // Ignore bare modifier key presses alone
  if (['Control', 'Shift', 'Alt', 'Meta'].includes(key)) {
    return null;
  }

  const parts: string[] = [];

  if (e.ctrlKey) parts.push('ctrl');
  if (e.altKey) parts.push('alt');
  if (e.shiftKey && (parts.length > 0 || key.length > 1)) {
    // Only add shift if there's already another modifier or it's a special key like F1-F12
    parts.push('shift');
  }
  if (e.metaKey) parts.push('meta');

  // Normalize key name
  let normalizedKey = key.toLowerCase();
  if (normalizedKey === ' ') normalizedKey = 'space';
  if (normalizedKey === 'escape') normalizedKey = 'esc';

  parts.push(normalizedKey);
  return parts.join('+');
}

/**
 * Checks whether an incoming KeyboardEvent matches a configured hotkey string.
 */
export function isHotkeyMatch(e: KeyboardEvent, hotkeyStr: string): boolean {
  if (!hotkeyStr) return false;

  const mac = isMac();
  const tokens = hotkeyStr.toLowerCase().split('+').map((t) => t.trim());

  let requiresCtrl = false;
  let requiresAlt = false;
  let requiresShift = false;
  let requiresMeta = false;
  let targetKey = '';

  for (const token of tokens) {
    if (token === 'ctrl') {
      requiresCtrl = true;
    } else if (token === 'cmd' || token === 'meta') {
      requiresMeta = true;
    } else if (token === 'mod') {
      if (mac) requiresMeta = true;
      else requiresCtrl = true;
    } else if (token === 'alt') {
      requiresAlt = true;
    } else if (token === 'shift') {
      requiresShift = true;
    } else {
      targetKey = token;
    }
  }

  // If modifer "ctrl" is specified and we're on Mac, accept either ctrlKey or metaKey for natural usability
  const ctrlMatched = requiresCtrl
    ? e.ctrlKey || (mac && e.metaKey)
    : !e.ctrlKey && !(mac && e.metaKey && !requiresMeta);

  const metaMatched = requiresMeta ? e.metaKey : (requiresCtrl && mac ? true : !e.metaKey);
  const altMatched = requiresAlt ? e.altKey : !e.altKey;
  const shiftMatched = requiresShift ? e.shiftKey : !e.shiftKey;

  // Key normalization comparison
  let eventKey = e.key ? e.key.toLowerCase() : '';
  if (eventKey === ' ') eventKey = 'space';
  if (eventKey === 'escape') eventKey = 'esc';

  const keyMatched = eventKey === targetKey || e.code?.toLowerCase() === `key${targetKey}` || e.code?.toLowerCase() === targetKey;

  // Single-key hotkeys (like "/") should not fire if the user is typing in an editable field
  const isInputTarget =
    e.target instanceof HTMLInputElement ||
    e.target instanceof HTMLTextAreaElement ||
    (e.target instanceof HTMLElement && e.target.isContentEditable);

  const hasModifier = requiresCtrl || requiresAlt || requiresMeta;
  if (!hasModifier && isInputTarget) {
    return false;
  }

  return (
    keyMatched &&
    (requiresCtrl ? (e.ctrlKey || (mac && e.metaKey)) : true) &&
    (requiresAlt ? e.altKey : true) &&
    (requiresShift ? e.shiftKey : true) &&
    (requiresMeta ? e.metaKey : true)
  );
}

/**
 * Returns formatted human-readable badge labels for rendering in UI,
 * e.g. ["Ctrl", "K"] on Windows, or ["⌘", "K"] on Mac.
 */
export function getHotkeyKeyBadges(hotkeyStr: string): string[] {
  if (!hotkeyStr) return ['Ctrl', 'K'];

  const mac = isMac();
  const tokens = hotkeyStr.split('+').map((t) => t.trim().toLowerCase());
  const badges: string[] = [];

  for (const token of tokens) {
    if (token === 'ctrl') {
      badges.push(mac ? '⌃' : 'Ctrl');
    } else if (token === 'mod') {
      badges.push(mac ? '⌘' : 'Ctrl');
    } else if (token === 'cmd' || token === 'meta') {
      badges.push(mac ? '⌘' : 'Win');
    } else if (token === 'alt') {
      badges.push(mac ? '⌥' : 'Alt');
    } else if (token === 'shift') {
      badges.push(mac ? '⇧' : 'Shift');
    } else {
      // Capitalize or special-case
      if (token === 'space') badges.push('Space');
      else if (token === 'esc') badges.push('Esc');
      else badges.push(token.toUpperCase());
    }
  }

  return badges;
}

/**
 * Returns single string display for a hotkey, e.g. "Ctrl + K" or "⌘K".
 */
export function formatHotkeyDisplay(hotkeyStr: string): string {
  const badges = getHotkeyKeyBadges(hotkeyStr);
  return badges.join(isMac() ? '' : ' + ');
}
