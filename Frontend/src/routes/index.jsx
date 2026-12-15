import { createBrowserRouter, Navigate } from "react-router";
import AppLayout from "../components/layout/AppLayout";
import Home from "../pages/Home/Home";
import Games from "../pages/Games/Games"; // Este será nuestro "Search/Explorar"
import GameDetails from "../pages/GameDetails/GameDetails";
import LiveGameDetails from "../pages/GameDetails/LiveGameDetails";
import MyVault from "../pages/MyVault/MyVault"; // Este será nuestro "Mis Listas"
import LiveVault from "../pages/MyVault/LiveVault";
import Profile from "../pages/Profile/Profile";
import Login from "../pages/Login/Login";
import Register from "../pages/Register/Register";
import Admin from "../pages/Admin/Admin";

const router = createBrowserRouter([
  {
    path: "/",
    element: <AppLayout />,
    children: [
      { index: true, element: <Home /> },
      { path: "games", element: <Games /> }, // Explorar
      { path: "games/:id", element: <LiveGameDetails /> },
      { path: "vault", element: <LiveVault /> }, // Mis Listas
      { path: "profile", element: <Profile /> },
      { path: "login", element: <Login /> },
      { path: "register", element: <Register /> },
      { path: "admin", element: <Admin /> },
      { path: "registro", element: <Navigate to="/register" replace /> },
    ],
  },
]);

export default router;
