import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import L from 'leaflet';
import { api } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import {
  Users,
  MapPin,
  Calendar,
  Clock,
  Euro,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  Trash2,
  Edit,
  Clock8,
  UserPlus,
  ArrowLeft,
  Share2,
  ExternalLink,
} from 'lucide-react';
import {
  formatLongItalianDate,
  formatMatchType,
  getMatchCountdown,
  isMatchPast,
} from '../utils/dates';

import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png';
import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconUrl: markerIcon,
  iconRetinaUrl: markerIcon2x,
  shadowUrl: markerShadow,
});

import 'leaflet/dist/leaflet.css';
import './MatchDetail.css';

export default function MatchDetail() {
  const { id } = useParams();
  const { currentUser } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [match, setMatch] = useState(null);
  const [participants, setParticipants] = useState([]);
  const [allUsers, setAllUsers] = useState([]);
  const [userBooking, setUserBooking] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [showParticipants, setShowParticipants] = useState(true);
  const [selectedUserToAdd, setSelectedUserToAdd] = useState('');

  const loadData = useCallback(async () => {
    try {
      const data = await api.getMatch(id);
      if (data.match) setMatch(data.match);
      if (data.participants) setParticipants(data.participants);

      if (currentUser) {
        const [userData, bookingsData] = await Promise.all([
          api.getUser(currentUser.uid),
          api.getUserBookings(currentUser.uid),
        ]);

        const adminFlag = Boolean(userData?.isAdmin);
        setIsAdmin(adminFlag);

        const booking = (bookingsData.bookings || []).find((b) => b.matchId === id);
        setUserBooking(booking || null);

        if (adminFlag) {
          const usersList = await api.getUsers();
          setAllUsers(usersList.users || []);
        }
      }
    } catch (error) {
      console.error('Errore caricamento dati:', error);
    } finally {
      setLoading(false);
    }
  }, [id, currentUser]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const availableUsers = allUsers.filter(
    (u) => !participants.some((p) => p.userId === u.userId)
  );

  async function handleAdminAddUser() {
    if (!selectedUserToAdd) return;
    try {
      setActionLoading(true);
      await api.adminAddParticipant(id, selectedUserToAdd);
      setSelectedUserToAdd('');
      showToast('Giocatore aggiunto alla partita!', 'success');
      await loadData();
    } catch (error) {
      showToast(error.message || "Errore nell'aggiunta dell'utente", 'error');
    } finally {
      setActionLoading(false);
    }
  }

  async function handleRemoveParticipant(bookingId, userName) {
    if (!window.confirm(`Vuoi rimuovere ${userName} dalla partita?`)) return;
    try {
      setActionLoading(true);
      await api.adminRemoveParticipant(bookingId);
      showToast(`${userName} rimosso dalla partita.`, 'info');
      await loadData();
    } catch (error) {
      showToast(error.message || 'Errore nella rimozione', 'error');
    } finally {
      setActionLoading(false);
    }
  }

  async function handleBooking() {
    try {
      setActionLoading(true);
      const res = await api.createBooking({
        matchId: id,
        userId: currentUser.uid,
        createdAt: new Date().toISOString(),
      });

      if (res.status === 'waiting') {
        showToast("Partita piena! Sei in lista d'attesa: ti avviseremo via email se si libera un posto.", 'info', 5000);
      } else {
        showToast('Prenotazione confermata! Ci vediamo in campo.', 'success');
      }
      await loadData();
    } catch (error) {
      showToast(error.message || 'Errore durante la prenotazione.', 'error');
    } finally {
      setActionLoading(false);
    }
  }

  async function handleCancelBooking() {
    if (!window.confirm('Vuoi davvero cancellare la tua prenotazione?')) return;
    try {
      setActionLoading(true);
      await api.deleteBooking(userBooking.bookingId);
      showToast('Prenotazione cancellata.', 'info');
      await loadData();
    } catch (error) {
      showToast(error.message || 'Errore durante la cancellazione.', 'error');
    } finally {
      setActionLoading(false);
    }
  }

  const triggerDeleteNotifications = (emails, matchDetails) => {
    fetch('/api/notify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'delete',
        emails,
        matchData: {
          matchId: id,
          tipologia: matchDetails.tipologia,
          luogo: matchDetails.luogo,
          data: matchDetails.data,
        },
      }),
    }).catch((err) => console.error('Errore notifiche cancellazione:', err));
  };

  async function handleDeleteMatch() {
    if (!window.confirm('Sei sicuro di voler eliminare questa partita? Tutti gli iscritti riceveranno una notifica.')) return;
    try {
      setActionLoading(true);
      const res = await api.deleteMatch(id);

      if (res.success) {
        if (res.emails && res.emails.length > 0) {
          triggerDeleteNotifications(res.emails, match);
        }
        showToast('Partita eliminata con successo.', 'info');
        navigate('/');
      }
    } catch (error) {
      console.error('Errore cancellazione:', error);
      showToast("Errore durante l'eliminazione.", 'error');
    } finally {
      setActionLoading(false);
    }
  }

  async function handleShareLink() {
    const shareUrl = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({
          title: `${formatMatchType(match.tipologia)} - ${match.luogo}`,
          text: `Unisciti alla partita a ${match.luogo} il ${formatLongItalianDate(match.data)} alle ${match.ora}!`,
          url: shareUrl,
        });
      } else {
        await navigator.clipboard.writeText(shareUrl);
        showToast('Link partita copiato negli appunti!', 'success');
      }
    } catch {
      try {
        await navigator.clipboard.writeText(shareUrl);
        showToast('Link partita copiato negli appunti!', 'success');
      } catch {
        showToast('Impossibile copiare il link.', 'error');
      }
    }
  }

  if (loading) {
    return (
      <div className="loading-container">
        <div className="loader" />
        <p>Caricamento dettagli partita...</p>
      </div>
    );
  }
  if (!match) return <div className="error">Partita non trovata.</div>;

  const isFull = match.postiOccupati >= match.postiTotali;
  const isAlmostFull = !isFull && match.postiOccupati >= match.postiTotali * 0.8;
  const remaining = Math.max(0, match.postiTotali - match.postiOccupati);
  const fillPct = Math.min(100, Math.round((match.postiOccupati / (match.postiTotali || 1)) * 100));
  const isOwner = currentUser?.uid === match.creatorId;
  const canManage = isOwner || isAdmin;
  const isPast = isMatchPast(match.data, match.ora);
  const countdown = getMatchCountdown(match.data, match.ora);

  const confirmedPlayers = participants.filter((p) => !p.status || p.status === 'confirmed');
  const waitingPlayers = participants.filter((p) => p.status === 'waiting');
  const waitingPosition = userBooking?.status === 'waiting'
    ? waitingPlayers.findIndex((p) => p.userId === currentUser?.uid) + 1
    : 0;

  const hasValidCoords = !isNaN(match.lat) && !isNaN(match.lng);

  return (
    <div className="match-detail">
      <div className="match-detail-topbar">
        <button type="button" onClick={() => navigate(-1)} className="detail-back-btn">
          <ArrowLeft size={18} />
          <span>Indietro</span>
        </button>

        <button type="button" onClick={handleShareLink} className="btn-secondary btn-share">
          <Share2 size={16} />
          <span>Condividi</span>
        </button>
      </div>

      <header className="match-detail-header">
        <div className="detail-header-badges">
          <span className="detail-type-pill">{formatMatchType(match.tipologia)}</span>
          {countdown && (
            <span className={`detail-countdown ${countdown.urgent ? 'urgent' : ''}`}>
              {countdown.label}
            </span>
          )}
          {userBooking && (
            <span className={`status-confirmed-badge ${userBooking.status}`}>
              {userBooking.status === 'confirmed'
                ? '✓ Sei iscritto'
                : `⏳ Lista d'attesa${waitingPosition > 0 ? ` #${waitingPosition}` : ''}`}
            </span>
          )}
        </div>
        <h1>{match.luogo}</h1>
        <p className="detail-subtitle">
          {formatLongItalianDate(match.data)} · ore {match.ora}
        </p>
      </header>

      <div className="match-detail-grid">
        <div className="match-info-section">
          <div className="info-card">
            <div className="detail-capacity-banner">
              <div className="detail-capacity-top">
                <span className="detail-capacity-title">
                  {isFull
                    ? 'Squadre al completo'
                    : remaining === 1
                      ? 'Manca solo 1 giocatore!'
                      : `Mancano ${remaining} giocatori`}
                </span>
                <span className="detail-capacity-count tabular-num">
                  {match.postiOccupati} / {match.postiTotali}
                </span>
              </div>
              <div className="detail-capacity-track">
                <div
                  className={`detail-capacity-fill ${isFull ? 'full' : isAlmostFull ? 'almost-full' : 'available'}`}
                  style={{ width: `${fillPct}%` }}
                />
              </div>
            </div>

            <div className="info-items-list">
              <div className="info-item">
                <div className="info-icon-box"><Calendar size={20} /></div>
                <div>
                  <strong>Data</strong>
                  <p>{formatLongItalianDate(match.data)}</p>
                </div>
              </div>

              <div className="info-item">
                <div className="info-icon-box"><Clock size={20} /></div>
                <div>
                  <strong>Orario</strong>
                  <p className="tabular-num">{match.ora}</p>
                </div>
              </div>

              <div className="info-item">
                <div className="info-icon-box"><MapPin size={20} /></div>
                <div>
                  <strong>Indirizzo</strong>
                  <p>{match.indirizzo}</p>
                  <p className="info-subtext">
                    {match.citta}
                    {match.provincia ? ` (${match.provincia})` : ''}
                  </p>
                </div>
              </div>

              <div className="info-item">
                <div className="info-icon-box"><Euro size={20} /></div>
                <div>
                  <strong>Quota a persona</strong>
                  <p className="tabular-num">{isNaN(match.prezzo) ? '—' : `${match.prezzo}€`}</p>
                </div>
              </div>
            </div>
          </div>

          <div className="booking-actions-card">
            {isPast ? (
              <div className="past-match-notice">
                <Clock size={22} />
                <div>
                  <strong>Partita conclusa</strong>
                  <p>Le prenotazioni per questa partita sono chiuse.</p>
                </div>
              </div>
            ) : userBooking ? (
              <div className={`booking-confirmation-box ${userBooking.status}`}>
                <div className="booking-status-row">
                  {userBooking.status === 'confirmed' ? (
                    <CheckCircle2 size={24} className="icon-confirmed" />
                  ) : (
                    <Clock8 size={24} className="icon-waiting" />
                  )}
                  <div>
                    <p className="status-message">
                      {userBooking.status === 'confirmed'
                        ? 'Sei ufficialmente in squadra!'
                        : `Sei in lista d'attesa${waitingPosition > 0 ? ` (#${waitingPosition})` : ''}`}
                    </p>
                    <p className="status-subtext">
                      {userBooking.status === 'confirmed'
                        ? 'Riceverai un promemoria via email il giorno prima della partita.'
                        : 'Ti avviseremo via email appena si libera un posto.'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleCancelBooking}
                  disabled={actionLoading}
                  className="btn-delete-match"
                >
                  Annulla {userBooking.status === 'confirmed' ? 'Prenotazione' : 'Richiesta'}
                </button>
              </div>
            ) : (
              <button
                type="button"
                className={`btn-book ${isFull ? 'waitlist' : ''}`}
                disabled={actionLoading}
                onClick={handleBooking}
              >
                {actionLoading
                  ? 'Elaborazione...'
                  : isFull
                    ? "Mettiti in Lista d'Attesa"
                    : 'Prenota il tuo Posto'}
              </button>
            )}

            {canManage && !isPast && (
              <div className="owner-actions-bottom">
                <button
                  type="button"
                  onClick={() => navigate(`/edit-match/${id}`)}
                  className="btn-edit-match"
                  disabled={actionLoading}
                >
                  <Edit size={18} /> Modifica Partita
                </button>
                <button
                  type="button"
                  onClick={handleDeleteMatch}
                  className="btn-delete-match"
                  disabled={actionLoading}
                >
                  <Trash2 size={18} /> Elimina Partita
                </button>
              </div>
            )}
          </div>

          <div className="participants-collapsible">
            <button
              type="button"
              className="participants-trigger"
              onClick={() => setShowParticipants(!showParticipants)}
              aria-expanded={showParticipants}
            >
              <div className="trigger-label">
                <Users size={19} />
                <span>
                  Giocatori Iscritti ({confirmedPlayers.length}/{match.postiTotali})
                </span>
              </div>
              {showParticipants ? <ChevronUp size={19} /> : <ChevronDown size={19} />}
            </button>

            {showParticipants && (
              <div className="participants-content">
                {isAdmin && availableUsers.length > 0 && !isPast && (
                  <div className="admin-add-box">
                    <label htmlFor="admin-add-user">
                      <UserPlus size={16} /> Aggiungi giocatore (Admin)
                    </label>
                    <div className="admin-add-row">
                      <select
                        id="admin-add-user"
                        value={selectedUserToAdd}
                        onChange={(e) => setSelectedUserToAdd(e.target.value)}
                      >
                        <option value="">Seleziona un utente...</option>
                        {availableUsers.map((u) => (
                          <option key={u.userId} value={u.userId}>
                            {u.nome} {u.cognome} ({u.email})
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        className="btn-primary"
                        onClick={handleAdminAddUser}
                        disabled={!selectedUserToAdd || actionLoading}
                      >
                        Aggiungi
                      </button>
                    </div>
                  </div>
                )}

                {confirmedPlayers.length === 0 ? (
                  <p className="participants-empty">Nessun giocatore ancora iscritto. Sii il primo!</p>
                ) : (
                  <div className="participants-mini-list">
                    {confirmedPlayers.map((p, index) => (
                      <div key={p.bookingId || p.userId || index} className="p-badge">
                        <div className="p-left">
                          <span className="p-index tabular-num">{index + 1}</span>
                          <div className="p-avatar">
                            {(p.nome?.[0] || 'U').toUpperCase()}
                            {(p.cognome?.[0] || '').toUpperCase()}
                          </div>
                          <div className="p-text">
                            <span className="p-name">
                              {p.nome} {p.cognome}
                              {p.userId === currentUser?.uid && (
                                <span className="p-you-tag">Tu</span>
                              )}
                            </span>
                            <span className="p-role">{p.ruolo || 'Giocatore'}</span>
                          </div>
                        </div>
                        {isAdmin && (
                          <button
                            type="button"
                            className="p-remove-btn"
                            onClick={() => handleRemoveParticipant(p.bookingId, `${p.nome} ${p.cognome}`)}
                            title={`Rimuovi ${p.nome}`}
                            disabled={actionLoading}
                          >
                            <Trash2 size={16} />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {waitingPlayers.length > 0 && (
                  <div className="waitlist-mini-section">
                    <h4>Lista d&apos;attesa ({waitingPlayers.length})</h4>
                    <div className="participants-mini-list">
                      {waitingPlayers.map((p, index) => (
                        <div key={p.bookingId || p.userId || index} className="p-badge waiting">
                          <div className="p-left">
                            <span className="p-index tabular-num">#{index + 1}</span>
                            <div className="p-avatar waiting">
                              {(p.nome?.[0] || 'U').toUpperCase()}
                              {(p.cognome?.[0] || '').toUpperCase()}
                            </div>
                            <div className="p-text">
                              <span className="p-name">
                                {p.nome} {p.cognome}
                                {p.userId === currentUser?.uid && (
                                  <span className="p-you-tag">Tu</span>
                                )}
                              </span>
                              <span className="p-role">{p.ruolo || 'Giocatore'} · In attesa</span>
                            </div>
                          </div>
                          {isAdmin && (
                            <button
                              type="button"
                              className="p-remove-btn"
                              onClick={() => handleRemoveParticipant(p.bookingId, `${p.nome} ${p.cognome}`)}
                              title={`Rimuovi ${p.nome}`}
                              disabled={actionLoading}
                            >
                              <Trash2 size={16} />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        <aside className="map-section">
          <div className="info-card map-card">
            <div className="map-header">
              <h3>Posizione Campo</h3>
              {hasValidCoords && (
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${match.lat},${match.lng}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-map"
                >
                  <span>Google Maps</span>
                  <ExternalLink size={15} />
                </a>
              )}
            </div>
            {hasValidCoords ? (
              <div className="map-container">
                <MapContainer
                  center={[match.lat, match.lng]}
                  zoom={15}
                  style={{ height: '100%', width: '100%' }}
                  scrollWheelZoom={false}
                >
                  <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
                  <Marker position={[match.lat, match.lng]}>
                    <Popup>{match.luogo}</Popup>
                  </Marker>
                </MapContainer>
              </div>
            ) : (
              <p className="participants-empty">Coordinate mappa non disponibili per questo campo.</p>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}