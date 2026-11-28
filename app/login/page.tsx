import { AuthForm } from "@/components/AuthForm";

export default function LoginPage() {
  const githubEnabled = Boolean(process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET);
  return <AuthForm mode="login" githubEnabled={githubEnabled} />;
}
