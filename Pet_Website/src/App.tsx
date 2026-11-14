import { RouterProvider } from "react-router-dom";
import { AuthProvider } from "@/Features/Auth/Context/AuthProvider";
import { router } from "@/Routes";
import { ErrorBoundary } from './Components/Feedback/ErrorBoundary';
export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <RouterProvider router={router} />
      </AuthProvider>
    </ErrorBoundary>
  );
}
