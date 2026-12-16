import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../services/api';
import { History, Calendar, Clock, MapPin, Star, ChevronRight } from 'lucide-react';
import { formatLongItalianDate, formatMatchType, isMatchPast } from '../utils/dates';
import './Archive.css';

export default function Archive() {
  const { currentUser } = useAuth();
  const navigate = useNavigate();
  const [pastMatches, setPastMatches] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function loadArchive() {
      if (!currentUser) return;
      try {
        setLoading(true);
        const [resBookings, resMatches] = await Promise.all([
          api.getUserBookings(currentUser.uid),
          api.getMatches({ includePast: 'true' }),
        ]);

        if (!active) return;

        const myMatchIds = new Set(
          (resBookings.bookings || [])
            .filter((b) => !b.status || b.status === 'confirmed')
            .map((b) => b.matchId)
        );

        const archived = (resMatches.matches || []).filter(
          (m) => isMatchPast(m.data, m.ora) && myMatchIds.has(m.matchId)
        );

        archived.sort((a, b) => `${b.data}T${b.ora}`.localeCompare(`${a.data}T${a.ora}`));
        setPastMatches(archived);
      } catch (error) {
        console.error('Errore caricamento archivio:', error);
      } finally {
        if (active) setLoading(false);
      }
    }
    loadArchive();
    return () => {
      active = false;
    };
  }, [currentUser]);

  if (loading) {
    return (
      <div className="loading-container">
        <div className="loader" />
        <p>Caricamento archivio...</p>
      </div>
    );
  }

  return (
    <div className="archive-page">
      <header className="archive-header">
        <h1>
          <History size={28} />
          <span>Archivio Partite</span>
        </h1>
        <p>Rivedi lo storico delle partite giocate e vota i tuoi compagni di squadra.</p>
      </header>

      <div className="archive-list">
        {pastMatches.length === 0 ? (
          <div className="empty-archive">
            <div className="empty-archive-icon">
              <History size={28} />
            </div>
            <h3>Nessuna partita conclusa</h3>
            <p>Le partite a cui partecipi compariranno qui una volta terminate.</p>
            <button type="button" onClick={() => navigate('/')} className="btn-primary">
              Esplora le Partite
            </button>
          </div>
        ) : (
          pastMatches.map((match) => (
            <article key={match.matchId} className="archive-card">
              <div className="archive-card-content">
                <span className="match-type-tag">{formatMatchType(match.tipologia)}</span>
                <h3>{match.luogo}</h3>

                <div className="match-meta">
                  <span>
                    <Calendar size={15} /> {formatLongItalianDate(match.data)}
                  </span>
                  <span>
                    <Clock size={15} /> {match.ora}
                  </span>
                  <span>
                    <MapPin size={15} /> {match.citta}
                  </span>
                </div>
              </div>

              <div className="archive-actions">
                <button
                  type="button"
                  className="btn-rate-players"
                  onClick={() => navigate(`/rate-players/${match.matchId}`)}
                >
                  <Star size={17} /> Vota Giocatori
                </button>
                <button
                  type="button"
                  className="btn-secondary btn-details-outline"
                  onClick={() => navigate(`/match/${match.matchId}`)}
                >
                  <span>Dettagli</span>
                  <ChevronRight size={16} />
                </button>
              </div>
            </article>
          ))
        )}
      </div>
    </div>
  );
}