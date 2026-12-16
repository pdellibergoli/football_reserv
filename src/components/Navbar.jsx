import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { LogOut, User, Plus, Home, History, Sun, Moon, Menu, X, Coffee } from 'lucide-react';
import logoImg from '../assets/logo.png';
import './Navbar.css';

export default function Navbar() {
  const { logout, userProfile } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const [isOpen, setIsOpen] = useState(false);

  const closeMenu = () => setIsOpen(false);

  async function handleLogout() {
    try {
      closeMenu();
      await logout();
      navigate('/login');
    } catch (error) {
      console.error('Failed to log out:', error);
    }
  }

  const isActive = (path) =>
    path === '/' ? location.pathname === '/' : location.pathname.startsWith(path);

  return (
    <>
      <nav className="navbar">
        <div className="navbar-container">
          <Link to="/" className="navbar-logo" onClick={closeMenu}>
            <img src={logoImg} alt="Football Booking" className="navbar-logo-img" />
            <span>Football Booking</span>
          </Link>

          <div className="navbar-mobile-actions">
            <button
              type="button"
              onClick={toggleTheme}
              className="navbar-icon-btn"
              title={isDark ? 'Passa al tema chiaro' : 'Passa al tema scuro'}
              aria-label="Cambia tema"
            >
              {isDark ? <Sun size={20} /> : <Moon size={20} />}
            </button>
            <button
              type="button"
              className="hamburger"
              onClick={() => setIsOpen(!isOpen)}
              aria-label="Apri menu"
              aria-expanded={isOpen}
            >
              {isOpen ? <X size={24} /> : <Menu size={24} />}
            </button>
          </div>

          <div className={`navbar-menu ${isOpen ? 'open' : ''}`}>
            <Link
              to="/"
              className={`navbar-link ${isActive('/') ? 'active' : ''}`}
              onClick={closeMenu}
            >
              <Home size={18} />
              <span>Partite</span>
            </Link>

            <Link
              to="/create-match"
              className={`navbar-link ${isActive('/create-match') ? 'active' : ''}`}
              onClick={closeMenu}
            >
              <Plus size={18} />
              <span>Crea</span>
            </Link>

            <Link
              to="/archive"
              className={`navbar-link ${isActive('/archive') ? 'active' : ''}`}
              onClick={closeMenu}
            >
              <History size={18} />
              <span>Archivio</span>
            </Link>

            <Link
              to="/profile"
              className={`navbar-link ${isActive('/profile') ? 'active' : ''}`}
              onClick={closeMenu}
            >
              <User size={18} />
              <span>{userProfile?.nome || 'Profilo'}</span>
            </Link>

            <div className="navbar-divider" />

            <button
              type="button"
              onClick={toggleTheme}
              className="navbar-icon-btn desktop-theme-btn"
              title={isDark ? 'Passa al tema chiaro' : 'Passa al tema scuro'}
              aria-label="Cambia tema"
            >
              {isDark ? <Sun size={18} /> : <Moon size={18} />}
            </button>

            <a
              href="https://www.paypal.com/donate/?hosted_button_id=ZYAR6VYBQC3UL"
              target="_blank"
              rel="noopener noreferrer"
              className="navbar-paypal"
              onClick={closeMenu}
            >
              <Coffee size={15} />
              <span>Offrimi un caffè</span>
            </a>

            <button
              type="button"
              onClick={handleLogout}
              className="navbar-link navbar-logout"
              title="Esci"
            >
              <LogOut size={18} />
              <span>Esci</span>
            </button>
          </div>
        </div>
      </nav>
      {isOpen && <div className="navbar-backdrop" onClick={closeMenu} />}
    </>
  );
}