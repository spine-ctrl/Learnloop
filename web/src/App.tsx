import { Route, Routes } from "react-router-dom";

import { AppShell } from "./app/AppShell";
import { DashboardPage } from "./pages/dashboard/DashboardPage";
import { OnboardingPage } from "./pages/onboarding/OnboardingPage";
import { PlaceholderPage } from "./pages/PlaceholderPage";
import { PolicyPage } from "./pages/PolicyPage";
import { PublicHomePage } from "./pages/PublicHomePage";
import { StyleGuidePage } from "./pages/StyleGuidePage";
import { ForgotPasswordPage } from "./pages/auth/ForgotPasswordPage";
import { LoginPage } from "./pages/auth/LoginPage";
import { RegisterPage } from "./pages/auth/RegisterPage";
import { ResetPasswordPage } from "./pages/auth/ResetPasswordPage";
import { VerifyEmailPage } from "./pages/auth/VerifyEmailPage";

const placeholders = [
  ["explore", "Explore", "Search and filters arrive in stage C5."],
  ["topics", "Topics", "Subject cards arrive in stage C5."],
  ["library", "My Library", "Saved items and study paths arrive in stage C8."],
  ["upload", "Upload", "The three-step upload arrives in stage C7."],
  ["uploads", "My uploads", "Upload management arrives in stage C7."],
  ["settings", "Settings", "Profile and security settings arrive in stage C9."],
  ["updates", "Updates", "The updates feed arrives in stage C9."],
  ["admin", "Admin", "Admin screens arrive in stages C10 and C11."],
] as const;

export default function App() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<PublicHomePage />} />
        <Route path="style-guide" element={<StyleGuidePage />} />
        <Route path="dashboard" element={<DashboardPage />} />
        <Route path="onboarding" element={<OnboardingPage />} />
        <Route path="login" element={<LoginPage />} />
        <Route path="register" element={<RegisterPage />} />
        <Route path="forgot-password" element={<ForgotPasswordPage />} />
        <Route path="reset-password" element={<ResetPasswordPage />} />
        <Route path="verify-email" element={<VerifyEmailPage />} />
        <Route path="privacy" element={<PolicyPage policy="privacy" />} />
        <Route path="terms" element={<PolicyPage policy="terms" />} />
        <Route path="guidelines" element={<PolicyPage policy="guidelines" />} />
        {placeholders.map(([path, title, body]) => (
          <Route
            key={path}
            path={path}
            element={<PlaceholderPage title={title} description={body} />}
          />
        ))}
        <Route
          path="resources/:id"
          element={
            <PlaceholderPage
              title="Resource"
              description="The resource page arrives in stage C6."
            />
          }
        />
        <Route
          path="users/:id"
          element={
            <PlaceholderPage
              title="Contributor"
              description="Contributor profiles arrive in stage C9."
            />
          }
        />
        <Route
          path="*"
          element={
            <PlaceholderPage
              title="Page not found"
              description="That link does not exist. Use the navigation to keep studying."
            />
          }
        />
      </Route>
    </Routes>
  );
}
