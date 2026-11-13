import { RouterProvider } from "react-router-dom";
import { AuthProvider } from "@/Features/Auth/Context/AuthProvider";
import { router } from "@/Routes";

export default function App() {
  return (
    <AuthProvider>
      <RouterProvider router={router} />
    </AuthProvider>
  );
}
