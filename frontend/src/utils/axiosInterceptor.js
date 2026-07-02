import axios from 'axios';
import { getApiOrigin } from './apiBase';

let isRefreshing = false;
let refreshQueue = [];

function processQueue(error, token = null) {
  refreshQueue.forEach(prom => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve(token);
    }
  });
  refreshQueue = [];
}

/**
 * Configure axios interceptors to handle authentication token expiration
 * and automatic logout on 401/403 errors with token-related issues.
 */
export function setupAxiosInterceptors() {
  // Response interceptor to handle auth errors
  axios.interceptors.response.use(
    (response) => response,
    async (error) => {
      const response = error.response;
      const config = error.config;

      // Check for 401 (Unauthorized) with token-related errors
      if (response?.status === 401) {
        const code = response.data?.code;
        const message = response.data?.message || '';

        // Check if this is a token expiration issue
        if (code === 'TOKEN_EXPIRED' || message.toLowerCase().includes('token expired')) {
          // Try to refresh the token
          if (!isRefreshing) {
            isRefreshing = true;
            const token = localStorage.getItem('token');
            
            if (token) {
              try {
                const refreshResponse = await axios.post(
                  `${getApiOrigin()}/api/auth/refresh-token`,
                  {},
                  {
                    headers: {
                      Authorization: `Bearer ${token}`
                    }
                  }
                );

                if (refreshResponse.data.success && refreshResponse.data.data.token) {
                  const newToken = refreshResponse.data.data.token;
                  localStorage.setItem('token', newToken);
                  
                  // Update user info if provided
                  if (refreshResponse.data.data.user) {
                    localStorage.setItem('user', JSON.stringify(refreshResponse.data.data.user));
                  }

                  // Retry the original request with new token
                  config.headers.Authorization = `Bearer ${newToken}`;
                  
                  isRefreshing = false;
                  processQueue(null, newToken);
                  
                  // Retry the original request
                  return axios(config);
                } else {
                  throw new Error('Failed to refresh token');
                }
              } catch (refreshError) {
                // If refresh fails, clear auth and redirect to login
                localStorage.removeItem('token');
                localStorage.removeItem('user');
                
                isRefreshing = false;
                processQueue(refreshError, null);
                
                const currentPath = window.location.pathname;
                if (!currentPath.includes('/login') && !currentPath.includes('/signup')) {
                  window.location.href = '/login?redirect=' + encodeURIComponent(currentPath);
                }
                return Promise.reject(refreshError);
              }
            }
          } else {
            // Queue the request while token is being refreshed
            return new Promise((resolve, reject) => {
              refreshQueue.push({ resolve, reject });
            }).then((token) => {
              config.headers.Authorization = `Bearer ${token}`;
              return axios(config);
            }).catch((err) => {
              return Promise.reject(err);
            });
          }
        }

        // Handle other token errors (invalid token, etc.)
        if (
          code === 'INVALID_TOKEN' ||
          message.toLowerCase().includes('invalid token')
        ) {
          localStorage.removeItem('token');
          localStorage.removeItem('user');

          const currentPath = window.location.pathname;
          if (!currentPath.includes('/login') && !currentPath.includes('/signup')) {
            window.location.href = '/login?redirect=' + encodeURIComponent(currentPath);
          }
        }
      }

      // Also handle 403 (Forbidden) errors
      if (response?.status === 403) {
        const message = response.data?.message || '';
        if (message.toLowerCase().includes('not authorized')) {
          localStorage.removeItem('token');
          localStorage.removeItem('user');
          const currentPath = window.location.pathname;
          if (!currentPath.includes('/login')) {
            window.location.href = '/login';
          }
        }
      }

      return Promise.reject(error);
    }
  );

  // Add authorization header to all requests
  axios.interceptors.request.use(
    (config) => {
      const token = localStorage.getItem('token');
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
      return config;
    },
    (error) => {
      return Promise.reject(error);
    }
  );
}

/**
 * Helper function to clear auth and redirect to login
 */
export function clearAuthAndRedirectToLogin(redirectPath = null) {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
  
  if (redirectPath) {
    window.location.href = `/login?redirect=${encodeURIComponent(redirectPath)}`;
  } else {
    window.location.href = '/login';
  }
}

/**
 * Check if token exists and is not about to expire
 * (optional: implement more sophisticated token refresh logic)
 */
export function isTokenValid() {
  const token = localStorage.getItem('token');
  return !!token;
}
