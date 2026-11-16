import axios from 'axios';
const baseURL = import.meta.env.VITE_API_URL || '/api/v1';
export const sessionApi = axios.create({
  baseURL,
  withCredentials: true,
  timeout: 10000,
});
export const api = axios.create({
  baseURL,
  withCredentials: true,
  timeout: 10000,
});
let token = null,
  flight = null,
  onSession = () => {};
export function configureSession(callback) {
  onSession = callback;
}
export function setAccessToken(value) {
  token = value;
}
export function refreshSession() {
  if (!flight)
    flight = sessionApi
      .post('/auth/refresh')
      .then(({ data }) => {
        token = data.data.accessToken;
        onSession(data.data.user);
        return data.data;
      })
      .catch((error) => {
        token = null;
        onSession(null);
        throw error;
      })
      .finally(() => {
        flight = null;
      });
  return flight;
}
api.interceptors.request.use((config) => {
  if (token) config.headers.Authorization = 'Bearer ' + token;
  return config;
});
api.interceptors.response.use(
  (r) => r,
  async (error) => {
    const config = error.config;
    if (error.response?.status !== 401 || !config || config._retried)
      throw error;
    config._retried = true;
    await refreshSession();
    return api(config);
  },
);
export const errorMessage = (e) =>
  e.response?.data?.error?.message ||
  (e.code === 'ECONNABORTED'
    ? 'Waktu koneksi habis. Coba lagi.'
    : 'Tidak dapat menghubungi server.');

export async function logoutSession() {
  // Selesaikan rotasi aktif sebelum logout agar respons terlambat tidak memulihkan sesi UI.
  if (flight) await flight.catch(() => {});
  await sessionApi.post('/auth/logout');
  token = null;
  onSession(null);
}
