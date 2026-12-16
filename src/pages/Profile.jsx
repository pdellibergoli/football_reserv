import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { api } from '../services/api';
import { Star, Shield, Bell, Send, RefreshCw, Mail, X } from 'lucide-react';
import { formatBirthDate, formatShortItalianDate } from '../utils/dates';
import './Profile.css';

export default function Profile() {
  const { currentUser, userProfile, updateUserProfile, updatePassword } = useAuth();
  const { showToast } = useToast();

  const [editing, setEditing] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const [userRatings, setUserRatings] = useState([]);
  const [loading, setLoading] = useState(false);

  const [formData, setFormData] = useState({
    nome: '',
    cognome: '',
    dataNascita: '',
    sesso: '',
    ruolo: '',
  });

  const [passwordData, setPasswordData] = useState({
    newPassword: '',
    confirmPassword: '',
  });

  const [isModalOpen, setIsModalOpen] = useState(false);

  // Admin Reminders State
  const [reminderPreview, setReminderPreview] = useState(null);
  const [reminderLoading, setReminderLoading] = useState(false);
  const [reminderSending, setReminderSending] = useState(false);

  const loadUserRatings = useCallback(async () => {
    if (!currentUser?.uid) return;
    try {
      const data = await api.getUserRatings(currentUser.uid);
      setUserRatings(data.ratings || []);
    } catch (error) {
      console.error('Error loading ratings:', error);
    }
  }, [currentUser?.uid]);

  useEffect(() => {
    async function getProfileData() {
      if (currentUser && !userProfile) {
        setLoading(true);
        try {
          const data = await api.getUser(currentUser.uid);
          if (data) {
            setFormData({
              nome: data.nome || '',
              cognome: data.cognome || '',
              dataNascita: data.dataNascita || '',
              sesso: data.sesso || '',
              ruolo: data.ruolo || '',
            });
          }
        } catch (error) {
          console.error('Errore nel recupero profilo:', error);
        } finally {
          setLoading(false);
        }
      }

      if (userProfile) {
        setFormData({
          nome: userProfile.nome || '',
          cognome: userProfile.cognome || '',
          dataNascita: userProfile.dataNascita || '',
          sesso: userProfile.sesso || '',
          ruolo: userProfile.ruolo || '',
        });
        loadUserRatings();
      }
    }

    getProfileData();
  }, [userProfile, currentUser, loadUserRatings]);

  useEffect(() => {
    if (!isModalOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setIsModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isModalOpen]);

  function handleChange(e) {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  }

  function handlePasswordChange(e) {
    setPasswordData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    try {
      await updateUserProfile(formData);
      setEditing(false);
      showToast('Profilo aggiornato con successo!', 'success');
    } catch (error) {
      showToast("Errore nell'aggiornamento del profilo.", 'error');
      console.error(error);
    }
  }

  async function handlePasswordSubmit(e) {
    e.preventDefault();
    if (passwordData.newPassword !== passwordData.confirmPassword) {
      showToast('Le password non coincidono.', 'error');
      return;
    }
    if (passwordData.newPassword.length < 6) {
      showToast('La password deve essere di almeno 6 caratteri.', 'error');
      return;
    }

    try {
      await updatePassword(passwordData.newPassword);
      setChangingPassword(false);
      setPasswordData({ newPassword: '', confirmPassword: '' });
      showToast('Password aggiornata con successo!', 'success');
    } catch (error) {
      showToast("Errore nell'aggiornamento della password. Prova ad effettuare nuovamente il login.", 'error');
      console.error(error);
    }
  }

  async function handlePreviewReminders() {
    if (!currentUser?.uid) return;
    try {
      setReminderLoading(true);
      const data = await api.previewReminders(currentUser.uid);
      setReminderPreview(data);
    } catch (error) {
      showToast(error.message || 'Errore nel controllo dei promemoria.', 'error');
    } finally {
      setReminderLoading(false);
    }
  }

  async function handleSendRemindersNow() {
    if (!currentUser?.uid) return;
    if (!window.confirm('Vuoi inviare adesso i promemoria programmati per oggi?')) return;
    try {
      setReminderSending(true);
      const data = await api.triggerReminders(currentUser.uid, false);
      if (data.totalEmailsSent > 0) {
        showToast(`Inviate ${data.totalEmailsSent} email di promemoria!`, 'success');
      } else {
        showToast('Nessun nuovo promemoria da inviare per oggi.', 'info');
      }
      const updatedPreview = await api.previewReminders(currentUser.uid);
      setReminderPreview(updatedPreview);
    } catch (error) {
      showToast(error.message || "Errore durante l'invio dei promemoria.", 'error');
    } finally {
      setReminderSending(false);
    }
  }

  const avgRating =
    userRatings.length > 0
      ? (userRatings.reduce((sum, r) => sum + r.stars, 0) / userRatings.length).toFixed(1)
      : '—';

  const displayName = `${userProfile?.nome || formData.nome || ''} ${userProfile?.cognome || formData.cognome || ''}`.trim() || 'Giocatore';
  const initials = `${(userProfile?.nome || formData.nome || 'U')[0] || 'U'}${(userProfile?.cognome || formData.cognome || '')[0] || ''}`.toUpperCase();

  if (loading && !userProfile) {
    return (
      <div className="loading-container">
        <div className="loader" />
        <p>Caricamento profilo...</p>
      </div>
    );
  }

  return (
    <div className="profile">
      <header className="profile-hero-card">
        <div className="profile-avatar-lg">{initials}</div>
        <div className="profile-hero-info">
          <div className="profile-hero-title">
            <h1>{displayName}</h1>
            {userProfile?.isAdmin && (
              <span className="admin-badge">
                <Shield size={13} /> Admin
              </span>
            )}
          </div>
          <p>{currentUser?.email}</p>
          {(userProfile?.ruolo || formData.ruolo) && (
            <span className="role-pill">{userProfile?.ruolo || formData.ruolo}</span>
          )}
        </div>
      </header>

      <div className="stats-grid">
        <div className="stat-item">
          <div className="stat-icon-box">
            <Star size={22} />
          </div>
          <div>
            <div className="stat-value tabular-num">{avgRating}</div>
            <div className="stat-label">Voto Medio</div>
          </div>
        </div>

        <button
          type="button"
          className="stat-item clickable"
          onClick={() => setIsModalOpen(true)}
        >
          <div className="stat-icon-box accent">
            <Mail size={20} />
          </div>
          <div>
            <div className="stat-value tabular-num">{userRatings.length}</div>
            <div className="stat-label">Recensioni ricevute · Vedi tutte</div>
          </div>
        </button>
      </div>

      <div className="profile-grid">
        <section className="profile-card">
          <div className="card-header">
            <h2>Informazioni Personali</h2>
            {!editing && (
              <button type="button" onClick={() => setEditing(true)} className="btn-secondary">
                Modifica
              </button>
            )}
          </div>

          {editing ? (
            <form onSubmit={handleSubmit} className="profile-form">
              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="nome">Nome</label>
                  <input type="text" id="nome" name="nome" value={formData.nome} onChange={handleChange} required />
                </div>
                <div className="form-group">
                  <label htmlFor="cognome">Cognome</label>
                  <input type="text" id="cognome" name="cognome" value={formData.cognome} onChange={handleChange} required />
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="dataNascita">Data di Nascita</label>
                <input type="date" id="dataNascita" name="dataNascita" value={formData.dataNascita} onChange={handleChange} required />
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="sesso">Sesso</label>
                  <select id="sesso" name="sesso" value={formData.sesso} onChange={handleChange} required>
                    <option value="">Seleziona</option>
                    <option value="M">Maschio</option>
                    <option value="F">Femmina</option>
                    <option value="Altro">Altro</option>
                  </select>
                </div>
                <div className="form-group">
                  <label htmlFor="ruolo">Ruolo Preferito</label>
                  <select id="ruolo" name="ruolo" value={formData.ruolo} onChange={handleChange} required>
                    <option value="">Seleziona</option>
                    <option value="Portiere">Portiere</option>
                    <option value="Difensore">Difensore</option>
                    <option value="Centrocampista">Centrocampista</option>
                    <option value="Attaccante">Attaccante</option>
                  </select>
                </div>
              </div>

              <div className="profile-form-actions">
                <button type="button" onClick={() => setEditing(false)} className="btn-secondary">
                  Annulla
                </button>
                <button type="submit" className="btn-primary">
                  Salva Modifiche
                </button>
              </div>
            </form>
          ) : (
            <div className="profile-info">
              <div className="info-row">
                <span className="info-label">Nome completo</span>
                <span>{displayName}</span>
              </div>
              <div className="info-row">
                <span className="info-label">Email</span>
                <span>{currentUser?.email}</span>
              </div>
              <div className="info-row">
                <span className="info-label">Data di nascita</span>
                <span>{formatBirthDate(userProfile?.dataNascita || formData.dataNascita)}</span>
              </div>
              <div className="info-row">
                <span className="info-label">Sesso</span>
                <span>{userProfile?.sesso || formData.sesso || '—'}</span>
              </div>
              <div className="info-row">
                <span className="info-label">Ruolo preferito</span>
                <span>{userProfile?.ruolo || formData.ruolo || '—'}</span>
              </div>
            </div>
          )}
        </section>

        <section className="profile-card">
          <div className="card-header">
            <h2>Sicurezza</h2>
          </div>
          {!changingPassword ? (
            <div className="security-row">
              <p className="security-hint">Aggiorna periodicamente la tua password per mantenere sicuro l&apos;account.</p>
              <button type="button" onClick={() => setChangingPassword(true)} className="btn-secondary">
                Cambia Password
              </button>
            </div>
          ) : (
            <form onSubmit={handlePasswordSubmit} className="profile-form">
              <div className="form-group">
                <label htmlFor="newPassword">Nuova Password</label>
                <input
                  type="password"
                  id="newPassword"
                  name="newPassword"
                  value={passwordData.newPassword}
                  onChange={handlePasswordChange}
                  required
                  placeholder="Minimo 6 caratteri"
                />
              </div>
              <div className="form-group">
                <label htmlFor="confirmPassword">Conferma Password</label>
                <input
                  type="password"
                  id="confirmPassword"
                  name="confirmPassword"
                  value={passwordData.confirmPassword}
                  onChange={handlePasswordChange}
                  required
                />
              </div>
              <div className="profile-form-actions">
                <button type="button" onClick={() => setChangingPassword(false)} className="btn-secondary">
                  Annulla
                </button>
                <button type="submit" className="btn-primary">
                  Aggiorna Password
                </button>
              </div>
            </form>
          )}
        </section>

        {userProfile?.isAdmin && (
          <section className="profile-card admin-reminders-card">
            <div className="card-header">
              <div className="card-header-title">
                <Bell size={20} className="admin-bell-icon" />
                <h2>Promemoria Email Automatici (Admin)</h2>
              </div>
            </div>

            <p className="admin-reminders-desc">
              Ogni mattina alle <strong>09:00/10:00 (ora italiana)</strong> il sistema invia automaticamente:
            </p>
            <ul className="admin-reminders-rules">
              <li>
                <strong>Posti disponibili (da 3 giorni prima, giornalmente):</strong> ai giocatori <em>non ancora iscritti</em> finché la partita non raggiunge il numero massimo di partecipanti.
              </li>
              <li>
                <strong>Promemoria partita di domani (1 giorno prima):</strong> a tutti i giocatori <em>confermati</em> per quella partita.
              </li>
            </ul>

            <div className="admin-reminders-actions">
              <button
                type="button"
                className="btn-secondary"
                onClick={handlePreviewReminders}
                disabled={reminderLoading || reminderSending}
              >
                <RefreshCw size={16} />
                <span>{reminderLoading ? 'Controllo...' : 'Controlla promemoria di oggi'}</span>
              </button>

              <button
                type="button"
                className="btn-primary"
                onClick={handleSendRemindersNow}
                disabled={reminderLoading || reminderSending}
              >
                <Send size={16} />
                <span>{reminderSending ? 'Invio in corso...' : 'Invia promemoria ora'}</span>
              </button>
            </div>

            {reminderPreview && (
              <div className="reminder-preview-box">
                <div className="reminder-preview-meta">
                  <span>Data riferimento: <strong>{reminderPreview.dateRome}</strong></span>
                  {reminderPreview.senderEmail && (
                    <span>Mittente attivo: <strong>{reminderPreview.senderEmail}</strong></span>
                  )}
                </div>

                {reminderPreview.planned?.length === 0 ? (
                  <p className="reminder-empty">
                    Nessun promemoria pendente per oggi (o già inviati oggi).
                  </p>
                ) : (
                  <div className="reminder-preview-list">
                    {reminderPreview.planned.map((item, idx) => (
                      <div key={`${item.matchId}-${item.type}-${idx}`} className="reminder-preview-item">
                        <div>
                          <span className={`reminder-type-badge ${item.type}`}>
                            {item.type === 'open_spots' ? 'Posti disponibili' : 'Promemoria domani'}
                          </span>
                          <strong>{item.luogo}</strong> · {formatShortItalianDate(item.data)} {item.ora}
                        </div>
                        <span className="reminder-recipients tabular-num">
                          {item.postiOccupati}/{item.postiTotali} iscritti → <strong>{item.recipientCount} email</strong>
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>
        )}
      </div>

      {isModalOpen && (
        <div
          className="modal-overlay"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsModalOpen(false);
          }}
        >
          <div className="modal-content" role="dialog" aria-modal="true" aria-label="Tutte le recensioni">
            <div className="modal-header">
              <h2>Tutte le Recensioni ({userRatings.length})</h2>
              <button
                type="button"
                className="close-btn"
                onClick={() => setIsModalOpen(false)}
                aria-label="Chiudi"
              >
                <X size={20} />
              </button>
            </div>
            <div className="modal-body">
              {userRatings.length === 0 ? (
                <p className="modal-empty">Nessuna recensione ricevuta finora.</p>
              ) : (
                userRatings.map((rating) => (
                  <div key={rating.ratingId} className="rating-item">
                    <div className="rating-item-header">
                      <div className="stars-display">
                        {[...Array(5)].map((_, i) => (
                          <Star
                            key={i}
                            size={15}
                            fill={i < Number(rating.stars) ? '#f59e0b' : 'none'}
                            color={i < Number(rating.stars) ? '#f59e0b' : 'var(--star-inactive)'}
                          />
                        ))}
                      </div>
                      <span className="rating-date">
                        {new Date(rating.createdAt).toLocaleDateString('it-IT')}
                      </span>
                    </div>
                    {rating.comment && <p className="rating-comment">&ldquo;{rating.comment}&rdquo;</p>}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}