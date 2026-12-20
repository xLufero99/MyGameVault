import { lazy, Suspense } from "react";
import { createBrowserRouter, Navigate } from "react-router";
import AppLayout from "../components/layout/AppLayout";
import ProtectedRoute from "../components/auth/ProtectedRoute";

const Landing = lazy(() => import("../pages/Landing/Landing"));
const Home = lazy(() => import("../pages/Home/Home"));
const Games = lazy(() => import("../pages/Games/Games"));
const LiveGameDetails = lazy(() => import("../pages/GameDetails/LiveGameDetails"));
const MyVault = lazy(() => import("../pages/MyVault/MyVault"));
const LiveVault = lazy(() => import("../pages/MyVault/LiveVault"));
const Profile = lazy(() => import("../pages/Profile/Profile"));
const PublicProfile = lazy(() => import("../pages/Profile/PublicProfile"));
const PublicLibrary = lazy(() => import("../pages/Profile/PublicLibrary"));
const Login = lazy(() => import("../pages/Login/Login"));
const PasswordRecovery = lazy(() => import("../pages/Login/PasswordRecovery"));
const Register = lazy(() => import("../pages/Register/Register"));
const Admin = lazy(() => import("../pages/Admin/Admin"));
const Community = lazy(() => import("../pages/Community/Community"));

function PageLoader() {
  return <div className="flex min-h-[50vh] items-center justify-center font-mono-custom text-xs text-vault-cyan" role="status">&gt; CARGANDO MÓDULO...</div>;
}

function lazyPage(Page) {
  return <Suspense fallback={<PageLoader />}><Page /></Suspense>;
}

const router = createBrowserRouter([
  {
    path: "/",
    element: <AppLayout />,
    children: [
      { index: true, element: lazyPage(Landing) },
      { path: "home", element: lazyPage(Home) },
      { path: "games", element: lazyPage(Games) },
      { path: "games/:id", element: lazyPage(LiveGameDetails) },
      { path: "users/:userId", element: lazyPage(PublicProfile) },
      { path: "users/:userId/library", element: lazyPage(PublicLibrary) },
      { path: "login", element: lazyPage(Login) },
      { path: "forgot-password", element: lazyPage(PasswordRecovery) },
      { path: "register", element: lazyPage(Register) },
      { path: "community", element: lazyPage(Community) },
      { path: "registro", element: <Navigate to="/register" replace /> },
      { path: "admin", element: lazyPage(Admin) },
      {
        element: <ProtectedRoute />,
        children: [
          { path: "vault", element: lazyPage(LiveVault) },
          { path: "lista", element: lazyPage(MyVault) },
          { path: "profile", element: lazyPage(Profile) },
          { path: "perfil", element: lazyPage(Profile) },
        ],
      },
    ],
  },
]);

export default router;
