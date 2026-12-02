import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Proxy: trình duyệt chỉ nói chuyện với Vite (localhost:5173), Vite chuyển tiếp API sang backend (localhost:3000).
// Với trình duyệt, trang và API cùng một origin → không cần CORS, cookie refresh (path=/auth) vẫn gửi đúng.
const backend = "http://localhost:3000";

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      "/auth": backend,
      "/me": backend,
      "/products": backend,
      "/cart": backend,
      "/orders": backend,
      "/admin": backend,
    },
  },
});
