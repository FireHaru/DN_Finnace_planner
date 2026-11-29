"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowRight,
  Github,
  Leaf,
  LoaderCircle,
  LockKeyhole,
  Mail,
  Target,
  UserRound,
  Wallet,
} from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { isValidUsername } from "@/lib/username";
import { Button } from "@/components/ui/button";

type AuthFormProps = { mode: "login" | "register"; githubEnabled: boolean };

export function AuthForm({ mode, githubEnabled }: AuthFormProps) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const isRegister = mode === "register";

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isRegister && !name.trim()) {
      setError("Vui lòng nhập họ và tên.");
      return;
    }
    if (isRegister && !isValidUsername(username)) {
      setError("Tên đăng nhập cần từ 3 đến 30 ký tự, chỉ gồm chữ, số, dấu chấm hoặc dấu gạch dưới.");
      return;
    }

    setPending(true);
    setError(null);

    try {
      const result = isRegister
        ? await authClient.signUp.email({ name: name.trim(), username: username.trim(), email: email.trim(), password })
        : identifier.trim().includes("@")
          ? await authClient.signIn.email({ email: identifier.trim(), password })
          : await authClient.signIn.username({ username: identifier.trim(), password });

      if (result.error) {
        const message = result.error.message;
        setError(
          !isRegister && message?.toLowerCase() === "invalid email or password"
            ? "Sai tên đăng nhập hoặc mật khẩu."
            : message ?? "Không thể xác thực tài khoản.",
        );
        return;
      }

      router.replace("/");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Không thể kết nối máy chủ.");
    } finally {
      setPending(false);
    }
  }

  async function handleGithubSignIn() {
    setPending(true);
    setError(null);
    try {
      const result = await authClient.signIn.social({ provider: "github", callbackURL: "/" });
      if (result.error) {
        setError(result.error.message ?? "Không thể đăng nhập bằng GitHub.");
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Không thể kết nối máy chủ.");
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="auth-page">
      <div className="auth-layout">
        <section className="auth-visual" aria-label="Giới thiệu Finance Planner">
          <div className="auth-brand">
            <span className="brand-mark"><Leaf size={19} strokeWidth={2.2} /></span>
            <span>Finnace planner<span className="brand-dot">.</span></span>
          </div>

          <div className="auth-visual-copy">
            <p className="auth-visual-eyebrow"><span /> TÀI CHÍNH CỦA RIÊNG BẠN</p>
            <h2>Mỗi mục tiêu bắt đầu<br /><span>từ một bước nhỏ.</span></h2>
            <p>Ghi lại thu chi, dành dụm theo mục tiêu và theo dõi hành trình của bạn trong một không gian riêng.</p>
          </div>

          <div className="auth-illustration" aria-hidden="true">
            <svg fill="none" viewBox="0 0 520 340" xmlns="http://www.w3.org/2000/svg">
              <ellipse cx="273" cy="315" fill="#D9E7D5" rx="190" ry="17" />
              <path d="M54 282C68 218 124 181 197 192C252 200 287 245 283 310H72C61 310 50 296 54 282Z" fill="#E4EFE0" />
              <path d="M277 308C280 247 328 199 397 206C443 211 478 244 490 308H277Z" fill="#ECF2E8" />
              <circle cx="414" cy="89" r="52" fill="#F2E5CC" />
              <circle cx="414" cy="89" r="34" fill="#F8F0E2" />
              <path d="M119 264V286C119 296 141 304 168 304C195 304 217 296 217 286V264" fill="#D8B77E" />
              <ellipse cx="168" cy="264" fill="#E8CB98" rx="49" ry="15" />
              <path d="M127 239V258C127 267 145 274 168 274C191 274 209 267 209 258V239" fill="#C99458" />
              <ellipse cx="168" cy="239" fill="#EBCF9C" rx="41" ry="13" />
              <path d="M286 218C285 184 277 151 291 113" stroke="#456F50" strokeLinecap="round" strokeWidth="7" />
              <path d="M285 183C253 179 231 157 235 132C261 132 283 148 291 171C293 176 290 181 285 183Z" fill="#78A274" />
              <path d="M284 177L240 137" stroke="#527D58" strokeLinecap="round" strokeWidth="2" />
              <path d="M290 157C290 127 309 105 337 103C343 130 327 154 301 166C296 168 291 163 290 157Z" fill="#94B48B" />
              <path d="M296 159L331 110" stroke="#638D65" strokeLinecap="round" strokeWidth="2" />
              <path d="M290 132C267 111 266 79 286 57C310 73 318 101 302 127C299 132 294 134 290 132Z" fill="#5F8B62" />
              <path d="M295 127L289 66" stroke="#47734E" strokeLinecap="round" strokeWidth="2" />
              <path d="M287 202C265 199 250 184 251 166C270 165 286 176 292 192C294 196 291 201 287 202Z" fill="#A4BD91" />
              <path d="M287 197L257 171" stroke="#6D966B" strokeLinecap="round" strokeWidth="2" />
              <path d="M250 218H323L313 294C312 303 305 309 296 309H277C268 309 261 303 260 294L250 218Z" fill="#D18A68" />
              <path d="M246 215C246 211 249 208 253 208H320C324 208 327 211 327 215V226H246V215Z" fill="#BA7357" />
              <path d="M270 236L280 295" stroke="#E7AC89" strokeLinecap="round" strokeWidth="3" opacity=".7" />
              <circle cx="219" cy="115" r="5" fill="#D8B77E" />
              <circle cx="365" cy="181" r="4" fill="#D8B77E" />
              <path d="M364 110L368 120L378 124L368 128L364 138L360 128L350 124L360 120L364 110Z" fill="#D8B77E" />
            </svg>
          </div>

        </section>

        <section className="auth-card" aria-labelledby="auth-title">
          <div className="auth-card-top">
            <p className="auth-eyebrow">{isRegister ? "BẮT ĐẦU HÀNH TRÌNH" : "KHÔNG GIAN CỦA BẠN"}</p>
          </div>
          <h1 id="auth-title">{isRegister ? "Tạo tài khoản" : "Chào mừng trở lại"}</h1>
          <p className="auth-description">
            {isRegister
              ? "Tạo tài khoản để bắt đầu quản lý tài chính của riêng bạn."
              : "Đăng nhập để tiếp tục kế hoạch tài chính cá nhân."}
          </p>

          <form className="auth-form" onSubmit={handleSubmit}>
            {isRegister && (
              <label className="auth-field">
                <span>Họ và tên</span>
                <span className="auth-input-wrap">
                  <UserRound aria-hidden="true" size={17} />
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
            )}
            {isRegister && (
              <label className="auth-field">
                <span>Tên đăng nhập</span>
                <span className="auth-input-wrap">
                  <UserRound aria-hidden="true" size={17} />
                  <input
                    autoComplete="username"
                    maxLength={30}
                    minLength={3}
                    onChange={(event) => setUsername(event.target.value)}
                    pattern="[A-Za-z0-9_.]{3,30}"
                    placeholder="Ví dụ: minh_anh"
                    required
                    title="Dùng 3–30 ký tự: chữ, số, dấu chấm hoặc dấu gạch dưới."
                    value={username}
                  />
                </span>
              </label>
            )}
            {isRegister ? (
              <label className="auth-field">
                <span>Email</span>
                <span className="auth-input-wrap">
                  <Mail aria-hidden="true" size={17} />
                  <input
                    autoComplete="email"
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="ban@email.com"
                    required
                    type="email"
                    value={email}
                  />
                </span>
              </label>
            ) : (
              <label className="auth-field">
                <span>Email hoặc tên đăng nhập</span>
                <span className="auth-input-wrap">
                  <UserRound aria-hidden="true" size={17} />
                  <input
                    autoComplete="username"
                    onChange={(event) => setIdentifier(event.target.value)}
                    placeholder="Email hoặc tên đăng nhập"
                    required
                    type="text"
                    value={identifier}
                  />
                </span>
              </label>
            )}
            <label className="auth-field">
              <span>Mật khẩu</span>
              <span className="auth-input-wrap">
                <LockKeyhole aria-hidden="true" size={17} />
                <input
                  autoComplete={isRegister ? "new-password" : "current-password"}
                  minLength={8}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder={isRegister ? "Ít nhất 8 ký tự" : "Nhập mật khẩu của bạn"}
                  required
                  type="password"
                  value={password}
                />
              </span>
            </label>

            {error && <p className="auth-error" role="alert">{error}</p>}
            <Button className="button button-primary auth-submit" disabled={pending} type="submit">
              {pending && <LoaderCircle aria-hidden="true" className="auth-spinner" size={16} />}
              {isRegister ? "Tạo tài khoản" : "Đăng nhập"}
              {!pending && <ArrowRight aria-hidden="true" size={17} />}
            </Button>
            {githubEnabled && (
              <>
                <div className="auth-divider"><span>hoặc</span></div>
                <Button className="button button-outline auth-submit" disabled={pending} onClick={() => void handleGithubSignIn()} type="button" variant="outline">
                  <Github aria-hidden="true" size={17} /> Tiếp tục với GitHub
                </Button>
              </>
            )}
          </form>

          <p className="auth-switch">
            {isRegister ? "Đã có tài khoản?" : "Chưa có tài khoản?"}{" "}
            <Link href={isRegister ? "/login" : "/register"}>
              {isRegister ? "Đăng nhập" : "Đăng ký"}
            </Link>
          </p>
        </section>
      </div>
    </main>
  );
}
