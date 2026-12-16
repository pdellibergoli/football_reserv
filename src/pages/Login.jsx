import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Sun, Moon } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import logoImg from '../assets/logo.png';
import './Auth.css';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();

  async function handleSubmit(e) {
    e.preventDefault();

    try {
      setError('');
      setLoading(true);
      await login(email, password);
      navigate('/');
    } catch (err) {
      setError('Credenziali non valide. Controlla email e password e riprova.');
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-container">
      <button
        type="button"
        onClick={toggleTheme}
        className="auth-theme-toggle"
        title={isDark ? 'Passa al tema chiaro' : 'Passa al tema scuro'}
      >
        {isDark ? <Sun size={17} /> : <Moon size={17} />}
        <span>{isDark ? 'Chiaro' : 'Scuro'}</span>
      </button>

      <div className="auth-card">
        <div className="auth-header">
          <img src={logoImg} alt="Football Booking" className="auth-logo-img" />
          <h1>Football Booking</h1>
          <p>Accedi per prenotare la tua prossima partita</p>
        </div>

        {error && <div className="error-message">{error}</div>}

        <form onSubmit={handleSubmit} className="auth-form">
          <div className="form-group">
            <label htmlFor="email">Email</label>
            <input
              type="email"
              id="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              placeholder="nome@email.com"
              autoComplete="email"
            />
          </div>

          <div className="form-group">
            <label htmlFor="password">Password</label>
            <input
              type="password"
              id="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              placeholder="••••••••"
              autoComplete="current-password"
            />
            <div className="auth-helper">
              <Link to="/forgot-password">Password dimenticata?</Link>
            </div>
          </div>

          <button type="submit" disabled={loading} className="btn-primary auth-submit-btn">
            {loading ? 'Accesso in corso...' : 'Accedi'}
          </button>
        </form>

        <div className="auth-footer">
          Non hai un account? <Link to="/signup">Registrati</Link>
        </div>
      </div>
    </div>
  );
}