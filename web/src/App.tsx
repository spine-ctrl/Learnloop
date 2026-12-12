import { Route, Routes } from "react-router-dom";

import { AppShell } from "./app/AppShell";
import { RequireStaff } from "./components/admin/AdminPage";
import { AdminOverviewPage } from "./pages/admin/AdminOverviewPage";
import { ModerationQueuePage } from "./pages/admin/ModerationQueuePage";
import { ReportsPage } from "./pages/admin/ReportsPage";
import { DashboardPage } from "./pages/dashboard/DashboardPage";
import { ExplorePage } from "./pages/explore/ExplorePage";
import { CollectionPage } from "./pages/library/CollectionPage";
import { LibraryPage } from "./pages/library/LibraryPage";
import { PublicCollectionPage } from "./pages/library/PublicCollectionPage";
import { ContributorPage } from "./pages/profile/ContributorPage";
import { OnboardingPage } from "./pages/onboarding/OnboardingPage";
import { PlaceholderPage } from "./pages/PlaceholderPage";
import { PolicyPage } from "./pages/PolicyPage";
import { PublicHomePage } from "./pages/PublicHomePage";
import { SettingsPage } from "./pages/settings/SettingsPage";
import { ResourcePage } from "./pages/resource/ResourcePage";
import { StyleGuidePage } from "./pages/StyleGuidePage";
import { TopicsPage } from "./pages/topics/TopicsPage";
import { UpdatesPage } from "./pages/updates/UpdatesPage";
import { EditUploadPage } from "./pages/uploads/EditUploadPage";
import { MyUploadsPage } from "./pages/uploads/MyUploadsPage";
import { UploadPage } from "./pages/uploads/UploadPage";
import { UploadResultPage } from "./pages/uploads/UploadResultPage";
import { ForgotPasswordPage } from "./pages/auth/ForgotPasswordPage";
import { LoginPage } from "./pages/auth/LoginPage";
import { RegisterPage } from "./pages/auth/RegisterPage";
import { ResetPasswordPage } from "./pages/auth/ResetPasswordPage";
import { VerifyEmailPage } from "./pages/auth/VerifyEmailPage";

export default function App() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<PublicHomePage />} />
        <Route path="style-guide" element={<StyleGuidePage />} />
        <Route path="dashboard" element={<DashboardPage />} />
        <Route path="explore" element={<ExplorePage />} />
        <Route path="topics" element={<TopicsPage />} />
        <Route path="library" element={<LibraryPage />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="updates" element={<UpdatesPage />} />
        <Route path="users/:id" element={<ContributorPage />} />
        <Route
          path="admin"
          element={
            <RequireStaff>
              <AdminOverviewPage />
            </RequireStaff>
          }
        />
        <Route
          path="admin/moderation"
          element={
            <RequireStaff>
              <ModerationQueuePage />
            </RequireStaff>
          }
        />
        <Route
          path="admin/reports"
          element={
            <RequireStaff>
              <ReportsPage />
            </RequireStaff>
          }
        />
        <Route path="collections/share/:token" element={<PublicCollectionPage />} />
        <Route path="collections/:id" element={<CollectionPage />} />
        <Route path="upload" element={<UploadPage />} />
        <Route path="uploads" element={<MyUploadsPage />} />
        <Route path="uploads/:id/edit" element={<EditUploadPage />} />
        <Route path="uploads/:id/result" element={<UploadResultPage />} />
        <Route path="onboarding" element={<OnboardingPage />} />
        <Route path="login" element={<LoginPage />} />
        <Route path="register" element={<RegisterPage />} />
        <Route path="forgot-password" element={<ForgotPasswordPage />} />
        <Route path="reset-password" element={<ResetPasswordPage />} />
        <Route path="verify-email" element={<VerifyEmailPage />} />
        <Route path="privacy" element={<PolicyPage policy="privacy" />} />
        <Route path="terms" element={<PolicyPage policy="terms" />} />
        <Route path="guidelines" element={<PolicyPage policy="guidelines" />} />
        <Route path="resources/:id" element={<ResourcePage />} />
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
