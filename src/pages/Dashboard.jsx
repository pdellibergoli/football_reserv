import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import {
  Calendar,
  Clock,
  MapPin,
  Filter,
  Euro,
  Plus,
  CheckCircle2,
  Clock8,
  ChevronRight,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import {
  formatShortItalianDate,
  getMatchCountdown,
  formatMatchType,
} from '../utils/dates';
import './Dashboard.css';

const MATCH_TYPES = ['Tutti', 'Calcio a 5', 'Calcio a 7', 'Calcio a 8', 'Calcio a 11'];

export default function Dashboard() {
  const { currentUser, userProfile } = useAuth();
  const navigate = useNavigate();

  const [matches, setMatches] = useState([]);
  const [userBookingMap, setUserBookingMap] = useState({});
  const [loading, setLoading] = useState(true);
  const [searchCitta, setSearchCitta] = useState('');
  const [searchProvincia, setSearchProvincia] = useState('');
  const [selectedType, setSelectedType] = useState('Tutti');
  const [onlyMyMatches, setOnlyMyMatches] = useState(false);
  const [showLocationFilters, setShowLocationFilters] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadDashboardData() {
      try {
        setLoading(true);
        const [matchesRes, bookingsRes] = await Promise.all([
          api.getMatches(),
          currentUser ? api.getUserBookings(currentUser.uid) : Promise.resolve({ bookings: [] }),
        ]);

        if (!active) return;

        setMatches(matchesRes.matches || []);
        const map = {};
        (bookingsRes.bookings || []).forEach((b) => {
          map[b.matchId] = b.status || 'confirmed';
        });
        setUserBookingMap(map);
      } catch (error) {
        console.error('Errore nel caricamento della dashboard:', error);
      } finally {
        if (active) setLoading(false);
      }
    }

    loadDashboardData();
    return () => {
      active = false;
    };
  }, [currentUser]);

  const myUpcomingCount = useMemo(
    () => matches.filter((m) => Boolean(userBookingMap[m.matchId])).length,
    [matches, userBookingMap]
  );

  const filteredMatches = useMemo(() => {
    return matches.filter((match) => {
      const matchesCitta = (match.citta || '').toLowerCase().includes(searchCitta.trim().toLowerCase());
      const matchesProv = (match.provincia || '').toLowerCase().includes(searchProvincia.trim().toLowerCase());
      const matchesType = selectedType === 'Tutti' || match.tipologia === selectedType;
      const matchesMine = !onlyMyMatches || Boolean(userBookingMap[match.matchId]);
      return matchesCitta && matchesProv && matchesType && matchesMine;
    });
  }, [matches, searchCitta, searchProvincia, selectedType, onlyMyMatches, userBookingMap]);

  const hasActiveFilters =
    selectedType !== 'Tutti' || searchCitta.trim() !== '' || searchProvincia.trim() !== '' || onlyMyMatches;

  const resetFilters = () => {
    setSearchCitta('');
    setSearchProvincia('');
    setSelectedType('Tutti');
    setOnlyMyMatches(false);
  };

  if (loading) {
    return (
      <div className="loading-container">
        <div className="loader" />
        <p>Caricamento partite in corso...</p>
      </div>
    );
  }

  const displayName = userProfile?.nome || currentUser?.displayName || 'Giocatore';

  return (
    <div className="dashboard">
      <header className="dashboard-hero">
        <div className="dashboard-hero-text">
          <h1>Ciao, {displayName}</h1>
          <p>
            {matches.length === 0
              ? 'Nessuna partita in programma al momento. Organizza la prossima sfida!'
              : `${matches.length} ${matches.length === 1 ? 'partita disponibile' : 'partite disponibili'}${
                  myUpcomingCount > 0 ? ` · Sei iscritto a ${myUpcomingCount}` : ''
                }`}
          </p>
        </div>
        <button
          type="button"
          className="btn-primary dashboard-create-btn"
          onClick={() => navigate('/create-match')}
        >
          <Plus size={18} />
          <span>Crea Partita</span>
        </button>
      </header>

      <section className="dashboard-toolbar" aria-label="Filtri partite">
        <div className="toolbar-top">
          <div className="filter-pills">
            {MATCH_TYPES.map((type) => (
              <button
                type="button"
                key={type}
                className={`filter-pill ${selectedType === type ? 'active' : ''}`}
                onClick={() => setSelectedType(type)}
              >
                {type}
              </button>
            ))}
          </div>

          <div className="toolbar-controls">
            <button
              type="button"
              className={`filter-toggle-chip ${onlyMyMatches ? 'active' : ''}`}
              onClick={() => setOnlyMyMatches((v) => !v)}
            >
              <CheckCircle2 size={16} />
              <span>Le mie ({myUpcomingCount})</span>
            </button>

            <button
              type="button"
              className={`filter-toggle-chip ${showLocationFilters || searchCitta || searchProvincia ? 'active' : ''}`}
              onClick={() => setShowLocationFilters((v) => !v)}
            >
              <SlidersHorizontal size={16} />
              <span>Luogo</span>
            </button>

            {hasActiveFilters && (
              <button type="button" className="filter-clear-btn" onClick={resetFilters}>
                <X size={15} />
                <span>Reset</span>
              </button>
            )}
          </div>
        </div>

        {showLocationFilters && (
          <div className="location-filters-panel">
            <div className="filter-input">
              <label htmlFor="filter-citta">Città</label>
              <input
                id="filter-citta"
                type="text"
                placeholder="Es. Milano, Roma..."
                value={searchCitta}
                onChange={(e) => setSearchCitta(e.target.value)}
              />
            </div>
            <div className="filter-input">
              <label htmlFor="filter-provincia">Provincia / Regione</label>
              <input
                id="filter-provincia"
                type="text"
                placeholder="Es. Lombardia, MI..."
                value={searchProvincia}
                onChange={(e) => setSearchProvincia(e.target.value)}
              />
            </div>
          </div>
        )}
      </section>

      {filteredMatches.length > 0 ? (
        <div className="matches-grid">
          {filteredMatches.map((match) => {
            const bookingStatus = userBookingMap[match.matchId];
            const isConfirmed = bookingStatus === 'confirmed';
            const isWaiting = bookingStatus === 'waiting';
            const isFull = match.postiOccupati >= match.postiTotali;
            const isAlmostFull = !isFull && match.postiOccupati >= match.postiTotali * 0.8;
            const remaining = Math.max(0, match.postiTotali - match.postiOccupati);
            const fillPct = Math.min(100, Math.round((match.postiOccupati / (match.postiTotali || 1)) * 100));
            const countdown = getMatchCountdown(match.data, match.ora);

            return (
              <article
                key={match.matchId}
                className={`match-card ${isConfirmed ? 'is-booked' : ''} ${isWaiting ? 'is-waiting' : ''}`}
                onClick={() => navigate(`/match/${match.matchId}`)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    navigate(`/match/${match.matchId}`);
                  }
                }}
              >
                <div className="match-card-top">
                  <div className="match-card-tags">
                    <span className="match-type-pill">{formatMatchType(match.tipologia)}</span>
                    {countdown && (
                      <span className={`countdown-chip ${countdown.urgent ? 'urgent' : ''}`}>
                        {countdown.label}
                      </span>
                    )}
                  </div>

                  {isConfirmed && (
                    <span className="booking-pill confirmed">
                      <CheckCircle2 size={14} />
                      Iscritto
                    </span>
                  )}
                  {isWaiting && (
                    <span className="booking-pill waiting">
                      <Clock8 size={14} />
                      In attesa
                    </span>
                  )}
                </div>

                <div className="match-card-body">
                  <h3 className="match-title">{match.luogo}</h3>

                  <div className="match-meta-list">
                    <div className="match-meta-item">
                      <Calendar size={16} />
                      <span>{formatShortItalianDate(match.data)}</span>
                      <span className="meta-dot">•</span>
                      <Clock size={15} />
                      <span className="tabular-num">{match.ora}</span>
                    </div>

                    <div className="match-meta-item">
                      <MapPin size={16} />
                      <span>
                        {match.citta}
                        {match.provincia ? ` (${match.provincia})` : ''}
                      </span>
                    </div>

                    <div className="match-meta-item">
                      <Euro size={16} />
                      <span className="tabular-num">
                        {isNaN(match.prezzo) ? '—' : `${match.prezzo}€ a persona`}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="match-capacity">
                  <div className="capacity-header">
                    <span className={`capacity-label ${isFull ? 'full' : isAlmostFull ? 'almost-full' : 'available'}`}>
                      {isFull
                        ? 'Al completo · Lista d\'attesa'
                        : remaining === 1
                          ? 'Manca solo 1 posto'
                          : `Mancano ${remaining} posti`}
                    </span>
                    <span className="capacity-count tabular-num">
                      {match.postiOccupati}/{match.postiTotali}
                    </span>
                  </div>
                  <div className="capacity-bar-track">
                    <div
                      className={`capacity-bar-fill ${isFull ? 'full' : isAlmostFull ? 'almost-full' : 'available'}`}
                      style={{ width: `${fillPct}%` }}
                    />
                  </div>
                </div>

                <div className="match-card-footer">
                  <span className="card-cta-label">
                    {isConfirmed || isWaiting ? 'Gestisci prenotazione' : isFull ? 'Vedi lista d\'attesa' : 'Dettagli e iscrizione'}
                  </span>
                  <ChevronRight size={17} className="card-cta-arrow" />
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="no-matches">
          <div className="no-matches-icon">
            <Filter size={28} />
          </div>
          <h3>Nessuna partita trovata</h3>
          <p>
            {hasActiveFilters
              ? 'Prova a modificare o azzerare i filtri selezionati.'
              : 'Al momento non ci sono partite in programma. Creane una tu!'}
          </p>
          {hasActiveFilters ? (
            <button type="button" className="btn-secondary" onClick={resetFilters}>
              Resetta filtri
            </button>
          ) : (
            <button type="button" className="btn-primary" onClick={() => navigate('/create-match')}>
              <Plus size={18} />
              Crea Nuova Partita
            </button>
          )}
        </div>
      )}
    </div>
  );
}