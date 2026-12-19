import { createBrowserRouter, Navigate } from "react-router";
import AppLayout from "../components/layout/AppLayout";
import ProtectedRoute from "../components/auth/ProtectedRoute";
import Landing from "../pages/Landing/Landing";
import Home from "../pages/Home/Home";
import Games from "../pages/Games/Games";
import LiveGameDetails from "../pages/GameDetails/LiveGameDetails";
import MyVault from "../pages/MyVault/MyVault";
import LiveVault from "../pages/MyVault/LiveVault";
import Profile from "../pages/Profile/Profile";
import PublicProfile from "../pages/Profile/PublicProfile";
import PublicLibrary from "../pages/Profile/PublicLibrary";
import Login from "../pages/Login/Login";
import PasswordRecovery from "../pages/Login/PasswordRecovery";
import Register from "../pages/Register/Register";
import Admin from "../pages/Admin/Admin";
import Community from "../pages/Community/Community";

const router = createBrowserRouter([
  {
    path: "/",
    element: <AppLayout />,
    children: [
      { index: true, element: <Landing /> },
      { path: "home", element: <Home /> },
      { path: "games", element: <Games /> },
      { path: "games/:id", element: <LiveGameDetails /> },
      { path: "users/:userId", element: <PublicProfile /> },
      { path: "users/:userId/library", element: <PublicLibrary /> },
      { path: "login", element: <Login /> },
      { path: "forgot-password", element: <PasswordRecovery /> },
      { path: "register", element: <Register /> },
      { path: "community", element: <Community /> },
      { path: "registro", element: <Navigate to="/register" replace /> },
      { path: "admin", element: <Admin /> },
      {
        element: <ProtectedRoute />,
        children: [
          { path: "vault", element: <LiveVault /> },
          { path: "lista", element: <MyVault /> },
          { path: "profile", element: <Profile /> },
          { path: "perfil", element: <Profile /> },
        ],
      },
    ],
  },
]);

export default router;
