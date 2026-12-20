"use client";

import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { requestJson } from "../lib/api-client";
import {
  BIO_MAX_LENGTH,
  DEFAULT_ACCOUNT_SETTINGS,
  EMAIL_MAX_LENGTH,
  normalizeAccountSettings,
  normalizeBio,
  normalizeEmail,
  normalizePhone,
  PHONE_MAX_LENGTH,
  validateBio,
  validateEmail,
  validatePhone,
} from "../../shared/account";
import {
  normalizeUsername,
  validatePassword,
  validateUsername,
} from "../../shared/credentials";
import {
  BRAIN_TEASER_EVERY_OPTIONS,
  DIFFICULTY_OPTIONS,
} from "../../shared/interview-config";

const INPUT_CLASS =
  "mt-1.5 w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-gray-900 outline-none transition placeholder:text-gray-400 focus:border-black focus:ring-2 focus:ring-black/10 disabled:cursor-not-allowed disabled:bg-gray-100 disabled:text-gray-400";
const PRIMARY_BUTTON_CLASS =
  "inline-flex items-center justify-center rounded-xl bg-black px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-gray-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black disabled:cursor-not-allowed disabled:opacity-50";
const SECONDARY_BUTTON_CLASS =
  "inline-flex items-center justify-center rounded-xl border border-gray-300 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 transition hover:border-gray-400 hover:bg-gray-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black disabled:cursor-not-allowed disabled:opacity-50";
const LABEL_CLASS = "block text-sm font-medium text-gray-700";
const HELP_CLASS = "mt-1.5 text-xs leading-5 text-gray-500";

function formatRegisteredAt(value) {
  if (!value) return "未知";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "未知";
  return new Intl.DateTimeFormat("zh-CN", {
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(date);
}

function Chevron({ open = false, className = "" }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`h-3.5 w-3.5 shrink-0 transition-transform ${
        open ? "rotate-180" : ""
      } ${className}`}
    >
      <path d="m5.5 7.5 4.5 4.5 4.5-4.5" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      className="h-4 w-4"
    >
      <path d="m5 5 10 10M15 5 5 15" />
    </svg>
  );
}

