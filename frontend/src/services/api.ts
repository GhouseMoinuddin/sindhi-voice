import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL?.trim() || "http://localhost:8000",
  timeout: 10000,
});

// Remove default Content-Type for multipart/form-data requests
api.interceptors.request.use((config) => {
  if (config.data instanceof FormData) {
    delete config.headers["Content-Type"];
  }
  return config;
});

export default api;
