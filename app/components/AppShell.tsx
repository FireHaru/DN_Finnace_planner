"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, type FormEvent, type ReactNode } from "react";
import { ArrowLeftRight, ChartNoAxesCombined, Gift, LayoutDashboard, Leaf, LoaderCircle, Moon, PiggyBank, Plus, Search, Sun, UserRound, X } from "lucide-react";
import { useTheme } from "next-themes";
import { toast } from "sonner";
import type { AuthUser } from "@/lib/auth";
import { authClient } from "@/lib/auth-client";
import { isValidUsername } from "@/lib/username";
import { SignOutButton } from "@/components/SignOutButton";

const NAV_ITEMS = [
  { href: "/", label: "Tổng quan", icon: LayoutDashboard },
  { href: "/giao-dich", label: "Giao dịch", icon: ArrowLeftRight },
  { href: "/ngan-sach", label: "Ngân sách", icon: PiggyBank },
  { href: "/wishlist", label: "Mục tiêu", icon: Gift },
];

function ProfileAvatar({
  className,
  image,
  initials,
}: {
  className: string;
  image: string | null;
  initials: string;
}) {
  return (
    <div
      aria-hidden="true"
      className={`avatar ${className}${image ? " has-image" : ""}`}
      style={image ? { backgroundImage: `url("${image}")` } : undefined}
    >
      {image ? null : initials}
    </div>
  );
}

async function resizeAvatar(file: File): Promise<string> {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    throw new Error("Chọn ảnh JPG, PNG hoặc WebP.");
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error("Ảnh không được lớn hơn 5 MB.");
  }

  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 256 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext("2d");
  if (!context) {
    bitmap.close();
    throw new Error("Không thể xử lý ảnh trên thiết bị này.");
  }

  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL("image/webp", 0.82);
}

