/**
 * Fetch wrapper that automatically adds Authorization header
 * and handles token expiration (401) errors
 */
export async function fetchWithAuth(url, options = {}) {
  const token = localStorage.getItem('token');
  
  const headers = {
    ...options.headers
  };

  if (!(options.body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
  }
  
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  
  const response = await fetch(url, {
    ...options,
    headers
  });
  
  // Handle 401 Unauthorized - token expired or invalid
  if (response.status === 401) {
    const data = await response.json();
    const code = data?.code;
    const message = data?.message || '';
    
    if (
      code === 'TOKEN_EXPIRED' ||
      code === 'INVALID_TOKEN' ||
      message.toLowerCase().includes('token') ||
      message.toLowerCase().includes('expired')
    ) {
      // Clear auth data
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      
      // Redirect to login
      const currentPath = window.location.pathname;
      if (!currentPath.includes('/login') && !currentPath.includes('/signup')) {
        window.location.href = '/login?redirect=' + encodeURIComponent(currentPath);
      }
      
      // Return the error response so calling code can handle it if needed
      return response;
    }
  }
  
  // Handle 403 Forbidden
  if (response.status === 403) {
    const data = await response.json().catch(() => ({}));
    const message = data?.message || '';
    
    if (message.toLowerCase().includes('not authorized')) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      if (!window.location.pathname.includes('/login')) {
        window.location.href = '/login';
      }
    }
  }
  
  return response;
}
