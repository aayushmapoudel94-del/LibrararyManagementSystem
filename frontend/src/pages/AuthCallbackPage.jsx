import React, { useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { showToast } from '../components/Toast.jsx';

const AuthCallbackPage = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  useEffect(() => {
    const token = searchParams.get('token');
    const name = searchParams.get('name') || '';
    const email = searchParams.get('email') || '';
    const role = searchParams.get('role') || 'user';
    const _id = searchParams.get('_id') || '';
    const profileImage = searchParams.get('profileImage') || null;

    if (!token) {
      navigate('/login?error=no_token');
      return;
    }

    localStorage.setItem('token', token);
    localStorage.setItem('user', JSON.stringify({ _id, name, email, role, token, profileImage }));

    if (role === 'author') {
      showToast(`Welcome back, ${name}! Logged in successfully.`, 'success');
      navigate('/homepage', { replace: true });
    } else if (role === 'admin') {
      showToast(`Welcome back, ${name}! Logged in to Admin Dashboard.`, 'success');
      navigate('/admin/dashboard', { replace: true });
    } else {
      showToast(`Welcome back, ${name}! Logged in to User Dashboard.`, 'success');
      navigate('/homepage', { replace: true });
    }
  }, [searchParams, navigate]);

  return (
    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh', flexDirection: 'column', gap: '1rem' }}>
      <div style={{ width: 40, height: 40, border: '4px solid #eee', borderTop: '4px solid #e85d04', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
      <p>Signing you in...</p>
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
};

export default AuthCallbackPage;