export function AppShell({ children, user }: { children: ReactNode; user: AuthUser }) {
  const pathname = usePathname();
  const router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();
  const [profileOpen, setProfileOpen] = useState(false);
  const [displayName, setDisplayName] = useState(user.name);
  const [name, setName] = useState(user.name);
  const [username, setUsername] = useState(user.username ?? "");
  const [avatarImage, setAvatarImage] = useState(user.image ?? null);
  const [avatarDraft, setAvatarDraft] = useState(user.image ?? null);
  const [avatarPending, setAvatarPending] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const currentPage = NAV_ITEMS.find((item) => item.href === pathname)?.label ?? "Tài chính";
  const initials = displayName
    .trim()
    .split(/\s+/)
    .slice(-2)
    .map((part) => part[0] ?? "")
    .join("")
    .toLocaleUpperCase("vi");
  function openProfile() {
    setName(displayName);
    setUsername(user.username ?? "");
    setAvatarDraft(avatarImage);
    setError(null);
    setProfileOpen(true);
  }

  async function handleAvatarSelection(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setAvatarPending(true);
    setError(null);
    try {
      setAvatarDraft(await resizeAvatar(file));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Không thể đọc ảnh đã chọn.");
    } finally {
      setAvatarPending(false);
    }
  }

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextName = name.trim();
    if (!nextName) {
      setError("Vui lòng nhập họ và tên.");
      return;
    }
    const nextUsername = username.trim();
    if (nextUsername && !isValidUsername(nextUsername)) {
      setError("Tên đăng nhập cần từ 3 đến 30 ký tự, chỉ gồm chữ, số, dấu chấm hoặc dấu gạch dưới.");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const result = await authClient.updateUser({
        name: nextName,
        image: avatarDraft,
        ...(nextUsername ? { username: nextUsername } : {}),
      });
      if (result.error) {
        setError(result.error.message ?? "Không thể cập nhật thông tin cá nhân.");
        return;
      }
      setDisplayName(nextName);
      setAvatarImage(avatarDraft);
      setProfileOpen(false);
      router.refresh();
      toast.success("Đã cập nhật thông tin cá nhân");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Không thể kết nối máy chủ.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="app-layout">
      <aside className="sidebar">
        <Link className="brand" href="/">
          <span className="brand-mark"><Leaf size={19} strokeWidth={2.2} /></span>
          <span>Mầm<span className="brand-dot">.</span></span>
        </Link>
        <div className="workspace-label">KHÔNG GIAN CỦA BẠN</div>
        <nav className="side-nav" aria-label="Điều hướng chính">
          {NAV_ITEMS.map(({ href, label, icon: Icon }) => (
            <Link aria-label={label} className={`nav-link ${pathname === href ? "active" : ""}`} href={href} key={href} title={label}>
              <Icon size={18} strokeWidth={1.8} /> <span>{label}</span>
              {pathname === href && <span className="active-mark" />}
            </Link>
          ))}
        </nav>
        <div className="sidebar-spacer" />
        <div className="side-tip">
          <span className="tip-icon"><ChartNoAxesCombined size={17} /></span>
          <p>Mỗi khoản nhỏ hôm nay sẽ tạo nên tự do ngày mai.</p>
        </div>
        <button className="profile-card" type="button" onClick={openProfile} aria-label="Chỉnh sửa thông tin cá nhân">
          <ProfileAvatar className="" image={avatarImage} initials={initials} />
          <div className="profile-copy"><strong>{displayName}</strong></div>
        </button>
      </aside>

      <div className="main-column">
        <header className="topbar">
          <div className="mobile-brand">
            <Link className="brand" href="/">
              <span className="brand-mark"><Leaf size={18} /></span>
            </Link>
            <span className="mobile-page-label">{currentPage}</span>
          </div>
          <div className="breadcrumb"><span>Không gian của bạn</span><span className="breadcrumb-sl ash">/</span><strong>{currentPage}</strong></div>
          <div className="topbar-actions">
            <Link href="/giao-dich" className="top-search"><Search size={17} /><span>Tra cứu giao dịch</span></Link>
            <button
              aria-label={resolvedTheme === "dark" ? "Chuyển sang giao diện sáng" : "Chuyển sang giao diện tối"}
              className="icon-button theme-toggle"
              onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
              type="button"
            >
              {resolvedTheme === "dark" ? <Sun size={17} /> : <Moon size={17} />}
            </button>
            <SignOutButton />
            <button className="top-profile-button" type="button" onClick={openProfile} aria-label="Chỉnh sửa thông tin cá nhân">
              <ProfileAvatar className="top-avatar" image={avatarImage} initials={initials} />
            </button>
          </div>
        </header>
        <main className="page-content">{children}</main>
      </div>

      <nav className="mobile-nav" aria-label="Điều hướng trên điện thoại">
        {NAV_ITEMS.map(({ href, label, icon: Icon }) => (
          <Link className={`mobile-nav-link ${pathname === href ? "active" : ""}`} href={href} key={href}>
            <Icon size={20} strokeWidth={1.9} /><span>{label}</span>
          </Link>
        ))}
        <Link className="mobile-nav-add" href="/giao-dich?add=1" aria-label="Thêm giao dịch"><Plus size={21} /></Link>
      </nav>

      {profileOpen && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget && !saving && !avatarPending) setProfileOpen(false);
        }}>
          <section className="modal-card profile-modal" role="dialog" aria-modal="true" aria-labelledby="profile-title">
            <div className="modal-heading">
              <div>
                <p className="eyebrow">TÀI KHOẢN CÁ NHÂN</p>
                <h2 id="profile-title">Thông tin cá nhân</h2>
              </div>
              <button className="icon-button" type="button" aria-label="Đóng" disabled={saving || avatarPending} onClick={() => setProfileOpen(false)}>
                <X size={17} />
              </button>
            </div>

            <form className="modal-form" onSubmit={saveProfile}>
              <div className="profile-modal-user">
                <ProfileAvatar className="profile-modal-avatar" image={avatarDraft} initials={initials} />
                <div>
                  <strong>{displayName}</strong>
                  <span>Ảnh JPG, PNG hoặc WebP; tối đa 5 MB.</span>
                  <label className="profile-avatar-upload">
                    <input
                      accept="image/jpeg,image/png,image/webp"
                      aria-label="Chọn ảnh đại diện"
                      disabled={avatarPending || saving}
                      onChange={(event) => void handleAvatarSelection(event)}
                      type="file"
                    />
                    {avatarPending ? "Đang xử lý ảnh..." : "Chọn ảnh đại diện"}
                  </label>
                </div>
              </div>

              <label className="form-field">
                <span>Họ và tên</span>
                <span className="profile-input-wrap">
                  <UserRound aria-hidden="true" size={16} />
                  <input
                    autoComplete="name"
                    maxLength={100}
                    onChange={(event) => setName(event.target.value)}
                    placeholder="Tên của bạn"
                    required
                    value={name}
                  />
                </span>
              </label>

              <label className="form-field">
                <span>Email <i>Không thể thay đổi</i></span>
                <input readOnly value={user.email} />
              </label>

              <label className="form-field">
                <span>Tên đăng nhập {user.username && <i>Không thể thay đổi</i>}</span>
                <input
                  autoComplete="username"
                  maxLength={30}
                  minLength={3}
                  onChange={(event) => setUsername(event.target.value)}
                  pattern="[A-Za-z0-9_.]{3,30}"
                  placeholder="Ví dụ: minh_anh"
                  readOnly={Boolean(user.username)}
                  title="Dùng 3–30 ký tự: chữ, số, dấu chấm hoặc dấu gạch dưới."
                  value={username}
                />
              </label>
              <p className="profile-username-hint">
                {user.username
                  ? "Tên đăng nhập được đặt một lần và không thể đổi."
                  : "Bạn chỉ có thể đặt tên đăng nhập một lần. Dùng từ 3 đến 30 ký tự: chữ, số, dấu chấm hoặc dấu gạch dưới."}
              </p>

              {error && <p className="form-error" role="alert">{error}</p>}
              <div className="modal-actions">
                <button className="button button-secondary" type="button" disabled={saving || avatarPending} onClick={() => setProfileOpen(false)}>Huỷ</button>
                <button className="button button-primary" type="submit" disabled={saving || avatarPending}>
                  {saving && <LoaderCircle aria-hidden="true" className="auth-spinner" size={15} />}
                  {avatarPending ? "Đang xử lý ảnh..." : saving ? "Đang lưu..." : "Lưu thay đổi"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