function MenuItem({ children, description, onClick, disabled, danger = false }) {
  return (
    <button
      type="button"
      role="menuitem"
      onClick={onClick}
      disabled={disabled}
      className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-black disabled:cursor-not-allowed disabled:opacity-45 ${
        danger
          ? "text-red-600 hover:bg-red-50"
          : "text-gray-700 hover:bg-gray-100 hover:text-black"
      }`}
    >
      <span className="min-w-0">
        <span className="block text-sm font-medium">{children}</span>
        {description ? (
          <span className="mt-0.5 block text-xs leading-4 text-gray-400">
            {description}
          </span>
        ) : null}
      </span>
      <span aria-hidden="true" className="shrink-0 text-gray-400">
        ›
      </span>
    </button>
  );
}

function AccountDialog({ title, eyebrow, description, onClose, children, widthClass }) {
  const titleId = useId();
  const panelRef = useRef(null);

  useEffect(() => {
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const panel = panelRef.current;
    const target = panel?.querySelector("[data-dialog-autofocus]") || panel;
    target?.focus?.({ preventScroll: true });

    return () => {
      document.body.style.overflow = previousOverflow;
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) {
        previousFocus.focus({ preventScroll: true });
      }
    };
  }, []);

  function handleKeyDown(event) {
    if (event.key === "Escape") {
      event.preventDefault();
      onClose();
      return;
    }

    if (event.key !== "Tab") return;
    const panel = panelRef.current;
    if (!panel) return;
    const focusable = Array.from(
      panel.querySelectorAll(
        'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href]'
      )
    ).filter((element) => element.offsetParent !== null);

    if (focusable.length === 0) {
      event.preventDefault();
      panel.focus();
      return;
    }

    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && (document.activeElement === first || document.activeElement === panel)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  return createPortal(
    <div
      className="fixed inset-0 z-[10002] flex items-center justify-center overflow-y-auto bg-black/45 p-4 backdrop-blur-[2px]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onKeyDown={handleKeyDown}
        className={`relative my-auto w-full ${widthClass} max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-3xl border border-white/70 bg-white p-5 text-left text-gray-900 shadow-2xl outline-none sm:p-7`}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            {eyebrow ? (
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-gray-400">
                {eyebrow}
              </p>
            ) : null}
            <h2
              id={titleId}
              className="mt-1 text-xl font-bold tracking-tight text-gray-900 sm:text-2xl"
            >
              {title}
            </h2>
            {description ? (
              <p className="mt-2 text-sm leading-6 text-gray-500">
                {description}
              </p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭弹窗"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-gray-500 transition hover:bg-gray-100 hover:text-black focus-visible:outline focus-visible:outline-2 focus-visible:outline-black"
          >
            <CloseIcon />
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body
  );
}

function FormError({ message }) {
  if (!message) return null;
  return (
    <p
      role="alert"
      className="rounded-xl border border-red-100 bg-red-50 px-3.5 py-2.5 text-sm font-medium leading-5 text-red-600"
    >
      {message}
    </p>
  );
}

function ProfileDialog({ profile, onClose, onSaved }) {
  const [form, setForm] = useState({
    nickname: profile.nickname || "",
    phone: profile.phone || "",
    email: profile.email || "",
    bio: profile.bio || "",
  });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  function updateField(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (saving) return;

    const nickname = normalizeUsername(form.nickname);
    const phone = normalizePhone(form.phone);
    const email = normalizeEmail(form.email);
    const bio = normalizeBio(form.bio);
    const validationError =
      validateUsername(nickname) ||
      validatePhone(phone) ||
      validateEmail(email) ||
      validateBio(bio);

    if (validationError) {
      setError(validationError);
      return;
    }

    setSaving(true);
    setError("");
    try {
      const data = await requestJson("/api/auth/profile", {
        method: "PATCH",
        body: { nickname, phone, email, bio },
        cache: "no-store",
        errorMessage: "保存个人资料失败，请稍后再试。",
        timeoutMs: 20_000,
      });
      onSaved(data.user, data.message || "个人资料已保存。");
    } catch (requestError) {
      setError(requestError.message || "保存个人资料失败，请稍后再试。");
      setSaving(false);
    }
  }

  return (
    <AccountDialog
      eyebrow="个人资料"
      title="编辑个人资料"
      description="昵称同时是登录账号。更换昵称后，原昵称会立即释放给其他用户使用，你的密码与学习数据仍保留在同一个账号中。"
      onClose={saving ? () => {} : onClose}
      widthClass="max-w-lg"
    >
      <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
        <div>
          <label htmlFor="account-profile-nickname" className={LABEL_CLASS}>
            昵称（登录账号）
          </label>
          <input
            id="account-profile-nickname"
            data-dialog-autofocus
            type="text"
            value={form.nickname}
            onChange={(event) => updateField("nickname", event.target.value)}
            maxLength={20}
            autoComplete="username"
            disabled={saving}
            className={INPUT_CLASS}
            placeholder="2–20 个字符"
            aria-describedby="account-profile-nickname-help"
          />
          <p id="account-profile-nickname-help" className={HELP_CLASS}>
            当前登录账号：{profile.nickname}。新昵称不能与其他账号重复。
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="account-profile-phone" className={LABEL_CLASS}>
              联系电话
            </label>
            <input
              id="account-profile-phone"
              type="tel"
              value={form.phone}
              onChange={(event) => updateField("phone", event.target.value)}
              maxLength={PHONE_MAX_LENGTH}
              autoComplete="tel"
              disabled={saving}
              className={INPUT_CLASS}
              placeholder="选填，例如 13800138000"
            />
          </div>
          <div>
            <label htmlFor="account-profile-email" className={LABEL_CLASS}>
              联系邮箱
            </label>
            <input
              id="account-profile-email"
              type="email"
              value={form.email}
              onChange={(event) => updateField("email", event.target.value)}
              maxLength={EMAIL_MAX_LENGTH}
              autoComplete="email"
              disabled={saving}
              className={INPUT_CLASS}
              placeholder="选填，例如 name@example.com"
            />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="account-profile-bio" className={LABEL_CLASS}>
              个人简介
            </label>
            <span className="text-xs text-gray-400">
              {Array.from(form.bio).length} / {BIO_MAX_LENGTH}
            </span>
          </div>
          <textarea
            id="account-profile-bio"
            value={form.bio}
            onChange={(event) => updateField("bio", event.target.value)}
            maxLength={BIO_MAX_LENGTH}
            rows={3}
            disabled={saving}
            className={`${INPUT_CLASS} resize-y`}
            placeholder="选填：一句话介绍你的求职方向或学习目标"
          />
        </div>

        <FormError message={error} />

        <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className={SECONDARY_BUTTON_CLASS}
          >
            取消
          </button>
          <button type="submit" disabled={saving} className={PRIMARY_BUTTON_CLASS}>
            {saving ? "保存中…" : "保存资料"}
          </button>
        </div>
      </form>
    </AccountDialog>
  );
}

function PasswordDialog({ onClose, onSaved }) {
  const [form, setForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  function updateField(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (saving) return;

    if (!form.currentPassword) {
      setError("请输入当前密码。");
      return;
    }
    const passwordError = validatePassword(form.newPassword);
    if (passwordError) {
      setError(passwordError);
      return;
    }
    if (form.newPassword !== form.confirmPassword) {
      setError("两次输入的新密码不一致。");
      return;
    }
    if (form.currentPassword === form.newPassword) {
      setError("新密码不能与当前密码相同。");
      return;
    }

    setSaving(true);
    setError("");
    try {
      const data = await requestJson("/api/auth/password", {
        method: "PATCH",
        body: {
          currentPassword: form.currentPassword,
          newPassword: form.newPassword,
        },
        cache: "no-store",
        errorMessage: "修改密码失败，请稍后再试。",
        timeoutMs: 20_000,
      });
      onSaved(data.message || "密码已修改。");
    } catch (requestError) {
      setError(requestError.message || "修改密码失败，请稍后再试。");
      setSaving(false);
    }
  }

  return (
    <AccountDialog
      eyebrow="账号与安全"
      title="修改密码"
      description="修改后，当前设备保持登录，其他设备上的登录会话将自动退出。"
      onClose={saving ? () => {} : onClose}
      widthClass="max-w-md"
    >
      <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
        <div>
          <label htmlFor="account-current-password" className={LABEL_CLASS}>
            当前密码
          </label>
          <input
            id="account-current-password"
            data-dialog-autofocus
            type="password"
            value={form.currentPassword}
            onChange={(event) => updateField("currentPassword", event.target.value)}
            autoComplete="current-password"
            disabled={saving}
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label htmlFor="account-new-password" className={LABEL_CLASS}>
            新密码
          </label>
          <input
            id="account-new-password"
            type="password"
            value={form.newPassword}
            onChange={(event) => updateField("newPassword", event.target.value)}
            autoComplete="new-password"
            disabled={saving}
            className={INPUT_CLASS}
            aria-describedby="account-new-password-help"
          />
          <p id="account-new-password-help" className={HELP_CLASS}>
            至少 6 个字符。
          </p>
        </div>
        <div>
          <label htmlFor="account-confirm-password" className={LABEL_CLASS}>
            确认新密码
          </label>
          <input
            id="account-confirm-password"
            type="password"
            value={form.confirmPassword}
            onChange={(event) => updateField("confirmPassword", event.target.value)}
            autoComplete="new-password"
            disabled={saving}
            className={INPUT_CLASS}
          />
        </div>

        <FormError message={error} />

        <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className={SECONDARY_BUTTON_CLASS}
          >
            取消
          </button>
          <button type="submit" disabled={saving} className={PRIMARY_BUTTON_CLASS}>
            {saving ? "提交中…" : "确认修改"}
          </button>
        </div>
      </form>
    </AccountDialog>
  );
}

function Switch({ checked, onChange, disabled, label }) {
  return (
    <label className={`flex items-center gap-3 ${disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer"}`}>
      <input
        type="checkbox"
        className="peer sr-only"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        disabled={disabled}
        aria-label={label}
      />
      <span className="relative h-6 w-11 shrink-0 rounded-full bg-gray-300 transition-colors peer-checked:bg-black peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-black">
        <span className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${checked ? "translate-x-5" : "translate-x-0"}`} />
      </span>
    </label>
  );
}

function SettingsRow({ title, help, checked, onChange, disabled }) {
  return (
    <div className={`flex items-center justify-between gap-4 rounded-2xl border border-gray-200 p-3.5 ${disabled ? "bg-gray-50" : ""}`}>
      <div className="min-w-0">
        <p className="text-sm font-medium text-gray-800">{title}</p>
        <p className="mt-0.5 text-xs leading-5 text-gray-500">{help}</p>
      </div>
      <Switch checked={checked} onChange={onChange} disabled={disabled} label={title} />
    </div>
  );
}

function SettingsDialog({ profile, onClose, onSaved }) {
  const [settings, setSettings] = useState(() =>
    normalizeAccountSettings(profile.settings)
  );
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  function update(key, value) {
    setSettings((current) => ({ ...current, [key]: value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError("");
    try {
      const data = await requestJson("/api/auth/profile", {
        method: "PATCH",
        body: { settings: normalizeAccountSettings(settings) },
        cache: "no-store",
        errorMessage: "保存偏好设置失败，请稍后再试。",
        timeoutMs: 20_000,
      });
      onSaved(data.user, data.message || "偏好设置已保存。");
    } catch (requestError) {
      setError(requestError.message || "保存偏好设置失败，请稍后再试。");
      setSaving(false);
    }
  }

  return (
    <AccountDialog
      eyebrow="面试偏好"
      title="设置默认面试配置"
      description="保存后，这组配置会成为你下一次开始新面试时的默认值；已在进行的面试不受影响。"
      onClose={saving ? () => {} : onClose}
      widthClass="max-w-xl"
    >
      <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
        <div>
          <label htmlFor="account-default-difficulty" className={LABEL_CLASS}>
            默认难度
          </label>
          <select
            id="account-default-difficulty"
            data-dialog-autofocus
            value={settings.difficulty}
            onChange={(event) => update("difficulty", event.target.value)}
            disabled={saving}
            className={INPUT_CLASS}
          >
            {DIFFICULTY_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        <SettingsRow
          title="开启压力面"
          help="多面试官、暗黑模式与更严格的追问。"
          checked={settings.stressMode}
          onChange={(value) => update("stressMode", value)}
          disabled={saving}
        />

        <SettingsRow
          title="加入脑洞题"
          help="岗位题库与共享脑洞题库联合出题。"
          checked={settings.brainTeaser}
          onChange={(value) => update("brainTeaser", value)}
          disabled={saving}
        />

        <div className={`rounded-2xl border border-gray-200 p-3.5 ${settings.brainTeaser && !saving ? "" : "bg-gray-50"}`}>
          <label htmlFor="account-brain-every" className="flex flex-wrap items-center gap-2 text-sm text-gray-700">
            <span className="font-medium">脑洞题节奏：每</span>
            <select
              id="account-brain-every"
              value={settings.brainTeaserEvery}
              onChange={(event) => update("brainTeaserEvery", Number(event.target.value))}
              disabled={!settings.brainTeaser || saving}
              className="rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-sm font-semibold text-gray-900 outline-none focus:border-black focus:ring-2 focus:ring-black/10 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {BRAIN_TEASER_EVERY_OPTIONS.map((count) => (
                <option key={count} value={count}>{count}</option>
              ))}
            </select>
            <span>道岗位题后，出 1 道脑洞题</span>
          </label>
          <p className="mt-2 text-xs leading-5 text-gray-500">
            只有开启“加入脑洞题”后，节奏设置才会生效。
          </p>
        </div>

        <SettingsRow
          title="全英文面试"
          help="面试问题与回答使用英文，语音模式使用英语提问和识别。"
          checked={settings.englishMode}
          onChange={(value) => update("englishMode", value)}
          disabled={saving}
        />

        <FormError message={error} />

        <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
          <button type="button" onClick={onClose} disabled={saving} className={SECONDARY_BUTTON_CLASS}>
            取消
          </button>
          <button type="submit" disabled={saving} className={PRIMARY_BUTTON_CLASS}>
            {saving ? "保存中…" : "保存偏好设置"}
          </button>
        </div>
      </form>
    </AccountDialog>
  );
}

export default function UserCenterMenu({
  nickname,
  admin = false,
  onLogout,
  loggingOut = false,
  logoutError = "",
  onSwitchAccount,
  onProfileUpdated,
  disabled = false,
}) {
  const [open, setOpen] = useState(false);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [dialog, setDialog] = useState(null);
  const [notice, setNotice] = useState(null);
  const rootRef = useRef(null);
  const requestRef = useRef(0);
  const triggerRef = useRef(null);

  useEffect(() => {
    if (!nickname) {
      requestRef.current += 1;
      setProfile(null);
      setOpen(false);
      setDialog(null);
    }
  }, [nickname]);

  useEffect(() => {
    if (!notice) return undefined;
    const timer = setTimeout(() => setNotice(null), 3600);
    return () => clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    if (!open) return undefined;
    function handlePointerDown(event) {
      if (!rootRef.current?.contains(event.target)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handlePointerDown);
    return () => document.removeEventListener("mousedown", handlePointerDown);
  }, [open]);

  async function refreshProfile() {
    const requestId = requestRef.current + 1;
    requestRef.current = requestId;
    setLoading(true);
    setLoadError("");
    try {
      const data = await requestJson("/api/auth/me", {
        cache: "no-store",
        errorMessage: "读取个人资料失败，请稍后再试。",
        timeoutMs: 15_000,
      });
      if (requestRef.current !== requestId) return;
      if (!data?.user?.nickname) {
        throw new Error("读取个人资料失败，请稍后再试。");
      }
      setProfile(data.user);
    } catch (requestError) {
      if (requestRef.current !== requestId) return;
      setLoadError(requestError.message || "读取个人资料失败，请稍后再试。");
    } finally {
      if (requestRef.current === requestId) setLoading(false);
    }
  }

  function handleToggle() {
    if (disabled) return;
    const nextOpen = !open;
    setOpen(nextOpen);
    if (nextOpen) refreshProfile();
  }

  function openDialog(kind) {
    if (!profile) return;
    setOpen(false);
    setDialog(kind);
  }

  function handleProfileSaved(user, message) {
    if (user) setProfile(user);
    setDialog(null);
    setNotice({ id: Date.now(), text: message });
    if (user) onProfileUpdated?.(user);
  }

  function handleLogoutClick() {
    if (loggingOut) return;
    setOpen(false);
    onLogout?.();
  }

  function handleSwitchClick() {
    setOpen(false);
    onSwitchAccount?.();
  }

  const displayName = profile?.nickname || nickname;
  const roleLabel = (profile?.role || (admin ? "admin" : "user")) === "admin" ? "管理员" : "普通用户";
  const avatarText = Array.from(displayName || "用")[0]?.toUpperCase() || "用";
  const settingsSummary = profile?.settings
    ? `${profile.settings.difficulty || DEFAULT_ACCOUNT_SETTINGS.difficulty}难度 · ${profile.settings.stressMode ? "压力面" : "标准模式"}`
    : "查看与修改账号设置";

  return (
    <div ref={rootRef} className="relative text-left">
      <button
        ref={triggerRef}
        type="button"
        onClick={handleToggle}
        onKeyDown={(event) => {
          if ((event.key === "ArrowDown" || event.key === "ArrowUp") && !open) {
            event.preventDefault();
            setOpen(true);
            refreshProfile();
          } else if (event.key === "Escape") {
            setOpen(false);
          }
        }}
        disabled={disabled}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`打开 ${nickname} 的个人中心`}
        className="inline-flex max-w-[min(16rem,48vw)] items-center gap-1.5 rounded-full px-2.5 py-1.5 text-sm font-medium text-gray-600 transition hover:bg-gray-100 hover:text-black focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black"
        title={`${nickname} · 点击打开个人中心`}
      >
        <span className="min-w-0 truncate" data-user-center-trigger-name>{nickname}</span>
        {admin ? (
          <span className="rounded-full bg-black px-2 py-0.5 text-[11px] font-semibold text-white">管理员</span>
        ) : null}
        <Chevron open={open} className="text-gray-400" />
      </button>

      {open ? (
        <div
          role="menu"
          aria-label="用户个人中心"
          className="absolute right-0 top-full z-[10002] mt-2 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-gray-200 bg-white p-2 text-left text-gray-900 shadow-[0_20px_60px_rgba(15,23,42,0.22)]"
        >
          <div className="rounded-xl bg-gray-50 p-3.5">
            <div className="flex items-center gap-3">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-black text-base font-bold text-white">
                {avatarText}
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="max-w-full truncate text-base font-bold text-gray-900" title={displayName}>{displayName}</p>
                  <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${roleLabel === "管理员" ? "bg-black text-white" : "bg-gray-200 text-gray-600"}`}>{roleLabel}</span>
                </div>
                <p className="mt-0.5 text-xs text-gray-500">登录账号 · 点击昵称管理个人资料</p>
              </div>
            </div>

            {loading && !profile ? (
              <p className="mt-3 text-xs text-gray-500" role="status">正在读取账号信息…</p>
            ) : loadError && !profile ? (
              <div className="mt-3 flex items-center gap-2 rounded-lg bg-red-50 px-2.5 py-2 text-xs text-red-600">
                <span className="min-w-0 flex-1">{loadError}</span>
                <button type="button" onClick={refreshProfile} className="shrink-0 font-semibold underline underline-offset-2">重试</button>
              </div>
            ) : profile ? (
              <div className="mt-3 space-y-1.5 text-xs leading-5">
                <div className="flex gap-2">
                  <span className="w-12 shrink-0 text-gray-400">电话</span>
                  <span className={`min-w-0 break-all ${profile.phone ? "text-gray-700" : "text-gray-400"}`}>{profile.phone || "未填写"}</span>
                </div>
                <div className="flex gap-2">
                  <span className="w-12 shrink-0 text-gray-400">邮箱</span>
                  <span className={`min-w-0 break-all ${profile.email ? "text-gray-700" : "text-gray-400"}`}>{profile.email || "未填写"}</span>
                </div>
                <div className="flex gap-2">
                  <span className="w-12 shrink-0 text-gray-400">偏好</span>
                  <span className="min-w-0 text-gray-700">{settingsSummary}</span>
                </div>
                <div className="flex gap-2">
                  <span className="w-12 shrink-0 text-gray-400">注册</span>
                  <span className="min-w-0 text-gray-700">{formatRegisteredAt(profile.createdAt)}</span>
                </div>
              </div>
            ) : null}
          </div>

          <div className="mt-1.5 space-y-0.5">
            <MenuItem
              description="修改昵称、联系电话、邮箱与简介"
              onClick={() => openDialog("profile")}
              disabled={!profile || loading}
            >
              编辑个人资料
            </MenuItem>
            <MenuItem
              description="更新密码并退出其他设备"
              onClick={() => openDialog("password")}
              disabled={!profile || loading}
            >
              修改密码
            </MenuItem>
            <MenuItem
              description="难度、压力面、脑洞题与全英文面试"
              onClick={() => openDialog("settings")}
              disabled={!profile || loading}
            >
              设置
            </MenuItem>
          </div>

          <div className="my-1.5 h-px bg-gray-100" role="separator" />

          <div className="space-y-0.5">
            <MenuItem
              description="保留当前登录，返回登录界面登录其他账号"
              onClick={handleSwitchClick}
              disabled={loggingOut || !onSwitchAccount}
            >
              切换账号
            </MenuItem>
            <MenuItem
              description="退出当前账号的登录会话"
              onClick={handleLogoutClick}
              disabled={loggingOut || !onLogout}
              danger
            >
              {loggingOut ? "退出中…" : "退出登录"}
            </MenuItem>
          </div>

          {logoutError ? (
            <p role="alert" className="mx-1 mt-1.5 rounded-lg bg-red-50 px-2.5 py-2 text-xs leading-5 text-red-600">
              {logoutError}
            </p>
          ) : null}
        </div>
      ) : null}

      {dialog === "profile" && profile ? (
        <ProfileDialog profile={profile} onClose={() => setDialog(null)} onSaved={handleProfileSaved} />
      ) : null}
      {dialog === "password" && profile ? (
        <PasswordDialog onClose={() => setDialog(null)} onSaved={(message) => handleProfileSaved(null, message)} />
      ) : null}
      {dialog === "settings" && profile ? (
        <SettingsDialog profile={profile} onClose={() => setDialog(null)} onSaved={handleProfileSaved} />
      ) : null}

      {notice && typeof document !== "undefined"
        ? createPortal(
            <div
              key={notice.id}
              role="status"
              aria-live="polite"
              className="fixed bottom-6 left-1/2 z-[10003] w-max max-w-[calc(100vw-2rem)] -translate-x-1/2 rounded-full bg-gray-900 px-5 py-2.5 text-center text-sm font-medium text-white shadow-xl"
            >
              {notice.text}
            </div>,
            document.body
          )
        : null}
    </div>
  );
}
