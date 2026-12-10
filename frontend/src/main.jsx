import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import AuthProvider from "./context/AuthProvider";
// Fonts are bundled with the app (no request to a font CDN).
import "@fontsource-variable/big-shoulders-display";
import "@fontsource-variable/martian-mono/standard.css"; // weight + width axes
import "@fontsource-variable/schibsted-grotesk";
import "./index.css";

// Cache for server data (events, contests...). Created once, outside React.
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Retry once on network/server errors, never on 4xx (404, 403... won't change by retrying).
      retry: (failureCount, error) => {
        const status = error?.response?.status;
        return failureCount < 1 && (!status || status >= 500);
      },
      refetchOnWindowFocus: false,
    },
  },
});

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AuthProvider>
          <App />
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);
