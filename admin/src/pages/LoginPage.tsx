import { useState, type FormEvent } from 'react';
import { useAuth } from '../context/auth-context.ts';

export function LoginPage() {
  const { login } = useAuth();
  const [email, setEmail] = useState('admin@opossibim.local');
  const [password, setPassword] = useState('admin123');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login({ email, password });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Đăng nhập thất bại, vui lòng thử lại.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="login-wrapper">
      <form className="login-card" onSubmit={handleSubmit}>
        <h1 className="login-title">Opossibim Admin</h1>
        <p className="login-subtitle">
          Đăng nhập cổng Ban quản lý KTX / Nhân viên kỹ thuật
        </p>

        {error && <div className="form-error">{error}</div>}

        <div className="form-group">
          <label htmlFor="admin-email">Email</label>
          <input
            id="admin-email"
            className="form-input"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="admin@opossibim.local"
            required
          />
        </div>

        <div className="form-group">
          <label htmlFor="admin-password">Mật khẩu</label>
          <input
            id="admin-password"
            className="form-input"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Nhập mật khẩu"
            required
          />
        </div>

        <button
          type="submit"
          className="btn btn-primary"
          style={{ width: '100%' }}
          disabled={submitting}
        >
          {submitting ? 'Đang đăng nhập...' : 'Đăng nhập'}
        </button>
      </form>
    </div>
  );
}
