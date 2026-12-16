import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { api } from '../services/api';
import { Star, ArrowLeft, Send, CheckCircle2 } from 'lucide-react';
import './RatePlayers.css';

const STAR_LABELS = {
  1: 'Da rivedere',
  2: 'Sufficiente',
  3: 'Buona gara',
  4: 'Ottima gara',
  5: 'MVP della partita!',
};

export default function RatePlayers() {
  const { matchId } = useParams();
  const { currentUser } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [players, setPlayers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [ratings, setRatings] = useState({});
  const [hoveredStars, setHoveredStars] = useState({});

  useEffect(() => {
    let active = true;
    async function loadData() {
      try {
        setLoading(true);
        const [pRes, rRes] = await Promise.all([
          api.getMatchParticipants(matchId),
          api.getMatchRatings(matchId),
        ]);

        if (!active) return;

        const playersList = (pRes?.participants || []).filter(
          (p) => (!p.status || p.status === 'confirmed') && p.userId !== currentUser.uid
        );
        const existingRatings = rRes?.ratings || [];

        setPlayers(playersList);

        const initialStatus = {};
        playersList.forEach((p) => {
          const prev = existingRatings.find(
            (r) => r.fromUserId === currentUser.uid && r.toUserId === p.userId
          );
          initialStatus[p.userId] = {
            stars: prev ? parseInt(prev.stars, 10) : 0,
            comment: prev ? prev.comment || '' : '',
            ratingId: prev ? prev.ratingId : null,
            isUpdate: Boolean(prev),
          };
        });
        setRatings(initialStatus);
      } catch (error) {
        console.error('Errore caricamento:', error);
        showToast('Errore nel caricamento dei partecipanti.', 'error');
      } finally {
        if (active) setLoading(false);
      }
    }
    loadData();
    return () => {
      active = false;
    };
  }, [matchId, currentUser, showToast]);

  const handleStarClick = (userId, stars) => {
    setRatings((prev) => ({ ...prev, [userId]: { ...prev[userId], stars } }));
  };

  const handleCommentChange = (userId, comment) => {
    setRatings((prev) => ({ ...prev, [userId]: { ...prev[userId], comment } }));
  };

  const handleSubmit = async () => {
    const entries = Object.entries(ratings).filter(([, data]) => data.stars > 0);
    if (entries.length === 0) {
      showToast('Seleziona almeno una stella per un compagno prima di salvare.', 'info');
      return;
    }

    setSubmitting(true);
    try {
      for (const [toUserId, data] of entries) {
        const payload = {
          matchId,
          fromUserId: currentUser.uid,
          toUserId,
          stars: data.stars,
          comment: data.comment,
        };

        if (data.isUpdate && data.ratingId) {
          await api.updateRating(data.ratingId, payload);
        } else {
          await api.createRating(payload);
        }
      }

      showToast('Valutazioni salvate con successo!', 'success');
      navigate('/archive');
    } catch (error) {
      showToast(error.message || 'Errore durante il salvataggio delle valutazioni.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="loading-container">
        <div className="loader" />
        <p>Caricamento partecipanti...</p>
      </div>
    );
  }

  return (
    <div className="rate-page">
      <button type="button" onClick={() => navigate(-1)} className="rate-back-btn">
        <ArrowLeft size={18} /> Torna all&apos;Archivio
      </button>

      <header className="rate-header">
        <h1>Vota i tuoi compagni</h1>
        <p className="subtitle">Assegna da 1 a 5 stelle. Puoi aggiornare i tuoi voti in qualsiasi momento.</p>
      </header>

      {players.length === 0 ? (
        <div className="rate-empty">
          <p>Non ci sono altri giocatori confermati da valutare per questa partita.</p>
        </div>
      ) : (
        <div className="players-to-rate">
          {players.map((player) => {
            const currentRating = ratings[player.userId] || { stars: 0, comment: '', isUpdate: false };
            const activeStars = hoveredStars[player.userId] || currentRating.stars;

            return (
              <div key={player.userId} className="player-rate-card">
                <div className="player-info-basic">
                  <div className="player-avatar-circle">
                    {(player.nome?.[0] || 'U').toUpperCase()}
                    {(player.cognome?.[0] || '').toUpperCase()}
                  </div>
                  <div>
                    <h4>
                      {player.nome} {player.cognome}
                    </h4>
                    <p>
                      {player.ruolo || 'Giocatore'}
                      {currentRating.isUpdate && (
                        <span className="already-voted">
                          <CheckCircle2 size={13} /> Già votato
                        </span>
                      )}
                    </p>
                  </div>
                </div>

                <div className="star-rating-wrapper">
                  <div
                    className="star-rating-input"
                    onMouseLeave={() => setHoveredStars((prev) => ({ ...prev, [player.userId]: 0 }))}
                  >
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        className="star-btn"
                        onClick={() => handleStarClick(player.userId, star)}
                        onMouseEnter={() => setHoveredStars((prev) => ({ ...prev, [player.userId]: star }))}
                        aria-label={`${star} stelle per ${player.nome}`}
                      >
                        <Star
                          size={30}
                          className={activeStars >= star ? 'star-active' : 'star-inactive'}
                          fill={activeStars >= star ? 'currentColor' : 'none'}
                        />
                      </button>
                    ))}
                  </div>
                  <span className="star-label-hint">
                    {activeStars > 0 ? STAR_LABELS[activeStars] : 'Tocca una stella per votare'}
                  </span>
                </div>

                <textarea
                  placeholder={`Commento facoltativo su ${player.nome}...`}
                  value={currentRating.comment}
                  onChange={(e) => handleCommentChange(player.userId, e.target.value)}
                />
              </div>
            );
          })}
        </div>
      )}

      {players.length > 0 && (
        <button
          type="button"
          className="btn-primary btn-submit-ratings"
          onClick={handleSubmit}
          disabled={submitting}
        >
          <Send size={18} />
          <span>{submitting ? 'Salvataggio...' : 'Salva Valutazioni'}</span>
        </button>
      )}
    </div>
  );
}