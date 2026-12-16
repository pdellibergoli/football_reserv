import { useState } from 'react';
import { api } from '../services/api';
import { Link } from 'react-router-dom';
import { Sun, Moon, ArrowLeft } from 'lucide-react';
import { useTheme } from '../contexts/ThemeContext';
import logoImg from '../assets/logo.png';
import './Auth.css';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { isDark, toggleTheme } = useTheme();

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      setMessage('');
      setError('');
      setLoading(true);
      await api.resetPassword(email);
      setMessage('Controlla la tua casella email (anche nello Spam) per le istruzioni di recupero.');
    } catch {
      setError("Errore: verifica che l'indirizzo email sia corretto.");
    } finally {
      setLoading(false);
    }
  };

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
          <h1>Recupera Password</h1>
          <p>Inserisci la tua email per ricevere il link di ripristino</p>
        </div>

        {message && <div className="alert success">{message}</div>}
        {error && <div className="error-message">{error}</div>}

        <form onSubmit={handleSubmit} className="auth-form">
          <div className="form-group">
            <label htmlFor="reset-email">Email</label>
            <input
              id="reset-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              placeholder="nome@email.com"
            />
          </div>
          <button type="submit" className="btn-primary auth-submit-btn" disabled={loading}>
            {loading ? 'Invio in corso...' : 'Invia Email di Reset'}
          </button>
        </form>

        <div className="auth-footer">
          <Link to="/login" className="back-link">
            <ArrowLeft size={16} /> Torna al Login
          </Link>
        </div>
      </div>
    </div>
  );
}