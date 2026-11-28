import { AuthForm } from "@/components/AuthForm";

export default function RegisterPage() {
  const githubEnabled = Boolean(process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET);
  return <AuthForm mode="register" githubEnabled={githubEnabled} />;
}
